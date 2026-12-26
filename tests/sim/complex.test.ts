import { describe, expect, it } from 'vitest';
import { Level, type Stretch } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { Signpost } from '../../src/sim/signpost.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT, type Input } from '../../src/sim/stickman.ts';

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const DEEP = 60;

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
const underground = ({ level, gate }: Place) => level.interiors.filter(({ from, top }) => from > gate && top < level.complex!.y);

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

describe('the complex', () => {
  it('has a way down from every floor, into a room', () => {
    for (const [i, place] of places.entries()) {
      const { level, gate } = place, rooms = underground(place), floors = [...new Set(rooms.map(({ y }) => y))].sort((a, b) => b - a);
      expect(floors.length, `seed ${SEEDS[i]}`).toBeGreaterThan(10);
      for (const y of [level.complex!.y, ...floors.slice(0, -1)]) {
        const down = level.turns.filter(turn => turn.x > gate && turn.y === y);
        expect(down.length).toBeGreaterThan(0);
        for (const { x } of down) {
          const ladder = level.ladders.find(one => one.x === x && one.to === y)!;
          expect(rooms.some(({ from, to, y: floor }) => Math.abs(floor - ladder.from) < 1e-6 && x > from + 0.5 && x < to - 0.5), `ladder at ${x}, seed ${SEEDS[i]}`).toBe(true);
        }
      }
    }
  });

  // rock that sticks up through a floor is a step nobody can see
  it('has nothing but air in its rooms', () => {
    for (const [i, place] of places.entries()) for (const { from, to, y, top } of underground(place)) {
      const rock = [...place.level.solids, ...place.level.platforms.map(({ from: left, to: right, y: high, thickness }) => ({ from: left, to: right, low: high - thickness, high }))];
      expect(rock.filter(solid => solid.from < to - 0.06 && solid.to > from + 0.06 && solid.low < top - 0.001 && solid.high > y + 0.001), `seed ${SEEDS[i]}, ${y}`).toEqual([]);
    }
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

  it.each([1, 2, 3, 4, 5, 6])('can be walked and climbed, from the gate and down, seed %i', seed => {
    const { sim } = new Playtester({ props: false, seed, level: true, buildings: 0 }), { stickman } = sim, level = sim.level!;
    const press = (keys: Partial<Input>): void => {
      for (const { figure } of sim.crew) figure.ragdoll.all().forEach(body => body.setActive(false));
      sim.crew.length = 0;
      stickman.health = 100;
      sim.step({ ...NO_INPUT, ...keys });
    };
    let floors = 0, last = 0, stuck = 0;
    for (let i = 0; i < 170 / STEP && floors < 4; i++) {
      const { x } = stickman.ragdoll.centre(), { height } = stickman.ragdoll.floor(), site = level.complex;
      if (stickman.rung) {
        press({ down: true });
        if (!stickman.rung) floors++;
        continue;
      }
      const down = site && x > site.from ? level.turns.filter(turn => turn.x > site.from && Math.abs(turn.y - height) < 1.2).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] : undefined;
      const goal = down?.x ?? x + 5, tap = i % 60 === 0, way = goal > x ? 1 : -1, shut = sim.doors.some(door => !door.open && Math.abs(door.y - height) < 1 && (door.x - x) * way > 0 && (door.x - x) * way < 0.9);
      stuck = Math.abs(x - last) > 0.3 ? 0 : stuck + 1;
      if (stuck === 0) last = x;
      if (down && Math.abs(goal - x) < 0.15) press({ interact: tap });
      else press({ [way > 0 ? 'right' : 'left']: true, interact: shut && tap, up: stuck > 60 && tap });
    }
    expect(floors, `at ${stickman.ragdoll.centre().x.toFixed(1)}, ${stickman.ragdoll.floor().height.toFixed(1)}`).toBe(4);
  }, 60000);

  it('is pointed out by arrows, down and to either side', () => {
    const ways = new Set<number>();
    for (const { level, gate } of places) for (const { x, y } of level.turns.filter(turn => turn.x > gate)) for (const off of [-4, 4]) {
      if (x + off < gate) continue;
      const ragdoll = { centre: () => ({ x: x + off, y: y + 1 }), floor: () => ({ height: y, material: 'concrete' }) };
      const { arrows } = new Signpost({ stickman: { ragdoll }, level, crew: [] } as never);
      for (const { angle } of arrows) ways.add(angle);
      expect(arrows.some(({ angle }) => angle < 0)).toBe(true);
    }
    expect(ways.size).toBe(3);
  });
});
