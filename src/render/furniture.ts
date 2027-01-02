import { OLIVE } from './explosion.ts';
import { BLACK, Brush, GLOW, GREY, LEAF, PALE, WATER, WHITE, type Corner, type Paint } from './brush.ts';
import { scorched } from './fire.ts';
import { moved, takenApart } from './pieces.ts';
import { SHOP_DEBRIS, SHOP_REMAINS, SHOP_WHOLE } from './shopping.ts';
import { PICTURES } from './pictures.ts';
import { CANISTER, type Canister } from '../sim/canister.ts';
import type { SimEvent } from '../sim/events.ts';
import { HEALTH_KIT, type HealthKit } from '../sim/healthKit.ts';
import type { Point } from '../sim/ragdoll.ts';
import { BALL, RING } from '../sim/basketball.ts';
import type { Prop } from '../sim/simulation.ts';
import { DECOR, LEAKING_SECONDS, LEAKS, PRINTER, type Decor, type DecorKind, type PartKind, type PartName } from '../sim/scenery.ts';

// What stands about, whole and broken, and the pieces that fly.

// how it still shakes from the last blow
const WOBBLE = { most: 0.13, speed: 17, fading: 3.5 };
const wobble = ({ sinceHit, direction }: Decor): number => sinceHit > 2 ? 0 : -direction * WOBBLE.most * Math.exp(-WOBBLE.fading * sinceHit) * Math.cos(WOBBLE.speed * sinceHit);

// the share of a round it takes to print a sheet
const SHEET = 0.55;

const FRAMES = [0x8a6a3a, 0x3a3a3a, 0xb8923f, 0x5d4030, 0xd9d4c8];
// rows of them side by side, the more gaps the more often they have been hit
const BOOKS = [0x9b4a4a, 0x4a6a9b, 0x5a8a5a, 0xc9a24a, 0x555555, 0x7a5a8a];
function books(brush: Brush, left: number, right: number, low: number, seed: number, gone = 0): void {
  for (let x = left, i = 0; x < right - 0.1; i++) {
    const wide = 0.05 + (seed + i * 5) % 3 * 0.02, tall = 0.28 + (seed * 3 + i * 7) % 5 * 0.035;
    if ((i * 7 + seed) % 5 >= gone) brush.box(x, low, x + wide, low + tall, BOOKS[(seed + i) % BOOKS.length]!, BLACK, 1);
    x += wide;
  }
}

// a pipe, its joints, and the one under it
const VALVES = [[0xb87a4a, 0x8a5a36, 0xb9c3c9], [0x5b9bd0, 0x41779f, 0xb9c3c9], [0x7f9a72, 0x5f7755, 0xb87a4a], [0xd2453a, 0xa8342b, 0x8d989f], [0xf0cf50, 0xc9a93a, 0x7d7468], [0x9aa4aa, 0x6f7a80, 0x5b9bd0]] as const;

const CARS = [0xb84040, 0x3f6fa0, 0x4d5358, 0xd9d4c8, 0x5f7a5a, 0xc9963a];

// little lights that go on and off, each at its own pace
const blinks = (i: number, time: number): boolean => Math.sin(time * (3 + i * 7 % 5) + i * 2.4) > -0.2;
const LIGHTS = [0x40c060, 0xe0b840, 0x40c060, 0x4aa0e0, 0xd05040];
const lights = (brush: Brush, x: number, y: number, count: number, seed: number, time: number, apart = 0.06): void => {
  for (let i = 0; i < count; i++) brush.box(x + i * apart, y, x + i * apart + 0.03, y + 0.03, blinks(i + seed, time) ? LIGHTS[(i + seed) % LIGHTS.length]! : 0x444a50, null);
};
const dial = (brush: Brush, x: number, y: number, radius: number, time: number, seed: number): void => {
  const angle = Math.sin(time * 1.7 + seed) * 0.5 + 0.4;
  brush.round(x, y, radius, WHITE).line([[x, y], [x + Math.sin(angle) * radius * 0.75, y + Math.cos(angle) * radius * 0.75]], 0xd04030, 2);
};
const cog = (brush: Brush, x: number, y: number, radius: number, turned: number): void => {
  brush.shape(Array.from({ length: 32 }, (_, i) => {
    const angle = turned + i * Math.PI / 16, far = radius * (i % 4 < 2 ? 1 : 0.78);
    return [x + Math.cos(angle) * far, y + Math.sin(angle) * far] as const;
  }), 0xa9b0b5).round(x, y, radius * 0.3, WHITE);
};
const barrel = (brush: Brush, x: number, y: number, colour: number): void => {
  brush.box(x - 0.21, y, x + 0.21, y + 0.7, colour);
  for (const up of [0.03, 0.24, 0.45, 0.66]) brush.line([[x - 0.22, y + up], [x + 0.22, y + up]], BLACK, 2.5);
};
const flask = (brush: Brush, x: number, y: number, colour: number): void => void brush.shape([[x - 0.09, y], [x + 0.09, y], [x + 0.03, y + 0.15], [x + 0.03, y + 0.24], [x - 0.03, y + 0.24], [x - 0.03, y + 0.15]], WHITE, BLACK, 1.2).shape([[x - 0.08, y + 0.01], [x + 0.08, y + 0.01], [x + 0.05, y + 0.1], [x - 0.05, y + 0.1]], colour, null);
const OAK = 0x9c7448, BIRCH = 0xe3cfae, STEEL = 0xc3ccd2, MARBLE = 0xe9e7e1;

// hits is how often it has been hit, for what can lose something and still stand
const toilet = (brush: Brush): void => {
  brush.box(-0.19, 0.52, 0.19, 0.86, WHITE).shape([[-0.12, 0], [0.12, 0], [0.1, 0.18], [0.2, 0.4], [-0.2, 0.4], [-0.1, 0.18]], WHITE).box(-0.22, 0.4, 0.22, 0.46, WHITE).round(0.11, 0.8, 0.02, 0x8d989f);
};

// what is behind a door that may come off
const BEHIND_DOORS: Partial<Record<DecorKind, (brush: Brush, serial: number, hits: number, time: number) => void>> = {
  cubicle: (brush, _, hits) => {
    brush.box(-0.54, 0.16, 0.54, 1.86, 0xe4ebed).box(-0.4, 1.05, -0.3, 1.15, WHITE, BLACK, 1).line([[-0.34, 1.06], [-0.34, 0.9 - hits * 0.06]], WHITE, 5);
    toilet(brush);
    if (hits > 2) brush.line([[-0.12, 0.86], [-0.04, 0.7], [-0.09, 0.6]], BLACK, 1.5).line([[0.1, 0.4], [0.04, 0.28], [0.08, 0.2]], BLACK, 1.5);
  },
  shower: (brush, serial, _, time) => {
    brush.box(-0.5, 0, 0.5, 2.12, 0xdcebee).box(-0.5, 0, 0.5, 0.07, WHITE);
    for (let y = 0.4; y < 2.1; y += 0.34) brush.line([[-0.5, y], [0.5, y]], 0xb8cdd2, 1);
    for (const x of [-0.25, 0, 0.25]) brush.line([[x, 0.07], [x, 2.1]], 0xb8cdd2, 1);
    brush.line([[-0.32, 0.95], [-0.32, 1.98], [-0.14, 1.98]], 0x8d989f, 4).shape([[-0.24, 1.94], [-0.04, 1.94], [-0.08, 2.02], [-0.2, 2.02]], 0x8d989f).round(-0.32, 1.05, 0.05, 0xd05040);
    if (serial % 2) for (let i = 0; i < 9; i++) {
      const x = -0.22 + i % 5 * 0.04, y = 1.9 - (time * 2.6 + i * 0.37) % 1.8;
      brush.line([[x, y], [x + (i % 5 - 2) * 0.012, Math.max(0.08, y - 0.16)]], 0x7db7dc, 1.5);
    }
  },
};

// where he is who is playing
export const hourOf = (now: Date): number => now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;

// what the time is, in hours since midnight
function hands(brush: Brush, y: number, radius: number, hour: number): void {
  const hand = (turns: number, long: number, width: number): void => void brush.line([[0, y], [Math.sin(turns * 2 * Math.PI) * radius * long, y + Math.cos(turns * 2 * Math.PI) * radius * long]], BLACK, width);
  hand(hour / 12, 0.5, 3);
  hand(hour, 0.76, 1.5);
}

// how tall one is, metres, and how high up in its cabinet they stand
const PILL_BOTTLE = 0.2, SHELF = 0.08;
const shelves = (brush: Brush): Brush => brush.box(-0.25, 0, 0.25, 0.46, 0xe6ebed).box(-0.21, 0.04, 0.21, 0.42, 0xc3ccd0, BLACK, 1).box(-0.21, 0.05, 0.21, SHELF, WHITE, BLACK, 1);

const WHOLE: Record<DecorKind, (brush: Brush, serial: number, hits: number, time: number, gone: ReadonlySet<PartName>, way: 1 | -1, hour: number) => void> = {
  ...SHOP_WHOLE,
  // the door stands ajar, and what is in there shows
  cubicle: (brush, serial) => {
    const panel = [0x8fb0b8, 0xb9a88c, 0x9aa7c0][serial % 3]!;
    brush.box(-0.58, 0.12, -0.5, 1.96, panel).box(0.5, 0.12, 0.58, 1.96, panel).box(-0.58, 1.88, 0.58, 1.98, panel).line([[-0.54, 0], [-0.54, 0.12]], BLACK, 3).line([[0.54, 0], [0.54, 0.12]], BLACK, 3);
    brush.shape([[0.5, 0.22], [0.5, 1.84], [0, 1.78], [0, 0.16]], panel).round(0.06, 1, 0.025, 0xd0d6da);
  },
  sink: (brush, serial, _, time) => {
    brush.box(-0.08, 0, 0.08, 0.62, WHITE).shape([[-0.31, 0.86], [-0.24, 0.62], [0.24, 0.62], [0.31, 0.86]], WHITE).line([[-0.02, 0.86], [-0.02, 0.98], [0.1, 0.98], [0.1, 0.94]], 0x8d989f, 4);
    // a tap nobody turned off properly
    const drop = (time * 0.7 + serial * 0.37) % 1;
    if (serial % 3 === 0 && drop < 0.25) brush.round(0.1, 0.93 - drop * 0.25, 0.012, 0x7db7dc, null);
  },
  medicineCabinet: shelves,
  mirror: brush => brush.box(-0.3, 0, 0.3, 0.72, 0xb9c3c9).box(-0.26, 0.04, 0.26, 0.68, 0xdcecf2, null).line([[-0.18, 0.2], [0.05, 0.6]], WHITE, 5).line([[-0.06, 0.14], [0.14, 0.48]], WHITE, 3),
  urinal: brush => brush.shape([[-0.2, 0.74], [0.2, 0.74], [0.2, 0.2], [0.12, 0.02], [-0.12, 0.02], [-0.2, 0.2]], WHITE).shape([[-0.13, 0.62], [0.13, 0.62], [0.13, 0.28], [0, 0.18], [-0.13, 0.28]], 0xe4ebed, BLACK, 1).line([[0, 0.74], [0, 0.9]], 0x8d989f, 4),
  // some of them somebody left running
  shower: brush => {
    // the glass door is half open
    brush.shape([[0.5, 0.07], [0.5, 1.95], [0, 1.9], [0, 0.03]], 0xc9e2ea).line([[0.12, 0.5], [0.34, 1.2]], WHITE, 4).line([[0.05, 0.9], [0.05, 1.15]], 0x8d989f, 4);
    brush.line([[-0.52, 0], [-0.52, 2.2], [0.52, 2.2], [0.52, 0]], 0x8d989f, 5);
  },
  // paper comes out of the side, sheet after sheet
  printer: (brush, serial, _, time) => {
    const round = (time + serial * 0.31) / PRINTER.seconds % 1, busy = round < SHEET, shake = busy ? Math.sin(time * 90) * 0.004 : 0, out = busy ? 0.3 * round / SHEET : 0.3;
    brush.shape([[0.48, 0.6], [0.48, 0.62], [0.5 + out, 0.56], [0.5 + out, 0.54]], WHITE, BLACK, 1).box(-0.5 + shake, 0, 0.5 + shake, 0.86, 0xe9e9e6).box(-0.46 + shake, 0.86, 0.46 + shake, 1, 0xcfd2d4);
    for (const low of [0.08, 0.34]) brush.box(-0.42, low, 0.42, low + 0.2, WHITE, BLACK, 1).line([[-0.09, low + 0.1], [0.09, low + 0.1]], BLACK, 3);
    brush.box(-0.42, 0.66, -0.05, 0.8, 0x35506b, BLACK, 1).round(0.12, 0.73, 0.03, busy ? 0x40c060 : GREY, BLACK);
  },
  hoop: brush => brush.box(-0.52, 0, 0.52, 0.78, WHITE).box(-0.2, 0.18, 0.2, 0.5, WHITE, 0xe0662a, 3),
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
  shelf: (brush, serial, hits) => {
    brush.box(-0.45, 0, 0.45, 1.75, 0xe3cfae);
    for (const [row, low] of [0.08, 0.63, 1.18].entries()) {
      brush.box(-0.41, low, 0.41, low + 0.49, WHITE, BLACK, 1);
      books(brush, -0.39, 0.34 + (serial + row) % 3 * 0.05, low, serial + row * 2, hits);
    }
  },
  picture: (brush, serial) => {
    brush.box(-0.36, 0, 0.36, 0.56, FRAMES[serial % FRAMES.length]!);
    PICTURES[serial % PICTURES.length]!(brush);
    brush.line([[-0.31, 0.05], [0.31, 0.05], [0.31, 0.51], [-0.31, 0.51], [-0.31, 0.05]], BLACK, 1);
  },
  clock: (brush, _serial, _hits, _time, _gone, _way, hour) => {
    brush.round(0, 0.21, 0.21, WHITE);
    for (let i = 0; i < 12; i++) brush.line([0.16, 0.185].map(out => [Math.sin(i * Math.PI / 6) * out, 0.21 + Math.cos(i * Math.PI / 6) * out] as const), BLACK, i % 3 ? 0.8 : 1.6);
    hands(brush, 0.21, 0.2, hour);
  },
  screen: (brush, serial) => {
    brush.box(-0.47, 0, 0.47, 0.56, 0x222222).box(-0.43, 0.04, 0.43, 0.52, 0x35506b, null);
    brush.line(Array.from({ length: 7 }, (_, i) => [-0.36 + i * 0.12, 0.14 + (serial * (i + 2) % 7) * 0.045] as const), 0x9fe0a8, 2);
  },
  extinguisher: brush => {
    brush.box(-0.13, 0, 0.13, 0.54, 0xd02020).box(-0.055, 0.54, 0.055, 0.66, 0x333333).line([[0.055, 0.62], [0.19, 0.52], [0.175, 0.23]], BLACK, 3.5).line([[-0.05, 0.69], [0.09, 0.71]], BLACK, 3.5).box(-0.075, 0.2, 0.075, 0.37, WHITE, null);
  },
  bookcase: (brush, serial, hits) => {
    brush.box(-0.55, 0, 0.55, 2.12, OAK).box(-0.58, 2.12, 0.58, 2.2, OAK);
    for (let row = 0; row < 4; row++) {
      const low = 0.1 + row * 0.5;
      brush.box(-0.5, low, 0.5, low + 0.45, 0x5e4630, BLACK, 1);
      books(brush, -0.49, 0.5, low, serial + row * 4, hits);
    }
  },
  globe: (brush, serial) => {
    brush.line([[-0.2, 0], [0, 0.3], [0.2, 0]], OAK, 5).line([[0, 0.3], [0, 0.6]], OAK, 5).round(0, 0.85, 0.24, 0x8fc1dc);
    const turned = serial % 5 * 0.03 - 0.06;
    brush.shape([[-0.14 + turned, 0.92], [-0.04 + turned, 1.02], [0.06 + turned, 0.95], [0, 0.86], [0.03 + turned, 0.74], [-0.05, 0.68], [-0.08 + turned, 0.82]], 0x7fae6a, null).shape([[0.1, 0.8], [0.18, 0.88], [0.17, 0.75]], 0x7fae6a, null);
    brush.line(Array.from({ length: 9 }, (_, i) => { const angle = -1.3 + i * 0.36; return [Math.cos(angle) * 0.28, 0.85 + Math.sin(angle) * 0.28] as const; }), 0xb8923f, 3);
  },
  desk: (brush, serial, hits) => {
    brush.box(-0.55, 0, -0.5, 0.7, GREY).box(0.14, 0.05, 0.54, 0.7, WHITE).box(-0.6, 0.7, 0.6, 0.76, BIRCH);
    for (const low of [0.1, 0.3, 0.5]) brush.box(0.18, low, 0.5, low + 0.16, WHITE, BLACK, 1).line([[0.3, low + 0.09], [0.38, low + 0.09]], BLACK, 2);
    brush.box(-0.06, 0.76, 0.06, 0.82, 0x444444).box(-0.24, 0.82, 0.24, 1.14, 0x222222).box(-0.21, 0.85, 0.21, 1.11, [0x35506b, 0x3f6b58, 0x6b5a3f][serial % 3]!, null);
    for (let i = 0; i < 6 - hits * 2; i++) brush.box(-0.54 + i % 2 * 0.02, 0.76 + i * 0.025, -0.32 + i % 2 * 0.02, 0.785 + i * 0.025, WHITE, BLACK, 1);
    brush.line([[0.5, 0.76], [0.42, 0.98], [0.32, 1.02]], 0x444444, 3).shape([[0.36, 1.06], [0.29, 1.07], [0.24, 0.96], [0.36, 0.95]], 0xd05040);
  },
  vending: (brush, serial, hits, time) => {
    const colour = [0xc23b3b, 0x2f6fa8, 0x3a8a5c][serial % 3]!;
    brush.box(-0.4, 0, 0.4, 1.85, colour).box(-0.35, 0.5, 0.18, 1.6, 0xe9f4f8).box(-0.32, 0.12, 0.15, 0.36, 0x222222);
    for (let row = 0; row < 4; row++) {
      brush.line([[-0.35, 0.56 + row * 0.26], [0.18, 0.56 + row * 0.26]], BLACK, 1.2);
      for (let i = 0; i < 5; i++) if ((i * 3 + row + serial) % 4 >= hits) brush.box(-0.32 + i * 0.1, 0.56 + row * 0.26, -0.25 + i * 0.1, 0.7 + row * 0.26, [0xe0b840, 0xd05040, 0x4a8a5a, 0x4a6a9b][(i + row * 2 + serial) % 4]!, BLACK, 1);
    }
    brush.box(0.23, 1, 0.35, 1.3, 0x333333).box(-0.35, 1.66, 0.35, 1.79, WHITE, BLACK, 1);
    lights(brush, 0.255, 1.2, 2, serial, time, 0.05);
  },
  armchair: (brush, serial) => {
    const colour = [0x8f3f3f, 0x3f6f5f, 0xb8863f, 0x54588c][serial % 4]!;
    for (const x of [-0.34, 0.34]) brush.box(x - 0.03, 0, x + 0.03, 0.12, OAK);
    brush.shape([[-0.32, 0.12], [0.32, 0.12], [0.32, 0.85], [0.24, 0.95], [-0.24, 0.95], [-0.32, 0.85]], colour).box(-0.28, 0.36, 0.28, 0.5, colour);
    for (const x of [-0.36, 0.36]) brush.box(x - 0.09, 0.1, x + 0.09, 0.58, colour).round(x, 0.58, 0.095, colour);
    for (const [x, y] of [[-0.14, 0.76], [0.14, 0.76], [0, 0.64]] as const) brush.round(x, y, 0.012, BLACK);
  },
  rack: (brush, serial, hits, time) => {
    brush.box(-0.35, 0, 0.35, 2.1, 0x2b3036).box(-0.3, 0.08, 0.3, 2.02, 0x3a4149, BLACK, 1);
    for (let row = 0; row < 11; row++) {
      const y = 0.12 + row * 0.17, kind = (serial + row * 3) % 4;
      brush.box(-0.28, y, 0.28, y + 0.14, kind === 0 ? 0x4d565f : 0x59636d, BLACK, 1);
      if (kind === 0) for (let x = -0.24; x < 0.25; x += 0.06) brush.line([[x, y + 0.03], [x, y + 0.11]], 0x2b3036, 1.5);
      else if ((row + serial) % 4 >= hits) lights(brush, -0.24, y + 0.055, kind + 3, serial + row * 2, time);
      if (kind === 2 && row > 1) brush.line([[0.2, y + 0.07], [0.31, y - 0.04], [0.3, y - 0.2]], LIGHTS[(serial + row) % LIGHTS.length]!, 2);
    }
  },
  console: (brush, serial, _, time) => {
    brush.shape([[-0.36, 0], [0.36, 0], [0.36, 0.72], [0.4, 0.8], [0.3, 0.98], [0.3, 1.2], [-0.3, 1.2], [-0.3, 0.98], [-0.4, 0.8], [-0.36, 0.72]], STEEL).box(-0.25, 0.99, 0.25, 1.16, 0x1f3a30, BLACK, 1);
    brush.line(Array.from({ length: 11 }, (_unused, i) => [-0.22 + i * 0.044, 1.075 + Math.sin(i * 1.1 + time * 4 + serial) * 0.05] as const), 0x7fe0a0, 1.5);
    lights(brush, -0.29, 0.86, 9, serial, time, 0.065);
    brush.box(-0.28, 0.1, 0.28, 0.62, 0xb2bcc3, BLACK, 1);
    dial(brush, -0.12, 0.38, 0.09, time, serial);
    dial(brush, 0.12, 0.38, 0.09, time, serial + 2);
  },
  machine: (brush, serial, _, time) => {
    const colour = [0x6f9a86, 0xc99a3f, 0x7a90a8][serial % 3]!, stroke = Math.max(0, Math.sin(time * 2.4 + serial)) * 0.18;
    brush.box(-0.65, 0, 0.65, 0.14, 0x555b60).box(-0.6, 0.14, 0.12, 1.25, colour).shape([[-0.55, 1.6], [-0.05, 1.6], [-0.17, 1.25], [-0.43, 1.25]], STEEL);
    brush.box(0.12, 0.14, 0.6, 0.42, colour).box(0.12, 1.12, 0.6, 1.4, colour).box(0.53, 0.42, 0.59, 1.12, STEEL);
    brush.box(0.27, 0.8 - stroke, 0.39, 1.12, 0xdfe4e7).box(0.2, 0.66 - stroke, 0.46, 0.8 - stroke, 0x555b60);
    cog(brush, -0.32, 0.55, 0.23, time * 1.3 + serial);
    cog(brush, -0.02, 0.36, 0.14, -time * 2.1 + serial);
    dial(brush, -0.42, 1, 0.1, time, serial);
    lights(brush, -0.22, 0.98, 4, serial, time, 0.075);
  },
  barrels: (brush, serial) => {
    const colours = [0x3f7fae, 0xc9803a, 0x5a8a5a, 0xb04a42];
    barrel(brush, -0.23, 0, colours[serial % 4]!);
    barrel(brush, 0.23, 0, colours[(serial + 1) % 4]!);
    barrel(brush, serial % 2 ? -0.05 : 0.05, 0.72, colours[(serial + 3) % 4]!);
  },
  bench: (brush, serial, hits) => {
    brush.box(-0.55, 0.05, 0.55, 0.82, WHITE).box(-0.6, 0.82, 0.6, 0.88, 0x3c464c).line([[0, 0.05], [0, 0.82]], BLACK, 1);
    for (const x of [-0.06, 0.06]) brush.line([[x, 0.4], [x, 0.52]], BLACK, 2.5);
    for (const [i, x] of [-0.45, -0.22, 0.42].entries()) if (i >= hits) flask(brush, x, 0.88, [0x6fd08a, 0xc77fd6, 0xf0a04a, 0x6fb6e0][(serial + i) % 4]!);
    brush.line([[0.04, 0.9], [0.24, 0.9]], 0x333333, 5).line([[0.21, 0.9], [0.22, 1.08], [0.12, 1.16]], 0x333333, 4).line([[0.08, 1.24], [0.15, 1.02]], 0x555b60, 6);
  },
  stove: (brush, serial, _, time) => {
    brush.box(-0.35, 0, 0.35, 0.88, WHITE).box(-0.27, 0.12, 0.27, 0.56, 0x3a3a3a).line([[-0.24, 0.62], [0.24, 0.62]], GREY, 3).box(-0.35, 0.86, 0.35, 0.91, 0x333333);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) brush.round(x, 0.76, 0.035, 0x555555);
    brush.box(-0.26, 0.91, 0.02, 1.13, [0xc23b3b, 0x4a7fa0, 0xb0b8bd][serial % 3]!).line([[0.02, 1.07], [0.16, 1.09]], BLACK, 3.5);
    brush.line([[-0.28, 1.14 + Math.abs(Math.sin(time * 9 + serial)) * 0.02], [0.04, 1.14 + Math.abs(Math.sin(time * 9 + serial + 0.6)) * 0.02]], BLACK, 3).round(0.2, 0.96, 0.05, 0xd0d6da);
  },
  fridge: (brush, serial) => {
    const colour = [WHITE, 0xbfd8d2, 0xe8b8a8, 0xc3ccd2][serial % 4]!;
    brush.box(-0.35, 0.04, 0.35, 1.82, colour).line([[-0.35, 1.2], [0.35, 1.2]]).line([[-0.27, 0.7], [-0.27, 1.05]], GREY, 4).line([[-0.27, 1.32], [-0.27, 1.55]], GREY, 4);
    for (const [i, tint] of [0xd05040, 0x4aa0e0, 0xe0b840].entries()) if ((serial + i) % 3) brush.box(-0.08 + i * 0.12, 1.36 + (serial + i * 2) % 3 * 0.09, -0.02 + i * 0.12, 1.42 + (serial + i * 2) % 3 * 0.09, tint, BLACK, 1);
    if (serial % 2) brush.box(-0.05, 0.88, 0.14, 1.1, 0xfdf6d0, BLACK, 1);
  },
  bunk: (brush, serial) => {
    const blanket = [0x6f7f58, 0x7a6f52, 0x5f7280][serial % 3]!;
    for (const low of [0.35, 1.2]) brush.box(-0.9, low, 0.9, low + 0.08, 0x7f8a91).box(-0.86, low + 0.08, 0.86, low + 0.24, WHITE).box(-0.45, low + 0.08, 0.86, low + 0.27, blanket).round(-0.68, low + 0.28, 0.16, WHITE, BLACK, 0.08);
    for (const x of [-0.92, 0.86]) brush.box(x, 0, x + 0.06, 1.7, 0x7f8a91);
    for (const y of [0.7, 0.95]) brush.line([[0.62, y], [0.86, y]], BLACK, 2);
  },
  locker: (brush, serial, hits) => {
    for (const [i, x] of [-0.45, -0.15, 0.15].entries()) {
      const ajar = hits > i;
      brush.box(x, 0.04, x + 0.3, 1.9, ajar ? 0x3f484d : [0x8fa3a0, 0x8a98a8, 0x9aa386][serial % 3]!);
      if (ajar) brush.shape([[x, 0.04], [x + 0.09, 0], [x + 0.09, 1.84], [x, 1.9]], 0xb4c0bf).line([[x + 0.13, 1.5], [x + 0.26, 1.5]], GREY, 2).box(x + 0.14, 0.95, x + 0.25, 1.48, 0x6f7f58, BLACK, 1);
      else brush.line([[x + 0.23, 0.95], [x + 0.23, 1.1]], BLACK, 3);
      if (!ajar) for (const y of [1.6, 1.66, 1.72]) brush.line([[x + 0.08, y], [x + 0.22, y]], BLACK, 1);
    }
  },
  sandbags: (brush, serial, hits) => {
    for (const [row, count] of [4, 3, 2].entries()) for (let i = 0; i < count; i++) if (row < 2 || i >= hits) brush.round((i - (count - 1) / 2) * 0.32 + (serial + row) % 2 * 0.02, 0.14 + row * 0.25, 0.18, (i + row) % 2 ? 0xc9b483 : 0xbda874, BLACK, 0.14);
  },
  // hinged at the front, both doors, with the handle at the back. it sinks where a tyre is flat
  car: (brush, serial, hits, _, gone, way) => {
    const flat = { front: gone.has('frontTyre') ? 0.09 : 0, rear: gone.has('rearTyre') ? 0.09 : 0 }, sinks = (x: number): number => flat.rear + (flat.front - flat.rear) * (x + 1.05) / 2.1;
    const at = (...corners: Corner[]): Corner[] => corners.map(([x, y]) => [x * way, y - sinks(x)]), colour = CARS[serial % CARS.length]!, seam = 1.2;
    brush.shape(at([-1.68, 0.3], [1.66, 0.3], [1.7, 0.5], [1.68, 0.64], [1.5, 0.76], [0.85, 0.85], [0.42, 1.31], [0.3, 1.34], [-0.7, 1.34], [-0.82, 1.31], [-1.25, 0.88], [-1.64, 0.84], [-1.7, 0.6]), colour);
    // windscreen and rear window, seen from the side
    brush.line(at([0.76, 0.87], [0.4, 1.27]), PALE, 3).line(at([-1.17, 0.9], [-0.84, 1.26]), PALE, 3);
    const pane = (name: PartName, ...corners: Corner[]): void => {
      const broken = gone.has(name), [a, b, c, d] = corners as [Corner, Corner, Corner, Corner], mix = (from: Corner, to: Corner, share: number): Corner => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      brush.shape(at(...corners), broken ? 0x2f363b : WATER, BLACK, 1.5);
      if (!broken) return void brush.line(at(mix(mix(a, b, 0.25), mix(d, c, 0.25), 0.3), mix(mix(a, b, 0.8), mix(d, c, 0.8), 0.45)), WHITE, 2);
      // what is left along the edge
      brush.shape(at(a, mix(a, b, 0.3), mix(a, d, 0.12), mix(mix(a, d, 0.25), mix(b, c, 0.25), 0.22), mix(a, d, 0.4), mix(mix(a, d, 0.6), mix(b, c, 0.6), 0.16), mix(a, d, 0.75), mix(d, c, 0.25), d), WATER, BLACK, 0.75);
    };
    // each from its lower front corner, up, back and down
    pane('frontWindow', [0.62, 0.88], [0.32, 1.25], [-0.12, 1.26], [-0.12, 0.88]);
    pane('rearWindow', [-0.22, 0.88], [-0.22, 1.26], [-0.7, 1.26], [-0.7, 0.88]);
    pane('quarterWindow', [-0.76, 0.88], [-0.76, 1.25], [-0.8, 1.24], [-1.08, 0.9]);
    brush.line(at([0.68, 0.85], [0.7, 0.62], [0.66, 0.38], [-0.17, 0.38], [-0.17, 1.28]), BLACK, seam).line(at([-0.17, 0.38], [-0.66, 0.38], [-0.72, 0.56], [-0.83, 0.66], [-0.83, 0.88], [-0.73, 0.88], [-0.73, 1.28]), BLACK, seam);
    for (const x of [-0.09, -0.76]) brush.box(Math.min(x * way, (x + 0.13) * way), 0.735 - sinks(x), Math.max(x * way, (x + 0.13) * way), 0.77 - sinks(x), 0xe3e6e8, BLACK, 1);
    brush.shape(at([0.56, 0.88], [0.66, 0.88], [0.66, 0.97], [0.58, 0.97]), colour, BLACK, 1);
    brush.line(at([0.95, 0.6], [0.6, 0.6]), BLACK, 0.75).line(at([-1.62, 0.44], [-1.36, 0.44]), BLACK, 1).line(at([1.38, 0.44], [1.67, 0.44]), BLACK, 1);
    brush.shape(at([1.53, 0.6], [1.68, 0.57], [1.67, 0.68], [1.54, 0.73]), gone.has('headlight') ? 0x3c464c : GLOW).shape(at([-1.68, 0.64], [-1.55, 0.64], [-1.55, 0.78], [-1.65, 0.78]), gone.has('tailLight') ? 0x3c464c : 0xd05040);
    if (hits > 4) brush.line(at([0.95, 0.82], [1.08, 0.66], [1.2, 0.78], [1.32, 0.68]), BLACK, 2);
    if (hits > 2) brush.line(at([-1.3, 0.62], [-1.42, 0.7], [-1.36, 0.8]), BLACK, 1.5);
    for (const [x, blown] of [[-1.05, flat.rear], [1.05, flat.front]] as const) {
      const y = 0.29 - blown, wide = blown ? 0.32 : 0.29;
      brush.round(x * way, 0.32 - sinks(x), 0.33, 0x24282b, null);
      if (blown) brush.shape([[-wide - 0.04, 0], [wide + 0.04, 0], [wide, 0.09], [0.25, 0.28], [0.1, 0.42], [-0.1, 0.42], [-0.25, 0.28], [-wide, 0.09]].map(([dx = 0, dy = 0]) => [x * way + dx, dy] as const), 0x333333);
      else brush.round(x * way, y, 0.29, 0x333333);
      brush.round(x * way, y, 0.17, 0xc3ccd2).round(x * way, y, 0.05, 0x8d989f, BLACK);
      for (let spoke = 0; spoke < 5; spoke++) {
        const angle = spoke * Math.PI * 0.4 + serial;
        brush.line([[x * way + Math.cos(angle) * 0.06, y + Math.sin(angle) * 0.06], [x * way + Math.cos(angle) * 0.15, y + Math.sin(angle) * 0.15]], 0x5b6469, 2);
      }
    }
  },
  // somebody in there, and now and then he moves
  tank: (brush, serial, hits, time) => {
    const water = [0xb9e8c6, 0xbfe3f2, 0xd9c9ec][serial % 3]!, bob = Math.sin(time * 1.1 + serial) * 0.04, kick = Math.sin(time * 0.7 + serial * 2) * 0.05, y = 1.42 + bob;
    brush.box(-0.46, 0, 0.46, 0.35, 0x6a747b).box(-0.4, 0.35, 0.4, 2.08, water).box(-0.46, 2.08, 0.46, 2.3, 0x6a747b);
    brush.round(0, y + 0.3, 0.1, 0x55645c, null).line([[0, y + 0.2], [0.02, y - 0.22]], 0x55645c, 6).line([[-0.16, y - 0.12 + kick], [-0.12, y + 0.06], [0, y + 0.15], [0.13, y + 0.04], [0.15, y - 0.14 - kick]], 0x55645c, 5).line([[-0.13 - kick, y - 0.72], [-0.12, y - 0.46], [0.02, y - 0.22], [0.13, y - 0.45], [0.09 + kick, y - 0.72]], 0x55645c, 5);
    for (let i = 0; i < 4; i++) brush.round(-0.26 + i * 0.17, 0.45 + (time * 0.35 + i * 0.41 + serial * 0.3) % 1.55, 0.025, WHITE, null);
    brush.line([[-0.31, 0.5], [-0.31, 1.95]], WHITE, 3);
    if (hits > 0) brush.line([[0.4, 1.7], [0.2, 1.55], [0.28, 1.4], [0.08, 1.25]], BLACK, 1.5).line([[0.2, 1.55], [0.06, 1.62]], BLACK, 1.5);
    lights(brush, -0.3, 0.17, 5, serial, time, 0.08);
  },
  pump: (brush, serial, _, time) => {
    brush.box(-0.55, 0, 0.55, 0.12, 0x555b60).box(-0.42, 0.12, 0.12, 0.72, [0x4f8a8a, 0x9c5a3c, 0x5f7a4f][serial % 3]!);
    for (const x of [-0.32, -0.2, -0.08]) brush.line([[x, 0.2], [x, 0.64]], BLACK, 1);
    brush.box(0.22, 0.12, 0.42, 1.25, 0xb87a4a).box(0.17, 0.5, 0.47, 0.6, 0x8a5a34).box(0.12, 0.3, 0.22, 0.46, 0x8a5a34);
    dial(brush, -0.15, 0.9, 0.15, time, serial);
    brush.line([[-0.15, 0.72], [-0.15, 0.75]], BLACK, 3);
    const turned = time * 0.6 + serial;
    brush.round(0.32, 0.95, 0.15, 0xd05040).line([[0.32 - Math.cos(turned) * 0.15, 0.95 - Math.sin(turned) * 0.15], [0.32 + Math.cos(turned) * 0.15, 0.95 + Math.sin(turned) * 0.15]], BLACK, 2);
  },
  transformer: (brush, serial, _, time) => {
    brush.box(-0.5, 0, 0.5, 1.25, 0x7d8b86);
    for (let x = -0.4; x < 0.1; x += 0.1) brush.line([[x, 0.15], [x, 1.1]], BLACK, 1);
    brush.shape([[0.28, 1.05], [0.12, 0.66], [0.25, 0.68], [0.2, 0.36], [0.4, 0.78], [0.27, 0.76]], 0xe8c33a);
    for (const x of [-0.3, 0, 0.3]) for (const [i, y] of [1.25, 1.35, 1.45, 1.55].entries()) brush.box(x - 0.09 + i * 0.012, y, x + 0.09 - i * 0.012, y + 0.08, 0xc9795a, BLACK, 1);
    if (blinks(serial, time * 2.5)) brush.line([[-0.3, 1.66], [-0.2, 1.7 + Math.sin(time * 40) * 0.04], [-0.1, 1.63], [0, 1.68]], 0x4aa0e0, 2);
  },
  warning: (brush, serial) => {
    brush.box(-0.3, 0, 0.3, 0.52, 0xf0cf50);
    if (serial % 3 === 0) brush.shape([[0, 0.45], [-0.22, 0.08], [0.22, 0.08]], WHITE).line([[0, 0.34], [0, 0.2]], BLACK, 4).line([[0, 0.15], [0, 0.12]], BLACK, 4);
    else if (serial % 3 === 1) {
      for (const turn of [0, 1, 2]) {
        const a = Math.PI / 2 + turn * Math.PI * 2 / 3;
        brush.shape([[0, 0.26], ...[-0.5, 0, 0.5].map(off => [Math.cos(a + off) * 0.2, 0.26 + Math.sin(a + off) * 0.2] as const)], BLACK, null);
      }
      brush.round(0, 0.26, 0.045, 0xf0cf50, null);
    }
    else brush.round(0, 0.26, 0.2, WHITE, 0xd04030).line([[-0.13, 0.13], [0.13, 0.39]], 0xd04030, 4).line([[0, 0.38], [0, 0.14]], BLACK, 3);
  },
  tallClock: (brush, _serial, _hits, time, _gone, _way, hour) => {
    const swing = Math.sin(time * Math.PI) * 0.09;
    brush.box(-0.23, 0, 0.23, 0.4, 0x7c5233).box(-0.18, 0.4, 0.18, 1.35, 0x7c5233).box(-0.12, 0.48, 0.12, 1.27, 0xf1e6cf, BLACK, 1);
    brush.line([[0, 1.26], [swing, 0.68]], 0xb8923f, 2.5).round(swing, 0.66, 0.05, 0xe0b840);
    brush.shape([[-0.24, 1.35], [0.24, 1.35], [0.24, 1.82], [0.1, 1.9], [0, 2], [-0.1, 1.9], [-0.24, 1.82]], 0x7c5233).round(0, 1.6, 0.17, WHITE);
    hands(brush, 1.6, 0.17, hour);
  },
  // somebody who once did something, with a round head like everybody else
  statue: (brush, serial) => {
    brush.box(-0.25, 0, 0.25, 0.1, MARBLE).box(-0.19, 0.1, 0.19, 0.72, MARBLE).box(-0.23, 0.72, 0.23, 0.8, MARBLE).line([[-0.1, 0.42], [0.1, 0.42]], GREY, 2).line([[-0.07, 0.36], [0.07, 0.36]], GREY, 2);
    brush.shape([[-0.12, 0.8], [0.12, 0.8], [0.22, 1.12], [0.06, 1.22], [-0.06, 1.22], [-0.22, 1.12]], MARBLE).round(0, 1.38, 0.16, MARBLE);
    if (serial % 3 === 0) brush.shape([[-0.17, 1.44], [0.17, 1.44], [0.1, 1.58], [-0.1, 1.58]], MARBLE);
    else if (serial % 3 === 1) brush.line([[-0.15, 1.45], [0, 1.5], [0.15, 1.45]], 0x8fa05a, 4);
  },
  pipes: (brush, serial, _, time) => {
    const [main, joint, low] = VALVES[serial % VALVES.length]!;
    brush.box(-0.6, 0.36, 0.6, 0.5, main).box(-0.6, 0.12, 0.1, 0.22, low).box(0.1, 0, 0.2, 0.22, low);
    for (const x of [-0.5, 0.5]) brush.box(x - 0.04, 0.33, x + 0.04, 0.53, joint);
    brush.box(-0.17, 0.22, -0.13, 0.31, 0x555b60).round(-0.15, 0.31, 0.075, 0xc23b3b, BLACK, 0.03);
    dial(brush, 0.25, 0.43, 0.09, time, serial);
  },
  // the door open or shut, switches, a meter, or a big handle
  fusebox: (brush, serial, hits, time) => {
    const design = serial % 5, colour = [0x8d989f, 0x6f8f7a, 0xc9c4b4, 0x7f8a96, 0xb0583f][design]!, bolt = (x: number, y: number, size: number): void => void brush.shape([[0, 0.17], [-0.09, -0.01], [-0.01, -0.01], [-0.03, -0.14], [0.09, 0.05], [0.01, 0.05]].map(([dx = 0, dy = 0]) => [x + dx * size, y + dy * size] as const), 0xf0cf50);
    brush.box(-0.25, 0, 0.25, 0.65, colour).box(-0.2, 0.05, 0.2, 0.6, design === 2 ? 0x3b4147 : 0xb8c2c8, BLACK, 1);
    if (design === 0) bolt(0, 0.28, 1);
    if (design === 1) {
      for (const y of [0.12, 0.27]) for (const x of [-0.12, -0.04, 0.04, 0.12]) brush.box(x - 0.025, y, x + 0.025, y + 0.1, 0x33383c, null).box(x - 0.015, y + 0.05, x + 0.015, y + 0.09, WHITE, null);
      bolt(0, 0.45, 0.5);
    }
    // somebody never shut it
    if (design === 2) {
      brush.shape([[-0.25, 0], [-0.42, 0.06], [-0.42, 0.7], [-0.25, 0.65]], colour);
      for (const [n, y] of [0.12, 0.26, 0.4].entries()) brush.box(-0.15, y, 0.15, y + 0.08, 0xe8e4d8, BLACK, 1).line([[-0.1, y + 0.08], [-0.05 + n * 0.05, y + 0.14]], [0xd05040, 0x4aa0e0, 0xe0b840][n]!, 2);
    }
    if (design === 3) {
      dial(brush, 0, 0.42, 0.11, time, serial);
      bolt(0, 0.17, 0.6);
    }
    if (design === 4) {
      brush.box(-0.04, 0.12, 0.04, 0.42, 0x33383c).line([[0, 0.27], [0.12, 0.44]], BLACK, 5).round(0.13, 0.46, 0.035, 0xd05040);
      bolt(-0.11, 0.2, 0.5);
    }
    if (hits === 0) lights(brush, -0.16, 0.54, 2, serial, time, 0.29);
  },
  // where the cables meet, with the lid on, or without
  junction: (brush, serial) => {
    const lid = [0xcfd5d8, 0xa9b3b9, 0xe0dccf][serial % 3]!;
    for (const y of [0.1, 0.26]) for (const side of [-1, 1]) brush.box(side * 0.18 - 0.03, y - 0.03, side * 0.18 + 0.03, y + 0.03, 0x7c868c, BLACK, 1);
    brush.box(-0.16, 0, 0.16, 0.36, lid);
    if (serial % 2) {
      brush.box(-0.12, 0.05, 0.12, 0.31, 0x3b4147, BLACK, 1);
      for (const [n, colour] of [0xd05040, 0x4aa0e0, 0xe0b840].entries()) brush.line([[-0.08 + n * 0.08, 0.31], [0.06 - n * 0.05, 0.19], [-0.07 + n * 0.07, 0.05]], colour, 2.5);
    }
    else for (const x of [-0.12, 0.12]) for (const y of [0.05, 0.31]) brush.round(x, y, 0.015, 0x555b60, null);
  },
  gunCabinet: brush => brush.box(-0.58, 0, 0.58, 0.44, 0x6d787e).box(-0.53, 0.05, 0.53, 0.39, 0x39424a, BLACK, 1).line([[-0.2, 0.05], [-0.2, 0.12]], 0xaab4b9, 3).line([[0.2, 0.05], [0.2, 0.12]], 0xaab4b9, 3),
  grenadeCabinet: brush => brush.box(-0.28, 0, 0.28, 0.36, 0x6b5a3a).box(-0.24, 0.04, 0.24, 0.32, 0x3a3222, BLACK, 1).box(-0.24, 0.04, 0.24, 0.1, 0x8a7448, BLACK, 1),
  cupboard: (brush, serial) => {
    const colour = [0xdfe8ea, 0xe8d2b8, 0xc9dcc0][serial % 3]!;
    brush.box(-0.45, 0, 0.45, 0.6, colour);
    for (const x of [-0.42, 0.02]) brush.box(x, 0.04, x + 0.4, 0.56, colour, BLACK, 1);
    for (const x of [-0.07, 0.07]) brush.line([[x, 0.12], [x, 0.24]], BLACK, 3);
  },
};

// what stays where it stood
const REMAINS: Partial<Record<DecorKind, (brush: Brush) => void>> = {
  ...SHOP_REMAINS,
  stand: brush => brush.shape([[-0.2, 0], [0.2, 0], [0.2, 0.62], [0.08, 0.7], [0.02, 0.6], [-0.09, 0.74], [-0.2, 0.66]], WHITE),
  plant: brush => brush.shape([[-0.15, 0], [0.15, 0], [0.17, 0.12], [0.05, 0.2], [-0.03, 0.11], [-0.18, 0.19]], 0xc4714a),
  cooler: brush => brush.box(-0.17, 0, 0.17, 0.85, WHITE).box(-0.1, 0.5, 0.1, 0.72, PALE),
  aquarium: brush => brush.box(-0.46, 0, 0.46, 0.6, WHITE).shape([[-0.45, 0.6], [0.45, 0.6], [0.45, 0.78], [0.36, 0.66], [0.1, 0.64], [-0.3, 0.68], [-0.45, 0.86]], WHITE),
  shelf: brush => brush.shape([[-0.45, 0], [0.45, 0], [0.45, 0.7], [0.2, 0.62], [-0.1, 0.85], [-0.45, 0.75]], 0xe3cfae).box(-0.41, 0.08, 0.41, 0.5, WHITE, BLACK, 1),
  picture: brush => brush.round(0, 0.5, 0.012, BLACK),
  clock: brush => brush.round(0, 0.34, 0.012, BLACK),
  screen: brush => brush.box(-0.06, 0.22, 0.06, 0.34, 0x444444).line([[0, 0.24], [0.05, 0.08], [0.02, -0.02]], BLACK, 2),
  extinguisher: brush => brush.box(-0.09, 0.42, 0.09, 0.48, 0x444444),
  bookcase: brush => brush.shape([[-0.55, 0], [0.55, 0], [0.55, 0.5], [0.3, 0.42], [0.1, 0.66], [-0.2, 0.55], [-0.35, 0.95], [-0.55, 0.88]], OAK).box(-0.5, 0.1, 0.5, 0.4, 0x5e4630, BLACK, 1).box(-0.3, 0.1, 0.05, 0.17, BOOKS[1]!, BLACK, 1).box(-0.22, 0.17, 0.1, 0.23, BOOKS[0]!, BLACK, 1),
  globe: brush => brush.line([[-0.2, 0], [0, 0.3], [0.2, 0]], OAK, 5).line([[0, 0.3], [0.03, 0.52]], OAK, 5),
  desk: brush => brush.box(0.14, 0.05, 0.54, 0.5, WHITE).shape([[-0.6, 0], [-0.55, 0.05], [0.18, 0.56], [0.14, 0.6], [-0.62, 0.06]], BIRCH).box(0.18, 0.1, 0.5, 0.26, WHITE, BLACK, 1),
  vending: brush => brush.shape([[-0.4, 0], [0.4, 0], [0.4, 1.62], [0.22, 1.7], [0.05, 1.55], [-0.2, 1.72], [-0.4, 1.6]], 0x7d868c).box(-0.35, 0.5, 0.18, 1.45, 0x2b3036).line([[-0.35, 0.82], [0.1, 0.74]], GREY, 2).line([[-0.35, 1.1], [0.18, 1.14]], GREY, 2),
  armchair: brush => brush.shape([[-0.42, 0.05], [0.42, 0.05], [0.44, 0.4], [0.28, 0.3], [0.1, 0.44], [-0.12, 0.32], [-0.26, 0.6], [-0.42, 0.5]], 0xd8cdb8).line([[0, 0.34], [0.05, 0.46], [-0.02, 0.52], [0.06, 0.62]], GREY, 2),
  rack: brush => brush.shape([[-0.35, 0], [0.35, 0], [0.35, 1.5], [0.2, 1.38], [0.02, 1.62], [-0.18, 1.45], [-0.35, 1.7]], 0x2b3036).box(-0.28, 0.1, 0.28, 1.25, 0x1c2024).line([[-0.2, 1.2], [-0.05, 0.8], [-0.16, 0.5]], 0xe0b840, 2).line([[0.1, 1.22], [0.2, 0.9], [0.05, 0.6]], 0x4aa0e0, 2).box(-0.26, 0.3, 0.24, 0.42, 0x4d565f, BLACK, 1),
  console: brush => brush.shape([[-0.36, 0], [0.36, 0], [0.36, 0.55], [0.18, 0.7], [0.02, 0.52], [-0.2, 0.74], [-0.36, 0.6]], STEEL).line([[-0.05, 0.56], [0.04, 0.8], [0.12, 0.72]], 0xd05040, 2),
  machine: brush => brush.box(-0.65, 0, 0.65, 0.14, 0x555b60).shape([[-0.6, 0.14], [0.6, 0.14], [0.6, 0.4], [0.3, 0.34], [0.12, 0.62], [-0.1, 0.5], [-0.3, 0.86], [-0.6, 0.72]], 0x8a9298).line([[-0.2, 0.6], [-0.05, 0.95]], 0x555b60, 5),
  barrels: brush => brush.shape([[-0.44, 0], [-0.02, 0], [-0.04, 0.3], [-0.18, 0.22], [-0.3, 0.36], [-0.44, 0.28]], 0x7f8a91).shape([[0.05, 0.0], [0.5, 0.0], [0.5, 0.03], [0.05, 0.03]], 0x6a5a3a, null),
  bench: brush => brush.box(-0.55, 0.05, 0.55, 0.6, WHITE).shape([[-0.6, 0.6], [0.1, 0.72], [0.12, 0.78], [-0.6, 0.66]], 0x3c464c).line([[0, 0.05], [0, 0.6]], BLACK, 1),
  stove: brush => brush.shape([[-0.35, 0], [0.35, 0], [0.35, 0.7], [0.1, 0.62], [-0.1, 0.78], [-0.35, 0.66]], WHITE).box(-0.27, 0.12, 0.27, 0.5, 0x222222),
  fridge: brush => brush.shape([[-0.35, 0.04], [0.35, 0.04], [0.35, 1.3], [0.12, 1.2], [-0.08, 1.42], [-0.35, 1.28]], 0xc3ccd2).box(-0.28, 0.12, 0.28, 1.1, 0xf4fafc, BLACK, 1).line([[-0.28, 0.45], [0.28, 0.4]], GREY, 2).line([[-0.28, 0.76], [0.24, 0.8]], GREY, 2),
  bunk: brush => brush.box(-0.92, 0, -0.86, 1.1, 0x7f8a91).shape([[-0.86, 0.3], [0.9, 0], [0.92, 0.08], [-0.84, 0.4]], 0x7f8a91).shape([[-0.5, 0.36], [0.8, 0.1], [0.84, 0.22], [-0.46, 0.5]], WHITE).line([[0.86, 0], [0.7, 0.5]], 0x7f8a91, 5),
  locker: brush => brush.shape([[-0.45, 0.04], [0.45, 0.04], [0.45, 0.9], [0.28, 1.05], [0.12, 0.8], [-0.1, 1.2], [-0.3, 1], [-0.45, 1.3]], 0x5f6b70).line([[-0.15, 0.04], [-0.15, 1.1]], BLACK, 1).line([[0.15, 0.04], [0.15, 0.82]], BLACK, 1),
  sandbags: brush => void [-0.45, -0.12, 0.24, 0.5].forEach((x, i) => brush.round(x, 0.09, 0.19, i % 2 ? 0xc9b483 : 0xbda874, BLACK, 0.09)),
  car: brush => brush.shape([[-1.6, 0.12], [1.6, 0.12], [1.62, 0.5], [1.2, 0.72], [0.8, 0.6], [0.5, 0.78], [0.2, 0.7], [-0.4, 0.95], [-0.9, 0.72], [-1.2, 0.8], [-1.6, 0.6]], 0x4a4f52).line([[-0.4, 0.95], [-0.62, 1.12]], 0x4a4f52, 5).round(-1.05, 0.2, 0.26, 0x333333, BLACK, 0.2).round(1.0, 0.16, 0.28, 0x333333, BLACK, 0.16),
  tank: brush => brush.box(-0.46, 0, 0.46, 0.35, 0x6a747b).shape([[-0.4, 0.35], [-0.28, 0.35], [-0.34, 0.95]], WATER, BLACK, 1).shape([[0.18, 0.35], [0.4, 0.35], [0.4, 0.7]], WATER, BLACK, 1).shape([[-0.1, 0.35], [0.06, 0.35], [0, 0.5]], WATER, BLACK, 1),
  pump: brush => brush.box(-0.55, 0, 0.55, 0.12, 0x555b60).shape([[-0.42, 0.12], [0.12, 0.12], [0.12, 0.34], [-0.06, 0.5], [-0.2, 0.32], [-0.42, 0.52]], 0x6a7a7a).shape([[0.22, 0.12], [0.42, 0.12], [0.42, 0.42], [0.32, 0.36], [0.22, 0.5]], 0xb87a4a),
  transformer: brush => brush.shape([[-0.5, 0], [0.5, 0], [0.5, 0.7], [0.3, 0.86], [0.1, 0.6], [-0.15, 0.92], [-0.5, 0.75]], 0x4f5a56).line([[0.02, 0.6], [0.12, 0.98], [0.24, 0.9]], 0xc9795a, 3),
  warning: brush => brush.round(-0.24, 0.46, 0.02, BLACK).round(0.24, 0.46, 0.02, BLACK),
  tallClock: brush => brush.box(-0.23, 0, 0.23, 0.4, 0x7c5233).shape([[-0.18, 0.4], [0.18, 0.4], [0.16, 0.62], [0.05, 0.52], [-0.06, 0.8], [-0.18, 0.66]], 0x7c5233),
  statue: brush => brush.box(-0.25, 0, 0.25, 0.1, MARBLE).box(-0.19, 0.1, 0.19, 0.72, MARBLE).shape([[-0.12, 0.72], [0.12, 0.72], [0.1, 0.84], [0.02, 0.8], [-0.06, 0.9]], MARBLE),
  pipes: brush => brush.shape([[-0.6, 0.36], [-0.3, 0.36], [-0.22, 0.32], [-0.26, 0.5], [-0.6, 0.5]], 0xb87a4a).shape([[0.6, 0.36], [0.34, 0.36], [0.28, 0.42], [0.36, 0.5], [0.6, 0.5]], 0xb87a4a),
  junction: brush => brush.box(-0.16, 0, 0.16, 0.36, 0x33383c).line([[-0.08, 0.36], [-0.02, 0.2], [-0.12, 0.06]], 0xd05040, 2.5).line([[0.06, 0.36], [0.02, 0.22], [0.12, 0.12], [0.07, -0.06]], 0xe0b840, 2.5),
  fusebox: brush => brush.box(-0.25, 0, 0.25, 0.65, 0x33383c).line([[-0.12, 0.5], [-0.06, 0.3], [-0.16, 0.12]], 0xd05040, 2.5).line([[0.1, 0.5], [0.02, 0.28], [0.1, 0.05]], 0x4aa0e0, 2.5),
  cubicle: brush => brush.box(-0.58, 0.12, -0.5, 1.2, 0xb9c3c9).shape([[0.5, 0.12], [0.58, 0.12], [0.58, 0.8], [0.5, 0.66]], 0xb9c3c9).shape([[-0.14, 0], [0.14, 0], [0.12, 0.16], [0.2, 0.3], [0.05, 0.22], [-0.05, 0.34], [-0.16, 0.26]], WHITE).line([[0, 0.2], [0, 0.36]], 0x8d989f, 4),
  sink: brush => brush.shape([[-0.08, 0], [0.08, 0], [0.08, 0.4], [0, 0.34], [-0.08, 0.5]], WHITE).line([[0, 0.38], [0, 0.6]], 0x8d989f, 4),
  medicineCabinet: brush => shelves(brush).shape([[-0.25, 0.46], [-0.25, 0.2], [-0.19, 0.3], [-0.13, 0.42]], 0xdcecf2, BLACK, 1).line([[0.25, 0.4], [0.31, 0.36]], 0x555b60, 2),
  mirror: brush => brush.box(-0.3, 0, 0.3, 0.72, 0xa9b3b9).shape([[-0.26, 0.04], [0.1, 0.04], [-0.05, 0.2], [-0.26, 0.3]], 0xdcecf2, BLACK, 1),
  urinal: brush => brush.shape([[-0.2, 0.74], [0.2, 0.74], [0.14, 0.56], [0.02, 0.64], [-0.1, 0.5]], WHITE).line([[0, 0.74], [0, 0.9]], 0x8d989f, 4),
  shower: brush => brush.box(-0.5, 0, 0.5, 0.07, WHITE).shape([[-0.5, 0.07], [0.5, 0.07], [0.5, 0.9], [0.24, 1.2], [0, 0.8], [-0.2, 1.7], [-0.5, 2]], 0xdcebee).line([[-0.32, 0.95], [-0.32, 1.98]], 0x8d989f, 4).line([[-0.52, 0], [-0.52, 2.2], [0.1, 2.2]], 0x8d989f, 5),
  printer: brush => brush.shape([[-0.5, 0], [0.5, 0], [0.5, 0.5], [0.3, 0.42], [0.12, 0.62], [-0.15, 0.48], [-0.32, 0.72], [-0.5, 0.6]], 0xcfd2d4).box(-0.42, 0.08, 0.42, 0.28, WHITE, BLACK, 1).line([[-0.1, 0.5], [0.02, 0.78]], 0x35506b, 3),
  hoop: brush => brush.shape([[-0.5, 0.5], [-0.3, 0.42], [-0.22, 0.6], [0, 0.5], [0.1, 0.62], [0.26, 0.55], [0.26, 0.78], [-0.5, 0.78]], WHITE).line([[-0.05, 0.5], [0.05, 0.2], [0.3, 0.02]], 0xe0662a, 4),
  gunCabinet: brush => brush.box(-0.58, 0, 0.58, 0.44, 0x6d787e).box(-0.53, 0.05, 0.53, 0.39, 0x39424a, BLACK, 1).shape([[-0.53, 0.05], [-0.3, 0.05], [-0.42, 0.12], [-0.53, 0.24]], 0xdcecf2, BLACK, 1).shape([[0.53, 0.39], [0.36, 0.39], [0.46, 0.3], [0.53, 0.2]], 0xdcecf2, BLACK, 1),
  grenadeCabinet: brush => brush.box(-0.28, 0, 0.28, 0.36, 0x6b5a3a).box(-0.24, 0.04, 0.24, 0.32, 0x3a3222, BLACK, 1).box(-0.24, 0.04, 0.24, 0.1, 0x8a7448, BLACK, 1).shape([[0.24, 0.32], [0.1, 0.32], [0.18, 0.25], [0.24, 0.14]], 0xdcecf2, BLACK, 1),
  cupboard: brush => brush.shape([[-0.45, 0.12], [-0.2, 0.2], [0.05, 0.1], [0.45, 0.22], [0.45, 0.6], [-0.45, 0.6]], 0xcfc4b2),
};

// the ring faces us, and the net kicks out when a ball drops through
function ring(brush: Brush, swish: number): void {
  const { half, y } = RING, kick = swish > 1.5 ? 0 : Math.exp(-4 * swish) * Math.sin(swish * 22), low = y - 0.36 + kick * 0.12, narrow = half * (0.55 + 0.3 * Math.abs(kick)), mid = (y + low) / 2;
  for (let i = 0; i < 5; i++) {
    const at = (i / 2 - 1), next = (Math.min(4, i + 1) / 2 - 1), last = (Math.max(0, i - 1) / 2 - 1);
    for (const to of [next, last]) brush.line([[at * half, y], [to * (half + narrow) / 2, mid], [at * narrow, low]], GREY, 1.5);
  }
  brush.line([[-half, y], [half, y]], 0xe0662a, 5);
}

// it turns, so its seams do
export function ballArt({ body }: Prop): Paint[] {
  const { x, y } = body.getPosition(), brush = new Brush({ x, y }, body.getAngle()), { radius } = BALL, seam = (side: number): Corner[] => [-1, -0.5, 0, 0.5, 1].map(up => [side * radius * (0.45 + 0.25 * up * up), up * radius * 0.86 ] as const);
  return brush.round(0, 0, radius, 0xe58a2f).line([[-radius, 0], [radius, 0]], BLACK, 1).line([[0, -radius], [0, radius]], BLACK, 1).line(seam(1), BLACK, 1).line(seam(-1), BLACK, 1).paints;
}

// out of the pipe, less and less of it, and what has run out onto the floor
function leak(brush: Brush, pipe: number, high: number, since: number, time: number): void {
  const wet = Math.min(1, since / 3) * 0.9, left = Math.max(0, 1 - since / LEAKING_SECONDS);
  brush.shape([[-wet, -high], [-wet * 0.6, 0.025 - high], [wet * 0.7, 0.025 - high], [wet, -high]], 0xb5d8ea, null);
  for (let i = 0; i < 44 && left > 0; i++) {
    const t = (time * 1.2 + i * 0.618) % 1 * 1.1, way = ((i * 7) % 44 - 21.5) / 21.5, vx = way * 0.9, vy = (4.4 - 1.2 * Math.abs(way)) * (0.3 + 0.7 * left), at = (s: number): Corner => [vx * s, Math.max(-high, pipe + vy * s - 5 * s * s)];
    if (at(t)[1] > -high) brush.line([at(Math.max(0, t - 0.045)), at(t)], i % 3 ? 0x7db7dc : 0xb5d8ea, 2.5);
  }
}

export function decorShape(decor: Decor, time = 0, hour = 0): Paint[] {
  const { kind, x, y, serial, broken } = decor, hangs = DECOR[kind].hangs !== undefined;
  // what stands shakes about its foot, what hangs about its nail
  const angle = broken ? 0 : hangs && decor.sinceHit < Infinity ? wobble(decor) - decor.direction * 0.12 : wobble(decor), nail = hangs ? DECOR[kind].height : 0;
  const brush = new Brush({ x: 0, y: 0 }), remains = new Brush({ x: 0, y: 0 });
  WHOLE[kind](brush, serial, decor.hits, time, decor.gone, decor.facing, hour);
  if (kind === 'hoop' && !broken) ring(brush, decor.swish);
  if (broken) REMAINS[kind]?.(remains);
  if (broken && LEAKS[kind] !== undefined) leak(remains, LEAKS[kind]! - (y - decor.floor), y - decor.floor, decor.sinceHit, time);
  const behind = new Brush({ x: 0, y: 0 });
  if (!broken) BEHIND_DOORS[kind]?.(behind, serial, decor.hits, time);
  const { rest, pieces } = takenApart(brush.paints, decor.fallen, y - decor.floor, serial);
  return [...moved(scorched(broken ? remains.paints : [...behind.paints, ...rest], decor.charred), { x: x + Math.sin(angle) * nail, y: y + nail - Math.cos(angle) * nail }, angle), ...moved(pieces, { x, y: decor.floor }, 0)];
}

// Translucent, with the pills showing through it. The label is to the left, the black cap below and the white one on top. y is the foot of it
export function pillBottle(at: Point, tall = PILL_BOTTLE, angle = 0): Paint[] {
  const half = tall * 0.27, low = tall * 0.12, high = tall * 0.8, pills = new Brush(at, angle);
  for (const [x, y] of [[-0.5, 0.2], [0.1, 0.19], [0.62, 0.21], [-0.2, 0.32], [0.42, 0.33], [0.66, 0.45], [0.15, 0.46], [0.5, 0.57]] as const) pills.round(x * half, y * tall, tall * 0.065, WHITE, null, tall * 0.045);
  const [glass] = new Brush(at, angle).box(-half, low, half, high, 0xf07d1c, null).paints, rest = new Brush(at, angle);
  rest.line([[-half, low], [-half, high], [half, high], [half, low], [-half, low]], 0x8a4208, 1);
  rest.box(-half, tall * 0.28, half * 0.12, tall * 0.68, 0xf6f3ea, null).line([[-half * 0.8, tall * 0.57], [-half * 0.1, tall * 0.57]], 0xc03028, 1.5).line([[-half * 0.8, tall * 0.44], [-half * 0.15, tall * 0.44]], 0x777777, 1);
  rest.box(-half * 1.1, 0, half * 1.1, low, 0x161616, null).box(-half * 1.12, high, half * 1.12, tall, WHITE, BLACK, 1);
  return [{ points: glass!.points, fill: 0xe98a35 }, ...pills.paints, { ...glass!, opacity: 0.22 }, ...rest.paints];
}

// a mirror with a frame, or edge on once it is open
function medicineDoor({ x, y, open, broken, pills }: Decor): Paint[] {
  const { width, height } = DECOR.medicineCabinet, half = width / 2, inside = Array.from({ length: pills }, (_, i) => pillBottle({ x: x + (i - 1) * 0.14, y: y + SHELF }));
  const front = new Brush({ x, y });
  if (open && !broken) front.shape([[-half, 0], [-half - 0.13, -0.05], [-half - 0.13, height + 0.05], [-half, height]], 0xdfe7ea);
  else if (!broken) front.box(-half, 0, half, height, 0xf4f6f7).box(-half + 0.04, 0.04, half - 0.04, height - 0.04, 0xcfe3ea, BLACK, 1).line([[-0.12, 0.1], [0.02, height - 0.1]], WHITE, 4).line([[-0.03, 0.1], [0.08, height - 0.14]], WHITE, 2).round(half - 0.02, height / 2, 0.014, 0x555b60, null).box(-0.025, height - 0.12, 0.025, height - 0.05, 0xc03028, null).box(-0.045, height - 0.0975, 0.045, height - 0.0725, 0xc03028, null);
  return open || broken ? [...inside.flat(), ...front.paints] : front.paints;
}

// what is in it, and the glass in front
export function cabinetDoor(decor: Decor): Paint[] {
  const { kind, x, y, broken, grenades } = decor;
  if (kind === 'medicineCabinet') return medicineDoor(decor);
  if (kind !== 'gunCabinet' && kind !== 'grenadeCabinet') return [];
  const inside = new Brush({ x, y });
  for (let i = 0; i < grenades; i++) inside.round((i - 1) * 0.145, 0.17, 0.055, OLIVE, BLACK, 0.07).box((i - 1) * 0.145 - 0.018, 0.24, (i - 1) * 0.145 + 0.018, 0.275, 0x8d989f, BLACK, 1);
  if (broken) return inside.paints;
  const { width, height } = DECOR[kind], left = -width / 2, at = (along: number): number => left + width * along;
  const [glass] = new Brush({ x, y }).box(left, 0, -left, height, 0xbfe0ec, null).paints, frame = new Brush({ x, y }).box(left, 0, -left, height, 0, 0x222222, 2.5).paints[0]!;
  const shines = new Brush({ x, y }).line([[at(0.12), 0.08], [at(0.3), height - 0.08]], WHITE, 4).line([[at(0.22), 0.08], [at(0.36), height - 0.1]], WHITE, 2).line([[at(0.94), height * 0.4], [at(0.94), height * 0.6]], 0x222222, 4);
  return [...inside.paints, { ...glass!, opacity: 0.28 }, { points: frame.points, line: 0x222222, width: 2.5 }, ...shines.paints];
}

// on the wall, on the floor, or open with the lid up. empty, there is nothing in it to see
export function kitArt({ at, open, left, angle }: HealthKit): Paint[] {
  const half = HEALTH_KIT.width / 2, { height } = HEALTH_KIT, brush = new Brush(at, angle), GREEN = 0x2f9e5a;
  const cross = (y: number, size: number): Brush => brush.box(-size / 3, y - size, size / 3, y + size, WHITE, null).box(-size, y - size / 3, size, y + size / 3, WHITE, null);
  if (!open) {
    brush.box(-half, 0, half, height, GREEN).box(-0.06, height, 0.06, height + 0.03, 0x444444, null);
    cross(height / 2, 0.09);
    return brush.paints;
  }
  brush.box(-half, height * 0.6, half, height * 1.45, 0x25804a);
  cross(height * 1.05, 0.07);
  if (left > 0) brush.round(-0.1, height * 0.62, 0.06, WHITE, BLACK).round(0.02, height * 0.6, 0.05, 0xf3e3c8, BLACK).box(0.09, height * 0.5, 0.15, height * 0.85, 0x7fb2d6, BLACK, 1);
  brush.box(-half, 0, half, height * 0.6, GREEN);
  return brush.paints;
}

const NOTHING_GONE: ReadonlySet<PartName> = new Set();

// off the wall and on its way
export function canisterArt({ body }: Canister): Paint[] {
  const { x, y } = body.getPosition(), angle = body.getAngle(), low = CANISTER.height / 2, brush = new Brush({ x: x + Math.sin(angle) * low, y: y - Math.cos(angle) * low }, angle);
  WHOLE.extinguisher(brush, 0, 0, 0, NOTHING_GONE, 1, 0);
  return brush.paints;
}

// what flies when something breaks: how many pieces, how big, and in which colours
const DEBRIS: Record<DecorKind | PartKind | 'pane' | 'crate' | 'cart', { pieces: number; size: number; colours: number[] }> = {
  ...SHOP_DEBRIS,
  stand: { pieces: 12, size: 0.09, colours: [WHITE, 0x7c9fc4, WHITE] },
  plant: { pieces: 16, size: 0.1, colours: [LEAF, 0xc4714a, 0x5b4030] },
  cooler: { pieces: 18, size: 0.07, colours: [WATER, WATER, WHITE] },
  aquarium: { pieces: 26, size: 0.08, colours: [WATER, WHITE, WATER, 0xe58a2f] },
  shelf: { pieces: 20, size: 0.13, colours: [0x9b4a4a, 0xe3cfae, 0x4a6a9b, WHITE] },
  picture: { pieces: 9, size: 0.13, colours: [0x8a6a3a, WHITE, WHITE] },
  clock: { pieces: 8, size: 0.09, colours: [WHITE, BLACK] },
  screen: { pieces: 14, size: 0.09, colours: [0x222222, 0x35506b] },
  extinguisher: { pieces: 6, size: 0.05, colours: [WHITE, 0x333333] },
  bookcase: { pieces: 34, size: 0.14, colours: [0x9b4a4a, OAK, 0x4a6a9b, WHITE, 0x5a8a5a, 0xc9a24a] },
  globe: { pieces: 12, size: 0.1, colours: [0x8fc1dc, 0x7fae6a, 0xb8923f] },
  desk: { pieces: 24, size: 0.12, colours: [BIRCH, WHITE, 0x222222, WHITE] },
  vending: { pieces: 34, size: 0.09, colours: [WATER, 0xe0b840, 0xd05040, WHITE, 0x4a8a5a] },
  armchair: { pieces: 18, size: 0.12, colours: [WHITE, 0x8f3f3f, 0xf3ead6] },
  rack: { pieces: 28, size: 0.09, colours: [0x3a4149, 0x59636d, 0x40c060, 0x2b3036] },
  console: { pieces: 20, size: 0.09, colours: [STEEL, 0x1f3a30, 0xd05040] },
  machine: { pieces: 34, size: 0.12, colours: [0xa9b0b5, 0x555b60, STEEL, 0x7a90a8] },
  barrels: { pieces: 24, size: 0.12, colours: [0x3f7fae, 0xc9803a, 0x555b60] },
  bench: { pieces: 24, size: 0.08, colours: [WATER, WHITE, 0x6fd08a, 0xc77fd6] },
  stove: { pieces: 20, size: 0.1, colours: [WHITE, 0x333333, GREY] },
  fridge: { pieces: 24, size: 0.11, colours: [WHITE, 0xd05040, 0x7fae6a, 0xc3ccd2] },
  bunk: { pieces: 22, size: 0.12, colours: [0x7f8a91, WHITE, 0x6f7f58] },
  locker: { pieces: 24, size: 0.13, colours: [0x8fa3a0, 0x5f6b70, 0x6f7f58] },
  sandbags: { pieces: 34, size: 0.06, colours: [0xc9b483, 0xbda874, 0xe0d0a4] },
  car: { pieces: 44, size: 0.13, colours: [0x4d5358, WATER, 0xc3ccd2, 0x333333] },
  tank: { pieces: 38, size: 0.1, colours: [WATER, 0xb9e8c6, WHITE] },
  pump: { pieces: 24, size: 0.1, colours: [0xb87a4a, 0x555b60, 0x4f8a8a] },
  transformer: { pieces: 28, size: 0.1, colours: [0x7d8b86, 0xc9795a, 0xe8c33a] },
  warning: { pieces: 6, size: 0.12, colours: [0xf0cf50, BLACK] },
  tallClock: { pieces: 24, size: 0.12, colours: [0x7c5233, WHITE, 0xe0b840] },
  statue: { pieces: 22, size: 0.13, colours: [MARBLE, MARBLE, 0xcfccc3] },
  pipes: { pieces: 12, size: 0.1, colours: [0xb87a4a, STEEL] },
  junction: { pieces: 7, size: 0.07, colours: [0xcfd5d8, 0x7c868c, 0x333333] },
  fusebox: { pieces: 10, size: 0.08, colours: [0x8d989f, 0xf0cf50, 0x333333] },
  gunCabinet: { pieces: 24, size: 0.09, colours: [0xdcecf2, WHITE, 0xdcecf2] },
  grenadeCabinet: { pieces: 16, size: 0.07, colours: [0xdcecf2, WHITE, 0xdcecf2] },
  cupboard: { pieces: 26, size: 0.09, colours: [WHITE, 0xe8d2b8, WHITE, 0x9cc3cf] },
  carWindow: { pieces: 20, size: 0.07, colours: [WATER, WHITE] },
  tyre: { pieces: 6, size: 0.06, colours: [0x333333] },
  pane: { pieces: 34, size: 0.13, colours: [WATER, WHITE] },
  cart: { pieces: 26, size: 0.09, colours: [STEEL, 0x9aa4aa, 0xd05040, 0xe0b840, 0x7fae6a] },
  crate: { pieces: 30, size: 0.09, colours: [WHITE, 0xe3cfae] },
  printer: { pieces: 24, size: 0.12, colours: [WHITE, 0xe9e9e6, 0xcfd2d4, 0x35506b] },
  cubicle: { pieces: 34, size: 0.13, colours: [WHITE, 0x8fb0b8, WHITE, 0xe4ebed] },
  sink: { pieces: 22, size: 0.1, colours: [WHITE, WHITE, 0xe4ebed, 0x8d989f] },
  medicineCabinet: { pieces: 16, size: 0.07, colours: [0xdcecf2, WHITE, 0xdcecf2, 0xe8842a] },
  mirror: { pieces: 22, size: 0.09, colours: [0xdcecf2, WHITE] },
  urinal: { pieces: 18, size: 0.1, colours: [WHITE, 0xe4ebed] },
  shower: { pieces: 38, size: 0.11, colours: [0xc9e2ea, WHITE, 0xdcebee] },
  hoop: { pieces: 16, size: 0.12, colours: [WHITE, WHITE, 0xe0662a] },
  lamp: { pieces: 8, size: 0.05, colours: [GLOW, WHITE] },
};

export interface Debris { corners: number[][]; colour: number }

// jagged bits from all over it, the same ones every time it is drawn
export function debris(event: SimEvent): Debris[] {
  if (event.kind === 'door' && event.blasted) return bits(34, 0.1, [0xd9b98c, 0x9b7444, 0xe3cfae], 0.1, 0.8, 5);
  // a few of the same ones on the way there
  if (event.kind === 'chip') {
    const { pieces, size, colours } = DEBRIS[event.what];
    return bits(Math.max(3, Math.round(pieces * (event.off ? 0.35 : 0.18))), size * 0.8, colours, event.width * 0.7, event.height * 0.6, event.serial);
  }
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
