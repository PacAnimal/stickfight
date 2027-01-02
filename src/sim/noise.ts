import type { SimEvent } from './events.ts';
import { Door, ITEMS } from './items.ts';
import { holesIn, type Ladder } from './ladders.ts';
import type { Ground, Platform, Solid, Wall } from './level.ts';
import type { Point } from './ragdoll.ts';

// How far off something is heard in the open, metres, by somebody with ordinary hearing (`Temper.hears` 1). What lies in between
// takes metres off that: a shut door or glass less than a wall, rock for every metre of it.
export const MUFFLED = { wall: 6, floor: 4, door: 3, holed: 1, glass: 2, rock: 16 };
// the top of the meter, and everything louder
export const DEAFENING = ITEMS.shotgun.fires!.heard;
// a blow with nothing in his hands, and what a throw adds to any blow
const FISTS = 5.5, THROWN = 1.5;

type Loudness = { [K in SimEvent['kind']]?: number | ((event: Extract<SimEvent, { kind: K }>) => number) };
const LOUDNESS: Loudness = {
  step: ({ strength }) => 1 + 0.6 * strength, land: ({ strength }) => 1.5 + 0.5 * strength, jump: 1.5, skid: 3, ladderSlide: 2, slam: 14,
  thud: ({ strength }) => Math.min(8, 1 + 0.6 * strength), impact: 2, stab: 4, swing: 1, whipcrack: 6, clash: 9,
  hit: ({ weapon, thrown }) => (weapon ? ITEMS[weapon].heard : FISTS) + (thrown ? THROWN : 0),
  shot: ({ weapon }) => ITEMS[weapon].fires!.heard, rack: 2, explosion: 40, grenade: ({ does }) => does === 'bounce' ? 2 : 0,
  cry: 9, plummet: 10, death: 3, burst: 6, gore: 5, sever: 5,
  door: ({ kicked, torn, blasted }) => blasted ? 12 : torn ? 11 : kicked ? 9 : 2, doorFall: 10,
  smash: 7, chip: 3, shatter: 8, wreck: ({ what }) => what === 'pane' ? 16 : what === 'cart' ? 12 : 8,
  cart: ({ does, strength }) => does === 'ram' ? 7 : 1 + 0.4 * strength, escalator: ({ does }) => does === 'halt' ? 3 : 0,
  elevator: ({ does }) => does === 'ding' ? 5 : 0, idle: ({ does }) => does === 'strum' || does === 'knock' ? 3 : 0,
  drop: 2, hoop: 3, foam: 3, fire: ({ what }) => what === 'catch' ? 3 : 0, pills: 1.5, kit: 1.5,
};

// metres, 0 for what nobody hears
export function loudnessOf(event: SimEvent): number {
  const loudness = LOUDNESS[event.kind] as number | ((event: SimEvent) => number) | undefined;
  return typeof loudness === 'function' ? loudness(event) : loudness ?? 0;
}

// What is in the way of a sound: walls, doors and glass stand, floors lie, and rock fills
export interface Upright { x: number; low: number; high: number; muffles: number }
export interface Flat { from: number; to: number; y: number; muffles: number }
export interface Block { from: number; to: number; low: number; high: number }
export interface Acoustics { uprights: Upright[]; flats: Flat[]; blocks: Block[] }
// a window from floor to ceiling, or one with a sill
export interface Glass { x: number; low: number; high: number }

// under the floor
const DEEP = 12;

// what there is of it within reach of there
export function acousticsOf(level: { walls: readonly Wall[]; platforms: readonly Platform[]; grounds: readonly Ground[]; solids: readonly Solid[]; ladders: readonly Ladder[] }, doors: readonly Door[], glass: readonly Glass[], { x, y }: Point, reach: number): Acoustics {
  const near = <T extends { from: number; to: number }>(spans: readonly T[]): T[] => spans.filter(({ from, to }) => to > x - reach && from < x + reach);
  const walls = level.walls.filter(wall => Math.abs(wall.x - x) < reach && wall.top > y - reach && wall.y < y + reach), platforms = near(level.platforms).filter(slab => Math.abs(slab.y - y) < reach);
  const grounds = near(level.grounds).filter(ground => !ground.step && ground.y > y - reach), solids = near(level.solids).filter(solid => solid.high > y - reach && solid.low < y + reach), { ladders } = level;
  const uprights: Upright[] = [
    ...walls.map(({ x, y, top }) => ({ x, low: y, high: top, muffles: MUFFLED.wall })),
    ...doors.filter(door => Math.abs(door.x - x) < reach).flatMap(door => [
      { x: door.x, low: door.y + Door.height, high: door.y + door.top, muffles: MUFFLED.wall },
      { x: door.x, low: door.y, high: door.y + Door.height, muffles: door.open || door.fallen ? 0 : door.shattered || door.holes.length > 0 ? MUFFLED.holed : MUFFLED.door },
    ]),
    ...glass.map(pane => ({ ...pane, muffles: MUFFLED.glass })),
  ];
  // what is left of a floor between the ladders through it
  const flats = platforms.flatMap(slab => {
    const holes = holesIn(slab, ladders);
    return [...holes, { left: slab.to, right: slab.to }].map(({ left: to }, i) => ({ from: holes[i - 1]?.right ?? slab.from, to, y: slab.y - slab.thickness / 2, muffles: MUFFLED.floor })).filter(piece => piece.to > piece.from);
  });
  return { uprights, flats, blocks: [...grounds.map(({ from, to, y }) => ({ from, to, low: y - DEEP, high: y })), ...solids] };
}

// half a metre a square, each square to its eight neighbours. squares are where they are in the world, wherever the noise is
const CELL = 0.5, DIAGONAL = Math.sqrt(2) * CELL;
// something at a floor is heard from just above it
const OFF_THE_FLOOR = 0.3;

// How far a sound has come to any point within reach of it: metres of air, and what it went through on the way. Infinity beyond that.
// It finds the way of least resistance, so a sound goes round through an open door rather than through the wall next to it.
export function spread(noise: Point, reach: number, { uprights, flats, blocks }: Acoustics): (at: Point) => number {
  const lifted = (at: Point): Point => ({ x: at.x, y: flats.some(({ from, to, y }) => at.x > from && at.x < to && at.y >= y && at.y < y + OFF_THE_FLOOR) || blocks.some(({ from, to, high }) => at.x > from && at.x < to && at.y >= high - 0.01 && at.y < high + OFF_THE_FLOOR) ? at.y + OFF_THE_FLOOR : at.y });
  const from = lifted(noise), squares = Math.ceil(reach / CELL) + 1, left = (Math.floor(from.x / CELL) - squares) * CELL, low = (Math.floor(from.y / CELL) - squares) * CELL, size = 2 * squares + 1, cells = size * size;
  // squares whose middle something covers, or for a wall any of, so that none is left open under the ceiling. a wall or a floor is on the line nearest to it
  const middles = (from: number, to: number, origin: number): [number, number] => [Math.max(0, Math.ceil((from - origin) / CELL - 0.5)), Math.min(size - 1, Math.floor((to - origin) / CELL - 0.5))];
  const touched = (from: number, to: number, origin: number): [number, number] => [Math.max(0, Math.floor((from - origin) / CELL)), Math.min(size - 1, Math.ceil((to - origin) / CELL) - 1)];
  const solid = new Uint8Array(cells), across = new Float64Array(cells), up = new Float64Array(cells);
  for (const block of blocks) {
    const [bottom, top] = middles(block.low, block.high, low), [start, end] = middles(block.from, block.to, left);
    for (let j = bottom; j <= top; j++) for (let i = start; i <= end; i++) solid[j * size + i] = 1;
  }
  for (const { x, low: bottom, high, muffles } of uprights) {
    const k = Math.round((x - left) / CELL) - 1, [from, to] = touched(bottom, high, low);
    if (k >= 0 && k < size - 1) for (let j = from; j <= to; j++) across[j * size + k] = Math.max(across[j * size + k]!, muffles);
  }
  for (const { from: start, to, y, muffles } of flats) {
    const k = Math.round((y - low) / CELL) - 1, [from, end] = middles(start, to, left);
    if (k >= 0 && k < size - 1) for (let i = from; i <= end; i++) up[k * size + i] = Math.max(up[k * size + i]!, muffles);
  }
  const square = ({ x, y }: Point): number => {
    const i = Math.floor((x - left) / CELL), j = Math.floor((y - low) / CELL);
    return i < 0 || j < 0 || i >= size || j >= size ? -1 : j * size + i;
  };
  const away = new Float64Array(cells).fill(Infinity), start = square(from), queue = new Queue();
  away[start] = 0;
  queue.push(start, 0);
  const through = (cell: number, length: number): number => length * (solid[cell] ? 1 + MUFFLED.rock : 1);
  const visit = (cell: number, next: number, cost: number): void => {
    if (away[cell]! + cost >= away[next]!) return;
    away[next] = away[cell]! + cost;
    queue.push(next, away[next]!);
  };
  for (let next = queue.pop(); next !== null && next.key <= reach; next = queue.pop()) {
    const { cell, key } = next;
    if (key > away[cell]!) continue;
    const i = cell % size, j = (cell - i) / size;
    if (i > 0) visit(cell, cell - 1, through(cell - 1, CELL) + across[cell - 1]!);
    if (i < size - 1) visit(cell, cell + 1, through(cell + 1, CELL) + across[cell]!);
    if (j > 0) visit(cell, cell - size, through(cell - size, CELL) + up[cell - size]!);
    if (j < size - 1) visit(cell, cell + size, through(cell + size, CELL) + up[cell]!);
    // only through the open, round no corner
    for (const [di, dj] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= size || nj >= size) continue;
      const side = j * size + ni, over = nj * size + i, next = nj * size + ni;
      if (solid[cell] || solid[side] || solid[over] || solid[next]) continue;
      if (across[j * size + Math.min(i, ni)] || across[nj * size + Math.min(i, ni)] || up[Math.min(j, nj) * size + i] || up[Math.min(j, nj) * size + ni]) continue;
      visit(cell, next, DIAGONAL);
    }
  }
  return at => {
    const cell = square(lifted(at));
    return cell < 0 ? Infinity : away[cell]!;
  };
}

// the nearest first. a square may be in it more than once, and is only looked at again if it got nearer meanwhile
class Queue {
  private readonly cells: number[] = [];
  private readonly keys: number[] = [];

  push(cell: number, key: number): void {
    const { cells, keys } = this;
    let i = cells.length;
    cells.push(cell);
    keys.push(key);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (keys[parent]! <= key) break;
      cells[i] = cells[parent]!;
      keys[i] = keys[parent]!;
      i = parent;
    }
    cells[i] = cell;
    keys[i] = key;
  }

  pop(): { cell: number; key: number } | null {
    const { cells, keys } = this, cell = cells[0], key = keys[0], last = cells.pop()!, end = keys.pop()!;
    if (cell === undefined || key === undefined) return null;
    if (cells.length === 0) return { cell, key };
    let i = 0;
    for (;;) {
      const a = 2 * i + 1, b = a + 1, child = b < cells.length && keys[b]! < keys[a]! ? b : a;
      if (child >= cells.length || keys[child]! >= end) break;
      cells[i] = cells[child]!;
      keys[i] = keys[child]!;
      i = child;
    }
    cells[i] = last;
    keys[i] = end;
    return { cell, key };
  }
}
