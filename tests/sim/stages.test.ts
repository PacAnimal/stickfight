import { describe, expect, it } from 'vitest';
import { LIFT } from '../../src/sim/elevator.ts';
import { Level, type Stretch } from '../../src/sim/level.ts';
import { difficultyOf, levelOf } from '../../src/sim/temper.ts';

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

function whole(seed: number): { level: Level; stretches: Stretch[] } {
  const level = new Level(seed), stretches: Stretch[] = [];
  const keep = (stretch: Stretch | null): void => void (stretch && stretches.push(stretch));
  for (let x = 20; !level.complex && x < 3000; x += 20) keep(level.grow(x));
  for (let down = 0; down < 72; down += 6) keep(level.grow(0, level.complex!.y - down));
  return { level, stretches };
}
const places = SEEDS.map(whole);

describe('the way to the research complex', () => {
  it('goes down through a bunker of four to six floors', () => {
    const depths = new Set<number>();
    for (const { level } of places) {
      const { from, to, y, bottom } = level.bunker!;
      const floors = new Set(level.interiors.filter(room => room.from > from - 1 && room.to < to && room.theme !== 'shaft' && room.top < y).map(room => room.y));
      expect(floors.size).toBeGreaterThanOrEqual(4);
      expect(floors.size).toBeLessThanOrEqual(6);
      expect(Math.min(...floors)).toBeCloseTo(bottom);
      depths.add(floors.size);
    }
    expect(depths.size).toBe(3);
  });

  it('ends down there in a corridor with a lift, which works, and nothing else leads on', () => {
    for (const { level } of places) {
      const { bottom, to } = level.bunker!, main = level.lifts.filter(lift => lift.main);
      expect(main).toHaveLength(1);
      const lift = main[0]!, room = level.interiors.find(one => one.y === bottom && lift.x > one.from && lift.x < one.to)!;
      expect(lift.works).toBe(true);
      expect(lift.low).toBe(bottom);
      expect(lift.x).toBeLessThan(to);
      expect(room.dark).toBe(false);
      expect(room.to - lift.x).toBeLessThan(2);
      expect(room.to - room.from).toBeGreaterThan(5);
      expect(level.ways.filter(({ x, y }) => x < to && Math.abs(y - bottom) < 0.1)).toEqual([]);
    }
  });

  it('comes up indoors at the military base, on the level again', () => {
    for (const { level } of places) {
      const { y } = level.bunker!, { x, high } = level.lifts.find(lift => lift.main)!;
      expect(high).toBe(y);
      expect(level.pathAt(x)).toBe(y);
      expect(level.interiors.some(room => room.y === high && x - LIFT.front / 2 > room.from && x + LIFT.front / 2 < room.to)).toBe(true);
      expect(level.complex!.from).toBeGreaterThan(x + 40);
    }
  });

  it('is at difficulty 1 for one house, at 2 in the next, at 3 in the third, and a tenth harder in each one after that', () => {
    for (const { level } of places) {
      const { fronts, bunker } = level, at = (x: number): number => difficultyOf(level.hardness({ x, y: level.pathAt(x) }));
      expect(fronts.length).toBeGreaterThanOrEqual(8);
      for (const [i, front] of fronts.entries()) {
        const expected = i < 2 ? i + 1 : 3 + (i - 2) / 10;
        expect(level.interiors.some(({ from }) => Math.abs(from - front) < 0.5), `house ${i}`).toBe(true);
        for (const x of [front + 0.1, (fronts[i + 1] ?? bunker!.from) - 0.1]) expect(at(x)).toBeCloseTo(expected);
      }
      expect(at(0)).toBe(1);
    }
  });

  it('gets harder on the way down the bunker, from what it was in the street', () => {
    for (const { level } of places) {
      const { from, to, y, bottom } = level.bunker!, x = (from + to) / 2, street = level.hardness({ x: from - 0.1, y });
      const down = Array.from({ length: Math.floor(y - bottom - 1) }, (_, i) => level.hardness({ x, y: y - 1.1 - i }));
      expect(down).toEqual(down.toSorted((a, b) => a - b));
      expect(down[0]).toBeGreaterThanOrEqual(street);
      expect(down[0]! - street).toBeLessThan(0.05);
    }
  });

  it('gets to difficulty 5 at the base, and no sooner', () => {
    for (const { level } of places) {
      const { from, to, y, bottom } = level.bunker!, { x, high } = level.lifts.find(lift => lift.main)!;
      for (let at = 0; at < from; at += 5) expect(levelOf(level.hardness({ x: at, y: level.pathAt(at) }))).toBeLessThan(5);
      for (let down = y - 3; down >= bottom; down -= 1) expect(levelOf(level.hardness({ x: (from + to) / 2, y: down }))).toBeLessThan(5);
      expect(levelOf(level.hardness({ x, y: high }))).toBe(5);
      expect(levelOf(level.hardness({ x: level.complex!.from - 1, y }))).toBe(5);
    }
  });

  it('keeps the tanks for the research complex', () => {
    let found = 0;
    for (const { level, stretches } of places) for (const { kind, x } of stretches.flatMap(({ fittings }) => fittings)) if (kind === 'tank') {
      expect(x).toBeGreaterThan(level.complex!.from);
      found++;
    }
    expect(found).toBeGreaterThan(SEEDS.length);
  });
});

describe('elevators', () => {
  const all = places.flatMap(({ level, stretches }) => level.lifts.map(lift => ({ lift, level, stretches })));

  it('go straight from one floor to another, with a room round them at both ends', () => {
    for (const { lift: { x, low, high, loft }, level } of all) for (const y of [low, high]) {
      if (loft && y === high) continue;
      expect(level.interiors.some(room => Math.abs(room.y - y) < 1e-6 && x - LIFT.front / 2 > room.from && x + LIFT.button.x < room.to), `${x} ${y}`).toBe(true);
      expect(high - low).toBeGreaterThan(3);
    }
  });

  it('have nothing in front of them, neither furniture nor ladders nor doors nor holes', () => {
    for (const { lift: { x, low, high }, level, stretches } of all) for (const y of [low, high]) {
      const near = (at: { x: number; y: number }): boolean => Math.abs(at.y - y) < 0.1 && Math.abs(at.x - x) < LIFT.button.x;
      expect(stretches.flatMap(({ fittings }) => fittings).filter(one => one.kind !== 'lamp' && near(one))).toEqual([]);
      expect(stretches.flatMap(({ things }) => things).filter(one => one.kind === 'door' && near(one))).toEqual([]);
      expect(level.ladders.filter(ladder => ladder.from < y + 1 && ladder.to > y - 0.1 && Math.abs(ladder.x - x) < LIFT.button.x)).toEqual([]);
      expect(level.ways.filter(way => Math.abs(way.y - y) < 0.1 && way.above.to > x - LIFT.width / 2 && way.above.from < x + LIFT.width / 2)).toEqual([]);
    }
  });

  it('are set dressing too, most of them dead', () => {
    const others = all.filter(({ lift }) => !lift.main && !lift.loft), dead = others.filter(({ lift }) => !lift.works);
    expect(others.length).toBeGreaterThan(SEEDS.length);
    expect(dead.length).toBeGreaterThan(others.length * 0.4);
    expect(dead.length).toBeLessThan(others.length * 0.85);
  });

  it('go up to ledges in the halls that nobody can jump to', () => {
    const lofts = all.filter(({ lift }) => lift.loft);
    expect(lofts.length).toBeGreaterThan(SEEDS.length / 2);
    for (const { lift: { x, low, high, works }, level, stretches } of lofts) {
      const hall = level.interiors.find(room => Math.abs(room.y - low) < 1e-6 && x > room.from && x < room.to)!, ledge = level.platforms.find(slab => slab.y === high && x > slab.from && x < slab.to)!;
      expect(works).toBe(true);
      expect(high - low).toBeGreaterThan(3.2);
      expect(hall.top - high).toBeGreaterThan(LIFT.front);
      expect(ledge.from).toBeGreaterThan(hall.from);
      expect(ledge.to).toBeLessThan(hall.to);
      expect(x - ledge.from).toBeGreaterThan(LIFT.width / 2);
      expect(ledge.to - x).toBeGreaterThan(LIFT.button.x);
      expect(level.ladders.filter(ladder => ladder.x > ledge.from && ladder.x < ledge.to && ladder.from < high && ladder.to > low + 0.1)).toEqual([]);
      const there = stretches.flatMap(({ things, fittings, posts }) => [...things, ...fittings, ...posts]).filter(one => Math.abs(one.y - high) < 0.1 && one.x > ledge.from && one.x < ledge.to);
      expect(there.length).toBeGreaterThan(0);
    }
  });

  it('have somebody waiting in them now and then, ahead of him in those that work and behind him in the dead ones', () => {
    const waiting = all.flatMap(({ lift }) => lift.ambush ? [{ lift, ...lift.ambush }] : []);
    for (const when of ['ahead', 'behind']) expect(waiting.filter(one => one.when === when).length).toBeGreaterThan(SEEDS.length / 4);
    expect(waiting.length).toBeLessThan(all.length * 0.7);
    for (const { lift: { works, loft }, when, crew } of waiting) {
      expect(works).toBe(when === 'ahead');
      expect(loft).toBeUndefined();
      expect(crew.length).toBeGreaterThanOrEqual(2);
      expect(crew.length).toBeLessThanOrEqual(3);
    }
  });
});
