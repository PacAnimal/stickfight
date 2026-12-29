import type { AttackKind } from './attacks.ts';
import { COMBOS, type Combo } from './combos.ts';
import { isGun, type Door, type ItemKind } from './items.ts';
import { ON_TOP, STOMPING_DISTANCE } from './fighter.ts';
import { HIDEOUT_HALF_WIDTH, Simulation, STEP, type Entrance } from './simulation.ts';
import { NO_INPUT, type Control, type Input, type Stickman } from './stickman.ts';
import { BALCONY, BELOW_THE_EDGE, BOTH_WAYS, COUP_DE_GRACE, DIVE_AND_SHOOT, LAST_DRAG, LEAN_BACK, LIGHT_UP, press, RAISE_THE_BLADE, SAVOUR, SCOOP_UP, SLIDE_TACKLE, SLIDING_CUT, THROW_THE_SWORD, type Stage, type Stunt } from './stunts.ts';

interface Act {
  // seconds into the act each of them turns up
  crew: (Entrance & { after: number })[];
  fetch?: ItemKind;
  // jumps them with his foot instead of walking up
  flies?: boolean;
  // goes over the first one he walks up to
  vaults?: boolean;
  // nobody leaves
  shut?: boolean;
  // done from memory, one after another
  combos?: string[];
  // or just pressed in turn, with something in his hand
  strokes?: AttackKind[];
  // each of them once, when it suits him
  stunts?: Stunt[];
}

const OUTSIDE = HIDEOUT_HALF_WIDTH + 1.5;
const ABOVE = 5.5;

const ACTS: Act[] = [
  // one on each side
  {
    crew: [{ x: -OUTSIDE, after: 0, runs: true, health: 50 }, { x: OUTSIDE, after: 0.9, runs: true, health: 50 }],
    combos: ['Stairway to heaven', 'Speed bag'],
    vaults: true,
    stunts: [LIGHT_UP],
  },
  // two run in, two more drop from the ceiling
  {
    crew: [
      { x: -OUTSIDE, after: 0, runs: true, health: 50 }, { x: OUTSIDE, after: 0.4, runs: true, health: 50 },
      { x: -2.6, y: ABOVE, after: 2.2, health: 50 }, { x: 2.6, y: ABOVE, after: 2.6, health: 50 },
    ],
    combos: ['Clinch', 'Switchblade', 'Tornado', 'Door knocker'],
    flies: true,
    stunts: [SLIDE_TACKLE],
  },
  // up to the balcony and down again
  { crew: [], stunts: [BALCONY] },
  // somebody brings a pistol to a fist fight
  { crew: [{ x: OUTSIDE, after: 0, armed: 'gun', runs: true, health: 60 }], combos: ['Door knocker'], stunts: [LEAN_BACK] },
  // one brings a sword
  { crew: [{ x: OUTSIDE, after: 0.2, armed: 'sword', runs: true, health: 50 }], combos: ['Sandwich'], stunts: [SLIDE_TACKLE] },
  // and it changes hands
  {
    fetch: 'sword',
    crew: [
      { x: -OUTSIDE, after: 0.2, runs: true, health: 60 }, { x: OUTSIDE, after: 0.9, runs: true, health: 60 },
      { x: -OUTSIDE, after: 2.4, runs: true, health: 60 }, { x: 2.4, y: ABOVE, after: 4, health: 60 },
      { x: -OUTSIDE, after: 6, runs: true, health: 60 }, { x: OUTSIDE, after: 6.4, runs: true, health: 60 },
    ],
    strokes: ['lightPunch', 'heavyPunch', 'lightKick', 'heavyPunch', 'lightPunch', 'heavyKick'],
    stunts: [SLIDING_CUT, RAISE_THE_BLADE, BOTH_WAYS, COUP_DE_GRACE, THROW_THE_SWORD],
  },
  {
    fetch: 'gun',
    crew: [
      { x: OUTSIDE, after: 0.2, runs: true }, { x: -OUTSIDE, after: 1.6, runs: true },
      { x: OUTSIDE, after: 3.4, runs: true }, { x: OUTSIDE, after: 4, runs: true }, { x: -OUTSIDE, after: 4.6, runs: true },
    ],
    strokes: ['lightPunch'],
    stunts: [SCOOP_UP, DIVE_AND_SHOOT],
  },
  // something for a crowd
  {
    fetch: 'shotgun',
    crew: [{ x: OUTSIDE, after: 0.6, runs: true }, { x: -OUTSIDE, after: 1.8, runs: true }, { x: OUTSIDE, after: 2.8, runs: true }, { x: OUTSIDE, after: 3.1, runs: true }],
    strokes: ['lightPunch'],
    stunts: [COUP_DE_GRACE],
  },
  {
    fetch: 'assault',
    crew: [{ x: OUTSIDE, after: 0, runs: true }, { x: -OUTSIDE, after: 1.2, runs: true }, { x: OUTSIDE, after: 2.2, runs: true }, { x: -OUTSIDE, after: 2.8, runs: true }],
    strokes: ['lightPunch'],
    stunts: [SAVOUR],
  },
  // the last one shuts the doors behind him, and it is settled by hand. friends drop in while he is down
  {
    shut: true,
    crew: [{ x: HIDEOUT_HALF_WIDTH - 0.8, after: 0.6, health: 150, caution: 1.4 }, { x: -2.6, y: ABOVE, after: 7, health: 50 }, { x: 2.6, y: ABOVE, after: 13, health: 50 }],
    combos: ['Up and down', 'Drunken master', 'Clinch', 'Stairway to heaven', 'Tornado'],
    stunts: [LAST_DRAG],
  },
];

// they leave him room to look good
const CAUTION = 2;
const PAUSE_SECONDS = 0.35;
const UNSUITED_SECONDS = 1.5;
const CROUCH_SECONDS = 0.3;
const SWEEP_SECONDS = 0.12;
// what he does from the crouch after a combo, in turn. one press each
const FROM_BELOW: Control[][] = [['heavyKick'], ['lightPunch', 'lightPunch', 'lightPunch', 'heavyPunch'], ['up', 'heavyPunch']];
const KEPT_SECONDS = 0.4;
// off the ground, before his hands go for somebody's head
const OVER_SECONDS = 0.2;
const CURTAIN_SECONDS = 5;
const COMBO_REST = 0.04;
const ARM_REACH = 1;
const SWORD_REACH = 1.45;
const ENGAGE_DISTANCE = 5;
// he lets them come to him rather than leave the room
const GROUND = 3.6;
const MIDDLE = 1.5;
const TAKE_OFF_DISTANCE = 1.5;
// a flying kick lands this long after the jump, and after the key
const FLYING_SECONDS = 0.38;
const KICKING_SECONDS = 0.24;
const FLYING_REACH = 0.7;
const LONGEST_JUMP = 1.6;
const THROWING_RANGE = 3.5;
const TAP_SECONDS = 0.05;
const KATA_RANGE = 4;
const CHOSEN_DISTANCE = 2;
const GUN_RANGE = 5.5;
// rounds he lets go at once, every other time
const BURST = 7;
const KICKED_FROM_THE_FLOOR = 1.3;
// he is the hero after all
const HERO_HEALTH = 60;
const SPARED_HEALTH = 100;
const SPARED_SECONDS = 2.5;
// thrown with less than this left, they stay down
const BEATEN_HEALTH = 30;
// the next ones hurry when nobody is on his feet
const HURRY = 3;
// an act that drags on gets easier
const PATIENCE_SECONDS = 12;
const BOSS_HEALTH = 14;
const SLOW = 0.25;
const SLOW_SECONDS = { act: 0.3, end: 0.8 };

// Directs a whole fight, from the first punch to the last man standing. It only holds keys and sends people in:
// what comes of it is up to the physics, so every seed is another film.
export class Showdown implements Stage {
  readonly sim: Simulation;
  done = false;
  // time runs slower than usual below 1
  pace = 1;
  act = 0;
  // the stunts of this act he has done, or tried
  readonly tried = new Set<Stunt>();
  private spared = 0;
  private unsuited = 0;
  private ran = false;
  private stunt: { plan: Stunt; keys: Generator<Input, void, void> } | null = null;
  private time = 0;
  private pause = 0;
  private slow = 0;
  private waiting: Act['crew'];
  private beat = 0;
  private performed = 0;
  private rest = 0;
  private crouched = 0;
  // seconds the blade has kept somebody out of reach of his foot
  private kept = 0;
  // combos he has followed up from the crouch, how often he has, and how far into it he is
  private swept = 0;
  private ducks = 0;
  private below = 0;
  // once in every act, while he waits
  private taunted = false;
  // and one of them goes over his shoulder
  private heaved = false;
  private vaulted = false;
  // the last one, since he fell
  private stomped = false;
  private side = 1;
  private armed = false;
  // on his way back to the middle
  private homing = false;
  private jump: { kind: AttackKind | 'interact'; time: number; kicked: boolean } | null = null;
  private boss: Stickman | null = null;
  private bossSince = Infinity;
  // doors that wait for somebody to get out of the way
  private shutting: Door[] = [];
  // whom he is going for, until he has had a go at him
  private chosen: Stickman | null = null;
  // stays in his sights until he drops
  private marked: Stickman | null = null;

  constructor(seed = 1) {
    this.sim = new Simulation({ seed, hideout: true });
    this.waiting = [...ACTS[0]!.crew];
  }

  step(): void {
    const { sim } = this, hero = sim.stickman;
    const input = this.direct();
    // only a new press starts or stops him running
    input.run &&= !this.ran;
    this.ran = input.run;
    if (!this.opening && !this.stunt?.plan.spares) {
      this.time += this.ready().length > 0 || this.stunt ? STEP : HURRY * STEP;
      this.enter();
    }
    this.rest -= STEP;
    hero.health = Math.max(hero.health, HERO_HEALTH);
    if (!this.sparing) for (const figure of this.standing()) if (figure !== this.boss && figure.action === 'down' && figure.health < BEATEN_HEALTH) figure.health = 0;
    // the last one is hard to kill for a while, so he ends up on the floor alive
    else if (this.left === 1 && !this.stunt && (this.spared += STEP) < SPARED_SECONDS) for (const figure of this.standing()) figure.health = Math.max(figure.health, SPARED_HEALTH);
    this.corner();
    sim.resurrect();
    sim.step(input);
    this.slow = Math.max(0, this.slow - STEP);
    if (this.left === 0 && !this.opening) this.next();
    this.pace = this.slow > 0 ? SLOW : 1;
  }

  // everybody he still has to deal with
  private standing(): Stickman[] {
    return this.sim.crew.map(({ figure }) => figure).filter(figure => !figure.dead);
  }

  private ready(): Stickman[] {
    return this.standing().filter(({ action }) => action !== 'down' && action !== 'rise' && action !== 'pinned' && action !== 'held');
  }

  // still to come before anybody else does
  private get opening(): boolean {
    return (ACTS[this.act]!.stunts ?? []).some(stunt => stunt.opens && (!this.tried.has(stunt) || this.stunt?.plan === stunt));
  }

  private get arming(): boolean {
    const { fetch, stunts = [] } = ACTS[this.act]!;
    return this.opening && !this.stunt && !this.sim.stickman.helpless && fetch !== undefined && this.sim.stickman.holding?.kind !== fetch && !this.blocked(fetch) && stunts.some(stunt => stunt.armed && !this.tried.has(stunt));
  }

  private get sparing(): boolean {
    return (ACTS[this.act]!.stunts ?? []).some(stunt => stunt.spares && (!this.tried.has(stunt) || this.stunt?.plan === stunt));
  }

  get downed(): Stickman | null {
    return this.nearest(this.standing().filter(({ action }) => action === 'down'));
  }

  get left(): number {
    return this.standing().length + this.waiting.length;
  }

  get opponent(): Stickman | null {
    return this.nearest(this.ready());
  }

  sendIn(entrance: Entrance): Stickman {
    return this.sim.sendIn({ caution: CAUTION, ...entrance });
  }

  private nearest(figures: Stickman[]): Stickman | null {
    const { x } = this.sim.stickman.ragdoll.centre(), off = ({ ragdoll }: Stickman): number => Math.abs(ragdoll.centre().x - x);
    return figures.sort((a, b) => off(a) - off(b))[0] ?? null;
  }

  // the next step of the stunt he is in the middle of, or the first of one that suits him now
  private perform(): Input | null {
    const { stickman } = this.sim;
    if (this.stunt && stickman.helpless) this.drop();
    if (!this.stunt && !this.jump && !stickman.helpless) {
      const plan = (ACTS[this.act]!.stunts ?? []).find(stunt => !this.tried.has(stunt) && stunt.when(this));
      if (plan) {
        this.tried.add(plan);
        this.stunt = { plan, keys: plan.play(this) };
      }
    }
    this.giveUp();
    const step = this.stunt?.keys.next();
    if (step && !step.done) return step.value;
    this.stunt = null;
    return null;
  }

  private drop(): void {
    this.stunt?.keys.return();
    this.stunt = null;
  }

  // nothing comes in before an opening, so one that never suits him is off
  private giveUp(): void {
    this.unsuited = this.opening && !this.stunt && !this.arming ? this.unsuited + STEP : 0;
    if (this.unsuited < UNSUITED_SECONDS) return;
    for (const stunt of ACTS[this.act]!.stunts!) if (stunt.opens) this.tried.add(stunt);
  }

  private next(): void {
    const last = this.act === ACTS.length - 1;
    if (this.pause === 0) this.slow = last ? SLOW_SECONDS.end : SLOW_SECONDS.act;
    this.jump = null;
    if (last || !this.stunt) this.pause += STEP;
    if (last) {
      this.done = this.pause > CURTAIN_SECONDS;
    } else if (this.pause > PAUSE_SECONDS) {
      this.act++;
      this.waiting = [...ACTS[this.act]!.crew];
      this.time = this.spared = this.pause = this.beat = this.performed = this.crouched = this.below = this.kept = 0;
      // the last one gets it from below right away, and so do the others until he has shown all of it
      this.swept = ACTS[this.act]!.shut || this.ducks < FROM_BELOW.length - 1 ? -1 : 0;
      this.jump = null;
      this.drop();
      this.tried.clear();
      this.armed = this.taunted = this.heaved = this.vaulted = false;
    }
  }

  // how long he has been here, negative before that
  get bossSeconds(): number {
    return this.sim.time - this.bossSince;
  }

  private enter(): void {
    const { shut } = ACTS[this.act]!;
    for (const entrance of this.waiting.filter(({ after }) => after <= this.time)) {
      const figure = this.sendIn(entrance);
      if (!shut) continue;
      if (!this.boss) this.shutting = this.sim.doors.filter(({ open }) => open);
      if (this.boss) continue;
      this.boss = figure;
      this.bossSince = this.sim.time;
    }
    this.shutting = this.shutting.filter(door => {
      const shut = door.toggle(this.sim.figures());
      if (shut) this.sim.emit({ kind: 'door', open: false, kicked: false, x: door.x, y: 1, strength: 0 });
      return !shut;
    });
    this.waiting = this.waiting.filter(({ after }) => after > this.time);
    if (this.time > PATIENCE_SECONDS && !this.boss) for (const figure of this.standing()) figure.health = Math.min(figure.health, 1);
  }

  // the last one only goes down with his back to the wall
  private corner(): void {
    const { boss, sim } = this;
    if (!boss || boss.dead) return;
    const { x } = boss.ragdoll.centre(), away = Math.sign(x - sim.stickman.ragdoll.centre().x);
    const tired = boss.health <= BOSS_HEALTH, late = this.time > 3 * PATIENCE_SECONDS;
    const alone = this.standing().length === 1 && this.waiting.length === 0;
    if (tired) boss.health = alone && (late || (!boss.helpless && sim.wallBehind(boss, away))) ? 1 : BOSS_HEALTH;
  }

  private direct(): Input {
    const hero = this.sim.stickman, { fetch } = ACTS[this.act]!;
    if (hero.action === 'down') return this.rise();
    const stunt = this.perform();
    if (stunt) return stunt;
    if (this.arming) return this.handle(fetch!);
    if (hero.helpless || this.opening) return this.settle();
    if (this.pause > 0) return this.prepare();
    if (fetch ? !this.armed && !this.blocked(fetch) : hero.holding) return this.handle(fetch ?? null);
    return this.fight();
  }

  // feet first, if somebody stands over him
  private rise(): Input {
    const { x } = this.sim.stickman.ragdoll.centre(), gap = this.opponent ? this.opponent.ragdoll.centre().x - x : Infinity;
    if (Math.abs(gap) < KICKED_FROM_THE_FLOOR) return press(gap > 0 ? 'right' : 'left', 'heavyKick');
    return press(this.beat % 2 ? 'up' : 'left');
  }

  // back to the middle, ready for whoever is next
  // goes for the next weapon while the last ones are still falling
  private prepare(): Input {
    const next = ACTS[this.act + 1], { holding } = this.sim.stickman;
    return next && holding?.kind !== next.fetch ? this.handle(next.fetch ?? null) : this.settle();
  }

  // walks up to the last one while he is on the floor
  private standOver(): Input | null {
    const { boss } = this, hero = this.sim.stickman;
    if (!boss || boss.dead || hero.attack) return null;
    const gap = boss.ragdoll.centre().x - hero.ragdoll.centre().x;
    if (hero.holding || !boss.floored) return Math.abs(gap) > SWORD_REACH ? this.go(gap) : null;
    if (Math.abs(gap) > STOMPING_DISTANCE) return this.go(gap);
    if (this.stomped) return null;
    this.stomped = true;
    return press('heavyKick');
  }

  private settle(): Input {
    const { running, ragdoll } = this.sim.stickman, { x } = ragdoll.centre();
    if (running) return press('run');
    if (Math.abs(x) > MIDDLE && this.act < ACTS.length - 1) return press(x > 0 ? 'left' : 'right');
    if (this.taunted || this.sim.stickman.action !== 'idle') return NO_INPUT;
    this.taunted = this.sim.stickman.taunting;
    return this.taunted ? NO_INPUT : press('taunt');
  }

  // somebody stands between him and what he needs
  private blocked(wanted: ItemKind): boolean {
    const { sim } = this, { holding, ragdoll } = sim.stickman, { x } = ragdoll.centre();
    const item = sim.items.find(({ kind, spent, held }) => kind === wanted && !spent && (!held || sim.stickman.holding?.kind === wanted));
    if (holding || !item) return false;
    const way = item.position().x - x;
    return this.ready().some(figure => {
      const gap = figure.ragdoll.centre().x - x;
      return gap * way > 0 && Math.abs(gap) < ARM_REACH && Math.abs(gap) < Math.abs(way) + ARM_REACH / 2;
    });
  }

  // puts down what he has and picks up what he needs
  private handle(wanted: ItemKind | null): Input {
    const { sim } = this, hero = sim.stickman, { x } = hero.ragdoll.centre();
    if (hero.holding?.kind === wanted) {
      this.armed = true;
      return NO_INPUT;
    }
    const item = sim.items.find(({ kind, spent, held }) => kind === wanted && !spent && (!held || sim.stickman.holding?.kind === wanted)), gap = item ? item.position().x - x : 0;
    if (!hero.holding && item && (Math.abs(gap) > 0.3 || item.position().y - hero.ragdoll.floor().height > 0.6)) {
      this.crouched = 0;
      // out of reach on top of something, or behind somebody
      if (this.time > PATIENCE_SECONDS) this.armed = true;
      const { balcony } = sim;
      if (balcony && item.position().y > balcony.y && item.position().x < balcony.to && hero.ragdoll.floor().height < balcony.y - 0.1) return this.goUp(balcony.to + BELOW_THE_EDGE);
      return this.go(gap);
    }
    // used up, so his hands will have to do
    if (!hero.holding && !item) {
      this.armed = true;
      return NO_INPUT;
    }
    this.crouched += STEP;
    if (this.crouched < CROUCH_SECONDS) return press('down');
    this.crouched = 0;
    return press('down', 'interact');
  }

  // to the balcony, by the edge
  private goUp(start: number): Input {
    const { action, ragdoll } = this.sim.stickman, gap = start - ragdoll.centre().x;
    if (action === 'hang') return press('up');
    if (action !== 'idle' && action !== 'walk') return NO_INPUT;
    if (Math.abs(gap) > 0.12) return this.go(gap);
    if (action === 'walk') return NO_INPUT;
    return press(ragdoll.facing > 0 ? 'left' : 'up');
  }

  private go(gap: number): Input {
    const { stickman } = this.sim, running = Math.abs(gap) > 1.6;
    return press(gap > 0 ? 'right' : 'left', ...(stickman.running === running ? [] : ['run' as const]));
  }

  private fight(): Input {
    const hero = this.sim.stickman, { x } = hero.ragdoll.centre();
    const target = this.target();
    if (this.boss?.action !== 'down') this.stomped = false;
    if (!target) return this.standOver() ?? this.settle();
    const gap = target.ragdoll.centre().x - x, distance = Math.abs(gap), side = gap > 0 ? 'right' : 'left';
    // coiled for a jump, he has already made up his mind
    const busy = hero.action === 'gather' || (hero.attack !== null && hero.attack.phase !== 'recover');
    if (isGun(hero.holding?.kind) && distance < GUN_RANGE) {
      if (hero.running) return press('run');
      if (!busy && hero.ragdoll.facing * gap < 0) return press(side);
      if (busy && hero.holding!.kind === 'assault' && this.beat % 2 === 0 && hero.attack!.fired < BURST) return press('lightPunch');
      return this.rest <= 0 && !busy ? this.strike(side, this.gunFu(distance), 0.42) : NO_INPUT;
    }
    const closing = (hero.ragdoll.velocity().x - target.ragdoll.velocity().x) * Math.sign(gap);
    if (this.jump) return this.midAir(side, distance, closing);
    // round first, then hit
    const behind = hero.ragdoll.facing * gap < 0 && distance > ON_TOP;
    const { strokes = [] } = ACTS[this.act]!, kicks = strokes[this.beat % strokes.length]?.endsWith('Kick');
    this.kept = hero.holding && kicks && distance > ARM_REACH && distance < SWORD_REACH ? this.kept + STEP : 0;
    if (this.kept > KEPT_SECONDS) this.beat++;
    const reach = hero.holding && !kicks ? SWORD_REACH : ARM_REACH;
    // stays down between one jab and the next
    if (this.below > 0 && distance < reach && !behind) return busy ? press('down') : this.sweep(side);
    this.below = 0;
    if (distance < reach) {
      if (busy || (this.rest > 0 && !behind)) return NO_INPUT;
      if (behind) return press(side);
      if (!this.heaved && !hero.holding && target !== this.boss && hero.chained(target) === 0 && target.action !== 'rise' && this.behind(gap)) {
        this.heaved = true;
        this.rest = COMBO_REST;
        return press('interact');
      }
      if (this.performed > this.swept && hero.chained(target) === 0) return this.sweep(side);
      return this.strike(side, this.nextKey(target), hero.holding ? 0.12 : COMBO_REST);
    }
    const fast = hero.running && Math.abs(hero.ragdoll.velocity().x) > 2.5;
    if (!hero.holding && !busy && !behind && this.rest <= 0 && distance < (fast ? FLYING_REACH + closing * FLYING_SECONDS : TAKE_OFF_DISTANCE) && distance > ARM_REACH) {
      // up his chest if he walked, straight through him if he ran
      const over = !fast && !this.vaulted && ACTS[this.act]!.vaults === true, kind = over ? 'interact' : fast ? 'heavyKick' : ACTS[this.act]!.flies ? 'lightKick' : null;
      if (kind) {
        this.vaulted ||= over;
        this.jump = { kind, time: 0, kicked: false };
        return press('up', side);
      }
    }
    // once he has turned back he goes all the way, or he dithers at the line
    this.homing = this.homing ? Math.abs(x) > MIDDLE : Math.abs(x) > GROUND && Math.sign(x) === Math.sign(gap);
    const patient = !this.boss && this.time < PATIENCE_SECONDS, leaving = this.homing;
    if (patient && (leaving || distance > ENGAGE_DISTANCE)) return this.settle();
    return busy ? NO_INPUT : this.go(gap);
  }

  // the kata when they come from both sides, the butt or the barrel when somebody gets too close
  private gunFu(distance: number): AttackKind {
    const { x } = this.sim.stickman.ragdoll.centre(), near = this.ready().map(figure => figure.ragdoll.centre().x - x).filter(gap => Math.abs(gap) < KATA_RANGE);
    const pistol = this.sim.stickman.holding!.kind === 'gun';
    return distance < 0.8 || (pistol && near.some(gap => gap > 0) && near.some(gap => gap < 0)) ? 'heavyPunch' : 'lightPunch';
  }

  // off the ground, then his foot as often as it takes
  private midAir(side: 'left' | 'right', distance: number, closing: number): Input {
    const { action, attack } = this.sim.stickman, jump = this.jump!;
    jump.time += STEP;
    jump.kicked ||= attack?.strikes[0]!.kind === 'heavyKick';
    if (jump.time > LONGEST_JUMP || (jump.time > 0.3 && action !== 'air' && action !== 'gather')) {
      this.jump = null;
      this.rest = 0.2;
      return NO_INPUT;
    }
    if (jump.kind === 'interact') {
      if (attack) return NO_INPUT;
      return action === 'air' && jump.time > OVER_SECONDS && Math.floor(jump.time / TAP_SECONDS) % 2 === 0 ? press('interact') : press(side);
    }
    const tapping = action === 'air' && !jump.kicked && distance < (jump.kind === 'heavyKick' ? FLYING_REACH + closing * KICKING_SECONDS : TAKE_OFF_DISTANCE) && Math.floor(jump.time / TAP_SECONDS) % 2 === 0;
    return tapping ? press(side, jump.kind) : press(side);
  }

  private behind(gap: number): boolean {
    const { x } = this.sim.stickman.ragdoll.centre();
    return this.ready().some(({ ragdoll }) => (ragdoll.centre().x - x) * gap < 0 && Math.abs(ragdoll.centre().x - x) < THROWING_RANGE);
  }

  // down first, then the foot or a fist
  private sweep(side: 'left' | 'right'): Input {
    this.crouched += STEP;
    if (this.crouched < SWEEP_SECONDS) return press('down');
    const keys = FROM_BELOW[this.ducks % FROM_BELOW.length]!, leaps = keys[0] === 'up', key = keys[leaps ? 1 : this.below]! as AttackKind;
    if (!leaps && ++this.below < keys.length) return press('down', key);
    this.crouched = this.below = 0;
    this.ducks++;
    this.swept = this.performed;
    this.strike(side, key, COMBO_REST);
    return press('down', ...(leaps ? keys : [key]));
  }

  private nextKey(target: Stickman): AttackKind {
    const { combos, strokes = [] } = ACTS[this.act]!;
    if (!combos) return strokes[this.beat % strokes.length]!;
    const combo = named(combos[this.performed % combos.length]!), done = this.sim.stickman.chained(target), key = combo.keys[done] ?? combo.keys[0]!;
    if (done === combo.keys.length - 1) this.performed++;
    return key;
  }

  private strike(side: 'left' | 'right', key: AttackKind, rest: number): Input {
    this.beat++;
    this.rest = rest;
    this.side = side === 'left' ? 1 : -1;
    this.chosen = null;
    return press(key);
  }

  // goes back and forth between both sides, whoever is on his feet
  private target(): Stickman | null {
    const { holding, ragdoll } = this.sim.stickman, { x } = ragdoll.centre(), gap = (figure: Stickman): number => figure.ragdoll.centre().x - x;
    const ready = this.ready().sort((a, b) => Math.abs(gap(a)) - Math.abs(gap(b)));
    if (isGun(holding?.kind)) return this.marked = ready.find(f => f === this.marked && Math.abs(gap(f)) < GUN_RANGE) ?? ready[0] ?? null;
    if (this.chosen && ready.includes(this.chosen) && Math.abs(gap(this.chosen)) < CHOSEN_DISTANCE) return this.chosen;
    const halfway = ready.find(f => this.sim.stickman.chained(f) > 0);
    return this.chosen = halfway ?? ready.find(f => gap(f) * this.side > 0 && Math.abs(gap(f)) < ARM_REACH + 0.3) ?? ready[0] ?? null;
  }
}

const named = (name: string): Combo => COMBOS.find(combo => combo.name === name)!;
