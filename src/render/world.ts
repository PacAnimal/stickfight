import { BLACK, Brush, type Corner, GLOW, GREY, LEAF, PALE, WATER, WHITE, type Paint } from './brush.ts';
import { PICTURES } from './pictures.ts';
import { doorShape } from './shapes.ts';
import { Door } from '../sim/items.ts';
import { RAILS, RUNG, type Ladder } from '../sim/ladders.ts';
import { CANISTER, type Canister } from '../sim/canister.ts';
import type { Interior, Wall } from '../sim/level.ts';
import type { SimEvent } from '../sim/events.ts';
import type { Point } from '../sim/ragdoll.ts';
import { DECOR, LAMP, type Decor, type DecorKind, type Lamp } from '../sim/scenery.ts';
import { PRINTER, type Prop } from '../sim/simulation.ts';

// flat against the wall: two rails and the steps between them. he puts his feet on top of a step
const LADDER = { half: 0.24, rail: 0.05, step: 0.045, colour: 0xd3d7db };

export function ladderShape({ x, from, to }: Ladder): Paint[] {
  const brush = new Brush({ x, y: 0 }), top = to + RAILS;
  for (let y = from + RUNG; y < top - 0.05; y += RUNG) brush.box(-LADDER.half, y - LADDER.step, LADDER.half, y, LADDER.colour, BLACK, 1.2);
  for (const side of [-LADDER.half, LADDER.half]) brush.box(side - LADDER.rail / 2, from, side + LADDER.rail / 2, top, LADDER.colour, BLACK, 1.2);
  return brush.paints;
}

const WALLPAPERS = [0xf7f3ea, 0xeef3f6, 0xf3eff5, 0xf0f4ec, 0xf6eeea];

// the wall at the back, with a skirting board, and panels or stripes on some
export function interiorShape({ from, to, y, top, style }: Interior): Paint[] {
  const brush = new Brush({ x: 0, y }), high = top - y, paper = WALLPAPERS[style % WALLPAPERS.length]!, pattern = style % 3;
  brush.box(from, 0, to, high, paper, undefined);
  if (pattern === 1) for (let x = from + 0.6; x < to; x += 0.6) brush.line([[x, 0.1], [x, high]], 0xe2ddd2, 1);
  if (pattern === 2) brush.line([[from, 0.95], [to, 0.95]], 0xcfc8ba, 2);
  brush.box(from, 0, to, 0.1, 0xd8d2c6, undefined);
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

// how it still shakes from the last blow
const WOBBLE = { most: 0.13, speed: 17, fading: 3.5 };
const wobble = ({ sinceHit, direction }: Decor): number => sinceHit > 2 ? 0 : -direction * WOBBLE.most * Math.exp(-WOBBLE.fading * sinceHit) * Math.cos(WOBBLE.speed * sinceHit);

const FRAMES = [0x8a6a3a, 0x3a3a3a, 0xb8923f, 0x5d4030, 0xd9d4c8];
const WHOLE: Record<DecorKind, (brush: Brush, serial: number) => void> = {
  stand: (brush, serial) => {
    brush.box(-0.2, 0, 0.2, 0.85, WHITE).box(-0.22, 0.85, 0.22, 0.92, WHITE);
    const colour = [0x7c9fc4, 0xc98a5a, 0x9a7fb8][serial % 3]!;
    brush.shape([[-0.06, 0.92], [0.06, 0.92], [0.13, 1.1], [0.05, 1.24], [0.08, 1.34], [-0.08, 1.34], [-0.05, 1.24], [-0.13, 1.1]], colour);
  },
  plant: (brush, serial) => {
    for (let i = 0; i < 7; i++) {
      const lean = (i - 3) * 0.32 + (serial * (i + 3) % 5 - 2) * 0.03, long = 0.62 + (serial + i * 3) % 4 * 0.07, x = Math.sin(lean) * long * 0.62, y = 0.36 + Math.cos(lean) * long;
      brush.shape([[-0.02, 0.36], [x * 0.5 - 0.05, 0.36 + (y - 0.36) * 0.62], [x, y], [x * 0.5 + 0.05, 0.36 + (y - 0.36) * 0.55], [0.02, 0.36]], LEAF, BLACK, 1);
    }
    brush.shape([[-0.15, 0], [0.15, 0], [0.21, 0.38], [-0.21, 0.38]], 0xc4714a);
  },
  cooler: brush => {
    brush.box(-0.17, 0, 0.17, 0.85, WHITE).box(-0.1, 0.5, 0.1, 0.72, PALE);
    brush.shape([[-0.07, 0.85], [0.07, 0.85], [0.17, 0.95], [0.17, 1.27], [0.13, 1.3], [-0.13, 1.3], [-0.17, 1.27], [-0.17, 0.95]], WATER);
  },
  aquarium: (brush, serial) => {
    brush.box(-0.46, 0, 0.46, 0.6, WHITE).box(-0.45, 0.6, 0.45, 1.22, WHITE).box(-0.45, 0.6, 0.45, 1.12, WATER);
    for (const [i, colour] of [0xe58a2f, 0xd9534f].entries()) {
      const x = -0.2 + i * 0.36, y = 0.76 + (serial + i) % 3 * 0.09;
      brush.shape([[x - 0.07, y], [x, y + 0.04], [x + 0.06, y], [x + 0.11, y + 0.04], [x + 0.11, y - 0.04], [x + 0.06, y], [x, y - 0.04]], colour, BLACK, 1);
    }
  },
  shelf: (brush, serial) => {
    brush.box(-0.45, 0, 0.45, 1.75, 0xe3cfae);
    for (const [row, low] of [0.08, 0.63, 1.18].entries()) {
      brush.box(-0.41, low, 0.41, low + 0.49, WHITE, BLACK, 1);
      for (let x = -0.39, i = 0; x < 0.24 + (serial + row) % 3 * 0.05; i++) {
        const wide = 0.05 + (serial + i * 5 + row) % 3 * 0.02, tall = 0.28 + (serial * 3 + i * 7 + row) % 5 * 0.035;
        brush.box(x, low, x + wide, low + tall, [0x9b4a4a, 0x4a6a9b, 0x5a8a5a, 0xc9a24a, 0x555555][(serial + i + row * 2) % 5]!, BLACK, 1);
        x += wide;
      }
    }
  },
  picture: (brush, serial) => {
    brush.box(-0.36, 0, 0.36, 0.56, FRAMES[serial % FRAMES.length]!);
    PICTURES[serial % PICTURES.length]!(brush);
    brush.line([[-0.31, 0.05], [0.31, 0.05], [0.31, 0.51], [-0.31, 0.51], [-0.31, 0.05]], BLACK, 1);
  },
  clock: (brush, serial) => {
    const hour = serial % 12 * Math.PI / 6, minute = serial % 60 * Math.PI / 30;
    brush.round(0, 0.21, 0.21, WHITE).line([[0, 0.21], [Math.sin(hour) * 0.1, 0.21 + Math.cos(hour) * 0.1]], BLACK, 3).line([[0, 0.21], [Math.sin(minute) * 0.16, 0.21 + Math.cos(minute) * 0.16]]);
  },
  screen: (brush, serial) => {
    brush.box(-0.47, 0, 0.47, 0.56, 0x222222).box(-0.43, 0.04, 0.43, 0.52, 0x35506b, undefined);
    brush.line(Array.from({ length: 7 }, (_, i) => [-0.36 + i * 0.12, 0.14 + (serial * (i + 2) % 7) * 0.045] as const), 0x9fe0a8, 2);
  },
  extinguisher: brush => {
    brush.box(-0.13, 0, 0.13, 0.54, 0xd02020).box(-0.055, 0.54, 0.055, 0.66, 0x333333).line([[0.055, 0.62], [0.19, 0.52], [0.175, 0.23]], BLACK, 3.5).line([[-0.05, 0.69], [0.09, 0.71]], BLACK, 3.5).box(-0.075, 0.2, 0.075, 0.37, WHITE, undefined);
  },
};

// what stays where it stood
const REMAINS: Partial<Record<DecorKind, (brush: Brush) => void>> = {
  stand: brush => brush.shape([[-0.2, 0], [0.2, 0], [0.2, 0.62], [0.08, 0.7], [0.02, 0.6], [-0.09, 0.74], [-0.2, 0.66]], WHITE),
  plant: brush => brush.shape([[-0.15, 0], [0.15, 0], [0.17, 0.12], [0.05, 0.2], [-0.03, 0.11], [-0.18, 0.19]], 0xc4714a),
  cooler: brush => brush.box(-0.17, 0, 0.17, 0.85, WHITE).box(-0.1, 0.5, 0.1, 0.72, PALE),
  aquarium: brush => brush.box(-0.46, 0, 0.46, 0.6, WHITE).shape([[-0.45, 0.6], [0.45, 0.6], [0.45, 0.78], [0.36, 0.66], [0.1, 0.64], [-0.3, 0.68], [-0.45, 0.86]], WHITE),
  shelf: brush => brush.shape([[-0.45, 0], [0.45, 0], [0.45, 0.7], [0.2, 0.62], [-0.1, 0.85], [-0.45, 0.75]], 0xe3cfae).box(-0.41, 0.08, 0.41, 0.5, WHITE, BLACK, 1),
  picture: brush => brush.round(0, 0.5, 0.012, BLACK),
  clock: brush => brush.round(0, 0.34, 0.012, BLACK),
  screen: brush => brush.box(-0.06, 0.22, 0.06, 0.34, 0x444444).line([[0, 0.24], [0.05, 0.08], [0.02, -0.02]], BLACK, 2),
  extinguisher: brush => brush.box(-0.09, 0.42, 0.09, 0.48, 0x444444),
};

export function decorShape(decor: Decor): Paint[] {
  const { kind, x, y, serial, broken } = decor, hangs = DECOR[kind].hangs !== undefined;
  // what stands shakes about its foot, what hangs about its nail
  const angle = broken ? 0 : hangs && decor.sinceHit < Infinity ? wobble(decor) - decor.direction * 0.12 : wobble(decor), nail = hangs ? DECOR[kind].height : 0;
  const brush = new Brush({ x: x + Math.sin(angle) * nail, y: y + nail - Math.cos(angle) * nail }, angle);
  if (broken) REMAINS[kind]?.(brush);
  else WHOLE[kind](brush, serial);
  return brush.paints;
}

// off the wall and on its way
export function canisterArt({ body }: Canister): Paint[] {
  const { x, y } = body.getPosition(), angle = body.getAngle(), low = CANISTER.height / 2, brush = new Brush({ x: x + Math.sin(angle) * low, y: y - Math.cos(angle) * low }, angle);
  WHOLE.extinguisher(brush, 0);
  return brush.paints;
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

// what flies when something breaks: how many pieces, how big, and in which colours
const DEBRIS: Record<DecorKind | 'pane' | 'lamp', { pieces: number; size: number; colours: number[] }> = {
  stand: { pieces: 12, size: 0.09, colours: [WHITE, 0x7c9fc4, WHITE] },
  plant: { pieces: 16, size: 0.1, colours: [LEAF, 0xc4714a, 0x5b4030] },
  cooler: { pieces: 18, size: 0.07, colours: [WATER, WATER, WHITE] },
  aquarium: { pieces: 26, size: 0.08, colours: [WATER, WHITE, WATER, 0xe58a2f] },
  shelf: { pieces: 20, size: 0.13, colours: [0x9b4a4a, 0xe3cfae, 0x4a6a9b, WHITE] },
  picture: { pieces: 9, size: 0.13, colours: [0x8a6a3a, WHITE, WHITE] },
  clock: { pieces: 8, size: 0.09, colours: [WHITE, BLACK] },
  screen: { pieces: 14, size: 0.09, colours: [0x222222, 0x35506b] },
  extinguisher: { pieces: 6, size: 0.05, colours: [WHITE, 0x333333] },
  pane: { pieces: 34, size: 0.13, colours: [WATER, WHITE] },
  lamp: { pieces: 8, size: 0.05, colours: [GLOW, WHITE] },
};

export interface Debris { corners: number[][]; colour: number }

// jagged bits from all over it, the same ones every time it is drawn
export function debris(event: SimEvent): Debris[] {
  if (event.kind === 'smash' && event.printer) return bits(24, 0.15, [WHITE, WHITE, 0xe9e9e6, 0xcfd2d4, 0x35506b], event.size, event.size, 3);
  if (event.kind === 'door' && event.blasted) return bits(34, 0.1, [0xd9b98c, 0x9b7444, 0xe3cfae], 0.1, 0.8, 5);
  if (event.kind !== 'wreck') return [];
  const { pieces, size, colours } = DEBRIS[event.what];
  return bits(pieces, size, colours, event.width, event.height, event.serial);
}

function bits(pieces: number, size: number, colours: number[], width: number, height: number, serial: number): Debris[] {
  return Array.from({ length: pieces }, (_, i) => {
    const share = (step: number): number => (serial * 13 + i * step) % 17 / 16 - 0.5, x = share(5) * width, y = ((i + 0.5) / pieces - 0.5) * height, big = size * (0.7 + (i * 3 + serial) % 5 * 0.15);
    return { corners: [[x - big / 2, y - big * 0.3], [x + big * 0.5, y - big * 0.1], [x + big * 0.2, y + big * 0.5]], colour: colours[i % colours.length]! };
  });
}
