import { describe, expect, it } from 'vitest';
import { minimap, Seen, type MapLine } from '../../src/render/minimap.ts';
import { Level } from '../../src/sim/level.ts';

const EVERYTHING = { left: -1e3, right: 1e3, low: -1e3, high: 1e3 };
const house = { grounds: [{ from: 0, to: 20, y: 0 }], platforms: [{ from: 4, to: 14, y: 3.24, thickness: 0.24 }], interiors: [{ from: 4, to: 14, y: 0, top: 3 }], solids: [], lifts: [{ x: 12, low: 0, high: 3.24, works: true }], belts: [], ladders: [{ x: 6, from: 0, to: 3.24 }], flights: [] } as unknown as Level;
const drawn = (seen: Seen): MapLine[] => minimap(house, [{ x: 4, y: 0, high: 2.1 }], [], seen, EVERYTHING);
const looked = (...views: [left: number, right: number, low: number, high: number][]): Seen => {
  const seen = new Seen();
  for (const [left, right, low, high] of views) seen.look({ left, right, low, high });
  return seen;
};

describe('the minimap', () => {
  it('shows nothing that has not been in the picture', () => {
    expect(drawn(new Seen())).toEqual([]);
    expect(drawn(looked([30, 40, -2, 5]))).toEqual([]);
  });

  it('shows half a room when that is all there was to see', () => {
    const lines = drawn(looked([0, 8, -2, 5]));
    expect(lines.filter(({ kind }) => kind === 'floor').map(({ from, to }) => [from.x, to.x])).toEqual([[0, 8], [4, 8]]);
    expect(lines.filter(({ kind }) => kind === 'wall').map(({ from }) => from.x)).toEqual([4]);
    expect(lines.map(({ kind }) => kind)).toEqual(expect.arrayContaining(['ladder', 'door']));
  });

  it('shows an elevator as far as it goes', () => {
    const [lift, ...others] = drawn(looked([0, 20, -2, 5])).filter(({ kind }) => kind === 'elevator');
    expect([lift!.from, lift!.to]).toEqual([{ x: 12, y: 0 }, { x: 12, y: 3.24 }]);
    expect(others).toEqual([]);
  });

  it('leaves out what was above the picture', () => {
    const lines = drawn(looked([0, 20, -2, 2]));
    expect(lines.filter(({ kind }) => kind === 'floor')).toHaveLength(1);
    expect(Math.max(...lines.flatMap(({ from, to }) => [from.y, to.y]))).toBeLessThanOrEqual(2);
  });

  it('remembers it all, with gaps where he looked away', () => {
    const lines = drawn(looked([0, 3, -1, 1], [10, 13, -1, 1]));
    expect(lines.filter(({ kind }) => kind === 'floor').map(({ from, to }) => [from.x, to.x])).toEqual([[0, 3], [10, 13]]);
  });

  it('keeps to its window', () => {
    const lines = minimap(house, [], [], looked([-5, 30, -5, 10]), { left: 5, right: 9, low: -1, high: 2 });
    for (const { from, to } of lines) for (const { x, y } of [from, to]) expect(x >= 5 && x <= 9 && y >= -1 && y <= 2).toBe(true);
    expect(lines.length).toBeGreaterThan(1);
  });

  it('marks off what has been seen, in as few boxes as it takes', () => {
    const seen = looked([0, 4, 0, 2], [10, 12, 0, 2]);
    expect(seen.areas(EVERYTHING)).toEqual([{ left: 0, right: 4, low: 0, high: 2 }, { left: 10, right: 12, low: 0, high: 2 }]);
    expect(seen.areas({ left: 2, right: 11, low: 1, high: 5 })).toEqual([{ left: 2, right: 4, low: 1, high: 2 }, { left: 10, right: 11, low: 1, high: 2 }]);
    expect(new Seen().areas({ left: 0, right: 5, low: 0, high: 5 })).toEqual([]);
    // the same ground twice over, a little higher up
    const area = looked([0, 4, 0, 2], [2, 6, 1, 3]).areas(EVERYTHING).reduce((sum, { left, right, low, high }) => sum + (right - left) * (high - low), 0);
    expect(area).toBeCloseTo(4 * 2 + 4 * 2 - 2 * 1, 5);
  });

  it('draws a whole complex quickly enough', () => {
    const level = new Level(3), seen = looked([-10, 500, -60, 20]);
    for (let x = 20; !level.complex; x += 20) level.grow(x);
    level.grow(0, level.complex.y - 50);
    expect(minimap(level, [], [], seen, EVERYTHING).length).toBeGreaterThan(300);
  });
});
