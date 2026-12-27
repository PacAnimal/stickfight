import { describe, expect, it } from 'vitest';
import { runShape } from '../../src/render/piping.ts';
import { Level } from '../../src/sim/level.ts';
import { holeIn, isWired, PIPE_KINDS, type Run } from '../../src/sim/piping.ts';
import { POWERS, type Decor } from '../../src/sim/scenery.ts';
import { Simulation } from '../../src/sim/simulation.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';
import { alone, eventsOf, hangDummy, pickUp } from './helpers.ts';
import { Playtester } from '../../src/sim/playtester.ts';

const levels = Array.from({ length: 20 }, (_, i) => {
  const level = new Level(i + 1, 0, 'base');
  for (let x = 20; !level.complex; x += 20) level.grow(x);
  const { y } = level.complex!;
  for (let down = 0; down < 40; down += 6) level.grow(0, y - down);
  return level;
});
const runs = levels.flatMap(level => level.runs);

describe('pipes and cables', () => {
  it('come in at least twenty kinds, and all of them are used', () => {
    expect(PIPE_KINDS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(runs.map(({ kind }) => kind))).toEqual(new Set(PIPE_KINDS));
    expect(PIPE_KINDS.filter(isWired).length).toBeGreaterThan(5);
  });

  it('are level or upright all the way', () => {
    for (const { points } of runs) for (const [i, b] of points.slice(1).entries()) expect(points[i]!.x === b.x || points[i]!.y === b.y).toBe(true);
  });

  it('go through whole floors, and often on to the floor above', () => {
    const crossing = levels.map(level => level.runs.filter(({ points }) => level.platforms.some(slab => slab.y < level.complex!.y && Math.max(...points.map(({ y }) => y)) > slab.y && Math.min(...points.map(({ y }) => y)) < slab.y - slab.thickness && points.some(({ x }) => x > slab.from && x < slab.to))));
    for (const some of crossing) expect(some.length).toBeGreaterThan(3);
    expect(runs.filter(({ points: [a, b] }) => Math.abs(a!.x - b!.x) > 15).length / levels.length).toBeGreaterThan(8);
  });

  it('never stick out of the rooms they are in', () => {
    for (const level of levels) for (const { points } of level.runs) for (const { x, y } of points) {
      expect(level.interiors.some(room => x >= room.from - 0.06 && x <= room.to + 0.06 && y > room.y && y <= room.top + 0.01), `${x}, ${y}`).toBe(true);
    }
  });

  it.each(PIPE_KINDS)('can be as long as it likes: %s', kind => {
    const pieces = (long: number): number => runShape({ kind, points: [{ x: 0, y: 0 }, { x: long, y: 0 }] }, -100, 100).length;
    expect(pieces(40)).toBeGreaterThan(2.5 * pieces(10));
    const xs = runShape({ kind, points: [{ x: 0, y: 0 }, { x: 12, y: 0 }] }, -100, 100).flatMap(({ points }) => points.map(({ x }) => x));
    expect(Math.min(...xs)).toBeGreaterThan(-0.15);
    expect(Math.max(...xs)).toBeGreaterThan(11.4);
    expect(Math.max(...xs)).toBeLessThan(12.15);
    // only what is in the picture
    expect(runShape({ kind, points: [{ x: 0, y: 0 }, { x: 400, y: 0 }] }, 100, 110).length).toBeLessThan(pieces(16));
  });

  it('are hit where a bullet goes through them first', () => {
    const run: Run = { kind: 'steel', points: [{ x: 0, y: 3 }, { x: 5, y: 3 }, { x: 5, y: 8 }] };
    expect(holeIn(run, { x: 9, y: 5 }, { x: 1, y: 5 })).toEqual({ x: 5, y: 5 });
    expect(holeIn(run, { x: 2, y: 1 }, { x: 2, y: 9 })).toEqual({ x: 2, y: 3 });
    expect(holeIn(run, { x: 9, y: 1 }, { x: 1, y: 1 })).toBeNull();
    expect(holeIn(run, { x: 9, y: 5 }, { x: 6, y: 5 })).toBeNull();
  });
});

describe('a fuse box', () => {
  const strike = (sim: Simulation, thing: Decor, strength: number): void => void (sim as unknown as { strike(thing: Decor, strength: number, way: number): boolean }).strike(thing, strength, 1);
  const lit = (sim: Simulation): number => sim.lamps.filter(lamp => lamp.lit).length;
  const room = (x: number): Playtester => {
    const player = new Playtester({ props: false });
    player.sim.build({ fittings: [{ kind: POWERS, x, y: 0 }, ...[-2, 1, 4].map(at => ({ kind: 'lamp' as const, x: at, y: 3 }))] });
    player.wait(0.2);
    return player;
  };

  it('puts out every lamp in the room when a bullet goes through it', () => {
    const player = new Playtester();
    pickUp(player, 'gun');
    const { x } = player.now.centre, { facing } = player.sim.stickman.ragdoll;
    player.sim.build({ fittings: [{ kind: POWERS, x: x + facing * 2.2, y: 0 }, { kind: 'lamp', x, y: 3 }] });
    player.wait(0.2);
    expect(lit(player.sim)).toBe(1);
    const frames = player.play('lightPunch 0.05, wait 0.6');
    expect(eventsOf(frames, 'wreck')).toContainEqual(expect.objectContaining({ what: POWERS }));
    expect(lit(player.sim)).toBe(0);
    player.wait(2);
    expect(lit(player.sim)).toBe(0);
  });

  it('only makes them flicker when it is knocked, and gives up at the second', () => {
    const player = room(0.75);
    let flickered = false;
    strike(player.sim, player.sim.decor[0]!, 1);
    for (let i = 0; i < 80; i++) {
      player.wait(1 / 120);
      flickered ||= lit(player.sim) === 0;
    }
    expect(flickered).toBe(true);
    expect(lit(player.sim)).toBe(3);
    player.wait(1);
    strike(player.sim, player.sim.decor[0]!, 1);
    player.wait(1);
    expect(lit(player.sim)).toBe(0);
  });

  it('leaves its own room in the dark, and the others as they were', () => {
    const sim = new Simulation({ level: true, seed: 2, buildings: 0, stage: 'base' }), level = sim.level!;
    const { shift } = sim.stickman.ragdoll as unknown as { shift(dx: number, dy: number): void };
    const go = (x: number, y: number): void => {
      const at = sim.stickman.ragdoll.centre();
      shift.call(sim.stickman.ragdoll, x - at.x, y + 0.97 - at.y);
      sim.stickman.health = 100;
      sim.step(NO_INPUT);
    };
    for (let x = 0; !level.complex; x += 12) go(x, level.pathAt(x));
    for (let down = 0; down < 40; down += 6) go(level.complex!.from + 3, level.complex!.y - down);
    const inside = (one: (typeof level.interiors)[number], { x, y }: { x: number; y: number }): boolean => x > one.from && x < one.to && y > one.y && y < one.top;
    const box = sim.decor.find(thing => thing.kind === POWERS && level.interiors.some(one => inside(one, thing.middle) && !one.dark))!, here = level.interiors.find(one => inside(one, box.middle))!;
    const before = level.interiors.filter(one => one.dark).length;
    strike(sim, box, 5);
    expect(here.dark).toBe(true);
    expect(level.interiors.filter(one => one.dark).length).toBe(before + 1);
    for (const lamp of sim.lamps) expect(lamp.dead).toBe(inside(here, { x: lamp.x, y: lamp.y - 0.1 }));
  });

  it('is a switch for nothing in the arena without lamps', () => {
    const player = alone();
    player.sim.build({ fittings: [{ kind: POWERS, x: 0.75, y: 0 }] });
    hangDummy(player, 0.95);
    expect(eventsOf(player.play('heavyPunch 0.05, wait 1'), 'wreck').length).toBe(1);
  });
});
