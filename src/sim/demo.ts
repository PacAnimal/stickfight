import { COMBOS } from './combos.ts';
import { isGun, type ItemKind } from './items.ts';
import { STOREY, type Backdrop } from './level.ts';
import type { Point } from './ragdoll.ts';
import { NECK_HEIGHT, Simulation, STEP, type Entrance } from './simulation.ts';
import { NO_INPUT, type Input, type Stickman } from './stickman.ts';
import { press } from './stunts.ts';

type Move = 'combo' | 'throw' | 'heavy' | 'sweep' | 'fly' | 'slide' | 'shoot' | 'dive' | 'plunge' | 'grenade';

export interface Scene {
  name: string;
  // tried out by tools/audition.ts, which says which ones are worth watching
  seeds: number[];
  seconds: number;
  backdrop: Backdrop;
  armed?: ItemKind;
  grenades?: number;
  // it begins this far into it, seconds, if it takes a while to get going
  skips?: number;
  // y is the floor they are on, after is when they turn up
  crew: (Omit<Entrance, 'y'> & { y?: number; after?: number })[];
  // what he does with whoever is there, the more often the more of it there is
  moves: Partial<Record<Move, number>>;
  // how much of the world is in the picture, and how much of that is below the floor he starts on, metres
  view: { height: number; below: number };
}

const crowd = (xs: number[], more: Partial<Scene['crew'][number]> = {}): Scene['crew'] => xs.map(x => ({ health: 45, runs: true, ...more, x }));
const house = (from: number, to: number, storeys: number, themes: Backdrop['themes'], start: Point): Backdrop => ({ from, to, storeys, themes, start, street: 40 });
const ON_THE_STREET = { height: 6.4, below: 1.2 }, UPSTAIRS = { height: 10, below: 3.6 }, ROOFTOP = { height: 9.4, below: 3.5 }, CLOSE = { height: 5.6, below: 1.05 };

export const SCENES: Scene[] = [
  { name: 'out of the window', seeds: [47, 57, 18, 25, 6], seconds: 11, backdrop: house(5, 15, 2, ['office', 'lounge'], { x: 10, y: STOREY }), crew: crowd([12.2, 13.4, 7.5, 6.5], { y: STOREY, health: 30 }), moves: { throw: 3, heavy: 3, combo: 2, fly: 3 }, view: UPSTAIRS },
  { name: 'both hands full', seeds: [27, 57, 12, 65, 62], seconds: 11, backdrop: house(9, 22, 1, ['lounge', 'kitchen'], { x: 15, y: 0 }), crew: [...crowd([12.5, 18]), ...crowd([11, 20], { health: 60 })], moves: { combo: 6, throw: 1, fly: 2, sweep: 2, slide: 1 }, view: ON_THE_STREET },
  { name: 'pistol', seeds: [55, 15, 58, 29, 48], seconds: 10, backdrop: house(8, 26, 1, ['office'], { x: 14, y: 0 }), armed: 'gun', crew: [...crowd([18, 20.5, 11]), ...crowd([22, 9.5], { after: 2 })], moves: { shoot: 3, dive: 4 }, view: ON_THE_STREET },
  { name: 'blade on the roof', seeds: [16, 67, 7, 31, 29], seconds: 11, backdrop: house(5, 16, 1, ['factory'], { x: 9, y: STOREY }), armed: 'sword', crew: crowd([12, 14, 6.2], { y: STOREY, health: 35 }), moves: { combo: 3, heavy: 5, slide: 1 }, view: ROOFTOP },
  { name: 'shotgun', seeds: [66, 68, 43, 10, 56], seconds: 9, backdrop: house(8, 21, 1, ['laboratory', 'servers'], { x: 10.5, y: 0 }), armed: 'shotgun', crew: [...crowd([14, 16.5, 18, 19.5]), ...crowd([25, 26.5], { after: 2 })], moves: { shoot: 5, dive: 1 }, view: ON_THE_STREET },
  { name: 'from above', seeds: [24, 2, 38, 40, 22], seconds: 10, backdrop: house(5, 14, 1, ['lounge'], { x: 11.5, y: STOREY }), crew: crowd([16, 17, 18, 19]), moves: { plunge: 1, combo: 3, fly: 2, heavy: 2 }, view: ROOFTOP },
  { name: 'full auto', seeds: [56, 51, 17, 59, 62], seconds: 10, backdrop: house(8, 26, 1, ['servers', 'factory'], { x: 11, y: 0 }), armed: 'assault', crew: [...crowd([16, 18, 20, 22]), ...crowd([23.5, 25], { after: 2 })], moves: { shoot: 5, dive: 2 }, view: ON_THE_STREET },
  { name: 'grenade', seeds: [47, 27, 52, 61, 70], seconds: 11, backdrop: house(19.5, 30, 2, ['kitchen', 'library'], { x: 10, y: 0 }), grenades: 2, skips: 1.8, crew: [...crowd([18, 18.8, 19.4, 20.2], { health: 60 }), ...crowd([3, 24], { after: 3.4 })], moves: { grenade: 1, fly: 3, combo: 3, heavy: 2, throw: 1 }, view: ON_THE_STREET },
  { name: 'home run', seeds: [24, 33, 54, 19, 4], seconds: 10, backdrop: house(5, 15, 2, ['lounge', 'office'], { x: 10, y: STOREY }), armed: 'bat', crew: crowd([12.5, 13.6, 7.5, 6.3], { y: STOREY, health: 30 }), moves: { heavy: 4, combo: 2 }, view: UPSTAIRS },
  { name: 'steel', seeds: [66, 64, 26, 17, 52], seconds: 11, backdrop: house(8, 23, 1, ['library', 'lounge'], { x: 14, y: 0 }), armed: 'sword', crew: [...crowd([17, 11], { armed: 'sword' }), ...crowd([19, 9.5])], moves: { combo: 3, heavy: 4, slide: 2 }, view: ON_THE_STREET },
  { name: 'bullet time', seeds: [34, 18, 69, 11, 63], seconds: 9, backdrop: house(8, 28, 1, ['office', 'lounge'], { x: 10, y: 0 }), armed: 'gun', crew: [...crowd([17.5, 19]), ...crowd([23, 25], { after: 1.5 })], moves: { dive: 6, shoot: 1 }, view: CLOSE },
  { name: 'boomstick ballet', seeds: [48, 22, 3, 23, 33], seconds: 9, backdrop: house(8, 28, 1, ['library', 'kitchen'], { x: 10, y: 0 }), armed: 'shotgun', crew: [...crowd([17, 18.5]), ...crowd([22, 24], { after: 1.5 }), ...crowd([25.5, 27], { after: 3 })], moves: { dive: 6, shoot: 1 }, view: CLOSE },
  { name: 'surrounded', seeds: [20, 43, 65, 67, 22], seconds: 9, backdrop: house(7, 25, 1, ['servers', 'laboratory'], { x: 16, y: 0 }), armed: 'gun', crew: [...crowd([18.6, 13.4]), ...crowd([20, 12, 21.5, 10.5])], moves: { shoot: 6 }, view: ON_THE_STREET },
  { name: 'off the roof', seeds: [4, 37, 39, 54, 40], seconds: 11, backdrop: house(5, 15, 1, ['kitchen', 'office'], { x: 10, y: STOREY }), crew: crowd([12.4, 13.6, 7.6, 6.4], { y: STOREY, health: 30 }), moves: { throw: 4, heavy: 3, fly: 4 }, view: ROOFTOP },
  { name: 'one against six', seeds: [30, 5, 38, 29, 47], seconds: 12, backdrop: house(26, 34, 1, ['office'], { x: 15, y: 0 }), crew: [...crowd([17.5, 12.5]), ...crowd([19, 11, 20.5, 9.5], { after: 1 })], moves: { combo: 6, throw: 2, fly: 2, sweep: 2, heavy: 2 }, view: ON_THE_STREET },
  { name: 'fire safety', seeds: [23, 56, 15, 6, 49], seconds: 10, backdrop: house(8, 23, 1, ['kitchen', 'laboratory'], { x: 14, y: 0 }), armed: 'extinguisher', crew: crowd([16.5, 11.5, 18, 10]), moves: { combo: 3, heavy: 2 }, view: ON_THE_STREET },
  { name: 'all in a row', seeds: [57, 33, 25, 1, 51], seconds: 9, backdrop: house(8, 28, 1, ['carpark', 'works'], { x: 10, y: 0 }), armed: 'sniper', crew: [...crowd([16.5, 17.5, 18.5, 20, 21]), ...crowd([25, 26, 27], { after: 2 })], moves: { shoot: 4 }, view: ON_THE_STREET },
  { name: 'down the corridor', seeds: [17, 1, 48, 62, 55], seconds: 10, backdrop: house(8, 28, 1, ['barracks', 'office'], { x: 10, y: 0 }), armed: 'rifle', crew: [...crowd([16, 18, 20]), ...crowd([23, 25], { after: 1.5 })], moves: { shoot: 5, dive: 3 }, view: ON_THE_STREET },
  { name: 'death from above', seeds: [25, 59, 49, 7, 12], seconds: 10, backdrop: house(5, 14, 1, ['factory'], { x: 11.5, y: STOREY }), armed: 'sword', crew: [...crowd([16, 17, 18, 19]), ...crowd([22, 23.5], { after: 1.5 })], moves: { plunge: 1, combo: 2, heavy: 4, slide: 1 }, view: ROOFTOP },
  { name: 'batting practice', seeds: [26, 30, 2, 42, 70], seconds: 11, backdrop: house(8, 24, 1, ['lounge', 'washroom'], { x: 14, y: 0 }), armed: 'bat', crew: [...crowd([16.5, 11.5]), ...crowd([18.5, 9.5], { after: 1 })], moves: { heavy: 5, combo: 2 }, view: ON_THE_STREET },
  { name: 'flying lessons', seeds: [52, 20, 54, 15, 39], seconds: 11, backdrop: house(5, 17, 2, ['laboratory', 'kitchen'], { x: 11, y: STOREY }), crew: crowd([14.2, 15.4, 7.5, 6.5], { y: STOREY, health: 25 }), moves: { fly: 6, throw: 3, slide: 2, heavy: 2 }, view: UPSTAIRS },
  { name: 'knife to a gunfight', seeds: [34, 64, 63, 59, 14], seconds: 11, backdrop: house(8, 26, 1, ['office', 'servers'], { x: 12, y: 0 }), armed: 'sword', crew: [...crowd([17], { armed: 'gun' }), ...crowd([15, 19, 20.5])], moves: { combo: 2, heavy: 4, slide: 5 }, view: ON_THE_STREET },
  { name: 'fire in the hole', seeds: [41, 59, 19, 10, 34], seconds: 11, backdrop: house(5, 14, 1, ['lounge'], { x: 13.4, y: STOREY }), grenades: 1, skips: 1.6, crew: [...crowd([18, 19, 20], { health: 60, runs: false }), ...crowd([23, 24, 25], { after: 2.4 })], moves: { grenade: 1, plunge: 1, combo: 3, fly: 2, heavy: 3 }, view: ROOFTOP },
];

const REACH: { fist: number; blade: number } = { fist: 1, blade: 1.4 };
const FLYING = { nearest: 1.7, farthest: 2.6, speed: 2.5 };
const SLIDING = { nearest: 2.4, farthest: 5, from: 1.7, speed: 3.2 };
const DIVING = { nearest: 3.5, farthest: 8, pace: 0.16 };
const GUN_RANGE = 9;
const BURST_SECONDS = 0.7;
// he never gets below this, he is the hero after all
const HERO_HEALTH = 70;
// what is left of the scene when the last one is down
const CURTAIN_SECONDS = 1.3;
const SLOW = { pace: 0.3, seconds: 0.3 };

// Plays one scene by itself after another, for the title. It only holds keys, so what comes of it is up to the physics.
export class Demo {
  readonly sim: Simulation;
  readonly scene: Scene;
  // time runs slower than usual below 1
  pace = 1;
  private readonly waiting: Scene['crew'];
  private plan: Generator<Input, void, void> | null = null;
  private slow = 0;
  private over = 0;
  private thrown = false;
  private plunged = false;
  private beat = 0;
  private dice: number;

  constructor(scene: Scene, seed: number) {
    this.scene = scene;
    this.dice = seed * 48271 % 2147483647;
    this.sim = new Simulation({ level: true, seed, backdrop: scene.backdrop });
    const { stickman, items } = this.sim;
    if (scene.armed) {
      for (const item of items) if (!item.held) item.body.setActive(false);
      stickman.take(this.sim.lay(scene.armed, stickman.ragdoll.centre().x, scene.backdrop.start.y));
    }
    stickman.grenades = scene.grenades ?? 0;
    stickman.flair = true;
    this.waiting = [...scene.crew];
    while (this.sim.time < (scene.skips ?? 0)) this.step();
  }

  get done(): boolean {
    return this.sim.time > this.scene.seconds || this.over > CURTAIN_SECONDS;
  }

  step(): void {
    const { sim } = this, hero = sim.stickman;
    for (const who of this.waiting.filter(({ after = 0 }) => after <= sim.time)) {
      const { after: _, y = 0, ...entrance } = who;
      this.waiting.splice(this.waiting.indexOf(who), 1);
      sim.sendIn({ caution: 1.5, ...entrance, y: y + NECK_HEIGHT });
    }
    hero.health = Math.max(hero.health, HERO_HEALTH);
    sim.step(this.direct());
    // a fuse box may go, but the audience has to see
    for (const room of sim.level?.interiors ?? []) room.dark = false;
    this.slow = sim.events.some(({ kind }) => kind === 'plummet' || kind === 'explosion' || kind === 'slam') ? SLOW.seconds : Math.max(0, this.slow - STEP);
    this.pace = hero.slowed ? DIVING.pace : this.slow > 0 ? SLOW.pace : 1;
    if (this.waiting.length === 0 && this.standing().length === 0) this.over += STEP;
  }

  private roll(): number {
    this.dice = this.dice * 48271 % 2147483647;
    return this.dice / 2147483647;
  }

  private oneOf<T>(choices: readonly T[]): T {
    return choices[Math.floor(this.roll() * choices.length)]!;
  }

  private standing(): Stickman[] {
    return this.sim.crew.map(({ figure }) => figure).filter(({ dead }) => !dead);
  }

  private gap({ ragdoll }: Stickman): number {
    return ragdoll.centre().x - this.sim.stickman.ragdoll.centre().x;
  }

  private level({ ragdoll }: Stickman): boolean {
    return Math.abs(ragdoll.centre().y - this.sim.stickman.ragdoll.centre().y) < 1.4;
  }

  private direct(): Input {
    const hero = this.sim.stickman;
    if (hero.helpless || hero.action === 'down') {
      this.plan = null;
      const near = this.target();
      return ++this.beat % 24 === 0 && hero.action === 'down' ? near && Math.abs(this.gap(near)) < 1.5 ? press(this.towards(near), 'heavyKick') : press('up') : NO_INPUT;
    }
    this.plan ??= this.choose();
    const next = this.plan.next();
    if (!next.done) return next.value;
    this.plan = null;
    return NO_INPUT;
  }

  // the nearest one on his feet, on this floor
  private target(): Stickman | null {
    return this.standing().filter(figure => figure.action !== 'down' && figure.action !== 'held' && this.level(figure)).sort((a, b) => Math.abs(this.gap(a)) - Math.abs(this.gap(b)))[0] ?? null;
  }

  private towards(figure: Stickman): 'left' | 'right' {
    return this.gap(figure) > 0 ? 'right' : 'left';
  }

  private choose(): Generator<Input, void, void> {
    const hero = this.sim.stickman, foe = this.target(), { moves } = this.scene;
    // whoever he can see, also down in the street
    const mark = moves.grenade && !this.thrown ? this.standing().filter(figure => this.sim.sees(hero, figure)).sort((a, b) => Math.abs(this.gap(a)) - Math.abs(this.gap(b)))[0] : undefined;
    if (mark) return this.toss(mark);
    if (moves.plunge && !this.plunged && !(moves.grenade && !this.thrown)) return this.plunge();
    if (!foe) return this.idle();
    const distance = Math.abs(this.gap(foe)), armed = isGun(hero.holding?.kind) && !hero.holding!.spent, reach = hero.holding && !armed ? REACH.blade : REACH.fist;
    if (this.gap(foe) * hero.ragdoll.facing < 0 && distance > 0.5) return this.press(this.towards(foe));
    const suits: Record<Move, boolean> = {
      combo: distance < reach, throw: distance < REACH.fist && !hero.holding, heavy: distance < reach, sweep: distance < REACH.fist && !hero.holding,
      fly: distance > FLYING.nearest && distance < FLYING.farthest && !hero.holding, slide: distance > SLIDING.nearest && distance < SLIDING.farthest && !armed,
      shoot: armed && distance < GUN_RANGE, dive: armed && distance > DIVING.nearest && distance < DIVING.farthest, plunge: false, grenade: false,
    };
    const choices = (Object.entries(moves) as [Move, number][]).flatMap(([move, often]) => suits[move] ? Array.from({ length: often }, () => move) : []);
    if (choices.length === 0) return this.approach(foe);
    const move = this.oneOf(choices);
    if (move === 'combo') return this.combo(foe);
    if (move === 'throw') return this.press('interact');
    if (move === 'heavy') return this.blow(this.oneOf(hero.holding ? ['heavyPunch', 'heavyPunch', 'lightPunch'] as const : ['heavyKick', 'heavyKick', 'heavyPunch'] as const));
    if (move === 'sweep') return this.sweep();
    if (move === 'fly') return this.fly(foe);
    if (move === 'slide') return this.slide(foe);
    return move === 'dive' ? this.dive(foe) : this.shoot(foe);
  }

  private *wait(until: () => boolean, seconds: number, input: () => Input = () => NO_INPUT): Generator<Input, void, void> {
    for (const end = this.sim.time + seconds; !until() && this.sim.time < end;) yield input();
  }

  private *press(...keys: Parameters<typeof press>): Generator<Input, void, void> {
    yield press(...keys);
    yield* this.wait(() => !this.busy, 1.5);
  }

  // one that is over but for the follow-through counts as over
  private get busy(): boolean {
    const { attack } = this.sim.stickman;
    return attack !== null && attack.phase !== 'recover';
  }

  private run(side: 'left' | 'right', wanted = true): Input {
    return press(side, ...(this.sim.stickman.running === wanted ? [] : ['run' as const]));
  }

  private *approach(foe: Stickman): Generator<Input, void, void> {
    const door = this.sim.doors.find(({ open, x, y }) => !open && Math.abs(y - this.sim.stickman.ragdoll.floor().height) < 1 && (x - this.sim.stickman.ragdoll.centre().x) * Math.sign(this.gap(foe)) > 0 && Math.abs(x - this.sim.stickman.ragdoll.centre().x) < 1);
    if (door) return yield* this.press('heavyKick');
    yield* this.wait(() => false, 0.08, () => this.run(this.towards(foe), Math.abs(this.gap(foe)) > 1.6 && !this.sim.stickman.holding));
  }

  private *idle(): Generator<Input, void, void> {
    yield* this.wait(() => this.target() !== null, 0.2, () => this.sim.stickman.running ? press('run') : NO_INPUT);
  }

  private *combo(foe: Stickman): Generator<Input, void, void> {
    const { holding } = this.sim.stickman, keys = holding ? [this.oneOf(['lightPunch', 'lightKick'] as const), 'lightPunch' as const] : this.oneOf(COMBOS).keys;
    for (const key of keys) {
      yield* this.wait(() => !this.busy, 0.9);
      if (foe.dead || foe.action === 'down' || Math.abs(this.gap(foe)) > REACH.blade) return;
      yield press(key);
      yield NO_INPUT;
    }
    yield* this.wait(() => !this.busy, 1.2);
  }

  private *blow(key: 'heavyPunch' | 'heavyKick' | 'lightPunch'): Generator<Input, void, void> {
    yield press(key);
    yield* this.wait(() => this.sim.stickman.attack === null, 3);
  }

  private *sweep(): Generator<Input, void, void> {
    yield* this.wait(() => false, 0.12, () => press('down'));
    yield this.roll() < 0.5 ? press('down', 'heavyKick') : press('up', 'heavyPunch');
    yield* this.wait(() => !this.busy, 1.2, () => press('down'));
  }

  private *fly(foe: Stickman): Generator<Input, void, void> {
    const { stickman } = this.sim, side = this.towards(foe);
    yield* this.wait(() => Math.abs(stickman.ragdoll.velocity().x) > FLYING.speed || Math.abs(this.gap(foe)) < FLYING.nearest, 0.5, () => this.run(side));
    yield press('up', side);
    yield* this.wait(() => stickman.action === 'air' && Math.abs(this.gap(foe)) < 1.3, 0.35, () => press(side));
    yield press(side, 'heavyKick');
    yield* this.wait(() => stickman.action !== 'air' && stickman.action !== 'gather', 1.4, () => press(side));
  }

  private *slide(foe: Stickman): Generator<Input, void, void> {
    const { stickman } = this.sim, side = this.towards(foe);
    yield* this.wait(() => Math.abs(this.gap(foe)) < SLIDING.from && Math.abs(stickman.ragdoll.velocity().x) > SLIDING.speed, 1.6, () => this.run(side));
    yield press('down', side);
    if (stickman.holding) yield press('down', 'heavyPunch');
    yield* this.wait(() => stickman.action !== 'slide', 1.2, () => press('down'));
  }

  private *shoot(foe: Stickman): Generator<Input, void, void> {
    const { stickman } = this.sim, close = Math.abs(this.gap(foe)) < 0.9;
    const around = this.standing().filter(figure => this.level(figure) && Math.abs(this.gap(figure)) < 4).map(figure => this.gap(figure));
    const kata = stickman.holding!.kind === 'gun' && around.some(gap => gap > 0) && around.some(gap => gap < 0);
    if (stickman.running) yield press('run');
    if (stickman.holding!.kind === 'assault' && !close) return yield* this.wait(() => foe.dead || !stickman.holding || stickman.holding.spent, BURST_SECONDS, () => press('lightPunch'));
    yield press(close || kata ? 'heavyPunch' : 'lightPunch');
    yield* this.wait(() => !this.busy, 3);
    yield* this.wait(() => false, 0.12);
  }

  private *dive(foe: Stickman): Generator<Input, void, void> {
    const { stickman } = this.sim, side = this.towards(foe);
    yield* this.wait(() => Math.abs(stickman.ragdoll.velocity().x) > FLYING.speed, 0.7, () => this.run(side));
    yield press(side, 'up');
    yield* this.wait(() => stickman.action === 'air', 0.4, () => press(side));
    yield press(side, 'lightPunch');
    yield* this.wait(() => stickman.grounded && stickman.action !== 'air' && stickman.action !== 'rise', 2.5);
  }

  // off the edge and onto the middle of them
  private *plunge(): Generator<Input, void, void> {
    const { stickman } = this.sim, { to } = this.scene.backdrop, x = (): number => stickman.ragdoll.centre().x;
    this.plunged = true;
    yield* this.wait(() => x() > to - 0.4, 3, () => this.run('right'));
    yield press('right', 'up');
    yield* this.wait(() => stickman.action === 'air' && x() > to + 0.5, 0.8, () => press('right'));
    yield press('right', this.oneOf(['heavyPunch', 'heavyKick', 'lightPunch', 'lightKick'] as const));
    yield* this.wait(() => stickman.grounded && !stickman.untouchable, 3);
  }

  private *toss(foe: Stickman): Generator<Input, void, void> {
    yield* this.wait(() => this.sim.stickman.ragdoll.facing * this.gap(foe) > 0, 0.6, () => press(this.towards(foe)));
    // long enough to get it out, however close they are
    yield* this.wait(() => false, 0.3, () => press('grenade'));
    yield* this.wait(() => Math.abs(this.gap(foe)) < 5.5, 1.3, () => press('grenade'));
    this.thrown = true;
    // well back
    yield* this.wait(() => this.sim.events.some(({ kind }) => kind === 'explosion'), 2, () => Math.abs(this.gap(foe)) < 4 ? press(this.gap(foe) > 0 ? 'left' : 'right') : NO_INPUT);
    yield* this.wait(() => false, 0.3);
  }
}
