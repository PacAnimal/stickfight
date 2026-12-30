import { describe, expect, it } from 'vitest';
import { doorShape, terrainShapes } from '../../src/render/shapes.ts';
import { doorArt, lampShape } from '../../src/render/world.ts';
import { Door } from '../../src/sim/items.ts';
import { Level } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Point } from '../../src/sim/ragdoll.ts';
import { Lamp } from '../../src/sim/scenery.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

describe('a floor with a ladder through it', () => {
  it('has a hole there, drawn over whoever climbs', () => {
    let holes = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const level = new Level(seed);
      level.grow(200);
      const shapes = terrainShapes(level, -10, 220, -20), xs = (outline: { x: number }[]): [number, number] => [Math.min(...outline.map(({ x }) => x)), Math.max(...outline.map(({ x }) => x))];
      for (const hole of shapes.holes) {
        const [left, right] = xs(hole);
        expect(level.ladders.some(({ x }) => x > left && x < right)).toBe(true);
        for (const slab of shapes.slabs.filter(([corner]) => Math.abs(corner!.y - hole[0]!.y) < 0.01)) {
          const [from, to] = xs(slab);
          expect(to <= left + 0.01 || from >= right - 0.01).toBe(true);
        }
      }
      holes += shapes.holes.length;
    }
    expect(holes).toBeGreaterThan(5);
  });
});

it('a door has panels, hinges and a handle once it is open', () => {
  const { sim } = new Playtester();
  const [door] = sim.doors, shut = doorArt(door!).length;
  door!.toggle([], 1);
  for (let i = 0; i < 120; i++) sim.step(NO_INPUT);
  expect(doorArt(door!).length).toBeGreaterThan(shut + 6);
});

it('an open door is seen from above as he is: its free edge stands higher while it is further away, and it ends facing us, as wide as it is', () => {
  const { sim } = new Playtester(), [door] = sim.doors;
  const edges = [0.3, 0.6, 1].map(swing => {
    door!.swing = swing;
    const [hinge, top, far, free] = doorShape(door!) as [Point, Point, Point, Point];
    return { rises: far.y - top.y, wide: Math.abs(free.x - hinge.x) };
  });
  expect(edges[0]!.rises).toBeGreaterThan(edges[1]!.rises);
  expect(edges[1]!.rises).toBeGreaterThan(0);
  expect(edges[2]!.rises).toBeCloseTo(0);
  expect(edges[2]!.wide).toBeCloseTo(Door.width + Door.thickness);
});

it('lamps come in several kinds, all with a bulb that breaks', () => {
  const looks = new Set(Array.from({ length: 12 }, (_, style) => {
    const lamp = new Lamp(0, 3, 0, true, style), whole = JSON.stringify(lampShape(lamp));
    lamp.broken = true;
    expect(JSON.stringify(lampShape(lamp))).not.toBe(whole);
    return whole;
  }));
  expect(looks.size).toBeGreaterThanOrEqual(5);
});
