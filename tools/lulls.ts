// Plays everything there is to play and lists where the action takes a break: people who hover, slide, lie about or stand looking at each other.
//   node tools/lulls.ts [hero|gate|keys|show|demo|brawl] [--seeds 1,2,3] [--seconds 90] [--all]
import '../src/sim/maths.ts';
import { parseArgs } from 'node:util';
import { Demo, SCENES } from '../src/sim/demo.ts';
import type { ItemKind } from '../src/sim/items.ts';
import { Showdown } from '../src/sim/showdown.ts';
import { Simulation } from '../src/sim/simulation.ts';
import { BONE_NAMES } from '../src/sim/skeleton.ts';
import { BULLET_TIME, NO_INPUT, type Control, type Input, type Stickman } from '../src/sim/stickman.ts';
import { Hero } from '../src/sim/hero.ts';

// off the ground, neither rising nor falling. a jump is this slow for a tenth of a second
const HOVERS = { speed: 0.6, high: 0.15, seconds: 0.3 };
// along the ground without taking a step
const SLIDES = { speed: 0.35, seconds: 0.6 };
const STEPPING = ['walk', 'crawl', 'slide', 'skid', 'air', 'ladder', 'hang', 'climb', 'held'];
const LIES_SECONDS = 2;
// somebody near enough to do something, and nobody does
// all of them at once, and him too, falling and lying included
const BREAKS_SECONDS = 1;
// as it is seen, not as it is played
const SLOW_SECONDS = 1.2;
const STANDS = { within: 4.5, level: 1, speed: 0.3, seconds: 1.2 };

export interface Lull { at: number; seconds: number; who: string; what: string; detail: string }

export class LullWatch {
  readonly found: Lull[] = [];
  private readonly since = new Map<string, Lull>();

  look(sim: Simulation): void {
    const hero = sim.stickman, awake = sim.crew.filter(({ asleep, figure }) => !asleep && !figure.dead);
    for (const [figure, who] of [[hero, 'he'] as const, ...awake.map(({ figure }) => [figure, `enemy ${figure.number}`] as const)]) {
      if (!figure.dead) this.body(sim, figure, who);
      // nobody waits for the dead, and he starts afresh when he is back
      else for (const [key, lull] of this.since) if (lull.who === who) this.since.delete(key);
    }
    const { x, y } = hero.ragdoll.centre();
    const near = awake.filter(({ figure, mind }) => mind?.alert && !figure.legless && Math.abs(figure.ragdoll.centre().x - x) < STANDS.within && Math.abs(figure.ragdoll.centre().y - y) < STANDS.level && sim.sees(figure, hero));
    const busy = (figure: Stickman): boolean => figure.attack !== null || figure.lobs || figure.sights !== null || figure.taunting || figure.stooping || figure.action === 'held' || Math.abs(figure.ragdoll.velocity().x) > STANDS.speed || Math.abs(figure.ragdoll.velocity().y) > STANDS.speed;
    const stands = near.length > 0 && !hero.dead && !hero.riding && !hero.attack?.duel && !near.some(({ figure }) => busy(figure));
    this.lasts(sim, 'they', 'stand about', stands, STANDS.seconds, `${near.map(({ figure }) => `${figure.action}${figure.holding ? `+${figure.holding.kind}` : ''}@${(figure.ragdoll.centre().x - x).toFixed(1)}`).join(' ')} | he: ${hero.action}`);
    const all = near.length > 0 && !hero.dead && !hero.riding && this.passive(hero) && near.every(({ figure }) => this.passive(figure));
    this.lasts(sim, 'everybody', 'takes a break', all, BREAKS_SECONDS, `${near.map(({ figure }) => `${figure.action}@${(figure.ragdoll.centre().x - x).toFixed(1)}`).join(' ')} | he: ${hero.action}`);
    this.lasts(sim, 'he', 'slows time', hero.slowed, SLOW_SECONDS, `${hero.attack?.strikes[0]?.move.slows ? 'dive' : ''} high ${(y - sim.floorAt(x, y)).toFixed(1)}`, 1 / BULLET_TIME.pace);
  }

  private passive(figure: Stickman): boolean {
    return !figure.attack && !figure.lobs && figure.sights === null && !figure.taunting && !figure.stooping && !figure.rung && !['walk', 'crawl', 'slide', 'skid', 'climb', 'hang', 'held', 'gather'].includes(figure.action);
  }

  private body(sim: Simulation, figure: Stickman, who: string): void {
    const { ragdoll, action, attack } = figure, { x: across, y: rising } = ragdoll.velocity(), at = ragdoll.centre(), free = !figure.clinging && !figure.rung && !figure.riding && action !== 'held' && !attack?.duel;
    const lowest = Math.min(...BONE_NAMES.filter(bone => !ragdoll.lost.includes(bone)).flatMap(bone => [ragdoll.end(bone, 'start').y, ragdoll.end(bone, 'end').y])), high = lowest - sim.floorAt(at.x, at.y);
    const doing = `${action}${attack ? ` ${attack.kind} ${attack.phase} ${attack.strikes[0]?.move.aloft ?? ''}` : ''} high ${high.toFixed(2)} v ${across.toFixed(1)},${rising.toFixed(1)} at ${at.x.toFixed(1)},${at.y.toFixed(1)}`;
    this.lasts(sim, who, 'hovers', free && !figure.grounded && action !== 'down' && !attack?.strikes[0]?.move.hangs && !attack?.strikes[0]?.move.rapid && high > HOVERS.high && Math.abs(rising) < HOVERS.speed, HOVERS.seconds, doing);
    this.lasts(sim, who, 'slides', free && high < HOVERS.high && !attack && !STEPPING.includes(action) && Math.abs(across) > SLIDES.speed, SLIDES.seconds, doing);
    this.lasts(sim, who, 'lies about', action === 'down' && !figure.legless, LIES_SECONDS, doing);
  }

  private lasts(sim: Simulation, who: string, what: string, is: boolean, least: number, detail: string, stretched = 1): void {
    const key = `${who} ${what}`, lull = this.since.get(key);
    if (is && !lull) this.since.set(key, { at: sim.time, seconds: 0, who, what, detail });
    else if (is && lull) {
      lull.seconds = (sim.time - lull.at) * stretched;
      if (lull.seconds < least) lull.detail = detail;
    }
    else if (lull) {
      this.since.delete(key);
      if (lull.seconds > least) this.found.push(lull);
    }
  }
}

const KEYS: Control[] = ['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick', 'interact', 'taunt'];
// every key at random, mostly to the right
function* mashing(seed: number): Generator<Input, never> {
  let dice = seed * 7919;
  const roll = (): number => (dice = dice * 48271 % 2147483647) / 2147483647;
  for (;;) {
    const input = { ...NO_INPUT }, way = roll();
    if (roll() < 0.75) input[roll() < 0.8 ? 'right' : 'left'] = true;
    if (way < 0.4) input[way < 0.25 ? 'up' : 'down'] = true;
    if (roll() < 0.08) input.run = true;
    if (roll() < 0.5) input[KEYS[Math.floor(roll() * KEYS.length)]!] = true;
    for (let i = 0; i < 5 + roll() * 48; i++) yield input;
  }
}

const ARMS: (ItemKind | null)[] = [null, 'sword', null, 'gun', 'bat', 'shotgun'];
export interface Play { sim: Simulation; step(): void; done: boolean }
export const PLAYS: Record<string, (seed: number) => Play> = {
  hero: seed => {
    const sim = new Simulation({ level: true, seed }), hero = new Hero();
    return { sim, step: () => sim.step(hero.press(sim)), done: false };
  },
  gate: seed => {
    const sim = new Simulation({ level: true, seed, buildings: 0, stage: 'base' }), hero = new Hero();
    return { sim, step: () => sim.step(hero.press(sim)), done: false };
  },
  keys: seed => {
    const sim = new Simulation({ level: true, seed }), keys = mashing(seed);
    return { sim, step: () => sim.step(keys.next().value), done: false };
  },
  show: seed => new Showdown(seed),
  demo: seed => {
    const scene = SCENES[seed % SCENES.length]!;
    return new Demo(scene, scene.seeds[Math.floor(seed / SCENES.length) % scene.seeds.length]!);
  },
  // runs, jumps and shoots at everybody in the level
  gunslinger: seed => {
    const sim = new Simulation({ level: true, seed }), hero = new Hero();
    let armed = 0;
    return { sim, done: false, step: () => {
      const { stickman } = sim, beat = sim.time % 1.6, foe = sim.crew.some(({ figure, asleep }) => !asleep && !figure.dead && sim.sees(stickman, figure) && Math.abs(figure.ragdoll.centre().y - stickman.ragdoll.centre().y) < 1.5);
      if (!stickman.holding && stickman.action === 'idle' && sim.time > armed) {
        stickman.take(sim.lay('gun', stickman.ragdoll.centre().x, stickman.ragdoll.floor().height));
        armed = sim.time + 1;
      }
      stickman.health = Math.max(stickman.health, 60);
      const plain = hero.press(sim);
      sim.step(foe && stickman.holding && !stickman.rung ? { ...NO_INPUT, right: stickman.ragdoll.facing > 0, left: stickman.ragdoll.facing < 0, run: beat < 0.1 && !stickman.running, up: beat > 0.7 && beat < 0.82, lightPunch: beat > 0.84 && beat < 0.9 } : plain);
    } };
  },
  // three at a time in an empty room, for ever
  brawl: seed => {
    const sim = new Simulation({ props: false, seed, enemy: { x: 3 } }), hero = new Hero();
    let sent = 0;
    return { sim, done: false, step: () => {
      if (sim.crew.filter(({ figure }) => !figure.dead).length < 3) {
        const { x } = sim.stickman.ragdoll.centre(), kind = ARMS[(seed + sent) % ARMS.length]!, figure = sim.sendIn({ x: Math.max(-6, Math.min(6, x + (sent++ % 2 ? 4 : -4))) });
        if (kind) figure.take(sim.lay(kind, figure.ragdoll.centre().x));
      }
      sim.step(sim.crew.some(({ figure }) => !figure.dead && figure.action !== 'down') || sim.stickman.dead ? hero.press(sim) : NO_INPUT);
    } };
  },
};

if (import.meta.main) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { seeds: { type: 'string', default: '1,2,3' }, seconds: { type: 'string', default: '90' }, all: { type: 'boolean', default: false } } });
  for (const name of positionals[0] ? [positionals[0]] : Object.keys(PLAYS)) for (const seed of values.seeds.split(',').map(Number)) {
    const play = PLAYS[name]!(seed), watch = new LullWatch(), sums: Record<string, [number, number]> = {};
    let slowest = 0, slow = 0;
    while (!play.done && play.sim.time < Number(values.seconds)) {
      const from = performance.now();
      play.step();
      const took = performance.now() - from;
      if (play.sim.time > 1 && took > 33) slow++;
      if (play.sim.time > 1) slowest = Math.max(slowest, took);
      watch.look(play.sim);
    }
    for (const { what, seconds } of watch.found) sums[what] = [(sums[what]?.[0] ?? 0) + 1, (sums[what]?.[1] ?? 0) + seconds];
    console.log(`${name} ${seed}: ${play.sim.time.toFixed(0)} s, ${Object.entries(sums).map(([what, [many, seconds]]) => `${what} ${many}x ${seconds.toFixed(1)} s`).join(', ') || 'nothing'}; slowest step ${slowest.toFixed(0)} ms, ${slow} over 33`);
    for (const { at, seconds, who, what, detail } of values.all ? watch.found : watch.found.toSorted((a, b) => b.seconds - a.seconds).slice(0, 6)) console.log(`   ${at.toFixed(2)}s ${who} ${what} for ${seconds.toFixed(2)} s: ${detail}`);
  }
}
