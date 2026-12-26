import { beforeAll, describe, expect, test } from 'vitest';
import { BULLET_LEAN, DIVE_SHOT, LOW_PUNCHES, PUSHED_OFF, RISING_UPPERCUT, SLIDE_KICK, SWORD_SLIDES, type AttackKind, type Move } from '../../src/sim/attacks.ts';
import { capture } from '../../src/sim/playtester.ts';
import { LEAPS } from '../../src/sim/climbs.ts';
import { SHOTGUN_COUPS } from '../../src/sim/duels.ts';
import { Showdown } from '../../src/sim/showdown.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { BONE_NAMES } from '../../src/sim/skeleton.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

const LONGEST_SECONDS = 140;
const TIMEOUT = 600_000;

function watch(seed: number) {
  const show = new Showdown(seed), { sim } = show, hero = sim.stickman;
  const seen = { attacks: new Set<AttackKind>(), sides: new Set<number>(), weapons: new Set<string>(), thrown: 0, shots: 0, sweeps: 0, crowd: 0, gap: 0, heroDied: false };
  let before = new Map<string, number>();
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
    // a single step is over before anybody can see it
    const gaps = new Map(sim.figures().flatMap(({ number, ragdoll }) => BONE_NAMES.map(name => [`${number} ${name}`, ragdoll.gap(name)] as const)));
    for (const [joint, gap] of gaps) seen.gap = Math.max(seen.gap, Math.min(gap, before.get(joint) ?? 0));
    before = gaps;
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

test('shows off what he can do besides fighting', () => {
  const moves = new Set<Move>(), plans = new Set<unknown>(), seen = { leant: 0, climbed: 0, scooped: 0, smoked: 0, dived: 0 };
  for (const seed of [1, 2, 3]) {
    const show = new Showdown(seed), hero = show.sim.stickman;
    let leant = false, climbed = false, scooped = false, smoked = false, dived = false;
    while (!show.done && show.sim.time < LONGEST_SECONDS) {
      show.step();
      const move = hero.attack?.strikes[0]?.move;
      if (move) moves.add(move);
      plans.add(hero.attack?.duel?.plan);
      leant ||= hero['showing']?.taunt === BULLET_LEAN;
      climbed ||= hero.action === 'climb';
      scooped ||= hero.action === 'slide' && hero.holding?.kind === 'gun';
      dived ||= move === DIVE_SHOT && show.sim.events.some(({ kind }) => kind === 'shot');
      smoked ||= hero.cigarette?.lit === true;
    }
    for (const [name, did] of Object.entries({ leant, climbed, scooped, smoked, dived })) if (did) seen[name as keyof typeof seen]++;
  }
  expect(seen).toMatchObject({ leant: 3, climbed: 3, smoked: 3 });
  expect(seen.scooped).toBeGreaterThan(0);
  expect(seen.dived).toBeGreaterThan(0);
  for (const move of [SLIDE_KICK, PUSHED_OFF]) expect(moves).toContain(move);
  for (const choices of [Object.values(SWORD_SLIDES).flat(), LEAPS.map(leap => leap.move)]) expect(choices.some(choice => moves.has(choice))).toBe(true);
  expect(SHOTGUN_COUPS.some(plan => plans.has(plan))).toBe(true);
}, TIMEOUT);

test('punches from below as well, all three ways within a few fights', () => {
  const seen = { jabs: 0, uppercuts: 0, rising: 0 };
  for (const seed of [1, 2, 3]) {
    const show = new Showdown(seed), hero = show.sim.stickman;
    while (!show.done && show.sim.time < LONGEST_SECONDS) {
      show.step();
      const strike = hero.attack?.strikes[0];
      for (const event of show.sim.events) {
        if (event.kind !== 'hit' || !strike) continue;
        if (strike.move === RISING_UPPERCUT) seen.rising++;
        else if (LOW_PUNCHES.lightPunch.includes(strike.move)) seen.jabs++;
        else if (LOW_PUNCHES.heavyPunch.includes(strike.move)) seen.uppercuts++;
      }
    }
  }
  expect(seen.jabs).toBeGreaterThan(1);
  expect(seen.uppercuts).toBeGreaterThan(0);
  expect(seen.rising).toBeGreaterThan(0);
}, TIMEOUT);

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

// once with nobody to start an opening on, once with the shotgun used up before its turn
test.each([174, 196])('fight %i ends as well', seed => {
  const show = new Showdown(seed);
  while (!show.done && show.sim.time < LONGEST_SECONDS) show.step();
  expect(show.done).toBe(true);
}, TIMEOUT);
