import { describe, expect, it } from 'vitest';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester, type Key } from '../../src/sim/playtester.ts';
import type { Rise } from '../../src/sim/rises.ts';
import { RISES, risingAt } from '../../src/sim/rises.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';
import { BONE_NAMES } from '../../src/sim/skeleton.ts';
import { expectIntact, expectStanding } from './helpers.ts';

const STEP = 1 / 120;
const EDGE = 3;
// a foot has this long to come to rest, and may be this far off
const SETTLING_STEPS = 8;
const PLANTED = 0.14;
// a sole or a hand that brushes the corner is nobody's business
const BRUSHES = 0.12;
const NEAR_IT = { before: 0.6, after: 1.6 };
type Way = 'right' | 'left';
type Watched = Playtester & { watch: JankWatch; seen: Set<string>; slowest: number; crossing: number; deepest: number; slid: number };

// ground that goes up by this much, and him so far from it
function before(height: number, away: number, { seed = 1, weapon = null, way = 'right', rise }: { seed?: number; weapon?: ItemKind | null; way?: Way; rise?: Rise } = {}): Watched {
  const player = new Playtester({ props: false, seed }), { sim } = player, { ragdoll } = sim.stickman, side = way === 'right' ? 1 : -1, [from, to] = side === 1 ? [EDGE, 16] as const : [-16, -EDGE] as const;
  sim.build({ grounds: [{ from, to, y: height }], ledges: [{ x: side * EDGE, y: height, side, wall: true }] });
  if (way === 'left') player.play('left 0.05, wait 0.6');
  const x = side * (EDGE - away) - ragdoll.centre().x;
  for (const body of ragdoll.all()) body.setPosition({ x: body.getPosition().x + x, y: body.getPosition().y });
  player.wait(0.1);
  if (weapon) sim.stickman.take(sim['lay'](weapon, ragdoll.centre().x));
  if (rise) sim.stickman['pickRise'] = () => rise;
  player.wait(0.3);
  player.frames.length = 0;
  return Object.assign(player, { watch: new JankWatch(), seen: new Set<string>(), slowest: Infinity, crossing: 0, deepest: 0, slid: 0 });
}

// holds keys, and looks at every step of it
function hold(player: Watched, keys: Key[], seconds: number, height: number, until = Infinity): void {
  const planted = { near: 0, far: 0 }, figure = player.sim.stickman;
  for (let i = 0; i < seconds / STEP; i++) {
    const side = player.now.centre.x < 0 ? -1 : 1, past = side * player.now.joints.torso.end.x - EDGE;
    if (past > until) return;
    player.hold(keys, STEP);
    player.watch.look(player.sim);
    const { joints, velocity } = player.now, off = side * joints.torso.end.x - EDGE, rising = figure['rising'];
    if (off > -NEAR_IT.before && off < NEAR_IT.after) {
      player.slowest = Math.min(player.slowest, side * velocity.x);
      player.crossing += STEP;
    }
    for (const bone of BONE_NAMES) for (const end of ['start', 'end'] as const) player.deepest = Math.max(player.deepest, Math.min(side * joints[bone][end].x - EDGE, height - joints[bone][end].y));
    if (!rising) continue;
    player.seen.add(rising.course.rise.name);
    const at = risingAt(rising.course, figure['actionTime']);
    for (const foot of ['near', 'far'] as const) {
      planted[foot] = at.planted.includes(foot) ? planted[foot] + 1 : 0;
      if (planted[foot] > SETTLING_STEPS) player.slid = Math.max(player.slid, Math.abs(side * joints[`${foot}Shin`].end.x - EDGE - at.feet[foot]!.x));
    }
  }
}

function expectUpThere(player: Watched, height: number): void {
  const { now, frames } = player;
  expect(Math.abs(now.centre.x)).toBeGreaterThan(EDGE);
  expectStanding({ ...now, headTop: now.headTop - height });
  expectIntact(frames);
  expect(say(player.watch.found)).toEqual([]);
  expect(player.deepest).toBeLessThan(BRUSHES);
  expect(player.slid).toBeLessThan(PLANTED);
}

const HEIGHTS = [0.3, 0.5, 0.7, 0.95, 1.1, 1.35];
const WEAPONS = [null, 'sword', 'rifle'] as const;
const SEEDS = [1, 2, 3];

describe.each(HEIGHTS)('ground %f m higher', height => {
  it.each(WEAPONS)('is got up on from standing, with %s', weapon => {
    for (const seed of SEEDS) for (const away of [0.3, 0.6]) for (const keys of [['up'], ['right', 'up']] as Key[][]) {
      const player = before(height, away, { seed, weapon });
      hold(player, ['right'], 0.02, height);
      hold(player, keys, 0.05, height);
      hold(player, [], 2.5, height);
      expectUpThere(player, height);
    }
  });

  it.each(WEAPONS)('is walked up on, with or without up held, with %s', weapon => {
    for (const seed of SEEDS) for (const keys of [['right'], ['right', 'up']] as Key[][]) {
      const player = before(height, 1.2, { seed, weapon });
      hold(player, keys, 2.6, height);
      hold(player, [], 1.8, height);
      expectUpThere(player, height);
    }
  });

  it.each(WEAPONS)('hardly slows him down at a run, jumping for it from anywhere or not at all, with %s', weapon => {
    for (const seed of SEEDS) for (const away of [0, 0.5, 1, 1.5, 2, 2.5]) {
      const player = before(height, 3.4, { seed, weapon });
      hold(player, ['run'], 0.02, height);
      if (away > 0) {
        hold(player, ['right'], 2, height, -away);
        hold(player, ['right', 'up'], 0.05, height);
      }
      hold(player, ['right'], 1.4, height);
      expect((NEAR_IT.before + NEAR_IT.after) / player.crossing, `from ${away}`).toBeGreaterThan(3.5);
      expect(player.slowest, `from ${away}`).toBeGreaterThan(1.4);
      hold(player, [], 1.8, height);
      expectUpThere(player, height);
    }
  });
});

describe('the ways up', () => {
  const ways = (height: number, runs: boolean, weapon: ItemKind | null = null): Set<string> => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const player = before(height, runs ? 3.4 : 0.4, { seed: seed * 31, weapon });
      hold(player, ['right', ...(runs ? ['run'] as const : [])], 0.02, height);
      if (runs) hold(player, ['right'], 1, height);
      else hold(player, ['up'], 0.05, height);
      for (const name of player.seen) seen.add(name);
    }
    return seen;
  };

  it.each([0.5, 0.7, 0.95, 1.1, 1.35])('are several at a run and from standing, %f m', height => {
    expect(ways(height, true).size).toBeGreaterThanOrEqual(4);
    expect(ways(height, false).size).toBeGreaterThanOrEqual(3);
  });

  it.each([0.5, 0.7, 0.95, 1.1, 1.35])('are more than one with a gun in his hand, %f m, and none that needs both of them', height => {
    for (const runs of [true, false]) {
      const seen = ways(height, runs, 'gun');
      expect(seen.size).toBeGreaterThanOrEqual(2);
      expect(RISES.filter(({ name, bare }) => bare && seen.has(name))).toEqual([]);
    }
  });

  it.each(RISES.flatMap(rise => (['right', 'left'] as const).map(way => [rise.name, way, rise] as const)))('%s, going %s', (_, way, rise) => {
    const [least, most] = rise.rises;
    for (const height of [Math.max(0.42, least + 0.02), (least + most) / 2, most - 0.02]) {
      const player = before(height, rise.runs ? 3.4 : 0.3, { way, rise });
      hold(player, rise.runs ? ['run'] : [way], 0.02, height);
      if (rise.runs) hold(player, [way], 1.4, height);
      else hold(player, ['up'], 0.05, height);
      hold(player, [], 2.5, height);
      expect([...player.seen]).toEqual([rise.name]);
      expectUpThere(player, height);
    }
  });

  it('are plain ones with somebody up there, and for enemies', () => {
    const { sim } = before(0.8, 1), [ledge] = sim.ledges, foe = sim.sendIn({ x: 5, y: 2.2, fights: false });
    const shy = (figure: typeof foe): boolean => Array.from({ length: 200 }, () => figure['pickRise'](ledge!, 0.8, true, sim)).some(rise => rise.shy);
    expect(shy(sim.stickman)).toBe(false);
    expect(shy(foe)).toBe(false);
    foe.hurt({ damage: 999, launch: [0, 0], spin: 0, knockdown: true }, 1, sim);
    expect(shy(sim.stickman)).toBe(true);
  });

  it('never take him by surprise in front of a crate', () => {
    const player = new Playtester({ props: false });
    player.sim['addCargo'](2, 0, 1);
    player.hold('right', 3);
    expect(player.now.centre.y).toBeLessThan(1.1);
    player.hold(['right', 'up'], 0.05);
    player.wait(1.5);
    expect(player.now.centre.y).toBeGreaterThan(1.7);
  });

  it('end the moment somebody hits him', () => {
    const player = before(1.1, 0.4);
    player.hold('up', 0.3);
    expect(player.now.action).toBe('climb');
    player.sim.stickman.hurt({ damage: 5, launch: [-1, 1], spin: 0, knockdown: false }, -1, player.sim);
    player.wait(0.05);
    expect(player.now.action).toBe('down');
    player.wait(2);
    expectIntact(player.frames);
  });
});

it.each([0.25, 0.35, 0.5])('turning round to a wall a little lower than his chest, %f m off, he rises onto it without freezing', away => {
  const height = 1.1, player = new Playtester({ props: false }), { sim } = player, { ragdoll } = sim.stickman, watch = new JankWatch();
  sim.build({ grounds: [{ from: EDGE, to: 16, y: height }], ledges: [{ x: EDGE, y: height, side: 1, wall: true }] });
  player.play('left 0.05, wait 0.6');
  const x = EDGE - away - ragdoll.centre().x;
  for (const body of ragdoll.all()) body.setPosition({ x: body.getPosition().x + x, y: body.getPosition().y });
  player.wait(0.4);
  let climbed = false;
  for (let i = 0; i < 2.4 / STEP; i++) {
    // up while he is still turning round
    player.hold(i >= 12 && i < 72 ? ['right', 'up'] : ['right'], STEP);
    watch.look(sim);
    climbed ||= sim.stickman.action === 'climb' && !sim.stickman['rising'];
  }
  expect(climbed).toBe(false);
  expect(ragdoll.floor().height).toBeCloseTo(height, 1);
  expect(say(watch.found)).toEqual([]);
});
