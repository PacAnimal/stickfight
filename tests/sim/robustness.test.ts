import { describe, expect, it } from 'vitest';
import { Playtester, type Key } from '../../src/sim/playtester.ts';
import type { Simulation } from '../../src/sim/simulation.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';
import { expectIntact, expectStanding } from './helpers.ts';

const KEYS = Object.keys(NO_INPUT) as Key[];

// mulberry32
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function mash(seed: number, seconds: number, look?: (sim: Simulation) => void): Playtester {
  const random = seeded(seed), player = new Playtester(), step = player.sim.step.bind(player.sim);
  if (look) player.sim.step = input => {
    step(input);
    look(player.sim);
  };
  while (player.sim.time < seconds) player.hold(KEYS.filter(() => random() < 0.2), 0.03 + random() * 0.5);
  return player;
}

describe('button mashing', () => {
  it.each(Array.from({ length: 24 }, (_, i) => i + 1))('survives seed %d and stands up afterwards', seed => {
    const player = mash(seed, 25);
    expectIntact(player.frames);
    // a bag still swinging would keep bumping him
    player.sim.world.destroyBody(player.sim.props.find(p => p.kind === 'bag')!.body);
    // long enough to get up again, had the last thing been a knockdown
    player.wait(6);
    expectStanding(player.now);
  });
});

it('never moves the bag further than it can swing in one step', () => {
  let last: { x: number; y: number } | null = null, jumped = 0;
  mash(9, 12, ({ props }) => {
    const { x, y } = props.find(({ kind }) => kind === 'bag')!.body.getPosition();
    if (last) jumped = Math.max(jumped, Math.hypot(x - last.x, y - last.y));
    last = { x, y };
  });
  expect(jumped).toBeLessThan(0.15);
});

describe('turning inside a tight spot', () => {
  const flips = Array.from({ length: 12 }, () => 'left 0.12, right 0.08, left+lightPunch 0.15, right+lightKick 0.1').join(',');

  it('keeps him in one piece, on his side of a shut door', () => {
    const player = new Playtester();
    player.goTo(-2.9);
    player.hold('left', 1.5);
    player.play(flips);
    expectIntact(player.frames);
    expect(player.now.centre.x).toBeGreaterThan(player.sim.doors[0]!.x);
    player.wait(3);
    expectStanding(player.now);
  });

  it('keeps him in one piece up against the bag', () => {
    const player = new Playtester();
    player.hold('right', 3);
    player.play(flips);
    expectIntact(player.frames);
  });

  it('gives his limbs their substance back', () => {
    const player = new Playtester();
    player.goTo(-2.9);
    player.hold('left', 1.5);
    player.play(flips);
    player.goTo(-1);
    for (const body of Object.values(player.sim.stickman.ragdoll.bodies)) expect(body.getFixtureList()!.getFilterMaskBits()).toBe(0xffff);
  });
});

it('replays identically', () => {
  const [a, b] = [mash(99, 15), mash(99, 15)];
  expect(b.frames.map(f => [f.centre, f.pose, f.events])).toEqual(a.frames.map(f => [f.centre, f.pose, f.events]));
});

it('rejects scripts it does not understand', () => {
  expect(() => new Playtester().play('fly 1')).toThrow('Bad playtest step');
  expect(() => new Playtester().play('left -1')).toThrow('Bad playtest step');
});
