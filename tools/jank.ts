import { Vec2 } from 'planck';
import { KATA_SHOTS } from '../src/sim/attacks.ts';
import { ITEMS, type Item } from '../src/sim/items.ts';
import { overlaps, type Point } from '../src/sim/ragdoll.ts';
import { STEP, type Simulation } from '../src/sim/simulation.ts';
import { BONE_NAMES, SKELETON, type BoneName } from '../src/sim/skeleton.ts';
import type { Stickman } from '../src/sim/stickman.ts';

// what counts as broken. degrees, metres and seconds
// a neck, on somebody standing: past its limits, or right at the end of them
const TWISTED = { wanted: 10, bent: 48, seconds: 0.05 };
// a blow may throw his head back this long
const WHIPLASH = 0.3;
const STANDING = ['idle', 'walk', 'land', 'duck', 'crawl'];
const TORN = 0.12;
const PICTURE = 1 / 60;
// further than this, and than his speed explains
const JUMPED = 0.3;
// an arm that only trails the drawing by up to `trails` seconds is on its way
const OFF_TARGET = { degrees: 15, seconds: 0.35, trails: 0.15 };
const REACH = 0.35;
// seconds
const SITTING = 0.5;
// nothing in a level is deep enough to fall this fast, m/s
const FALLEN_OUT = 30;
// metres between two goes at one edge
const CLIMBING = { times: 5, seconds: 45, near: 1.5 };
// the blade moves on while the head comes off
const NECK = 0.3;
const BEHIND = { reach: 0.7, seconds: 0.1, empty: 3.5 };
const IN_FLOOR = { depth: 0.12, seconds: 0.04 };
// degrees a blade may turn while it is in somebody, and how near the wound counts as in
const WRENCHED = { degrees: 12, near: 0.08 };
// off the floor fast enough to see, without having jumped or run off something
const SPRUNG = { speed: 1.6, running: 3, seconds: 0.3 };
// this much of somebody in the ground for this long, unless he is on his way through it
const BURIED = { limbs: 2, seconds: 0.7 };
const GOING_THROUGH = ['ladder', 'climb', 'hang'];
const LETS_GO = { seconds: 0.22, distance: 0.3 };
const HANGING = 35;
// how near the muzzle a shot is his, and how near somebody has to be to be worth it
const IN_HAND = 0.3;
const IGNORED = 8;
// how far into a floor something lying on it may have sunk
const ABOVE_IT = 0.1;
// the dead lie flat, unless there is a wall to lean on
const PROPPED = { height: 0.6, seconds: 1.5, speed: 0.1 };

export interface Jank { at: number; who: string; what: string }

const jumps = (sim: Simulation, figure: Stickman): boolean => figure.action === 'gather' || sim.events.some(event => event.kind === 'jump' && Math.abs(event.x - figure.ragdoll.centre().x) < 0.5);
const attached = ({ ragdoll: { lost } }: Stickman): BoneName[] => BONE_NAMES.filter(bone => !lost.includes(bone));
const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

// Watches a fight step by step for what looks broken to somebody watching it: necks that go round, blows that land before they get there, shots that miss
// somebody he cannot miss, people in the floor, swords in the floor, dead men on their heads. Reports each once per second at most.
// not moving, with nothing to hold on to. and neither lying still nor thrown
const HUNG_UP = { speed: 0.35, seconds: 0.7 };
const GLIDING = { slowest: 0.2, fastest: 0.9, seconds: 1.5 };
// the dead too, once they lie on the floor, metres
const LYING = 0.35;
// stuck in one pose, alive and not lying down: no joint moves more than this, degrees
const FROZEN = { degrees: 1.5, seconds: 0.5 };
const STILL = ['idle', 'duck', 'land', 'rise', 'hurt', 'down', 'pinned', 'air', 'slide', 'ladder', 'hang'];
// bent over something on the floor for this long before he has it
const STOOPED = 1;
// walking, and no further for it: metres in seconds
const TREADING = { metres: 0.3, seconds: 1.5 };

export class JankWatch {
  readonly found: Jank[] = [];
  private readonly since = new Map<string, number>();
  private readonly reported = new Map<string, number>();
  private readonly before = new Map<Stickman, { facing: number; action: string; bones: Map<BoneName, Point>; fastest: number; neck: Point; health: number; struck: number }>();
  // the one that ended in this step is what let go of him
  private duel: NonNullable<Stickman['attack']>['duel'] = null;
  // the blade has been through his middle
  private parted = false;
  private readonly jumped = new Map<Stickman, number>();
  private readonly climbed = new Map<Stickman, { x: number; y: number; time: number }[]>();
  // where his arm has been meant to be lately, in degrees from his torso
  private readonly meant = new Map<Stickman, number[]>();
  // the angle his blade went in at
  private readonly entered = new Map<Stickman, number>();
  private readonly pieces: { figure: Stickman; bone: BoneName; time: number; away: number }[] = [];
  private readonly poses = new Map<Stickman, { angles: number[]; since: number }>();
  private readonly walked = new Map<Stickman, { x: number; since: number }>();

  look(sim: Simulation): void {
    // the asleep and those in an elevator are not there to look at
    const hero = sim.stickman, figures = sim.figures().filter(({ ragdoll, riding }) => ragdoll.bodies.torso.isActive() && !riding);
    // and come back from there wherever it took them
    for (const figure of this.before.keys()) if (!figures.includes(figure)) this.before.delete(figure);
    figures.forEach((figure, i) => this.body(sim, figure, i === 0 ? 'he' : `enemy ${figure.number}`));
    this.sword(sim, hero, figures);
    this.blows(sim, hero);
    this.cutOff(sim, figures);
    for (const figure of figures) {
      const { ragdoll } = figure;
      this.before.set(figure, { facing: ragdoll.facing, action: figure.action, neck: ragdoll.end('torso', 'start'), health: figure.health, struck: this.struck(sim, figure), fastest: Math.max(...attached(figure).map(bone => Vec2.lengthOf(ragdoll.bodies[bone].getLinearVelocity()))), bones: new Map(attached(figure).map(bone => [bone, { ...ragdoll.bodies[bone].getPosition() }])) });
    }
  }

  // up the same edge again and again, with nothing for him up there
  private climbs(sim: Simulation, figure: Stickman, who: string, before?: string): void {
    // up there by way of hanging from it is one climb, and so is none that somebody knocks him off
    const climbing = ['climb', 'hang'], was = Boolean(before && climbing.includes(before));
    if (was && ['down', 'hurt'].includes(figure.action)) this.climbed.get(figure)?.pop();
    if (figure.action !== 'climb' || was) return;
    const { x, y } = figure.ragdoll.centre(), lately = (this.climbed.get(figure) ?? []).filter(({ time }) => sim.time - time < CLIMBING.seconds);
    lately.push({ x, y, time: sim.time });
    this.climbed.set(figure, lately);
    if (lately.filter(at => distance(at, { x, y }) < CLIMBING.near).length >= CLIMBING.times) this.report(sim, who, `climbs the same edge for the ${CLIMBING.times}th time in ${CLIMBING.seconds} s`);
  }

  private body(sim: Simulation, figure: Stickman, who: string): void {
    const { ragdoll, target } = figure, before = this.before.get(figure);
    for (const bone of attached(figure)) {
      // for longer than a single picture, which nobody gets to see
      if (this.lasts(sim, `${who} ${figure.number} ${bone}`, ragdoll.gap(bone) > TORN) > PICTURE) this.report(sim, who, `has his ${bone} torn ${ragdoll.gap(bone).toFixed(2)} m loose`);
      const was = before?.facing === ragdoll.facing && before.bones.get(bone), is = ragdoll.bodies[bone].getPosition();
      if (was && distance(was, is) > Math.max(JUMPED, before.fastest * STEP * 1.5)) this.report(sim, who, `has a ${bone} that jumps ${distance(was, is).toFixed(2)} m`);
    }
    if (attached(figure).includes('head')) {
      const pose = ragdoll.pose(), bend = pose.head - pose.torso, wanted = target.head - target.torso, [least, most] = SKELETON.head.limits;
      const upright = !figure.dead && STANDING.includes(figure.action);
      if (upright && Math.max(least - wanted, wanted - most) > TWISTED.wanted) this.report(sim, who, `is after a neck bent ${wanted.toFixed(0)} degrees`);
      if (this.lasts(sim, `${who} neck`, upright && sim.time - this.struck(sim, figure) > WHIPLASH && Math.abs(bend) > TWISTED.bent) > TWISTED.seconds) this.report(sim, who, `has his neck bent ${bend.toFixed(0)} degrees`);
    }
    if (figure.dead && figure.action === 'down') {
      // from the floor he lies on, with a leg down over the edge of it or not
      const heights = attached(figure).flatMap(bone => [ragdoll.end(bone, 'start').y, ragdoll.end(bone, 'end').y]), floor = Math.max(...attached(figure).map(bone => ragdoll.end(bone, 'end')).map(end => sim.floorAt(end.x, end.y + ABOVE_IT))), high = Math.max(...heights) - Math.max(Math.min(...heights), floor), { x, y } = ragdoll.velocity();
      if (this.lasts(sim, `${who} ${figure.number} dead`, high > PROPPED.height && !sim.wallBehind(figure, 1) && !sim.wallBehind(figure, -1) && !this.draped(sim, figure) && Math.hypot(x, y) < PROPPED.speed) > PROPPED.seconds) this.report(sim, who, `is dead with some of him ${high.toFixed(2)} m up in the air`);
    }
    this.stuck(sim, figure, who);
    this.frozen(sim, figure, who);
    this.treads(sim, figure, who);
    if (this.lasts(sim, `${who} ${figure.number} stoops`, figure.stooping) > STOOPED) this.report(sim, who, `has been bent over something on the floor for ${STOOPED} s`);
    if (this.lasts(sim, `${who} ${figure.number} buried`, !GOING_THROUGH.includes(figure.action) && !figure['sinks'] && ragdoll.deep().length >= BURIED.limbs) > BURIED.seconds) this.report(sim, who, `is stuck in the ground, ${figure.action}`);
    const { x: across, y: rising } = ragdoll.velocity(), drifts = Math.hypot(across, rising);
    if (this.lasts(sim, `${who} ${figure.number} hung`, figure.action === 'air' && !figure.attack && drifts < HUNG_UP.speed) > HUNG_UP.seconds) this.report(sim, who, 'hangs in the air by nothing');
    if (this.lasts(sim, `${who} ${figure.number} glides`, figure.action === 'down' && (!figure.dead || figure.ragdoll.centre().y - figure.ragdoll.floor().height < LYING) && Math.abs(across) > GLIDING.slowest && drifts < GLIDING.fastest) > GLIDING.seconds) this.report(sim, who, 'glides along the floor');
    if (this.lasts(sim, `${who} ${figure.number} sits`, figure.misplaced) > SITTING) this.report(sim, who, `sits on the floor as if he were on his feet, ${figure.action}`);
    if (this.lasts(sim, `${who} ${figure.number} limp`, !figure.dead && ragdoll.limp && ['idle', 'walk', 'duck', 'crawl', 'climb', 'ladder'].includes(figure.action)) > SITTING) this.report(sim, who, `is limp, and still does this: ${figure.action}`);
    if (this.lasts(sim, `${who} ${figure.number} gone`, ragdoll.velocity().y < -FALLEN_OUT) > 0) this.report(sim, who, 'falls out of the world');
    this.climbs(sim, figure, who, before?.action);
    if (jumps(sim, figure)) this.jumped.set(figure, sim.time);
    if (figure.action === 'air' && !(sim.time - (this.jumped.get(figure) ?? -Infinity) < SPRUNG.seconds) && !['air', 'hang', 'climb', 'ladder'].includes(before?.action ?? 'air') && ragdoll.velocity().y > SPRUNG.speed && Math.abs(ragdoll.velocity().x) < SPRUNG.running) this.report(sim, who, 'springs off the floor without jumping');
    const { attack } = figure, is = ragdoll.pose(), meant = [...this.meant.get(figure) ?? [], target.nearForearm - target.torso].slice(-Math.round(OFF_TARGET.trails / STEP));
    this.meant.set(figure, meant);
    const off = Math.min(...meant.map(angle => Math.abs(is.nearForearm - is.torso - angle)));
    if (this.lasts(sim, `${who} ${figure.number} arm`, Boolean(attack?.duel) && off > OFF_TARGET.degrees) > OFF_TARGET.seconds) this.report(sim, who, `cannot get his arm where it should be, ${off.toFixed(0)} degrees off`);
    if (attack?.strikes[0]?.move.kata && attack.phase === 'strike' && attack.time > 0.1 && Math.abs(ragdoll.pose().nearForearm) < HANGING) this.report(sim, who, 'swings the gun through between two shots like a pendulum');
  }

  // the same pose to the degree, while he is up and about and nobody holds him
  private frozen(sim: Simulation, figure: Stickman, who: string): void {
    const angles = Object.values(figure.ragdoll.pose()), was = this.poses.get(figure), held = figure.attack?.duel || figure.action === 'held' || figure.riding || figure.mending;
    const moved = !was || figure.dead || held || STILL.includes(figure.action) || angles.some((angle, i) => Math.abs(angle - was.angles[i]!) > FROZEN.degrees);
    if (moved) return void this.poses.set(figure, { angles, since: sim.time });
    if (sim.time - was.since > FROZEN.seconds) {
      this.report(sim, who, `is frozen ${figure.action} for ${(sim.time - was.since).toFixed(1)} s`);
      this.poses.set(figure, { angles, since: sim.time });
    }
  }

  // walking, and getting nowhere
  private treads(sim: Simulation, figure: Stickman, who: string): void {
    const { x } = figure.ragdoll.centre(), was = this.walked.get(figure);
    if (figure.action !== 'walk' || !was || Math.abs(x - was.x) > TREADING.metres * figure.pace) return void this.walked.set(figure, { x, since: sim.time });
    if (sim.time - was.since > TREADING.seconds) {
      this.report(sim, who, `walks in place at ${x.toFixed(1)}, ${figure.ragdoll.floor().height.toFixed(1)}`);
      this.walked.set(figure, { x, since: sim.time });
    }
  }

  // over a box he may hang as he likes
  private draped({ props }: Simulation, { ragdoll }: Stickman): boolean {
    return props.some(({ kind, body }) => kind === 'crate' && distance(body.getPosition(), ragdoll.centre()) < 1);
  }

  // what goes in straight comes out straight, unless he is held up on it and tipped off
  private stuck(sim: Simulation, figure: Stickman, who: string): void {
    const { attack, holding } = figure, duel = attack?.duel;
    const wound = duel && holding?.kind === 'sword' && !duel.plan.beats[duel.beat]?.spike && !duel.plan.beheads && !duel.plan.halves ? holding.body.getLocalPoint(duel.foe.ragdoll.bodies.torso.getWorldPoint(duel.wound)) : null;
    if (!wound || Math.abs(wound.x) > 0.5 || Math.abs(wound.y) > WRENCHED.near) return void this.entered.delete(figure);
    const angle = holding!.body.getAngle() * 180 / Math.PI, before = this.entered.get(figure) ?? angle;
    this.entered.set(figure, before);
    if (Math.abs(angle - before) > WRENCHED.degrees) this.report(sim, who, `turns his sword ${Math.abs(angle - before).toFixed(0)} degrees inside somebody`);
  }

  // when he was last hurt
  private struck(sim: Simulation, figure: Stickman): number {
    const before = this.before.get(figure);
    return before && figure.health < before.health ? sim.time : before?.struck ?? -Infinity;
  }

  // how far that is from the nearest part of what he holds
  private off(club: Item, at: Point): number {
    const { x, y } = club.body.getLocalPoint(at), beyond = Math.max(0, Math.abs(x) - ITEMS[club.kind].length / 2);
    return Math.hypot(beyond, y);
  }

  // what he holds, or the arm he holds it in, on whatever part of somebody was hit, however far from the middle of it
  private onHim({ crew, stickman }: Simulation, club: Item, at: Point): boolean {
    const [hit] = crew.flatMap(({ figure }) => figure.ragdoll.all()).sort((a, b) => distance(a.getPosition(), at) - distance(b.getPosition(), at));
    return hit !== undefined && [club.body, stickman.ragdoll.bodies.nearForearm].some(edge => overlaps(edge, hit));
  }

  private meets(blade: Item | null, at: Point | undefined): boolean {
    const local = at && blade ? blade.body.getLocalPoint(at) : null;
    return local !== null && Math.abs(local.x) <= 0.55 && Math.abs(local.y) <= NECK;
  }

  private sword(sim: Simulation, hero: Stickman, figures: Stickman[]): void {
    const { holding, attack, ragdoll: { facing } } = hero;
    if (holding?.kind !== 'sword') return;
    const at = holding.position(), along = holding.direction(), tip = { x: at.x + along.x / 2, y: at.y + along.y / 2 }, { x } = hero.ragdoll.end('torso', 'end');
    const swinging = attack?.phase === 'strike' && attack.strikes[0]!.weapon === 'sword' && (!attack.duel || attack.duel.beat >= attack.duel.plan.beats.length) && hero.action === 'idle' && attack.time > 0.08;
    const alone = !figures.some(figure => figure !== hero && facing * (figure.ragdoll.centre().x - x) < 0 && Math.abs(figure.ragdoll.centre().x - x) < BEHIND.empty);
    if (this.lasts(sim, 'behind', swinging && alone && facing * (tip.x - x) < -BEHIND.reach) > BEHIND.seconds) this.report(sim, 'he', 'has his sword far behind him, where there is nobody');
    const depth = hero.ragdoll.floor().height - tip.y;
    if (this.lasts(sim, 'floor', hero.grounded && depth > IN_FLOOR.depth) > IN_FLOOR.seconds) this.report(sim, 'he', `sticks his sword ${depth.toFixed(2)} m into the floor`);
  }

  private blows(sim: Simulation, hero: Stickman): void {
    const { attack } = hero, duel = attack?.duel ?? this.duel, { events } = sim;
    if (attack?.duel && attack.duel !== this.duel) this.parted = false;
    this.duel = attack?.duel ?? null;
    // some only come apart a moment after the cut
    if (duel) this.parted ||= this.meets(hero.holding, duel.foe.ragdoll.waist());
    const reach = (figure: Stickman, at: Point): number => Math.min(...(['nearForearm', 'farForearm', 'nearFoot', 'farFoot', 'nearShin', 'farShin', 'head'] as const).flatMap(bone => [figure.ragdoll.end(bone, 'start'), figure.ragdoll.end(bone, 'end')]).map(limb => distance(limb, at)));
    // somebody else may be kicking a crate at the same time, or kicking his way up off the floor
    const others = sim.crew.map(({ figure }) => figure).filter(figure => figure.attack?.phase === 'strike' || figure.action === 'rise');
    for (const event of events) {
      const club = event.kind === 'hit' && (event.weapon === 'bat' || event.weapon === 'extinguisher') ? hero.holding : null;
      // the sound a finishing move ends with is on him, whatever it was done with
      const closing = event.kind === 'hit' && event.combo === duel?.plan.name;
      if (event.kind === 'hit' && duel && !closing && (event.weapon === null || club) && hero.action !== 'hurt') {
        const near = club ? this.off(club, event) : reach(hero, event);
        if (near > REACH && !(club && this.onHim(sim, club, event)) && !others.some(other => (other.attack?.kind ?? 'heavyKick') === event.attack && reach(other, event) < REACH)) this.report(sim, 'he', `lands a ${event.attack} from ${near.toFixed(2)} m away`);
      }
      // and not somebody else, in an explosion
      const his = event.kind === 'sever' && (event.bone === 'torso' || duel?.foe.ragdoll.lost.includes('head'));
      if (event.kind === 'sever' && (event.bone === 'head' || event.bone === 'torso') && his && duel && !duel.plan.gory) {
        const met = event.bone === 'torso' ? this.parted || this.meets(hero.holding, event) : this.meets(hero.holding, this.before.get(duel.foe)?.neck);
        if (!met) this.report(sim, 'he', `takes a ${event.bone === 'head' ? 'head off' : 'man in two'} without the blade being there`);
      }
    }
    const { holding: gun, ragdoll: { facing } } = hero, shot = gun && attack && !duel && events.some(event => event.kind === 'shot' && event.weapon === gun.kind && distance(event, gun.muzzle()) < IN_HAND);
    const falling = ({ figure }: { figure: Stickman }): boolean => figure.action === 'down' && !figure.dead && !figure.floored && facing * (figure.aimPoint('chest').x - hero.ragdoll.end('torso', 'start').x) > 0 && distance(figure.ragdoll.centre(), hero.ragdoll.centre()) < IGNORED && sim.sees(hero, figure);
    if (shot && !attack.mark && !attack.strikes[0]!.move.kata && !attack.strikes[0]!.move.touches && sim.crew.some(falling)) this.report(sim, 'he', 'shoots at nothing with somebody falling right in front of him');
    // where he can't miss
    const sure = duel?.plan.end === 'shoot' || attack?.strikes[0]?.move.kata;
    if (sure && events.some(({ kind }) => kind === 'shot') && !events.some(event => event.kind === 'impact' && event.material === 'flesh')) this.report(sim, 'he', `misses somebody ${duel ? 'he is executing' : `with round ${attack!.fired} of ${KATA_SHOTS.length}`}`);
  }

  // what is cut off has to come away, or it looks like it is still on
  private cutOff(sim: Simulation, figures: Stickman[]): void {
    for (const event of sim.events) {
      if (event.kind !== 'sever') continue;
      if (event.bone === 'torso') continue;
      const figure = figures.find(({ ragdoll }) => ragdoll.lost.includes(event.bone) && distance(ragdoll.end(event.bone, 'start'), event) < 0.3);
      if (figure) this.pieces.push({ figure, bone: event.bone, time: sim.time, away: 0 });
    }
    for (const piece of this.pieces) {
      const { figure, bone, time } = piece, { parent, attach } = SKELETON[bone];
      if (sim.time - time > LETS_GO.seconds + 0.005) continue;
      // a body that tumbles may well pass it again
      piece.away = Math.max(piece.away, distance(figure.ragdoll.end(bone, 'start'), figure.ragdoll.end(parent!, attach)));
      // or torn off and in somebody's hands, which is there for all to see
      const wielded = figures.some(({ attack }) => attack?.duel?.foe === figure && attack.duel.plan.beats.some(({ rips }) => rips === bone));
      if (Math.abs(sim.time - time - LETS_GO.seconds) > 0.005 || wielded || figure.ragdoll.lying || figure.ragdoll.lost.includes(SKELETON[bone].parent!)) continue;
      if (piece.away < LETS_GO.distance) this.report(sim, `enemy ${figure.number}`, `still seems to have his ${bone}, never more than ${piece.away.toFixed(2)} m from where it was cut off`);
    }
  }

  // how long it has been so
  private lasts(sim: Simulation, what: string, is: boolean): number {
    if (!is) this.since.delete(what);
    else if (!this.since.has(what)) this.since.set(what, sim.time);
    return is ? sim.time - this.since.get(what)! : 0;
  }

  private report(sim: Simulation, who: string, what: string): void {
    const key = `${who} ${what.replace(/[\d.-]+/g, '')}`, last = this.reported.get(key);
    if (last !== undefined && sim.time - last < 1) return;
    this.reported.set(key, sim.time);
    this.found.push({ at: sim.time, who, what });
  }
}

export const describe = (found: Jank[]): string[] => found.map(({ at, who, what }) => `${at.toFixed(2)}s ${who} ${what}`);
