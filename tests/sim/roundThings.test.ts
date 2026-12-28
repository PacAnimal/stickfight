import { describe, expect, it } from 'vitest';
import { itemShape, itemShapes } from '../../src/render/shapes.ts';
import { Playtester } from '../../src/sim/playtester.ts';

// the parts that are round, and how thick each weapon is
const ROUND = { extinguisher: { part: 3, thick: 0.26 }, bat: { part: 2, thick: 0.074 } } as const;

type Outline = { x: number; y: number }[];
const DIRECTIONS = Array.from({ length: 36 }, (_, i) => i * Math.PI / 36);
const across = (outline: Outline, angle: number): number => {
  const along = outline.map(({ x, y }) => x * Math.cos(angle) + y * Math.sin(angle));
  return Math.max(...along) - Math.min(...along);
};
const thinnest = (outline: Outline): number => Math.min(...DIRECTIONS.map(angle => across(outline, angle)));
const longest = (outline: Outline): number => Math.max(...DIRECTIONS.map(angle => across(outline, angle)));

describe.each(['extinguisher', 'bat'] as const)('the %s in his hand', kind => {
  const { part, thick } = ROUND[kind];
  const held = (): Playtester['sim'] => {
    const { sim } = new Playtester({ props: false });
    sim.stickman.take(sim['lay'](kind, 0));
    return sim;
  };

  it('is as thick from every side', () => {
    const sim = held();
    for (const tilt of [0, 30, 60, 90, 135]) {
      sim.stickman.holding!.body.setAngle(tilt * Math.PI / 180);
      for (let turn = 0; turn < 360; turn += 10) {
        sim.stickman.yaw = turn * Math.PI / 180;
        expect(thinnest(itemShapes(sim)[0]!.parts[part]!), `tilted ${tilt}, turned ${turn}`).toBeGreaterThan(thick * 0.8);
      }
    }
  });

  it('looks shorter as it turns towards us', () => {
    const sim = held();
    sim.stickman.holding!.body.setAngle(0);
    const length = longest(itemShape(sim.stickman.holding!)[part]!);
    sim.stickman.yaw = Math.PI / 2;
    expect(longest(itemShapes(sim)[0]!.parts[part]!)).toBeLessThan(length * 0.75);
  });
});
