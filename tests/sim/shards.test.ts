import { expect, it } from 'vitest';
import { landings, shards, SHATTER_SECONDS, sunkTo } from '../../src/render/shapes.ts';
import type { Simulation } from '../../src/sim/simulation.ts';
import { alone } from './helpers.ts';

const UPSTAIRS = 6.4, EDGE = 3;
const pane = (direction: number) => ({ kind: 'wreck', what: 'pane', x: EDGE - 0.1, y: UPSTAIRS + 1.4, width: 0.05, height: 2.8, direction, serial: 3, strength: 3 }) as const;

function upstairs(): Simulation {
  const { sim } = alone();
  sim.build({ platforms: [{ from: -4, to: EDGE, y: UPSTAIRS, thickness: 0.3 }] });
  return sim;
}
const lying = (sim: Simulation, direction: number): { x: number; y: number }[] => {
  const event = pane(direction), { floors } = landings(event, UPSTAIRS, { open: (from, to) => sim.open(from, to), floorAt: (x, y) => sim.floorAt(x, y) });
  return shards(event, 9, floors, 10).map(({ outline }) => ({ x: outline.reduce((sum, { x }) => sum + x, 0) / outline.length, y: Math.max(...outline.map(({ y }) => y)) }));
};

it('glass out of a window upstairs ends up on the ground below', () => {
  const pieces = lying(upstairs(), 1), out = pieces.filter(({ x }) => x > EDGE + 0.1);
  // some of it only drops onto the sill
  expect(out.length).toBeGreaterThan(pieces.length / 2);
  for (const { y } of out) expect(y).toBeLessThan(0.2);
});

it('glass that falls inwards stays on the floor up there', () => {
  for (const { x, y } of lying(upstairs(), -1)) {
    expect(x).toBeLessThan(EDGE);
    expect(y).toBeGreaterThanOrEqual(UPSTAIRS);
    expect(y).toBeLessThan(UPSTAIRS + 0.2);
  }
});

it('is there to see for as long after it lands as anywhere else', () => {
  const sim = upstairs(), at = { open: () => true, floorAt: (x: number, y: number) => sim.floorAt(x, y) };
  expect(landings(pane(-1), UPSTAIRS, at).lasts).toBe(SHATTER_SECONDS);
  expect(landings(pane(1), UPSTAIRS, at).lasts).toBeGreaterThan(SHATTER_SECONDS + 1);
});

it('does not fall through a wall to whatever is behind it', () => {
  const sim = upstairs(), blocked = { open: () => false, floorAt: (x: number, y: number) => sim.floorAt(x, y) };
  expect(new Set(landings(pane(1), UPSTAIRS, blocked).floors)).toEqual(new Set([UPSTAIRS]));
});

it('what is left of a small box comes down with the big one it lay on', () => {
  const top = 1, box = { kind: 'smash', x: 0, y: top + 0.25, size: 0.5, angle: 0, direction: 1, strength: 3 } as const, sink = { from: -0.5, to: 0.5, top, floor: 0, since: 1.2 };
  const at = { open: () => true, floorAt: (x: number) => (Math.abs(x) < 0.5 ? top : 0) }, { floors, lasts } = landings(box, top, at);
  const lowest = (time: number): number[] => shards(box, time, floors, lasts, [sink]).map(({ outline }) => Math.min(...outline.map(({ y }) => y)));
  const before = lowest(1.2), lay = before.filter(y => y > top - 0.05).length;
  expect(lay).toBeGreaterThan(0);
  // not all at once
  expect(lowest(1.3).filter(y => y > 0.5)).toHaveLength(lay);
  for (const y of lowest(1.8)) expect(y).toBeLessThan(0.1);
  expect(sunkTo(top, 2, 9, [sink])).toBe(top);
});
