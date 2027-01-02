import { type Elevator, LIFT } from './elevator.ts';
import { walks } from './fighter.ts';
import { isGun, type Item, type ItemKind } from './items.ts';
import type { Way } from './level.ts';
import { PAINKILLERS } from './painkillers.ts';
import type { Simulation } from './simulation.ts';
import { NO_INPUT, type Control, type Input, type Stickman } from './stickman.ts';

// how near somebody has to be to be hit, to be shot, and to be worth stopping for
const REACH = 0.95, RANGE = 7, NEAR = 5;
// how near a gunman has to be for him to go for that one first
const GUNMAN = 3.5;
// how hurt he is before he looks for a health kit, and how far he goes for it
const HURT = 60, WORTH_IT = 9;
const TEMPTING = 3;
// steps a laser holds still before he knows what comes next
const WARNED = 12;
// how near a grenade makes him run, how far from one he has run from he stops, and how near somebody keeps him from cowering in a corner
const FLEES = { from: 3, clear: 5, corner: 1.5 };
const BLOWS = ['lightPunch', 'lightPunch', 'heavyPunch', 'lightKick', 'heavyKick', 'heavyPunch'] as const;
// now and then instead, with nobody else that near: a throw, from the crouch, and over him from the air. one in so many blows
const TRICKS = { alone: 3, every: 4, crouched: ['lightKick', 'heavyKick', 'lightPunch', 'heavyPunch'] as const };
// steps between presses. a person is not faster than this either
const PRESSING = 22;
// how high his hips are at most while he stands, metres
const ON_HIS_FEET = 1.3;
const NOWHERE = 90;
// steps he spends on fetching something before he forgets about it
const PATIENCE = 500;
// steps without getting any further before he tries a ladder
const LOST = 1500;
// how far off he sees that a door is no use, and from where he jumps
const DETOUR = 13, TAKE_OFF = 2.75;
// how far a way he runs, and how fast is fast enough to fly or slide at somebody, from how far
const RUNS = 4, DASHING = { speed: 2.5, near: 1.2, far: 2.1 };
// what is too high to step onto and how far ahead he looks for it, and how far he has to fall onto somebody to come down on him
const OBSTACLE = { high: 0.45, ahead: 0.5, early: 0.15, sheer: 0.3, sight: 2.6 }, PLUNGE = { drop: 1.5, aside: 4 };
const PLUNGES = ['down', 'heavyPunch', 'heavyKick', 'lightPunch'] as const;
// steps before he has read that he can come back
const READS = 60;
// how far from a door with glass he throws a grenade through it, how far beyond it they have to be, and steps he cooks it before he lets go
const THROUGH_DOOR = { least: 1.6, most: 4.5, beyond: 6, cooks: 240 };
// how far ahead a window has to be on his own floor for him to dive at it
const DIVES = { least: 1.2, most: 1.6 };

// Plays the player as somebody would who knows the keys but not much more: goes where the level leads, hits what is in the way, and patches himself up.
export class Hero {
  readonly used: Way[] = [];
  // what he drops anything else for
  favourite: ItemKind | null = null;
  // what made him press what he pressed last, for whoever is looking into it
  why = '';
  deaths = 0;
  kits = 0;
  private steps = 0;
  private blows = 0;
  private struck = -Infinity;
  private dashes = 0;
  private plunged = 0;
  private stood = 0;
  // where he was last on his feet
  private from = { x: 0, y: 0 };
  private upHeld = false;
  private way: Way | null = null;
  private dead = false;
  private waited = 0;
  private mending = false;
  private last = { x: 0, y: 0 };
  private rises = false;
  private stuck = 0;
  private furthest = -Infinity;
  private lingers = 0;
  private cooked = 0;
  private fled: object | null = null;
  private readonly cleared = new Set<object>();
  private readonly lasers = new Map<Stickman, { sights: object | null; steady: number }>();
  private readonly errands = new Map<object, number>();

  press(sim: Simulation): Input {
    const input = this.decide(sim);
    this.upHeld = input.up;
    return input;
  }

  private decide(sim: Simulation): Input {
    const { stickman } = sim, tap = this.steps++ % PRESSING === 0;
    if (stickman.dead && !this.dead) this.deaths++;
    this.waited = sim.departed ? this.waited + 1 : 0;
    if (this.waited > READS) sim.resurrect();
    if (stickman.mending && !this.mending) this.kits++;
    this.dead = stickman.dead;
    this.mending = stickman.mending;
    if (this.dead || stickman.riding) return NO_INPUT;
    const { x, y } = stickman.ragdoll.centre(), towards = (at: number): Input => ({ ...NO_INPUT, [at > x ? 'right' : 'left']: true });
    if (stickman.grounded) this.stood = stickman.ragdoll.floor().height;
    if (stickman.grounded && y - stickman.ragdoll.stands() < ON_HIS_FEET) this.from = { x, y: stickman.ragdoll.stands() };
    this.arrive(sim, y);
    if (this.warned(sim) && !stickman.rung) return this.because('ducks a laser', { ...NO_INPUT, down: true });
    const live = sim.grenades.find(grenade => grenade.live && !grenade.by && Math.abs(grenade.body.getPosition().x - x) < (grenade === this.fled ? FLEES.clear : FLEES.from) && Math.abs(grenade.body.getPosition().y - y) < 1.6);
    this.fled = live ?? null;
    const flight = live && !stickman.rung && stickman.action !== 'down' ? sim.fleeing(stickman, live.body.getPosition().x) : null;
    if (flight) return this.because('runs from a grenade', { ...NO_INPUT, [flight > 0 ? 'right' : 'left']: true, run: !stickman.running && tap });
    if (stickman.health < HURT && stickman.painkillers > 0 && stickman.relief === 0 && tap) return this.because('takes a painkiller', { ...NO_INPUT, painkiller: true });
    if (stickman.rung) return this.because('climbs', { ...NO_INPUT, [this.rises ? 'up' : 'down']: true });
    if (this.cooked > 0) return this.because('cooks a grenade', this.lob(sim, x, stickman.ragdoll.floor().height) ?? NO_INPUT);
    this.rises = false;
    // down through a hole, or off an edge above the way on, up over anything else
    const drops = this.way && (this.way.kind === 'hole' || this.way.y < y - 1);
    // nor back up where he has just come from
    const { edge } = stickman, left = edge && Math.abs(edge.y - this.from.y) < 0.3 && (this.from.x - edge.x) * edge.side > 0;
    if (stickman.action === 'hang') return this.because('hangs', { ...NO_INPUT, [drops || left ? 'down' : 'up']: tap });
    const plunge = this.plunge(sim, x, y);
    if (plunge) return this.because('comes down on them', plunge);
    // whoever is on his way up the edge he is coming down from is nobody to swing at on the way past
    const passed = (figure: Stickman): boolean => stickman.action === 'air' && figure.clinging && figure.ragdoll.centre().y < y;
    const foes = sim.crew.filter(({ figure, asleep }) => !asleep && !figure.dead && !passed(figure) && Math.abs(figure.ragdoll.centre().y - y) < 1.4).map(({ figure }) => figure).sort((a, b) => this.off(a, x) - this.off(b, x));
    // a gun near enough to rush before whoever is nearest
    const standing = foes.filter(({ action }) => action !== 'down'), seen = standing.filter(one => sim.sees(stickman, one));
    // a gun fires through the hole where the glass was, and nothing else gets past a barricade
    const within = seen.filter(one => isGun(stickman.holding?.kind) || !this.barricaded(sim, one));
    const gunman = !isGun(stickman.holding?.kind) && within.find(one => isGun(one.holding?.kind) && this.off(one, x) < GUNMAN);
    // through nobody on his way there
    const between = gunman && within.find(one => one !== gunman && this.off(one, x) < REACH && (one.ragdoll.centre().x - x) * (gunman.ragdoll.centre().x - x) > 0);
    const foe = between || gunman || within[0], gap = foe ? this.off(foe, x) : Infinity;
    // under the shot of whoever aims at him from out of reach, unless he can get there first
    const aimed = seen.find(one => one.sights && isGun(one.holding?.kind) && this.off(one, x) > DASHING.far && one.ragdoll.facing * (x - one.ragdoll.centre().x) > 0);
    if (aimed && stickman.grounded && !stickman.attack && !isGun(stickman.holding?.kind)) return this.because('ducks a shot', { ...NO_INPUT, down: true });
    if (stickman.action === 'down') return this.because('gets up', foe && gap < 1.5 ? { ...towards(foe.ragdoll.centre().x), heavyKick: tap } : { ...NO_INPUT, up: tap });
    // with a wall at his back there is nowhere further to run, and only worse places to go
    if (live && stickman.grounded && gap > FLEES.corner) return this.because('takes cover from a grenade', { ...NO_INPUT, down: true });
    const floor = stickman.ragdoll.stands(), onwards = (at: number): Input => {
      const side = at > x ? 1 : -1;
      return { ...towards(at), up: this.climbs(sim, side, x, floor), ...this.through(sim, side, x, floor, tap) };
    };
    const lob = this.lob(sim, x, floor);
    if (lob) return this.because('clears the room behind the door', lob);
    if (foe && gap < (isGun(stickman.holding?.kind) ? RANGE : NEAR)) return this.because('fights', this.fight(stickman, foe, gap, onwards, standing.filter(one => this.off(one, x) < TRICKS.alone).length === 1));
    const fallen = foes.find(one => one.action === 'down' && !this.barricaded(sim, one));
    if (fallen && this.off(fallen, x) < 2) return this.because('stomps', this.off(fallen, x) > 0.5 ? onwards(fallen.ragdoll.centre().x) : { ...NO_INPUT, heavyKick: tap });
    if (stickman.mending) return NO_INPUT;
    const kit = stickman.health < HURT && sim.kits.filter(one => this.fancies(one)).filter(({ left, at, floor: under }) => left > 0 && Math.abs(under - floor) < 0.3 && Math.abs(at.x - x) < WORTH_IT && walks(x, at.x, floor + 1, under, sim)).sort((a, b) => Math.abs(a.at.x - x) - Math.abs(b.at.x - x))[0];
    if (kit) this.errands.set(kit, (this.errands.get(kit) ?? 0) + 1);
    if (kit) return this.because('goes for a kit', Math.abs(kit.at.x - x) > 0.4 ? this.go(sim, kit.at.x, x, floor, tap) : { ...NO_INPUT, interact: tap });
    const cabinet = stickman.painkillers < PAINKILLERS.most && sim.decor.filter(one => one.pills > 0 && this.fancies(one) && Math.abs(one.floor - floor) < 0.3 && Math.abs(one.x - x) < TEMPTING)[0];
    if (cabinet) this.errands.set(cabinet, (this.errands.get(cabinet) ?? 0) + 1);
    if (cabinet) return this.because('goes for pills', Math.abs(cabinet.x - x) > 0.3 ? this.go(sim, cabinet.x, x, floor, tap) : { ...NO_INPUT, interact: tap });
    if (stickman.stooping) return this.because('stoops', { ...NO_INPUT, down: true });
    const better = (item: Item): boolean => !stickman.holding || (item.kind === this.favourite && stickman.holding.kind !== this.favourite);
    const weapon = sim.loot.filter(item => better(item) && this.fancies(item) && !item.held && !item.spent && Math.abs(item.position().x - x) < TEMPTING && Math.abs(item.position().y - floor) < 0.4)[0];
    if (weapon) this.errands.set(weapon, (this.errands.get(weapon) ?? 0) + 1);
    if (weapon) return this.because('goes for a weapon', Math.abs(weapon.position().x - x) > 0.35 ? this.go(sim, weapon.position().x, x, floor, tap) : { ...NO_INPUT, down: true, interact: tap });
    this.why = 'waits';
    return sim.level ? this.onwards(sim, x, floor, tap) : NO_INPUT;
  }

  // the pin out, two seconds for whoever is in there, and through the glass
  private lob({ stickman, doors, crew }: Simulation, x: number, floor: number): Input | null {
    const side = stickman.ragdoll.facing;
    if (this.cooked > 0) {
      if (++this.cooked < THROUGH_DOOR.cooks && stickman.cooking !== null) return { ...NO_INPUT, grenade: true };
      this.cooked = 0;
      return NO_INPUT;
    }
    if (stickman.grenades === 0 || !stickman.grounded || stickman.attack || stickman.holding?.spent) return null;
    const door = doors.find(one => !one.open && one.glazed && !one.shattered && !this.cleared.has(one) && Math.abs(one.y - floor) < 0.3
      && side * (one.x - x) > THROUGH_DOOR.least && side * (one.x - x) < THROUGH_DOOR.most);
    const inside = door && crew.some(({ figure }) => !figure.dead && Math.abs(figure.ragdoll.floor().height - floor) < 1 && side * (figure.ragdoll.centre().x - door.x) > 0 && side * (figure.ragdoll.centre().x - door.x) < THROUGH_DOOR.beyond);
    if (!door || !inside) return null;
    this.cleared.add(door);
    this.cooked = 1;
    return { ...NO_INPUT, grenade: true };
  }

  private because(why: string, input: Input): Input {
    this.why = why;
    return input;
  }

  // somebody has stopped following him with it
  private warned(sim: Simulation): boolean {
    let warned = false;
    for (const { figure } of sim.crew) {
      const before = this.lasers.get(figure), steady = sim.laser(figure) && before?.sights === figure.sights ? before.steady + 1 : 0;
      this.lasers.set(figure, { sights: figure.sights, steady });
      warned ||= steady > WARNED;
    }
    return warned;
  }

  private fancies(thing: object): boolean {
    return (this.errands.get(thing) ?? 0) < PATIENCE;
  }

  private off({ ragdoll }: Stickman, x: number): number {
    return Math.abs(ragdoll.centre().x - x);
  }

  // the moment he is in reach, at a run through the air or along the floor at whoever has no gun, and at a walk the last bit
  private fight({ ragdoll, holding, attack, running, action }: Stickman, foe: Stickman, gap: number, towards: (at: number) => Input, alone: boolean): Input {
    const at = foe.ragdoll.centre().x, faces = Math.sign(at - ragdoll.centre().x) === ragdoll.facing, armed = isGun(holding?.kind) && !holding!.spent;
    const ready = this.steps - this.struck >= PRESSING, press = (key: Control): Partial<Input> => {
      this.struck = this.steps;
      return { [key]: true };
    };
    if (!faces) return attack ? NO_INPUT : towards(at);
    if (armed) return ready ? { ...NO_INPUT, ...press('lightPunch') } : NO_INPUT;
    // over him now and then, and the rest of the time a kick
    if (action === 'air') return gap < DASHING.near + 0.4 && ready ? { ...towards(at), up: false, heavyKick: false, ...press(holding ? 'lightPunch' : alone && this.blows++ % TRICKS.every === 0 ? 'interact' : 'heavyKick') } : { ...towards(at), up: false, heavyKick: false };
    const fast = running && Math.abs(ragdoll.velocity().x) > DASHING.speed;
    if (fast && !attack && !isGun(foe.holding?.kind) && gap > DASHING.near && gap < DASHING.far) return { ...towards(at), heavyKick: false, ...press(this.dashes++ % 2 === 0 ? 'down' : 'up') };
    if (gap > REACH) return { ...towards(at), run: ready && !running && gap > DASHING.far + 1 && Boolean(press('run').run) };
    if (!ready) return NO_INPUT;
    const blow = this.blows++, trick = alone && blow % TRICKS.every === TRICKS.every - 1 && !holding, round = Math.floor(blow / TRICKS.every);
    // a throw, or one from the crouch
    if (trick && round % 2 === 0) return { ...NO_INPUT, ...press('interact') };
    if (trick) return { ...NO_INPUT, down: true, ...press(TRICKS.crouched[Math.floor(round / 2) % TRICKS.crouched.length]!) };
    return { ...NO_INPUT, ...press(BLOWS[blow % BLOWS.length]!) };
  }

  // off something high onto them, knee or fist first, at whoever is down on the floor and not on his way up after him
  private plunge({ stickman, crew }: Simulation, x: number, y: number): Input | null {
    if (stickman.action !== 'air' || stickman.ragdoll.velocity().y > 0 || this.stood - stickman.ragdoll.floor().height < PLUNGE.drop) return null;
    const below = crew.some(({ figure, asleep }) => !asleep && !figure.dead && !figure.clinging && figure.grounded && figure.ragdoll.centre().y < y - 1 && Math.abs(figure.ragdoll.centre().x - x) < PLUNGE.aside);
    if (!below || this.plunged === this.stood) return null;
    this.plunged = this.stood;
    return { ...NO_INPUT, [PLUNGES[this.blows++ % PLUNGES.length]!]: true };
  }

  private arrive({ stickman }: Simulation, y: number): void {
    if (!this.way || y > this.way.low + 1.3 || !stickman.grounded || stickman.rung) return;
    this.used.push(this.way);
    this.way = null;
  }

  // to the next way down, or to the right as long as there is none
  private onwards(sim: Simulation, x: number, floor: number, tap: boolean): Input {
    const level = sim.level!, inside = level.downhill(x, floor);
    // on something that stands on a floor of the level, he gets down off it to the way on from there
    const under = inside && !sim.level!.platforms.some(({ from, to, y }) => x >= from && x <= to && Math.abs(y - floor) < 0.05) ? sim.floorAt(x, floor - 0.1) : floor;
    const ground = floor - under > 0.3 && floor - under < 3 ? under : floor;
    // on another floor by now, and not because he is on his way down the stairs, or in the air above it
    if (this.way && sim.stickman.grounded && (ground - this.way.y > 1.2 || (this.way.y - ground > 1.2 && this.way.kind !== 'stairs'))) this.way = null;
    if (!this.way && inside) this.way = level.ways.filter(({ x: at, y }) => at > inside.from && at < inside.to && Math.abs(y - ground) < 0.3).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null;
    const elevator = inside && !this.way && sim.elevators.find(({ lift }) => lift.main && Math.abs(lift.low - floor) < 0.3);
    if (elevator) return this.because('takes the elevator', this.rides(sim, elevator, x, floor, tap));
    // out of a cellar, or up to where the way goes on
    // lost for as long again, he tries the way on once more
    this.lingers = x > this.furthest + 0.5 || this.lingers > LOST * 2 ? 0 : this.lingers + 1;
    this.furthest = Math.max(this.furthest, this.lingers === 0 ? x : -Infinity);
    const barred = !inside && sim.doors.find(({ barred: shut, x: at, y }) => shut && at > x && at - x < DETOUR && floor > y - 0.3);
    if (barred && level.pathAt(x + 0.1) >= barred.y - 0.3) {
      const perch = this.leaps(sim, barred.y, x, floor, tap);
      if (perch) return this.because('leaps for a window', perch);
    }
    const path = level.pathAt(x), lost = this.lingers > LOST, up = !inside && (lost || path - floor > 1.5) && level.ladders.filter(({ x: at, from, to }) => Math.abs(from - floor) < 0.3 && (lost ? Math.abs(at - x) < DETOUR * 2 : to <= path + 0.3)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (up) {
      this.rises = Math.abs(up.x - x) < 0.15;
      this.why = `goes up the ladder at ${up.x.toFixed(1)}`;
      return this.rises ? { ...NO_INPUT, interact: tap } : this.go(sim, up.x, x, floor, tap);
    }
    // lost, he looks round up there before he comes back down
    const down = !inside && !lost && floor - path > 1.5 && level.ladders.filter(({ to, from }) => Math.abs(to - floor) < 0.3 && from >= path - 0.3).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (down && Math.abs(down.x - x) < 6) return this.because('goes down a ladder', Math.abs(down.x - x) < 0.15 ? { ...NO_INPUT, interact: tap } : this.go(sim, down.x, x, floor, tap));
    const climbs = this.way?.kind === 'ladder' || this.way?.kind === 'shaft';
    if (climbs && Math.abs(this.way!.x - x) < 0.15) return this.because('takes the way down', { ...NO_INPUT, interact: tap });
    this.why = this.way ? `goes for the ${this.way.kind} at ${this.way.x.toFixed(1)}` : 'goes on to the right';
    return this.go(sim, !this.way ? x + 5 : climbs || this.way.kind === 'hole' ? this.way.x : this.way.foot, x, floor, tap);
  }

  // behind a door barred on his own side
  private barricaded({ doors, stickman }: Simulation, foe: Stickman): boolean {
    const { x, y } = stickman.ragdoll.centre(), at = foe.ragdoll.centre().x, side = at > x ? 1 : -1;
    return doors.some(door => !door.open && door.barred === side && (door.x - x) * (door.x - at) < 0 && Math.abs(door.y - y) < 1.4);
  }

  // calls it, waits for it and steps in
  private rides(sim: Simulation, elevator: Elevator, x: number, floor: number, tap: boolean): Input {
    const { lift, state } = elevator, button = lift.x + LIFT.button.x;
    if (elevator.opensOn(lift.low) && Math.abs(lift.x - x) < LIFT.within) return { ...NO_INPUT, interact: tap };
    if (Math.abs(button - x) > LIFT.reach / 2) return this.go(sim, button, x, floor, tap);
    return { ...NO_INPUT, interact: tap && state === 'shut' };
  }

  // up to whatever is across from the window over a barricade, and through it
  private leaps(sim: Simulation, ground: number, x: number, floor: number, tap: boolean): Input | null {
    const window = sim.windows.find(({ x: at, low }) => at > x && at - x < DETOUR && low - ground > 2);
    if (!window) return null;
    if (sim.stickman.action === 'air') return { ...NO_INPUT, right: true };
    if (floor - ground > 2) return { ...NO_INPUT, right: true, run: !sim.stickman.running && tap, up: window.x - x < TAKE_OFF };
    const ladder = sim.level!.ladders.filter(({ x: at, from, to }) => at < window.x && window.x - at < DETOUR && Math.abs(from - ground) < 0.3 && to < window.low && to > window.low - 1.5).sort((a, b) => b.x - a.x)[0];
    if (!ladder) return null;
    this.rises = Math.abs(ladder.x - x) < 0.15;
    return this.rises ? { ...NO_INPUT, interact: tap } : this.go(sim, ladder.x, x, floor, tap);
  }

  // through doors, out of windows that are on the way, and over whatever is in the way
  private go(sim: Simulation, to: number, x: number, floor: number, tap: boolean): Input {
    const side = to > x ? 1 : -1;
    const window = sim.windows.find(one => !one.whole && one.low - floor > 0.4 && one.low - floor < 1.2 && side * (one.x - x) > DIVES.least && side * (one.x - x) < DIVES.most && side * (to - one.x) > 0);
    if (window && sim.stickman.grounded && sim.stickman.ragdoll.facing === side && !sim.stickman.attack) return this.because(`dives through the window at ${window.x.toFixed(1)}`, { ...NO_INPUT, [side > 0 ? 'right' : 'left']: true, up: !this.upHeld });
    // falling is getting somewhere too
    const { y } = sim.stickman.ragdoll.centre();
    this.stuck = Math.abs(x - this.last.x) > 0.3 || y < this.last.y - 0.3 ? 0 : this.stuck + 1;
    if (this.stuck === 0) this.last = { x, y };
    if (this.stuck > NOWHERE) this.why += `, getting nowhere for ${this.stuck} steps`;
    const run = tap && sim.stickman.running !== Math.abs(to - x) > RUNS;
    // up, and failing that, back the other way to get round it
    const tries = this.stuck > NOWHERE && sim.stickman.grounded ? Math.floor(this.stuck / NOWHERE) % 3 : 0, back = tries === 2;
    return { ...NO_INPUT, [side > 0 !== back ? 'right' : 'left']: true, ...this.through(sim, side, x, floor, tap), run, up: this.climbs(sim, side, x, floor) || (tries === 1 && this.stuck % 90 < 10) };
  }

  // a door or a pane right in front of him, which a kick opens
  // a kick through whatever is shut in front of him, and the boards on his side of a barred door off by hand
  private through(sim: Simulation, side: number, x: number, floor: number, tap: boolean): Partial<Input> {
    const ahead = (at: number, y: number): boolean => Math.abs(y - floor) < 1 && (at - x) * side > 0 && (at - x) * side < 0.9;
    const door = sim.doors.find(({ open, x: at, y }) => !open && ahead(at, y));
    if (door?.barred === -side) return { interact: tap };
    return { heavyKick: tap && (door !== undefined || sim.props.some(prop => prop.kind === 'pane' && ahead(prop.body.getPosition().x, prop.body.getPosition().y - prop.size / 2))) };
  }

  // up whatever stands in the way before he walks into it, further ahead the faster he goes
  private climbs(sim: Simulation, side: number, x: number, floor: number): boolean {
    const ahead = OBSTACLE.ahead + Math.abs(sim.stickman.ragdoll.velocity().x) * OBSTACLE.early;
    const at = (off: number): number => sim.floorAt(x + side * off, floor + OBSTACLE.sight, true) - floor;
    // all at once, which stairs never are
    const rise = at(ahead), wall = rise - at(ahead - OBSTACLE.sheer) > OBSTACLE.high;
    return wall && rise < OBSTACLE.sight && !this.upHeld && sim.stickman.grounded;
  }
}
