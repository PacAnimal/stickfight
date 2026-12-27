import { describe, expect, it } from 'vitest';
import { isOut } from '../../src/sim/arsenal.ts';
import { Level, type Interior, type Platform, type Stretch, type Way } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { Signpost } from '../../src/sim/signpost.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT, type Input } from '../../src/sim/stickman.ts';

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const DEEP = 72;
// low enough for a hand, with room for a handstand up there
const hangs = ({ from, to, y, thickness }: Platform, room: Interior): boolean => thickness > 0.1 && from > room.from && to < room.to && y - room.y > 1.6 && room.top - y > 2.2;

interface Place { level: Level; stretches: Stretch[]; gate: number }
function whole(seed: number, buildings?: number): Place {
  const level = new Level(seed, buildings), stretches: Stretch[] = [];
  const keep = (stretch: Stretch | null): void => void (stretch && stretches.push(stretch));
  for (let x = 20; !level.complex && x < 2000; x += 20) keep(level.grow(x));
  for (let down = 0; down < DEEP; down += 6) keep(level.grow(0, level.complex!.y - down));
  return { level, stretches, gate: level.complex!.from };
}
const places = SEEDS.map(seed => whole(seed));
const buildings = ({ level, gate }: Place): number => {
  const doors = level.interiors.filter(({ from, to, theme }) => to < gate && theme !== 'tunnel' && theme !== 'walkway' && level.pathAt((from + to) / 2) < Infinity);
  return new Set(doors.map(({ from }) => from)).size;
};
const underground = ({ level, gate }: Place) => level.interiors.filter(({ from, top, theme }) => from > gate && top < level.complex!.y && theme !== 'shaft');

describe('the way to the complex', () => {
  it('is the same for the same seed', () => {
    expect(whole(5).stretches).toEqual(whole(5).stretches);
  });

  it('takes more buildings for some than for others', () => {
    const gates = places.map(({ gate }) => gate);
    for (const place of places) expect(buildings(place)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...gates) - Math.min(...gates)).toBeGreaterThan(100);
  });

  it('often goes through a tunnel or a walkway, and always along the street', () => {
    const having = (theme: string): number => places.filter(({ level, gate }) => level.interiors.some(room => room.theme === theme && room.to < gate)).length;
    expect(having('tunnel')).toBeGreaterThan(SEEDS.length / 2);
    expect(having('walkway')).toBeGreaterThan(SEEDS.length / 2);
    for (const { level } of places) for (const { from, to, theme, y } of level.interiors) if (theme === 'tunnel') {
      expect(level.pathAt((from + to) / 2)).toBeGreaterThan(y + 3);
      expect(level.ladders.filter(ladder => ladder.x > from && ladder.x < to && ladder.from === y)).toHaveLength(2);
    }
  });
});

describe('looking round', () => {
  const found = (stretches: Stretch[], rooms: Interior[], kind: string): number => {
    const all = stretches.flatMap(({ fittings }) => fittings).filter(one => one.kind.endsWith(kind) && one.kind !== 'medicineCabinet');
    return rooms.filter(({ from, to, y }) => all.some(one => one.y === y && one.x > from && one.x < to)).length;
  };

  it.each(['Cabinet', 'healthKit'])('is worth it, but not always: more of every %s in rooms he could have gone past', kind => {
    const tally: Record<'street' | 'aside' | 'way' | 'deadEnd', [number, number]> = { street: [0, 0], aside: [0, 0], way: [0, 0], deadEnd: [0, 0] };
    const count = (where: keyof typeof tally, { stretches }: Place, rooms: Interior[]): void => {
      tally[where][0] += found(stretches, rooms, kind);
      tally[where][1] += rooms.length;
    };
    for (const place of places) {
      const { level, gate } = place, houses = level.interiors.filter(({ from, to, y }) => to < gate && !level.inBunker({ x: (from + to) / 2, y }) && (kind === 'healthKit' || isOut('gun', level.hardness({ x: (from + to) / 2, y })))), street = houses.filter(({ from, to, y }) => Math.abs(level.pathAt((from + to) / 2) - y) < 0.1);
      count('street', place, street);
      count('aside', place, houses.filter(room => !street.includes(room)));
      for (const room of underground(place)) {
        const landed = level.ways.filter(({ low }) => Math.abs(low - room.y) < 1e-6), on = level.ways.filter(({ y }) => y === room.y).map(({ x }) => x);
        if (on.length === 0) continue;
        const passed = landed.some(({ foot }) => {
          const next = on.sort((a, b) => Math.abs(a - foot) - Math.abs(b - foot))[0]!;
          return Math.min(foot, next) < room.to && Math.max(foot, next) > room.from;
        });
        count(passed ? 'way' : 'deadEnd', place, [room]);
      }
    }
    const share = ([some, all]: number[]): number => some! / all!;
    expect(share(tally.aside)).toBeGreaterThan(3 * share(tally.street));
    expect(share(tally.deadEnd)).toBeGreaterThan(3 * share(tally.way));
    for (const where of ['street', 'way'] as const) expect(share(tally[where])).toBeGreaterThan(0.02);
    for (const where of ['aside', 'deadEnd'] as const) {
      expect(share(tally[where])).toBeGreaterThan(0.2);
      expect(share(tally[where])).toBeLessThan(0.6);
    }
  });
});

describe('the complex', () => {
  it('has a way down from every floor, into a room', () => {
    for (const [i, place] of places.entries()) {
      const { level } = place, rooms = underground(place), floors = [...new Set(rooms.map(({ y }) => y))].sort((a, b) => b - a);
      expect(floors.length, `seed ${SEEDS[i]}`).toBeGreaterThan(7);
      for (const y of [level.complex!.y, ...floors.slice(0, -1)]) {
        const down = level.ways.filter(way => way.y === y && way.x > place.gate);
        expect(down.length).toBeGreaterThan(0);
        for (const { x, foot, low } of down) {
          expect(level.turns).toContainEqual({ x, y, go: 'down' });
          expect(rooms.some(({ from, to, y: floor }) => Math.abs(floor - low) < 1e-6 && foot > from + 0.5 && foot < to - 0.5), `way at ${x}, seed ${SEEDS[i]}`).toBe(true);
        }
      }
    }
  });

  it('goes down by ladders, shafts, holes and stairs', () => {
    const ways = places.flatMap(({ level }) => level.ways), some = (kind: string) => ways.filter(way => way.kind === kind);
    for (const kind of ['ladder', 'shaft', 'hole', 'stairs']) expect(some(kind).length / ways.length, kind).toBeGreaterThan(0.05);
    // nobody is hurt by it, and nobody runs across it without noticing
    for (const { y, low, above } of some('hole')) expect(y - low < 5.4 && above.to - above.from > 1.3).toBe(true);
    for (const { y, low } of some('shaft')) expect(y - low).toBeGreaterThan(7);
    for (const { level } of places) for (const { x, y, low } of level.ways.filter(({ kind }) => kind === 'ladder' || kind === 'shaft')) expect(level.ladders.some(ladder => ladder.x === x && ladder.to === y && Math.abs(ladder.from - low) < 1e-6)).toBe(true);
  });

  it('has nothing standing, hanging over nothing or posted where the floor is open or the stairs are', () => {
    for (const { level, stretches } of places) {
      const things = stretches.flatMap(({ things: some, fittings, posts }) => [...some, ...posts, ...fittings.filter(({ kind }) => kind !== 'lamp')]);
      for (const { kind, y, low, above, below } of level.ways) if (kind !== 'ladder') {
        const over = things.filter(({ x, y: at }) => Math.abs(at - y) < 1.5 && x > above.from && x < above.to), under = kind === 'stairs' ? things.filter(({ x, y: at }) => at > low - 0.1 && at < y - 0.5 && x > below.from && x < below.to) : [];
        expect([...over, ...under]).toEqual([]);
      }
    }
  });

  // rock that sticks up through a floor is a step nobody can see
  it('has nothing but air in its rooms', () => {
    for (const [i, place] of places.entries()) for (const room of [...underground(place), ...place.level.interiors.filter(({ theme }) => theme === 'shaft')]) {
      const { from, to, y, top } = room;
      // but for the lid on a shaft, and what there is to climb
      const rock = [...place.level.solids, ...place.level.platforms.filter(slab => slab.thickness > 0.1 && !hangs(slab, room)).map(({ from: left, to: right, y: high, thickness }) => ({ from: left, to: right, low: high - thickness, high }))];
      expect(rock.filter(solid => solid.from < to - 0.06 && solid.to > from + 0.06 && solid.low < top - 0.001 && solid.high > y + 0.001), `seed ${SEEDS[i]}, ${y}`).toEqual([]);
    }
  });

  it('has high halls now and then, with something to climb up on, one within reach of the next, or with an elevator to it', () => {
    let halls = 0, rooms = 0;
    for (const place of places) for (const room of underground(place)) {
      rooms++;
      const slabs = place.level.platforms.filter(slab => hangs(slab, room)).sort((a, b) => a.y - b.y);
      if (slabs.length === 0) continue;
      halls++;
      for (const slab of slabs) {
        const lifted = place.level.lifts.some(({ x, high, loft }) => loft && high === slab.y && x > slab.from && x < slab.to);
        if (!lifted) expect(slab.y - Math.max(room.y, ...slabs.filter(({ y }) => y < slab.y).map(({ y }) => y))).toBeLessThan(2.6);
        for (const { x, from, to } of place.level.ladders) if (from < room.top && to > room.y) expect(x < slab.from - 0.3 || x > slab.to + 0.3).toBe(true);
      }
    }
    expect(halls / rooms).toBeGreaterThan(0.12);
    expect(halls / rooms).toBeLessThan(0.6);
  });

  it('has neither doors nor walls on a ladder', () => {
    for (const { level, stretches, gate } of places) for (const thing of stretches.flatMap(({ things }) => things)) {
      if (thing.kind !== 'door' || thing.x < gate) continue;
      for (const { x, from, to } of level.ladders) if (thing.y > from - 0.1 && thing.y < to + 0.1) expect(Math.abs(x - thing.x)).toBeGreaterThan(0.6);
    }
  });

  it('has rooms with nobody, and rooms with a crowd', () => {
    const crowds = places.flatMap(place => underground(place).map(({ from, to, y }) => place.stretches.flatMap(({ posts }) => posts).filter(post => post.x > from && post.x < to && post.y >= y - 0.01 && post.y < y + 2).length));
    expect(Math.min(...crowds)).toBe(0);
    expect(Math.max(...crowds)).toBeGreaterThan(5);
    expect(new Set(crowds).size).toBeGreaterThan(5);
  });

  // the kinds of way down he used
  const descend = (seed: number, most: number): string[] => {
    const { sim } = new Playtester({ props: false, seed, level: true, buildings: 0, stage: 'base' }), { stickman } = sim, level = sim.level!, used: string[] = [];
    const press = (keys: Partial<Input>): void => {
      for (const { figure } of sim.crew) figure.ragdoll.all().forEach(body => body.setActive(false));
      sim.crew.length = 0;
      stickman.health = 100;
      sim.step({ ...NO_INPUT, ...keys });
    };
    let last = 0, stuck = 0, way: Way | undefined;
    for (let i = 0; i < 50 * most / STEP && used.length < most; i++) {
      const { x, y: middle } = stickman.ragdoll.centre(), { height } = stickman.ragdoll.floor(), site = level.complex;
      if (way && middle < way.low + 1.3 && stickman.grounded && !stickman.rung) {
        used.push(way.kind);
        way = undefined;
      }
      // he takes hold of the far edge of a hole
      if (stickman.rung || stickman.action === 'hang') {
        press({ down: i % 60 !== 0 });
        continue;
      }
      // the seed decides, so that all of them get used
      if (!way && site && x > site.from) way = level.ways.filter(({ y }) => Math.abs(y - height) < 1.2).sort((a, b) => a.x - b.x).at(seed % 2 ? 0 : -1);
      const climbs = way?.kind === 'ladder' || way?.kind === 'shaft', goal = !way ? x + 5 : climbs || way.kind === 'hole' ? way.x : way.foot, tap = i % 60 === 0, side = goal > x ? 1 : -1;
      const shut = sim.doors.some(door => !door.open && Math.abs(door.y - height) < 1 && (door.x - x) * side > 0 && (door.x - x) * side < 0.9);
      stuck = Math.abs(x - last) > 0.3 ? 0 : stuck + 1;
      if (stuck === 0) last = x;
      if (climbs && Math.abs(goal - x) < 0.15) press({ interact: tap });
      else press({ [side > 0 ? 'right' : 'left']: true, interact: shut && tap, up: stuck > 60 && tap });
    }
    expect(used.length, `seed ${seed}: ${used.join(', ')}, then ${way?.kind} at ${way?.x.toFixed(1)}. he is at ${stickman.ragdoll.centre().x.toFixed(1)}, ${stickman.ragdoll.floor().height.toFixed(1)}`).toBe(most);
    return used;
  };

  it('can be walked, climbed and fallen through, from the gate and down', () => {
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].flatMap(seed => descend(seed, 5)))).toEqual(new Set(['ladder', 'shaft', 'hole', 'stairs']));
  }, 120000);

  it('has nothing to climb without room to stand on it', () => {
    const tight = places.flatMap(({ stretches }, i) => {
      const slabs = stretches.flatMap(({ platforms }) => platforms), big = stretches.flatMap(({ things }) => things).flatMap(thing => thing.kind === 'crate' && thing.size >= 1 ? [thing] : []);
      return big.filter(({ x, y, size }) => slabs.some(slab => slab.from < x + size / 2 && slab.to > x - size / 2 && slab.y - slab.thickness > y + 0.1 && slab.y - slab.thickness < y + size + 1.9)).map(({ x, y }) => `seed ${SEEDS[i]} at ${x.toFixed(1)}, ${y.toFixed(1)}`);
    });
    expect(tight).toEqual([]);
  });

  it('has nobody waiting with his head in the ceiling', () => {
    const tight = places.flatMap(({ stretches }, i) => {
      const slabs = stretches.flatMap(({ platforms }) => platforms);
      return stretches.flatMap(({ posts }) => posts).filter(({ x, y }) => slabs.some(slab => slab.from < x && slab.to > x && slab.y - slab.thickness > y + 0.1 && slab.y - slab.thickness < y + 1.8)).map(({ x, y }) => `seed ${SEEDS[i]} at ${x.toFixed(1)}, ${y.toFixed(1)}`);
    });
    expect(tight).toEqual([]);
  });

  it('is pointed out by arrows, down and to either side', () => {
    const ways = new Set<number>();
    for (const { level, gate } of places) for (const { x, y } of level.turns.filter(turn => turn.x > gate)) for (const off of [-9, -4, 4, 9]) {
      if (x + off < gate) continue;
      const ragdoll = { centre: () => ({ x: x + off, y: y + 1 }), floor: () => ({ height: y, material: 'concrete' }) };
      const { arrow } = new Signpost({ stickman: { ragdoll }, level, crew: [] } as never);
      ways.add(arrow!.angle);
    }
    expect(ways.size).toBe(3);
  });
});
