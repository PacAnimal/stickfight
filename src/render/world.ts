import { BLACK, Brush, type Corner, GLOW, GREY, PALE, WATER, WHITE, type Paint } from './brush.ts';
import { doorShape } from './shapes.ts';
import { Door } from '../sim/items.ts';
import { RAILS, RUNG, type Ladder } from '../sim/ladders.ts';
import type { Interior, Wall } from '../sim/level.ts';
import type { Point } from '../sim/ragdoll.ts';
import { LAMP, type Lamp } from '../sim/scenery.ts';
import { PRINTER, type Prop } from '../sim/simulation.ts';

// flat against the wall: two rails and the steps between them. he puts his feet on top of a step
const LADDER = { half: 0.24, rail: 0.05, step: 0.045, colour: 0xd3d7db };

export function ladderShape({ x, from, to }: Ladder): Paint[] {
  const brush = new Brush({ x, y: 0 }), top = to + RAILS;
  for (let y = from + RUNG; y < top - 0.05; y += RUNG) brush.box(-LADDER.half, y - LADDER.step, LADDER.half, y, LADDER.colour, BLACK, 1.2);
  for (const side of [-LADDER.half, LADDER.half]) brush.box(side - LADDER.rail / 2, from, side + LADDER.rail / 2, top, LADDER.colour, BLACK, 1.2);
  return brush.paints;
}

const PAINTS = [0xb98a5a, 0x7c5a3c, 0x5f7f8f, 0x9c4b42, 0x5f8064, 0xd8cfbd];
const HANDLE = 0xe0b840;
// ragged, about its middle
const HOLE = [[-1, 0.01], [-0.55, 0.05], [-0.3, 0.035], [0.05, 0.085], [0.35, 0.04], [0.8, 0.055], [0.65, 0.01], [1, -0.03], [0.45, -0.045], [0.2, -0.08], [-0.2, -0.045], [-0.7, -0.06]] as const;

// a wooden door with panels in it, or a window, seen from the front once it is open. shut or fallen there is only its edge
export function doorArt(door: Door): Paint[] {
  const [hinge, top, far, free] = doorShape(door) as [Point, Point, Point, Point], brush = new Brush({ x: 0, y: 0 }), { serial } = door, colour = PAINTS[serial % PAINTS.length]!;
  const between = (from: number, to: number, t: number): number => from + (to - from) * t;
  const at = (across: number, up: number): Corner => [between(between(hinge.x, top.x, up), between(free.x, far.x, up), across), between(between(hinge.y, top.y, up), between(free.y, far.y, up), across)];
  const panel = (left: number, low: number, right: number, high: number, fill: number): void => void brush.shape([at(left, low), at(right, low), at(right, high), at(left, high)], fill, BLACK, 1.2);
  // with splinters left along the edge of the frame
  const pane = (left: number, right: number): void => {
    const { low, high } = Door.glass, across = (share: number): number => left + (right - left) * share, up = (share: number): number => low + (high - low) * share;
    panel(left, low, right, high, door.shattered ? WHITE : WATER);
    if (door.shattered) for (const corners of [[[0, 0], [0.45, 0], [0.12, 0.2]], [[1, 0], [1, 0.32], [0.75, 0]], [[0, 1], [0, 0.7], [0.3, 1]], [[1, 1], [0.6, 1], [0.9, 0.8]]] as const) brush.shape(corners.map(([x, y]) => at(across(x), up(y))), WATER, BLACK, 1);
  };
  const pierced = (): void => {
    for (const [i, high] of door.holes.entries()) brush.round(...at(facing ? 0.5 + (i * 7 % 5 - 2) * 0.09 : 0.5, high / Door.height), 0.018, BLACK);
  };
  const panels = (): void => {
    const inset = shaded(colour, 0.86);
    if (door.glazed) pane(0.2, 0.8);
    else for (const left of [0.13, 0.54]) panel(left, 0.55, left + 0.33, 0.92, inset);
    for (const left of [0.13, 0.54]) panel(left, 0.08, left + 0.33, 0.42, inset);
    for (const up of [0.15, 0.82]) panel(0, up, 0.05, up + 0.06, GREY);
  };
  const { fallen } = door, facing = fallen ? Math.hypot(free.x - hinge.x, free.y - hinge.y) > Door.width * 0.25 : door.swing >= 0.2;
  if (fallen) brush.shape([hinge, top, far, free].map(({ x, y }) => [x, y] as const), colour, BLACK, 2);
  else panel(0, 0, 1, 1, colour);
  if (fallen?.hole) {
    // what is left on the frame, and daylight through the rest
    for (const [y, up] of [[door.y, 1], [door.y + Door.height, -1]] as const) brush.shape([[-0.04, 0], [0.04, 0], [0.03, 0.09], [0.015, 0.05], [-0.01, 0.17], [-0.02, 0.07], [-0.035, 0.11]].map(([x = 0, high = 0]) => [door.x + x, y + up * high] as const), colour, BLACK, 1.2);
    if (facing) panels();
    brush.shape(HOLE.map(([across, up]) => at(facing ? 0.5 + across * 0.32 : across > 0 ? 1 : 0.35, fallen.hole! / Door.height + up)), WHITE, BLACK, 1.2);
    return brush.paints;
  }
  if (facing) panels();
  else if (door.glazed) pane(0, 1);
  pierced();
  if (fallen || !facing) return brush.paints;
  const [x, y] = at(0.92, 0.48);
  return brush.round(x, y, 0.035, HANDLE, BLACK).line([[x, y], [x - (free.x - hinge.x) * 0.13, y]], BLACK, 4).line([[x, y], [x - (free.x - hinge.x) * 0.13, y]], HANDLE, 2).paints;
}

const shaded = (colour: number, by: number): number => [16, 8, 0].reduce((sum, shift) => sum + (Math.round((colour >> shift & 255) * by) << shift), 0);

export const wallShape = ({ x, y, top }: Wall, thickness: number): Paint[] => new Brush({ x, y }).box(-thickness / 2, 0, thickness / 2, top - y, WHITE).paints;

export function lampShape(lamp: Lamp): Paint[] {
  const brush = new Brush({ x: lamp.x, y: lamp.y }, lamp.angle), { cord, bulb } = LAMP;
  LAMPS[lamp.style % LAMPS.length]!(brush, -cord, lamp.broken ? null : lamp.lit ? GLOW : PALE, bulb);
  return brush.paints;
}

// hangs from its ceiling, with the bulb that low. no colour, no bulb
const LAMPS: ((brush: Brush, low: number, glow: number | null, bulb: number) => void)[] = [
  // a tin shade
  (brush, low, glow, bulb) => {
    brush.line([[0, 0], [0, low + 0.1]]);
    if (glow !== null) brush.round(0, low, bulb * 0.55, glow);
    brush.shape([[-0.05, low + 0.14], [0.05, low + 0.14], [0.19, low], [-0.19, low]], 0x444444);
  },
  // a tube on two chains
  (brush, low, glow) => {
    brush.line([[-0.26, 0], [-0.26, low + 0.08]], GREY).line([[0.26, 0], [0.26, low + 0.08]], GREY).box(-0.36, low + 0.03, 0.36, low + 0.1, WHITE);
    if (glow !== null) brush.box(-0.33, low - 0.02, 0.33, low + 0.03, glow, BLACK, 1);
  },
  // a paper ball
  (brush, low, glow) => {
    brush.line([[0, 0], [0, low + 0.15]]);
    if (glow === null) return void brush.shape([[-0.17, low + 0.05], [-0.1, low + 0.15], [0.1, low + 0.15], [0.17, low + 0.03], [0.06, low + 0.07], [-0.03, low], [-0.08, low + 0.08]], WHITE);
    brush.round(0, low, 0.18, glow);
    for (const [y, half] of [[0.09, 0.156], [0, 0.18], [-0.09, 0.156]] as const) brush.line([[-half, low + y], [half, low + y]], 0xc9c2a0, 1);
  },
  // green glass, as over a card table
  (brush, low, glow, bulb) => {
    brush.line([[0, 0], [0, low + 0.14]], 0xa8842c, 2.5);
    if (glow !== null) brush.round(0, low, bulb * 0.5, glow);
    brush.shape([[-0.04, low + 0.15], [0.04, low + 0.15], [0.17, low + 0.09], [0.24, low], [-0.24, low], [-0.17, low + 0.09]], 0x2f7a55).round(0, low + 0.16, 0.025, 0xa8842c);
  },
  // nothing but the bulb
  (brush, low, glow) => {
    brush.line([[0, 0], [0, low + 0.09]]).box(-0.03, low + 0.05, 0.03, low + 0.11, 0x333333);
    if (glow !== null) brush.round(0, low, 0.065, glow, BLACK, 0.075);
  },
  // iron arms and candles that are not candles
  (brush, low, glow) => {
    brush.line([[0, 0], [0, low + 0.02]], BLACK, 2.5).line([[-0.27, low + 0.05], [-0.18, low - 0.03], [0, low + 0.02], [0.18, low - 0.03], [0.27, low + 0.05]], BLACK, 3);
    for (const x of [-0.27, 0, 0.27]) {
      brush.box(x - 0.022, low + 0.05, x + 0.022, low + 0.12, WHITE, BLACK, 1);
      if (glow !== null) brush.round(x, low + 0.155, 0.022, glow, BLACK, 0.035);
    }
  },
];

export const DARK = { colour: 0x0b0d12, opacity: 0.94, lit: 0.72, flash: 0.45, him: 0x767c88 };
const SLICE = 0.1;

const lampsIn = ({ from, to, y, top }: Interior, lamps: readonly Lamp[]): Lamp[] => lamps.filter(lamp => lamp.x > from && lamp.x < to && lamp.y > y && lamp.y < top + 0.01);

export const inTheDark = (room: Interior, lamps: readonly Lamp[], { x, y }: Point): boolean => room.dark && x > room.from && x < room.to && y > room.y && y < room.top
  && !lampsIn(room, lamps).some(lamp => { const beam = beamAt(lamp, y); return beam !== null && x > beam[0] && x < beam[1]; });

// everything in a dark room that no lamp shines on, slice by slice
export function darkness(room: Interior, lamps: readonly Lamp[]): Point[][] {
  if (!room.dark) return [];
  const lit = lampsIn(room, lamps).filter(lamp => lamp.lit), slices: Point[][] = [], steps = Math.ceil((room.top - room.y) / SLICE), inside = (x: number): number => Math.max(room.from, Math.min(room.to, x));
  if (lit.length === 0) return [[{ x: room.from, y: room.y }, { x: room.to, y: room.y }, { x: room.to, y: room.top }, { x: room.from, y: room.top }]];
  for (let i = 0; i < steps; i++) {
    const low = room.y + (room.top - room.y) * i / steps, high = room.y + (room.top - room.y) * (i + 1) / steps;
    const beams = lit.flatMap(lamp => {
      const under = beamAt(lamp, low), over = beamAt(lamp, high);
      return under && over ? [{ under: under.map(inside), over: over.map(inside) }] : [];
    }).sort((a, b) => a.under[0]! - b.under[0]!);
    let bottom = room.from, top = room.from;
    for (const { under, over } of [...beams, { under: [room.to, room.to], over: [room.to, room.to] }]) {
      if (under[0]! > bottom || over[0]! > top) slices.push([{ x: bottom, y: low }, { x: Math.max(bottom, under[0]!), y: low }, { x: Math.max(top, over[0]!), y: high }, { x: top, y: high }]);
      bottom = Math.max(bottom, under[1]!);
      top = Math.max(top, over[1]!);
    }
  }
  return slices;
}

// from where to where it shines at that height
function beamAt(lamp: Lamp, y: number): [number, number] | null {
  if (!lamp.lit || y > lamp.bulb.y || y < lamp.floor - 0.01) return null;
  const { x, y: bulb } = lamp.bulb, deep = bulb - y, middle = x + Math.tan(lamp.angle) * deep, half = LAMP.shade + LAMP.spread * deep;
  return [middle - half, middle + half];
}

// where it shines, down to the floor
export function lightCone(lamp: Lamp): Point[] | null {
  const { y } = lamp.bulb, top = beamAt(lamp, y), low = beamAt(lamp, lamp.floor);
  return top && low && [{ x: top[0], y }, { x: top[1], y }, { x: low[1], y: lamp.floor }, { x: low[0], y: lamp.floor }];
}

// the share of a round it takes to print a sheet
const SHEET = 0.55;

// paper comes out of the side, sheet after sheet
export function printerArt(prop: Prop, time: number): Paint[] | null {
  if (prop.kind !== 'crate' || !prop.printer) return null;
  const { x, y } = prop.body.getPosition(), half = prop.size / 2, round = (time + prop.serial * 0.31) / PRINTER.seconds % 1, busy = round < SHEET;
  const shake = busy ? Math.sin(time * 90) * 0.004 : 0, brush = new Brush({ x: x + shake, y });
  const out = busy ? 0.3 * round / SHEET : 0.3;
  brush.shape([[half - 0.02, 0.1], [half - 0.02, 0.12], [half + out, 0.06], [half + out, 0.04]], WHITE, BLACK, 1);
  brush.box(-half, -half, half, 0.36, 0xe9e9e6).box(-half + 0.04, 0.36, half - 0.04, half, 0xcfd2d4);
  for (const low of [-0.42, -0.16]) brush.box(-half + 0.08, low, half - 0.08, low + 0.2, WHITE, BLACK, 1).line([[-0.09, low + 0.1], [0.09, low + 0.1]], BLACK, 3);
  return brush.box(-half + 0.08, 0.16, -0.05, 0.3, 0x35506b, BLACK, 1).round(0.12, 0.23, 0.03, busy ? 0x40c060 : GREY, BLACK).paints;
}

export function paneArt(prop: Prop): Paint[] | null {
  if (prop.kind !== 'pane') return null;
  const { x, y } = prop.body.getPosition(), half = prop.size / 2;
  return new Brush({ x, y }).box(-prop.width / 2, -half, prop.width / 2, half, WATER, 0x7faabb, 1.5).line([[0, -half * 0.3], [0, half * 0.4]], WHITE, 1).paints;
}
