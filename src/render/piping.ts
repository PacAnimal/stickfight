import { PIPES, isWired, type PipeKind, type Run } from '../sim/piping.ts';
import { BLACK, Brush, WHITE, type Paint } from './brush.ts';

// Every kind is drawn lying down and turned after that, a piece of it at a time, so it can be as long as it needs to.

interface Look {
  // no colour for what is only wires
  fill?: number;
  // how far it is from one piece to the next, and what is on each. x is where it begins
  every: number;
  piece(brush: Brush, x: number, radius: number, i: number): void;
}

const EDGE = 0x5b6469, STEEL = 0xb9c3c9;
const collar = (brush: Brush, x: number, radius: number, fill: number, half = 0.035): Brush => brush.box(x - half, -radius - 0.025, x + half, radius + 0.025, fill, EDGE, 1);
const bolted = (brush: Brush, x: number, radius: number, fill: number): void => {
  collar(brush, x - 0.03, radius + 0.01, fill, 0.022);
  collar(brush, x + 0.03, radius + 0.01, fill, 0.022);
};
const stripe = (brush: Brush, x: number, radius: number, wide: number, fill: number): Brush => brush.box(x, -radius, x + wide, radius, fill, null);
const shine = (brush: Brush, x: number, long: number, y: number): Brush => brush.line([[x, y], [x + long, y]], WHITE, 1.5);
const arrow = (brush: Brush, x: number, radius: number, fill: number): Brush => brush.shape([[x, -radius * 0.25], [x + 0.14, -radius * 0.25], [x + 0.14, -radius * 0.65], [x + 0.24, 0], [x + 0.14, radius * 0.65], [x + 0.14, radius * 0.25], [x, radius * 0.25]], fill, null);
// wires that never lie quite straight, and meet where the next piece begins
const wires = (brush: Brush, x: number, long: number, colours: number[], radius: number, i: number, width = 2.5): void => colours.forEach((colour, n) => {
  const y = radius * (colours.length > 1 ? n / (colours.length - 1) * 2 - 1 : 0), off = ((i * 7 + n * 5) % 5 - 2) * 0.008;
  brush.line([[x, y], [x + long * 0.3, y + off], [x + long * 0.7, y - off], [x + long, y]], colour, width);
});

const LOOKS: Record<PipeKind, Look> = {
  copper: { fill: 0xcf8a5e, every: 1.2, piece: (b, x, r) => collar(shine(b, x + 0.1, 0.9, r * 0.35), x, r, STEEL, 0.02) },
  copperPair: {
    every: 1, piece: (b, x, r) => {
      for (const side of [-1, 1]) b.box(x, side * r * 0.6 - 0.03, x + 1, side * r * 0.6 + 0.03, side < 0 ? 0xcf8a5e : 0xb87a4a, EDGE, 1);
      collar(b, x + 0.5, r, STEEL, 0.025);
    },
  },
  steel: { fill: STEEL, every: 1.6, piece: (b, x, r) => bolted(shine(b, x + 0.12, 1.3, r * 0.45), x, r, 0x93a0a8) },
  // wrapped up warm
  lagged: {
    fill: 0xf2efe6, every: 0.9, piece: (b, x, r) => {
      for (const at of [0.2, 0.4, 0.6, 0.8]) b.line([[x + at - 0.05, -r], [x + at + 0.03, r]], 0xcfc9b8, 1);
      stripe(b, x, r, 0.05, 0xb9b2a0);
    },
  },
  duct: { fill: 0xc6cdd2, every: 0.6, piece: (b, x, r) => b.line([[x, -r], [x, r]], EDGE, 1.5).line([[x + 0.04, -r + 0.03], [x + 0.56, r - 0.03]], 0xadb6bc, 1).line([[x + 0.04, r - 0.03], [x + 0.56, -r + 0.03]], 0xadb6bc, 1) },
  spiral: { fill: 0xd3d9dc, every: 0.16, piece: (b, x, r) => b.line([[x, -r], [x + 0.09, r]], 0x98a3aa, 1.5) },
  gas: { fill: 0xf0cf50, every: 1.3, piece: (b, x, r) => collar(arrow(b, x + 0.5, r * 1.1, BLACK), x, r, 0xc9a93a, 0.025) },
  water: { fill: 0x5b9bd0, every: 1.5, piece: (b, x, r) => collar(arrow(b, x + 0.7, r * 1.1, WHITE), x, r, 0x41779f) },
  sewer: { fill: 0x7d7468, every: 1.1, piece: (b, x, r) => shine(collar(b.box(x, -r - 0.02, x + 0.12, r + 0.02, 0x6b6358, EDGE, 1), x, r + 0.015, 0x5d564c, 0.02), x + 0.25, 0.6, r * 0.5) },
  // with a head on it now and then
  sprinkler: {
    fill: 0xd2453a, every: 1.4, piece: (b, x, r) => {
      collar(b, x, r, 0xa8342b, 0.03);
      b.box(x + 0.68, -r - 0.05, x + 0.72, -r, STEEL, EDGE, 1).line([[x + 0.63, -r - 0.06], [x + 0.77, -r - 0.06]], EDGE, 2.5);
    },
  },
  chemical: {
    fill: 0x9a78bd, every: 1.8, piece: (b, x, r) => {
      bolted(b, x, r, 0x75589a);
      b.shape([[x + 0.8, 0], [x + 0.9, r * 1.4], [x + 1, 0], [x + 0.9, -r * 1.4]], WHITE, BLACK, 1).line([[x + 0.9, r * 0.6], [x + 0.9, -r * 0.1]], BLACK, 2).line([[x + 0.9, -r * 0.5], [x + 0.9, -r * 0.65]], BLACK, 2);
    },
  },
  // frost where it is coldest
  coolant: {
    fill: 0x8fd0cf, every: 1.1, piece: (b, x, r, i) => {
      collar(b, x, r, 0x5fa3a2);
      b.shape([[x + 0.25, r], [x + 0.3, r * 0.2], [x + 0.4 + i % 3 * 0.05, r * 0.6], [x + 0.55, 0], [x + 0.7, r]], WHITE, null);
    },
  },
  rusty: {
    fill: 0xa9714a, every: 1.3, piece: (b, x, r, i) => {
      bolted(b, x, r, 0x7e5236);
      b.round(x + 0.35 + i % 3 * 0.1, r * 0.2, 0.09, 0xc98b52, null, r * 0.5).round(x + 0.85, -r * 0.3, 0.12, 0x86563a, null, r * 0.45).line([[x + 0.85, -r], [x + 0.85, -r - 0.05 - i % 3 * 0.03]], 0xa9714a, 2);
    },
  },
  plastic: { fill: 0xf7f7f4, every: 1, piece: (b, x, r) => collar(b, x, r - 0.01, 0xdcdcd6, 0.05) },
  corrugated: { fill: 0x9aa4aa, every: 0.09, piece: (b, x, r) => b.line([[x, -r], [x, r]], 0x6f7a80, 1.5) },
  riveted: {
    fill: 0x97a39b, every: 0.8, piece: (b, x, r) => {
      b.line([[x, -r], [x, r]], EDGE, 1.5);
      for (const at of [0.05, 0.25, 0.45, 0.65]) for (const y of [-r + 0.035, r - 0.035]) b.round(x + at, y, 0.013, 0x68736c, null);
    },
  },
  // something green, on its way somewhere
  glass: {
    fill: 0xe6f6f4, every: 1.2, piece: (b, x, r, i) => {
      b.box(x, -r * 0.75, x + 1.2, r * 0.35, 0x8fd66a, null);
      for (const [n, at] of [0.3, 0.55, 0.9].entries()) b.round(x + at + i % 3 * 0.04, r * (n % 2 ? 0.05 : -0.35), 0.016, 0xd9f5c5, null);
      collar(shine(b, x + 0.1, 0.9, r * 0.6), x, r, 0x8d989f);
    },
  },
  conduit: { fill: 0xd5dadd, every: 0.8, piece: (b, x, r) => collar(b, x, r, 0x7c868c, 0.018) },
  tray: {
    every: 0.4, piece: (b, x, r, i) => {
      b.box(x + 0.18, -r, x + 0.22, r, 0xb5c0c8, null);
      wires(b, x, 0.4, [0x7fa8c9, 0x444444, 0xd8a24a, 0x86b58a, 0xc96a5a], r * 0.6, i);
      for (const side of [-1, 1]) b.line([[x, side * r], [x + 0.4, side * r]], 0x7c868c, 3);
    },
  },
  bundle: {
    every: 0.7, piece: (b, x, r, i) => {
      wires(b, x, 0.7, [0xd05040, 0x3f6fb0, 0xe0b840, 0x444444, 0x5a9a5a], r * 0.8, i, 3);
      collar(b, x + 0.02, r - 0.02, 0x333333, 0.018);
    },
  },
  heavy: { fill: 0x33383c, every: 0.9, piece: (b, x, r) => collar(b.line([[x + 0.05, r * 0.4], [x + 0.8, r * 0.4]], 0x6a7278, 1.5), x, r, 0xa9b0b5, 0.03) },
  armoured: { fill: 0x8d989f, every: 0.06, piece: (b, x, r) => b.line([[x, -r], [x + 0.03, r]], 0x5b6469, 1) },
  telephone: {
    every: 0.5, piece: (b, x, r, i) => {
      wires(b, x, 0.5, [0x8a8f94, 0xb9bec2, 0x8a8f94], r, i, 1.5);
      b.box(x + 0.22, -r - 0.015, x + 0.28, r + 0.015, 0xf3f3ee, EDGE, 1);
    },
  },
  // three bars that nobody should touch
  busbar: {
    every: 0.9, piece: (b, x, r) => {
      for (const y of [-0.7, 0, 0.7]) b.box(x, y * r - 0.014, x + 0.9, y * r + 0.014, 0xcf8a5e, EDGE, 1);
      b.box(x + 0.41, -r - 0.02, x + 0.49, r + 0.02, 0xc9543f, EDGE, 1);
    },
  },
  highVoltage: { fill: 0xe8812f, every: 0.7, piece: (b, x, r) => stripe(b, x, r, 0.08, BLACK).box(x + 0.12, -r, x + 0.16, r, BLACK, null) },
};

const corner = (brush: Brush, kind: PipeKind, radius: number): void => {
  const { fill } = LOOKS[kind], half = radius + 0.03;
  // wires turn inside a box, and so do ducts
  if (fill === undefined || kind === 'duct') brush.box(-half, -half, half, half, 0xb5bfc5, EDGE).line([[-half + 0.03, -half + 0.03], [half - 0.03, half - 0.03]], 0x8d989f, 1);
  else brush.round(0, 0, radius * 1.25, fill, EDGE);
};
const ending = (brush: Brush, kind: PipeKind, radius: number): void => {
  const half = radius + 0.05;
  if (!isWired(kind)) return void brush.round(0, 0, half, 0x9aa4aa, EDGE).round(0, 0, half * 0.55, 0x7c868c, EDGE);
  brush.box(-half - 0.02, -half, half + 0.02, half, 0xa9b3b9, EDGE);
  for (const x of [-half + 0.01, half - 0.01]) for (const y of [-half + 0.03, half - 0.03]) brush.round(x, y, 0.012, EDGE, null);
};

// as much of it as there is between left and right
export function runShape({ kind, points }: Run, left: number, right: number): Paint[] {
  const { radius } = PIPES[kind], { fill, every, piece } = LOOKS[kind], paints: Paint[] = [];
  for (const [i, b] of points.slice(1).entries()) {
    const a = points[i]!, upright = a.x === b.x, start = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) }, long = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (start.x > right || (upright ? start.x : start.x + long) < left) continue;
    const brush = new Brush(start, upright ? Math.PI / 2 : 0), first = upright ? 0 : Math.max(0, Math.floor((left - start.x) / every)), last = Math.min(long, upright ? long : right - start.x + every);
    if (fill !== undefined) brush.box(first * every, -radius, last, radius, fill, EDGE, 1);
    // only whole ones, but wires have to get there
    for (let n = first; (n + (fill === undefined ? 0.5 : 1)) * every <= last; n++) piece(brush, n * every, radius, n);
    paints.push(...brush.paints);
  }
  const there = (at: { x: number }): boolean => at.x > left - 1 && at.x < right + 1;
  for (const [i, at] of points.entries()) if (there(at)) {
    const brush = new Brush(at);
    if (i > 0 && i < points.length - 1) corner(brush, kind, radius);
    else if (points.length > 2 || points[0]!.x === points[1]!.x) ending(brush, kind, radius);
    paints.push(...brush.paints);
  }
  return paints;
}
