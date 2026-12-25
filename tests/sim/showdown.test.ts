import { beforeAll, describe, expect, test } from 'vitest';
import type { AttackKind } from '../../src/sim/attacks.ts';
import { capture } from '../../src/sim/playtester.ts';
import { Showdown } from '../../src/sim/showdown.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { BONE_NAMES } from '../../src/sim/skeleton.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

const LONGEST_SECONDS = 90;
const TIMEOUT = 600_000;

function watch(seed: number) {
  const show = new Showdown(seed), { sim } = show, hero = sim.stickman;
  const seen = { attacks: new Set<AttackKind>(), sides: new Set<number>(), weapons: new Set<string>(), thrown: 0, shots: 0, sweeps: 0, crowd: 0, gap: 0, heroDied: false };
  while (!show.done && sim.time < LONGEST_SECONDS) {
    show.step();
    if (hero.attack) {
      seen.attacks.add(hero.attack.kind);
      seen.sides.add(hero.ragdoll.facing);
    }
    if (hero.holding) seen.weapons.add(hero.holding.kind);
    for (const event of sim.events) {
      if (event.kind === 'hit' && event.thrown) seen.thrown++;
      if (event.kind === 'shot') seen.shots++;
      if (event.kind === 'hit' && hero.attack?.strikes[0]!.move.low) seen.sweeps++;
    }
    seen.crowd = Math.max(seen.crowd, sim.crew.filter(({ figure }) => !figure.dead).length);
    seen.heroDied ||= hero.dead;
    for (const { ragdoll } of sim.figures()) for (const name of BONE_NAMES) seen.gap = Math.max(seen.gap, ragdoll.gap(name));
  }
  return { show, seen };
}

describe.each([1, 2, 3])('fight scene %i', seed => {
  let result: ReturnType<typeof watch>;
  beforeAll(() => { result = watch(seed); }, TIMEOUT);

  test('ends with him the last one standing', () => {
    expect(result.show.done).toBe(true);
    expect(result.seen.heroDied).toBe(false);
    expect(result.show.sim.crew.filter(({ figure }) => !figure.dead)).toEqual([]);
  });

  test('has everything in it', () => {
    const { attacks, sides, weapons, thrown, shots, sweeps, crowd } = result.seen;
    expect([...attacks].sort()).toEqual(['heavyKick', 'heavyPunch', 'lightKick', 'lightPunch']);
    expect([...sides].sort()).toEqual([-1, 1]);
    expect([...weapons].sort()).toEqual(['gun', 'rifle', 'shotgun', 'sword']);
    expect(thrown).toBeGreaterThan(4);
    expect(shots).toBeGreaterThan(3);
    expect(sweeps).toBeGreaterThan(0);
    expect(crowd).toBeGreaterThan(2);
  });

  test('keeps everybody in one piece', () => {
    expect(result.seen.gap).toBeLessThan(0.1);
  });
});

test('the same seed is the same fight', () => {
  const [a, b] = [new Showdown(5), new Showdown(5)];
  for (let i = 0; i < 6 / STEP; i++) for (const show of [a, b]) show.step();
  expect(capture(a.sim)).toEqual(capture(b.sim));
}, TIMEOUT);

test('the crew never hurt each other', () => {
  const sim = new Simulation({ props: false });
  const crew = [1.5, 1.9, 2.3].map(x => sim.sendIn({ x }));
  sim.stickman.health = 1e6;
  for (let i = 0; i < 6 / STEP; i++) sim.step(NO_INPUT);
  expect(sim.stickman.health).toBeLessThan(1e6);
  expect(crew.map(({ health }) => health)).toEqual([100, 100, 100]);
}, TIMEOUT);
