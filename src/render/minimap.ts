import { treads, type Level } from '../sim/level.ts';
import type { Point } from '../sim/ragdoll.ts';
import type { Rect } from '../sim/simulation.ts';

// metres. as fine as it needs to be, since a whole room is only a few pixels
const CELL = 0.25;
const cell = (metres: number): number => Math.floor(metres / CELL + 1e-6);

// Everywhere the picture has been, whether he was there or not.
export class Seen {
  bounds: Rect | null = null;
  private readonly rows = new Map<number, Set<number>>();
  private last = '';

  // only what was in the picture all the way
  look({ left, right, low, high }: Rect): void {
    const from = Math.ceil(left / CELL), to = cell(right), bottom = Math.ceil(low / CELL), top = cell(high), now = `${from} ${to} ${bottom} ${top}`;
    if (now === this.last || to <= from || top <= bottom) return;
    this.last = now;
    for (let y = bottom; y < top; y++) {
      const row = this.rows.get(y) ?? new Set();
      this.rows.set(y, row);
      for (let x = from; x < to; x++) row.add(x);
    }
    const { bounds } = this;
    this.bounds = { left: Math.min(from * CELL, bounds?.left ?? Infinity), right: Math.max(to * CELL, bounds?.right ?? -Infinity), low: Math.min(bottom * CELL, bounds?.low ?? Infinity), high: Math.max(top * CELL, bounds?.high ?? -Infinity) };
  }

  has(x: number, y: number): boolean {
    return this.rows.get(cell(y))?.has(cell(x)) ?? false;
  }

  // everything within the window that has been in the picture, as few boxes as rows that are alike allow
  areas({ left, right, low, high }: Rect): Rect[] {
    const areas: Rect[] = [], from = cell(left), to = Math.ceil(right / CELL);
    let open = new Map<string, Rect>();
    for (let y = cell(low); y * CELL < high; y++) {
      const row = this.rows.get(y), now = new Map<string, Rect>(), bottom = Math.max(low, y * CELL), top = Math.min(high, (y + 1) * CELL);
      for (let x = from; row && x < to; x++) {
        if (!row.has(x)) continue;
        const start = x;
        while (x < to && row.has(x)) x++;
        const area = open.get(`${start} ${x}`) ?? { left: Math.max(left, start * CELL), right: Math.min(right, x * CELL), low: bottom, high: top };
        if (area.low === bottom) areas.push(area);
        area.high = top;
        now.set(`${start} ${x}`, area);
      }
      open = now;
    }
    return areas;
  }

  // the parts of a level or upright line that have been in the picture
  parts(from: Point, to: Point): [Point, Point][] {
    const flat = from.y === to.y, [start, end] = flat ? [from.x, to.x] : [from.y, to.y], parts: [number, number][] = [];
    for (let i = cell(start); i * CELL < end - 1e-6; i++) {
      const middle = (i + 0.5) * CELL, low = Math.max(start, i * CELL), high = Math.min(end, (i + 1) * CELL), last = parts.at(-1);
      if (!(flat ? this.has(middle, from.y) : this.has(from.x, middle))) continue;
      if (last && Math.abs(last[1] - low) < 1e-6) last[1] = high;
      else parts.push([low, high]);
    }
    return parts.map(([low, high]) => flat ? [{ x: low, y: from.y }, { x: high, y: from.y }] : [{ x: from.x, y: low }, { x: from.x, y: high }]);
  }
}

// an escalator is this many steps on the map
const MARKS = 10;

type Kind = 'floor' | 'wall' | 'ladder' | 'elevator' | 'door' | 'window';
export interface MapLine { from: Point; to: Point; kind: Kind }
interface Upright { x: number; y: number; high: number }

// floors, walls, ladders and doors within the window, as far as they have been seen. no people and no furniture
export function minimap({ grounds, platforms, interiors, solids, ladders, lifts, flights, belts }: Level, doors: readonly Upright[], windows: readonly Upright[], seen: Seen, { left, right, low, high }: Rect): MapLine[] {
  const lines: MapLine[] = [];
  const add = (kind: Kind, from: Point, to: Point): void => {
    if (Math.max(from.x, to.x) < left || Math.min(from.x, to.x) > right || Math.max(from.y, to.y) < low || Math.min(from.y, to.y) > high) return;
    const inside = ({ x, y }: Point): Point => ({ x: Math.min(right, Math.max(left, x)), y: Math.min(high, Math.max(low, y)) });
    for (const [start, end] of seen.parts(inside(from), inside(to))) lines.push({ from: start, to: end, kind });
  };
  const upright = (kind: Kind, x: number, y: number, top: number): void => add(kind, { x, y }, { x, y: top });
  for (const [i, { from, to, y }] of grounds.entries()) {
    add('floor', { x: from, y }, { x: to, y });
    const before = grounds[i - 1];
    if (before && before.y !== y) upright('wall', from, Math.min(before.y, y), Math.max(before.y, y));
  }
  for (const { from, to, y } of platforms) add('floor', { x: from, y }, { x: to, y });
  for (const { from, to, y, top, theme } of interiors) if (theme !== 'shaft' || top - y > 1) for (const x of [from, to]) upright('wall', x, y, top);
  for (const { edge, low: foot, high: top } of solids) if (edge !== undefined) upright('wall', edge, foot, top);
  for (const flight of [...flights.filter(({ inside }) => inside), ...belts.map(belt => ({ ...belt, steps: MARKS }))]) for (const { left: near, right: far, high: top } of treads(flight)) {
    add('floor', { x: near, y: top }, { x: far, y: top });
    upright('wall', flight.up > 0 ? near : far, top - (flight.high - flight.low) / flight.steps, top);
  }
  for (const { x, from, to } of ladders) upright('ladder', x, from, to);
  for (const { x, low: foot, high: top } of lifts) upright('elevator', x, foot, top);
  for (const { x, y, high: tall } of windows) upright('window', x, y, y + tall);
  for (const { x, y, high: tall } of doors) upright('door', x, y, y + tall);
  return lines;
}
