import { describe, expect, it } from 'vitest';
import type { Interior } from '../../src/sim/level.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT, type Input } from '../../src/sim/stickman.ts';
import { alone } from './helpers.ts';

const HOLE = { from: 2, to: 3.4 }, UPSTAIRS = 3.6;
// a floor with a hole in it, above the arena
const holed = (enemy: { x: number; y: number }) => {
  const player = alone(), { sim } = player;
  sim.build({
    platforms: [{ from: -4, to: HOLE.from, y: UPSTAIRS, thickness: 0.3 }, { from: HOLE.to, to: 9, y: UPSTAIRS, thickness: 0.3 }],
    ledges: [{ x: HOLE.from, y: UPSTAIRS, side: -1, wall: false }, { x: HOLE.to, y: UPSTAIRS, side: 1, wall: false }],
  });
  sim.sendIn({ x: enemy.x, y: enemy.y + 1.5, alert: true });
  return player;
};
const put = ({ ragdoll }: Simulation['stickman'], x: number, floor: number): void => {
  const at = ragdoll.centre();
  (ragdoll as unknown as { shift(dx: number, dy: number): void }).shift(x - at.x, floor + 0.97 - at.y);
};

describe('a room full of people', () => {
  type Crowded = { seed: number; sim: Simulation; room: Interior; everybody: number };
  function* crowded(): Generator<Crowded, undefined> {
    for (let seed = 1; seed <= 80; seed++) {
      const sim = new Simulation({ level: true, seed, buildings: 0, stage: 'base' }), level = sim.level!;
      for (let x = 0; !level.complex; x += 12) {
        put(sim.stickman, x, level.pathAt(x));
        sim.step(NO_INPUT);
      }
      const posts = (sim as unknown as { posts: { x: number; y: number }[] }).posts;
      for (let down = 0; down < 20; down += 6) {
        put(sim.stickman, level.complex!.from + 3, level.complex!.y - down);
        sim.step(NO_INPUT);
      }
      const waiting = ({ from, to, y, top }: Interior): number => posts.filter(post => post.x > from && post.x < to && post.y > y - 0.1 && post.y < top).length;
      const room = level.interiors.filter(({ top }) => top < level.complex!.y).find(one => waiting(one) >= 7);
      if (room) yield { seed, sim, room, everybody: waiting(room) };
    }
  }
  const rooms = crowded();

  it.each(['first', 'second', 'third'])('all come for him, but only fight a few at a time: the %s of them', () => {
    const { seed, sim, room, everybody } = rooms.next().value!;
    put(sim.stickman, (room.from + room.to) / 2, room.y);
    const there = () => sim.crew.filter(({ figure, asleep }) => {
      const { x, y } = figure.ragdoll.centre();
      return !asleep && x > room.from && x < room.to && y > room.y && y < room.top;
    });
    // with a wall behind him they all queue up on one side
    const queue = Math.max(4, everybody * 0.55);
    let most = 0, fighting = 0;
    const met = new Set<number>();
    for (let i = 0; i < 28 / STEP && (i < 14 / STEP || met.size < everybody - 1); i++) {
      const { stickman } = sim, at = stickman.ragdoll.centre().x;
      stickman.health = 100;
      // or they blow him out of the room
      for (const { figure } of sim.crew) figure.grenades = 0;
      sim.step(NO_INPUT);
      most = Math.max(most, there().length);
      fighting = Math.max(fighting, there().filter(({ figure }) => figure.attack).length);
      for (const { figure } of there()) if (Math.abs(figure.ragdoll.centre().x - at) < queue) met.add(figure.number);
    }
    expect(most, `seed ${seed}`).toBeGreaterThanOrEqual(everybody);
    expect(met.size, `seed ${seed}`).toBeGreaterThanOrEqual(everybody - 1);
    expect(fighting).toBeLessThan(5);
  });
});

describe('a hole in the floor', () => {
  it('is no way out: whoever is above comes down through it', () => {
    const player = holed({ x: 0, y: UPSTAIRS }), { sim } = player;
    put(sim.stickman, 6, 0);
    for (let i = 0; i < 8 / STEP; i++) sim.step(NO_INPUT);
    expect(sim.crew[0]!.figure.ragdoll.centre().y).toBeLessThan(1.6);
  });

  it.each([1.6, 1.2])('takes a run-up from a standing start at %f', x => {
    const { sim } = holed({ x, y: UPSTAIRS });
    put(sim.stickman, 6, UPSTAIRS);
    let lowest = Infinity, furthest = -Infinity;
    // once across he may knock the other one off the far end, and come back for him
    for (let i = 0; i < 6 / STEP; i++) {
      sim.step(NO_INPUT);
      lowest = Math.min(lowest, sim.crew[0]!.figure.ragdoll.centre().y);
      furthest = Math.max(furthest, sim.crew[0]!.figure.ragdoll.centre().x);
    }
    expect(lowest).toBeGreaterThan(UPSTAIRS);
    expect(furthest).toBeGreaterThan(HOLE.to);
  });

  it('is crossed by somebody who wants to get to the other side', () => {
    const player = holed({ x: 0, y: UPSTAIRS }), { sim } = player;
    put(sim.stickman, 6, UPSTAIRS);
    let lowest = Infinity;
    for (let i = 0; i < 6 / STEP; i++) {
      sim.stickman.health = 100;
      sim.step(NO_INPUT);
      lowest = Math.min(lowest, sim.crew[0]!.figure.ragdoll.centre().y);
    }
    expect(sim.crew[0]!.figure.ragdoll.centre().x).toBeGreaterThan(HOLE.to);
    // by the edge if need be, but never all the way down
    expect(lowest).toBeGreaterThan(1.6);
  });

  it('is fallen through by walking, and jumped over by running', () => {
    const across = (keys: Partial<Input>, jumps: boolean): number => {
      const { sim } = holed({ x: 8, y: 0 });
      sim.crew.length = 0;
      put(sim.stickman, 0, UPSTAIRS);
      for (let i = 0; i < 4 / STEP; i++) {
        const { x } = sim.stickman.ragdoll.centre();
        sim.step({ ...NO_INPUT, ...(sim.stickman.action === 'hang' ? { down: i % 40 === 0 } : { ...(x < 6 && keys), up: jumps && x > HOLE.from - 0.5 && x < HOLE.from }) });
      }
      return sim.stickman.ragdoll.centre().y;
    };
    expect(across({ right: true }, false)).toBeLessThan(1.6);
    expect(across({ right: true, run: true }, true)).toBeGreaterThan(UPSTAIRS);
  });
});

it('lets one of them slide under a mate in the way, and not up onto him', () => {
  const player = alone(), { sim } = player, [first, second] = [sim.sendIn({ x: 2, fights: false }), sim.sendIn({ x: 2.3, fights: false })];
  player.wait(0.3);
  const touching = { getFixtureA: () => first!.ragdoll.bodies.torso.getFixtureList(), getFixtureB: () => second!.ragdoll.bodies.nearThigh.getFixtureList(), setFriction: () => {}, getWorldManifold: () => ({ normal: { x: 0, y: 1 } }) };
  first!['enter']('slide', 0);
  expect(sim['lifts'](touching as unknown as Parameters<Simulation['lifts']>[0])).toBe(true);
});

it('lets one of them skid round past the head of a mate in the way, rather than knock his arm about on it', () => {
  const player = alone(), { sim } = player, [first, second] = [sim.sendIn({ x: 2, fights: false }), sim.sendIn({ x: 2.3, fights: false })];
  player.wait(0.3);
  const touching = { getFixtureA: () => first!.ragdoll.bodies.nearUpperArm.getFixtureList(), getFixtureB: () => second!.ragdoll.bodies.head.getFixtureList(), setFriction: () => {}, getWorldManifold: () => ({ normal: { x: 1, y: 0 } }) };
  first!['enter']('skid', 0);
  expect(sim['lifts'](touching as unknown as Parameters<Simulation['lifts']>[0])).toBe(true);
});

it('lets the head of one of them skidding round go past the arm of a mate in the way', () => {
  const player = alone(), { sim } = player, [first, second] = [sim.sendIn({ x: 2, fights: false }), sim.sendIn({ x: 2.3, fights: false })];
  player.wait(0.3);
  const touching = { getFixtureA: () => first!.ragdoll.bodies.head.getFixtureList(), getFixtureB: () => second!.ragdoll.bodies.nearUpperArm.getFixtureList(), setFriction: () => {}, getWorldManifold: () => ({ normal: { x: 1, y: 0 } }) };
  first!['enter']('skid', 0);
  expect(sim['lifts'](touching as unknown as Parameters<Simulation['lifts']>[0])).toBe(true);
});
