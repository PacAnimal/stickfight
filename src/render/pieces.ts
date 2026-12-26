import type { Paint } from './brush.ts';
import type { Point } from '../sim/ragdoll.ts';
import type { Fallen, Piece } from '../sim/scenery.ts';

// What has come off something: cut out of the drawing of it, so whatever was painted on there falls with it.
const INSIDE = 0x2b2f33;
// neighbours overlap by this much, or the seam between them shows
const SEAM = 0.004;
const TOSSED = { gravity: 9.8, up: 0.9, along: 0.5, bounce: 0.09, bounces: 0.28 };

// a straight cut: what is kept is where a * x + b * y <= c
type Cut = readonly [a: number, b: number, c: number];
const cutsRound = ({ left, low, right, high }: Piece): Cut[] => [[-1, 0, -left], [0, -1, -low], [1, 0, right], [0, 1, high]];
const beyond = ([a, b, c]: Cut, { x, y }: Point): number => a * x + b * y - c;
const loosely = ([a, b, c]: Cut): Cut => [a, b, c + SEAM];
const flipped = ([a, b, c]: Cut): Cut => [-a, -b, -c];
const between = (from: Point, to: Point, cut: Cut): Point => {
  const start = beyond(cut, from), share = start / (start - beyond(cut, to));
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
};

function clip(points: Point[], cut: Cut): Point[] {
  return points.flatMap((to, i) => {
    const from = points.at(i - 1)!, stays = beyond(cut, to) <= 0;
    return beyond(cut, from) <= 0 === stays ? (stays ? [to] : []) : stays ? [between(from, to, cut), to] : [between(from, to, cut)];
  });
}

// what is left of a line, in one or more pieces
function clipLine(points: Point[], cut: Cut): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (const [i, to] of points.entries()) {
    const from = points[i - 1], stays = beyond(cut, to) <= 0;
    if (from && beyond(cut, from) <= 0 !== stays) run.push(between(from, to, cut));
    if (stays) run.push(to);
    else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  }
  return [...runs, run].filter(({ length }) => length > 1);
}

const outlineOf = ({ points, open }: Paint): Point[] => open ? points : [...points, points[0]!];
const filled = ({ line: _line, width: _width, open: _open, ...fill }: Paint, points: Point[]): Paint[] => points.length > 2 ? [{ ...fill, points }] : [];
const drawn = ({ fill: _fill, ...line }: Paint, runs: Point[][]): Paint[] => runs.map(points => ({ ...line, points, open: true }));

function inside(paint: Paint, piece: Piece): Paint[] {
  const cuts = cutsRound(piece);
  return [
    ...(paint.fill === undefined ? [] : filled(paint, cuts.reduce(clip, paint.points))),
    ...(paint.line === undefined ? [] : drawn(paint, cuts.reduce((runs, cut) => runs.flatMap(run => clipLine(run, cut)), [outlineOf(paint)]))),
  ];
}

// everything but that, one side of it at a time
function outside(paint: Paint, piece: Piece): Paint[] {
  const cuts = cutsRound(piece);
  if (paint.points.every(point => cuts.every(cut => beyond(cut, point) <= 0))) return [];
  if (inside(paint, piece).length === 0) return [paint];
  const sides = cuts.map((cut, i) => [...cuts.slice(0, i).map(loosely), flipped(cut)]);
  return [
    ...(paint.fill === undefined ? [] : sides.flatMap(side => {
      const left = side.reduce(clip, paint.points);
      return [...filled(paint, left), ...(paint.line === undefined ? [] : torn(left, piece))];
    })),
    ...(paint.line === undefined ? [] : sides.flatMap(side => drawn(paint, side.reduce((runs, cut) => runs.flatMap(run => clipLine(run, cut)), [outlineOf(paint)])))),
  ];
}

// a line along the part of its outline that was cut
function torn(points: Point[], piece: Piece): Paint[] {
  const cuts = cutsRound(piece), borders = (point: Point, cut: Cut): boolean => Math.abs(beyond(cut, point)) < 1e-6 && cuts.every(other => beyond(other, point) < 2 * SEAM);
  return points.flatMap((to, i) => {
    const from = points.at(i - 1)!;
    return cuts.some(cut => borders(from, cut) && borders(to, cut)) ? [{ points: [from, to], line: 0x000000, width: 1.5, open: true as const }] : [];
  });
}

// the drawing with a hole in it, and the piece that was there. a cover leaves the dark behind it
export function cutOut(paints: Paint[], piece: Piece): { rest: Paint[]; piece: Paint[] } {
  const loose = paints.flatMap(paint => inside(paint, piece)), first = loose.find(({ fill }) => fill !== undefined);
  // what it was made of may already be in several parts
  const body = loose.filter(({ fill }) => fill !== undefined && fill === first?.fill), edges = body.flatMap(({ points }) => torn(points, piece));
  const rest = paints.flatMap(paint => outside(paint, piece));
  return { rest: piece.open ? [...rest, ...body.map(({ points }) => ({ points, fill: INSIDE })), ...edges] : rest, piece: [...loose, ...edges] };
}

const mixed = (i: number, salt: number): number => Math.abs(Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1;

// where the middle of it is, and how far it has turned: over, down, once up again, and then flat on its longer side
export function flightOf({ piece: { left, low, right, high }, direction, seconds }: Fallen, height: number, serial: number): Point & { angle: number } {
  const wide = right - left, tall = high - low, rests = Math.min(wide, tall) / 2, from = height + (low + high) / 2 - rests, { gravity, up, along, bounce, bounces } = TOSSED;
  const lands = (up + Math.sqrt(up * up + 2 * gravity * Math.max(0, from))) / gravity, time = Math.min(seconds, lands), again = Math.min(1, Math.max(0, seconds - lands) / bounces);
  const turned = -direction * (tall > wide ? Math.PI / 2 : mixed(serial, 1) < 0.4 || from < 0.5 ? 0 : Math.PI);
  return { x: (left + right) / 2 + direction * (along + mixed(serial, 2) * 0.7) * (time + again * 0.12), y: rests + from + up * time - gravity * time * time / 2 + bounce * 4 * again * (1 - again), angle: turned * time / lands + 0.12 * Math.sin(again * Math.PI) };
}

export function moved(paints: readonly Paint[], { x, y }: Point, angle: number, around: Point = { x: 0, y: 0 }): Paint[] {
  const c = Math.cos(angle), s = Math.sin(angle);
  return paints.map(paint => ({ ...paint, points: paint.points.map(point => {
    const across = point.x - around.x, over = point.y - around.y;
    return { x: x + across * c - over * s, y: y + across * s + over * c };
  }) }));
}

// cut once, and kept for as long as it lies there
const loosened = new WeakMap<Fallen, Paint[]>();

// what stands on 0, 0 without what has come off it, and the pieces, seen from the floor that far below it
export function takenApart(paints: Paint[], fallen: readonly Fallen[], height: number, serial: number): { rest: Paint[]; pieces: Paint[] } {
  let rest = paints;
  for (const one of fallen) {
    const parts = cutOut(rest, one.piece);
    rest = parts.rest;
    if (!loosened.has(one)) loosened.set(one, parts.piece);
  }
  return { rest, pieces: piecesOf(fallen, height, serial) };
}

export const piecesOf = (fallen: readonly Fallen[], height: number, serial: number): Paint[] => fallen.flatMap((one, i) => {
  const paints = loosened.get(one) ?? [];
  if (paints.length === 0) return [];
  // by what was drawn there, which may be smaller
  const xs = paints.flatMap(({ points }) => points.map(({ x }) => x)), ys = paints.flatMap(({ points }) => points.map(({ y }) => y));
  const left = Math.min(...xs), right = Math.max(...xs), low = Math.min(...ys), high = Math.max(...ys);
  const { x, y, angle } = flightOf({ ...one, piece: { left, low, right, high } }, height, serial + i);
  return moved(paints, { x, y }, angle, { x: (left + right) / 2, y: (low + high) / 2 });
});
