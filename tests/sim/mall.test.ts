import { describe, expect, it } from 'vitest';
import { heightOn } from '../../src/sim/escalator.ts';
import { Level, type Stretch } from '../../src/sim/level.ts';
import { SHOPS } from '../../src/sim/rooms.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { difficultyOf } from '../../src/sim/temper.ts';
import { Hero } from '../../src/sim/hero.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8], PAST = 40;

function mallOf(seed: number): { level: Level; stretches: Stretch[]; from: number; to: number } {
  const level = new Level(seed), stretches: Stretch[] = [];
  for (let x = 10; !level.mall || x < level.mall.to + PAST; x += 10) stretches.push(...[level.grow(x, -20)].filter(one => one !== null));
  return { level, stretches, ...level.mall };
}

describe.each(SEEDS)('the mall of seed %i', seed => {
  const { level, stretches, from, to } = mallOf(seed), inside = ({ x }: { x: number }): boolean => x > from && x < to;
  const things = stretches.flatMap(stretch => stretch.things), floors = [...new Set(level.interiors.filter(one => one.from > from - 0.1 && one.to < to + 0.1).map(({ y }) => y))].sort((a, b) => a - b);

  it('comes with difficulty 3, and is large', () => {
    expect(difficultyOf(level.hardness({ x: from + 1, y: floors[0]! }))).toBeGreaterThanOrEqual(3);
    expect(to - from).toBeGreaterThan(100);
    expect(floors).toHaveLength(3);
  });

  it('has shops of every kind, carts and elevators that work', () => {
    const themes = new Set(level.interiors.filter(one => one.from > from - 0.1 && one.to < to + 0.1).map(({ theme }) => theme));
    expect(SHOPS.filter(shop => themes.has(shop)).length).toBeGreaterThanOrEqual(6);
    expect(things.filter(thing => thing.kind === 'cart' && inside(thing)).length).toBeGreaterThan(2);
    expect(stretches.flatMap(({ lifts }) => lifts).filter(lift => inside(lift) && lift.works)).toHaveLength(3);
  });

  it('is crossed by escalator, up to the top and down again, without a gap', () => {
    const belts = level.belts.filter(({ main }) => main);
    expect(belts.map(({ up }) => up)).toEqual([1, 1, -1, -1]);
    for (const belt of belts) for (const x of [belt.from, belt.to]) expect(floors.some(y => Math.abs(y - heightOn(belt, x)!) < 0.25), `${x}`).toBe(true);
    for (let x = from + 0.5; x < to; x += 0.1) expect(Math.abs(level.pathAt(x) - level.pathAt(x - 0.1))).toBeLessThan(0.4);
  });

  it('is the only one', () => {
    const { mall } = level;
    for (let x = to + PAST; x < to + 400; x += 10) level.grow(x, -20);
    expect(level.mall).toBe(mall);
  });
});

describe('somebody in the mall', () => {
  it.each([1, 2, 3, 4])('gets through it, seed %i', seed => {
    const sim = new Simulation({ seed, level: true }), hero = new Hero(), { ragdoll } = sim.stickman, { from, to, stretches } = mallOf(seed);
    expect(stretches.length).toBeGreaterThan(0);
    const alone = (): void => {
      (sim as unknown as { posts: unknown[] }).posts = [];
      for (const { figure } of sim.crew) sim['dismiss'](figure);
    };
    for (let x = 10; x <= from; x += 8) sim['explore'](x);
    alone();
    const at = ragdoll.centre(), start = from - 5;
    ragdoll['shift'](start - at.x, sim.level!.pathAt(start) + 1 - at.y);
    let highest = -Infinity;
    for (let i = 0; i < 200 / STEP && ragdoll.centre().x < to + 1; i++) {
      sim.step(hero.press(sim));
      alone();
      highest = Math.max(highest, ragdoll.floor().height);
    }
    expect(ragdoll.centre().x).toBeGreaterThan(to);
    expect(highest - sim.level!.pathAt(from - 1)).toBeGreaterThan(8);
  });
});
