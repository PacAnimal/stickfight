import { type Elevator, LIFT } from './elevator.ts';
import { isGun, type Item, type ItemKind } from './items.ts';
import type { Way } from './level.ts';
import { PAINKILLERS } from './painkillers.ts';
import type { Simulation } from './simulation.ts';
import { NO_INPUT, type Input, type Stickman } from './stickman.ts';

// how near somebody has to be to be hit, to be shot, and to be worth stopping for
const REACH = 0.95, RANGE = 7, NEAR = 5;
// how hurt he is before he looks for a health kit, and how far he goes for it
const HURT = 60, WORTH_IT = 9;
const TEMPTING = 3;
// steps a laser holds still before he knows what comes next
const WARNED = 12;
// how near a grenade makes him run
const FLEES = 3;
const BLOWS = ['lightPunch', 'lightPunch', 'heavyPunch', 'lightKick', 'heavyKick', 'heavyPunch'] as const;
// steps between presses. a person is not faster than this either
const PRESSING = 22;
const NOWHERE = 90;
// steps he spends on fetching something before he forgets about it
const PATIENCE = 500;
// steps without getting any further before he tries a ladder
const LOST = 1500;
// how far off he sees that a door is no use, and from where he jumps
const DETOUR = 13, TAKE_OFF = 2.75;
// steps before he has read that he can come back
const READS = 60;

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
  private way: Way | null = null;
  private dead = false;
  private waited = 0;
  private mending = false;
  private last = 0;
  private rises = false;
  private stuck = 0;
  private furthest = -Infinity;
  private lingers = 0;
  private readonly lasers = new Map<Stickman, { sights: object | null; steady: number }>();
  private readonly errands = new Map<object, number>();

  press(sim: Simulation): Input {
    const { stickman } = sim, tap = this.steps++ % PRESSING === 0;
    if (stickman.dead && !this.dead) this.deaths++;
    this.waited = sim.departed ? this.waited + 1 : 0;
    if (this.waited > READS) sim.resurrect();
    if (stickman.mending && !this.mending) this.kits++;
    this.dead = stickman.dead;
    this.mending = stickman.mending;
    if (this.dead || stickman.riding) return NO_INPUT;
    const { x, y } = stickman.ragdoll.centre(), towards = (at: number): Input => ({ ...NO_INPUT, [at > x ? 'right' : 'left']: true });
    this.arrive(sim, y);
    if (this.warned(sim) && !stickman.rung) return this.because('ducks a laser', { ...NO_INPUT, down: true });
    const live = sim.grenades.find(({ live: ticks, by, body }) => ticks && !by && Math.abs(body.getPosition().x - x) < FLEES && Math.abs(body.getPosition().y - y) < 1.6);
    if (live && !stickman.rung && stickman.action !== 'down') return this.because('runs from a grenade', { ...NO_INPUT, [live.body.getPosition().x > x ? 'left' : 'right']: true, run: !stickman.running && tap });
    if (stickman.health < HURT && stickman.painkillers > 0 && stickman.relief === 0 && tap) return this.because('takes a painkiller', { ...NO_INPUT, painkiller: true });
    if (stickman.rung) return this.because('climbs', { ...NO_INPUT, [this.rises ? 'up' : 'down']: true });
    this.rises = false;
    // down through a hole, up over anything else
    if (stickman.action === 'hang') return this.because('hangs', { ...NO_INPUT, [this.way?.kind === 'hole' ? 'down' : 'up']: tap });
    const foes = sim.crew.filter(({ figure, asleep }) => !asleep && !figure.dead && Math.abs(figure.ragdoll.centre().y - y) < 1.4).map(({ figure }) => figure).sort((a, b) => this.off(a, x) - this.off(b, x));
    const standing = foes.filter(({ action }) => action !== 'down'), foe = standing.find(one => sim.sees(stickman, one)), gap = foe ? this.off(foe, x) : Infinity;
    if (stickman.action === 'down') return this.because('gets up', foe && gap < 1.5 ? { ...towards(foe.ragdoll.centre().x), heavyKick: tap } : { ...NO_INPUT, up: tap });
    if (foe && gap < (isGun(stickman.holding?.kind) ? RANGE : NEAR)) return this.because('fights', this.fight(stickman, foe, gap, tap, towards));
    const fallen = foes.find(({ action }) => action === 'down');
    if (fallen && this.off(fallen, x) < 2) return this.because('stomps', this.off(fallen, x) > 0.5 ? towards(fallen.ragdoll.centre().x) : { ...NO_INPUT, heavyKick: tap });
    if (stickman.mending) return NO_INPUT;
    const floor = stickman.ragdoll.floor().height;
    const kit = stickman.health < HURT && sim.kits.filter(one => this.fancies(one)).filter(({ left, at, floor: under }) => left > 0 && Math.abs(under - floor) < 0.3 && Math.abs(at.x - x) < WORTH_IT).sort((a, b) => Math.abs(a.at.x - x) - Math.abs(b.at.x - x))[0];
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

  private fight({ ragdoll, holding, attack }: Stickman, foe: Stickman, gap: number, tap: boolean, towards: (at: number) => Input): Input {
    const at = foe.ragdoll.centre().x, faces = Math.sign(at - ragdoll.centre().x) === ragdoll.facing, armed = isGun(holding?.kind) && !holding!.spent;
    if (!faces) return attack ? NO_INPUT : towards(at);
    if (armed) return { ...NO_INPUT, lightPunch: tap };
    if (gap > REACH) return towards(at);
    return { ...NO_INPUT, ...(tap && { [BLOWS[this.blows++ % BLOWS.length]!]: true }) };
  }

  private arrive({ stickman }: Simulation, y: number): void {
    if (!this.way || y > this.way.low + 1.3 || !stickman.grounded || stickman.rung) return;
    this.used.push(this.way);
    this.way = null;
  }

  // to the next way down, or to the right as long as there is none
  private onwards(sim: Simulation, x: number, floor: number, tap: boolean): Input {
    const level = sim.level!, inside = level.downhill(x, floor);
    // on another floor by now, and not because he is on his way down the stairs, or in the air above it
    if (this.way && sim.stickman.grounded && (floor - this.way.y > 1.2 || (this.way.y - floor > 1.2 && this.way.kind !== 'stairs'))) this.way = null;
    if (!this.way && inside) this.way = level.ways.filter(({ x: at, y }) => at > inside.from && at < inside.to && Math.abs(y - floor) < 0.3).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null;
    const elevator = inside && !this.way && sim.elevators.find(({ lift }) => lift.main && Math.abs(lift.low - floor) < 0.3);
    if (elevator) return this.because('takes the elevator', this.rides(sim, elevator, x, floor, tap));
    // out of a cellar, or up to where the way goes on
    this.lingers = x > this.furthest + 0.5 ? 0 : this.lingers + 1;
    this.furthest = Math.max(this.furthest, this.lingers === 0 ? x : -Infinity);
    const barred = !inside && sim.doors.find(({ barred: shut, x: at, y }) => shut && at > x && at - x < DETOUR && floor > y - 0.3);
    if (barred && level.pathAt(x + 0.1) >= barred.y - 0.3) {
      const perch = this.leaps(sim, barred.y, x, floor, tap);
      if (perch) return this.because('leaps for a window', perch);
    }
    const path = level.pathAt(x), lost = this.lingers > LOST, up = !inside && (lost || path - floor > 1.5) && level.ladders.filter(({ from, to }) => Math.abs(from - floor) < 0.3 && (lost || to <= path + 0.3)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (up) {
      this.rises = Math.abs(up.x - x) < 0.15;
      this.why = `goes up the ladder at ${up.x.toFixed(1)}`;
      return this.rises ? { ...NO_INPUT, interact: tap } : this.go(sim, up.x, x, floor, tap);
    }
    const down = !inside && floor - path > 1.5 && level.ladders.filter(({ to, from }) => Math.abs(to - floor) < 0.3 && from >= path - 0.3).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (down && Math.abs(down.x - x) < 6) return this.because('goes down a ladder', Math.abs(down.x - x) < 0.15 ? { ...NO_INPUT, interact: tap } : this.go(sim, down.x, x, floor, tap));
    const climbs = this.way?.kind === 'ladder' || this.way?.kind === 'shaft';
    if (climbs && Math.abs(this.way!.x - x) < 0.15) return this.because('takes the way down', { ...NO_INPUT, interact: tap });
    this.why = this.way ? `goes for the ${this.way.kind} at ${this.way.x.toFixed(1)}` : 'goes on to the right';
    return this.go(sim, !this.way ? x + 5 : climbs || this.way.kind === 'hole' ? this.way.x : this.way.foot, x, floor, tap);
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

  // through doors, and over whatever is in the way
  private go(sim: Simulation, to: number, x: number, floor: number, tap: boolean): Input {
    const side = to > x ? 1 : -1, ahead = (at: number, y: number): boolean => Math.abs(y - floor) < 1 && (at - x) * side > 0 && (at - x) * side < 0.9;
    const door = sim.doors.some(({ open, x: at, y }) => !open && ahead(at, y)) || sim.props.some(prop => prop.kind === 'pane' && ahead(prop.body.getPosition().x, prop.body.getPosition().y - prop.size / 2));
    this.stuck = Math.abs(x - this.last) > 0.3 ? 0 : this.stuck + 1;
    if (this.stuck === 0) this.last = x;
    if (this.stuck > NOWHERE) this.why += `, getting nowhere for ${this.stuck} steps`;
    return { ...NO_INPUT, [side > 0 ? 'right' : 'left']: true, heavyKick: door && tap, up: this.stuck > NOWHERE && this.stuck % 90 < 10 };
  }
}
