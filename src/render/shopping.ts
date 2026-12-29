import { BLACK, Brush, GLOW, GREY, LEAF, shaded, WATER, WHITE, type Corner, type Paint } from './brush.ts';
import { CART, type Cart } from '../sim/cart.ts';
import type { ShopKind } from '../sim/scenery.ts';

const STEEL = 0xc3ccd2, DARK = 0x33393e, WOOD = 0xc09a68, SKIN = 0xf0dcc4, GLASS = 0xd6eef6;
const BRIGHT = [0xd05040, 0xe0b840, 0x4a8a5a, 0x4a7fc0, 0xe08ac0, 0xe07a30, 0x7a5ab0] as const, NEON = [0xff4fa0, 0x3fd0e8, 0xffb030, 0x7be060] as const;
const bright = (i: number): number => BRIGHT[Math.abs(i) % BRIGHT.length]!;
const flickers = (time: number, serial: number, i = 0): boolean => Math.sin(time * 3 + serial + i * 2.1) > -0.6;

// tins, boxes and bottles side by side, with gaps where something has fallen out
function goods(brush: Brush, left: number, right: number, low: number, high: number, serial: number, hits: number): void {
  const wide = 0.13, room = high - low;
  for (let i = 0, x = left; x + wide <= right + 0.001; x += wide, i++) {
    if ((i * 3 + serial) % 5 < hits) continue;
    const colour = bright(i * 2 + serial + Math.floor(i / 3)), tall = room * (0.6 + (i * 5 + serial) % 4 * 0.1);
    if ((Math.floor(i / 3) + serial) % 3 === 0) brush.box(x + 0.03, low, x + wide - 0.03, low + tall * 0.7, colour, BLACK, 1).box(x + 0.05, low + tall * 0.7, x + wide - 0.05, low + tall, WHITE, BLACK, 1);
    else brush.box(x + 0.01, low, x + wide - 0.01, low + tall, colour, BLACK, 1).box(x + 0.01, low + tall * 0.35, x + wide - 0.01, low + tall * 0.6, WHITE, null);
  }
}

const dress = (brush: Brush, x: number, high: number, long: number, colour: number, wide = 0.13): Brush =>
  brush.line([[x, high + 0.07], [x, high]], BLACK, 1.5).shape([[x - 0.04, high], [x + 0.04, high], [x + wide, high - 0.1], [x + wide * 0.7, high - 0.2], [x + wide * 0.85, high - long], [x - wide * 0.85, high - long], [x - wide * 0.7, high - 0.2], [x - wide, high - 0.1]], colour, BLACK, 1);

type Drawing = (brush: Brush, serial: number, hits: number, time: number) => void;
export const SHOP_WHOLE: Record<ShopKind, Drawing> = {
  storeShelf: (brush, serial, hits) => {
    brush.box(-0.62, 0, 0.62, 1.86, 0xf0f2f3).box(-0.65, 0, 0.65, 0.14, DARK);
    for (const [row, low] of [0.14, 0.58, 1.02, 1.44].entries()) {
      goods(brush, -0.58, 0.58, low + 0.03, low + 0.38, serial + row * 3, hits);
      brush.box(-0.65, low - 0.03, 0.65, low + 0.03, STEEL, BLACK, 1);
      for (const x of [-0.45, 0.05, 0.4]) brush.box(x, low - 0.03, x + 0.1, low + 0.03, GLOW, null);
    }
    brush.box(-0.65, 1.86, 0.65, 2, bright(serial)).line([[-0.4, 1.93], [0.4, 1.93]], WHITE, 3);
  },
  freezer: (brush, serial, hits, time) => {
    brush.box(-0.7, 0, 0.7, 2.05, 0xe6ebee).box(-0.7, 0, 0.7, 0.2, DARK).box(-0.62, 0.3, 0.62, 1.75, flickers(time, serial) ? 0xeefaff : 0xc4dbe4);
    for (const [row, low] of [0.32, 0.8, 1.27].entries()) for (const x of [-0.59, 0.05]) goods(brush, x, x + 0.53, low, low + 0.38, serial + row * 2 + (x > 0 ? 3 : 0), hits);
    for (const x of [-0.62, 0.02]) brush.box(x, 0.3, x + 0.02, 1.75, STEEL, null).line([[x + 0.14, 0.42], [x + 0.34, 1.62]], WHITE, 3).line([[x + 0.54, 0.85], [x + 0.54, 1.2]], DARK, 4);
    brush.box(-0.7, 1.84, 0.7, 2.05, 0x3f86c0);
    for (const x of [-0.45, 0, 0.45]) for (const angle of [0, 1, 2]) brush.line([[x - Math.cos(angle * 1.05) * 0.06, 1.945 - Math.sin(angle * 1.05) * 0.06], [x + Math.cos(angle * 1.05) * 0.06, 1.945 + Math.sin(angle * 1.05) * 0.06]], WHITE, 2);
  },
  checkout: (brush, serial, hits, time) => {
    brush.box(-0.85, 0, 0.75, 0.78, 0xe9e2d6).box(-0.75, 0.1, -0.1, 0.72, bright(serial + 3), BLACK, 1).box(-0.85, 0.78, 0.3, 0.86, DARK);
    // things on their way to be paid for
    for (let i = 0; i < 4 - hits; i++) brush.box(-0.74 + i * 0.24, 0.86, -0.6 + i * 0.24, 0.96 + (serial + i) % 3 * 0.06, bright(serial + i * 2), BLACK, 1);
    brush.box(0.32, 0.78, 0.72, 0.96, 0x59636a).shape([[0.4, 0.96], [0.66, 0.96], [0.7, 1.26], [0.44, 1.26]], DARK).box(0.46, 1.02, 0.63, 1.2, 0x9fe0a8, null);
    brush.line([[0.6, 1.26], [0.6, 1.33]], BLACK, 2.5).round(0.6, 1.36, 0.045, flickers(time, serial) ? 0x66d060 : 0x3f7a40);
  },
  clothesRack: (brush, serial, hits) => {
    brush.line([[-0.58, 0.06], [-0.58, 1.44], [0.58, 1.44], [0.58, 0.06]], STEEL, 4).line([[-0.7, 0.06], [-0.46, 0.06]], DARK, 5).line([[0.46, 0.06], [0.7, 0.06]], DARK, 5);
    for (let i = 0; i < 8; i++) if ((i + serial) % 4 >= hits) dress(brush, -0.46 + i * 0.13, 1.37, 0.55 + (serial + i * 3) % 4 * 0.11, bright(serial + i * 3));
  },
  mannequin: (brush, serial) => {
    const top = bright(serial), bottom = bright(serial + 3);
    brush.box(-0.24, 0, 0.24, 0.05, DARK).line([[0, 0.05], [0, 0.6]], STEEL, 4);
    if (serial % 2) brush.shape([[-0.12, 0.88], [0.12, 0.88], [0.25, 0.42], [-0.25, 0.42]], bottom);
    else brush.shape([[-0.12, 0.88], [0.12, 0.88], [0.13, 0.12], [0.03, 0.12], [0, 0.7], [-0.03, 0.12], [-0.13, 0.12]], bottom);
    // one hand on the hip and the other out
    brush.line([[-0.15, 1.38], [-0.26, 1.1], [-0.12, 0.94]], SKIN, 6).line([[0.15, 1.38], [0.2, 1.12], [0.27, 0.88]], SKIN, 6);
    brush.shape([[-0.17, 1.42], [0.17, 1.42], [0.12, 0.88], [-0.12, 0.88]], top).line([[0, 1.42], [0, 1.54]], SKIN, 6).round(0, 1.66, 0.11, SKIN, BLACK, 0.14);
  },
  shoeWall: (brush, serial, hits) => {
    brush.box(-0.6, 0, 0.6, 1.9, 0xf3e9da);
    for (let row = 0; row < 4; row++) {
      const y = 0.18 + row * 0.42;
      brush.box(-0.55, y - 0.03, 0.55, y, WOOD, BLACK, 1);
      for (let i = 0; i < 3; i++) if ((i + row + serial) % 4 >= hits) {
        const x = -0.4 + i * 0.36;
        brush.shape([[x - 0.12, y], [x + 0.14, y], [x + 0.14, y + 0.05], [x, y + 0.09], [x - 0.04, y + 0.17], [x - 0.12, y + 0.16]], bright(serial + i + row * 2), BLACK, 1).line([[x - 0.12, y + 0.015], [x + 0.14, y + 0.015]], WHITE, 2);
      }
    }
  },
  tvWall: (brush, serial, _, time) => {
    for (const [i, [x, y]] of ([[-0.83, 0.66], [-0.27, 0.66], [0.29, 0.66], [-0.83, 0.02], [-0.27, 0.02], [0.29, 0.02]] as const).entries()) {
      const show = (serial + i + Math.floor(time / 2.6 + i * 0.4)) % 4, sky = [0x7fc4e8, 0x2b3a6b, 0x4a9a58, 0xe8a060][show]!;
      brush.box(x, y, x + 0.54, y + 0.62, 0x1c1f22).box(x + 0.03, y + 0.05, x + 0.51, y + 0.59, sky, null);
      if (show === 0) brush.shape([[x + 0.03, y + 0.05], [x + 0.51, y + 0.05], [x + 0.4, y + 0.28], [x + 0.28, y + 0.15], [x + 0.16, y + 0.36]], 0x4f7f5f, null);
      else if (show === 1) brush.round(x + 0.27, y + 0.36, 0.1, SKIN, null).box(x + 0.13, y + 0.05, x + 0.41, y + 0.22, 0xd05040, null);
      else if (show === 2) brush.line([[x + 0.27, y + 0.05], [x + 0.27, y + 0.59]], WHITE, 1.5).round(x + 0.12 + 0.3 * Math.abs(Math.sin(time * 1.3 + i)), y + 0.3, 0.03, WHITE, null);
      else brush.round(x + 0.27, y + 0.3, 0.13, GLOW, null).box(x + 0.03, y + 0.05, x + 0.51, y + 0.22, 0x9a5a3a, null);
    }
  },
  perfume: (brush, serial, hits) => {
    brush.box(-0.6, 0, 0.6, 0.72, WHITE).box(-0.6, 0.72, 0.6, 1, GLASS).line([[-0.4, 0.76], [-0.2, 0.96]], WHITE, 3);
    brush.box(-0.35, 1, 0.35, 1.08, 0xe9c9d8);
    for (let i = 0; i < 7; i++) if ((i * 2 + serial) % 5 >= hits * 2) {
      const x = -0.48 + i * 0.16, y = Math.abs(x) < 0.35 ? 1.08 : 1, colour = [0xf0a8c0, 0xc8a0e0, 0xf0d080, 0x90d0d0][(serial + i) % 4]!;
      if (i % 2) brush.round(x, y + 0.06, 0.055, colour, BLACK).box(x - 0.02, y + 0.11, x + 0.02, y + 0.17, 0xc8a040, BLACK, 1);
      else brush.box(x - 0.045, y, x + 0.045, y + 0.13, colour, BLACK, 1).box(x - 0.02, y + 0.13, x + 0.02, y + 0.2, 0xc8a040, BLACK, 1);
    }
  },
  seat: brush => {
    for (const x of [-0.5, 0.5]) brush.box(x - 0.04, 0, x + 0.04, 0.4, DARK).box(x - 0.03, 0.4, x + 0.03, 0.8, DARK);
    brush.box(-0.7, 0.38, 0.7, 0.46, WOOD).box(-0.7, 0.54, 0.7, 0.66, WOOD).box(-0.7, 0.72, 0.7, 0.84, WOOD);
  },
  palm: (brush, serial, _, time) => {
    const sway = Math.sin(time * 0.7 + serial) * 0.03;
    brush.line([[0, 0.5], [0.06, 1.1], [0, 1.7], [0.05, 2.1]], 0x8a6a44, 9);
    for (let i = 0; i < 4; i++) brush.line([[-0.03 + (i % 2) * 0.04, 0.8 + i * 0.33], [0.08 + (i % 2) * 0.02, 0.84 + i * 0.33]], 0x5f4528, 2);
    for (const [x, y] of [[-0.6, 1.72], [-0.58, 2.2], [-0.25, 2.62], [0.3, 2.66], [0.6, 2.24], [0.6, 1.74]] as const) {
      const tip: Corner = [x + sway, y], bend: Corner = [0.05 + (x - 0.05) * 0.55, 2.1 + (y - 2.1) * 0.6 + 0.24];
      brush.shape([[0.05, 2.06], [bend[0], bend[1] - 0.07], tip, [bend[0], bend[1] + 0.07], [0.05, 2.14]], (serial + Math.round(y * 10)) % 2 ? LEAF : shaded(LEAF, 0.85));
    }
    brush.shape([[-0.4, 0.55], [0.4, 0.55], [0.32, 0], [-0.32, 0]], 0xd9d4ca).box(-0.44, 0.5, 0.44, 0.6, 0xe8e4dc);
  },
  directory: (brush, serial, _, time) => {
    brush.box(-0.3, 0, 0.3, 0.08, DARK).box(-0.4, 0.08, 0.4, 1.9, 0x3f474d).box(-0.34, 0.6, 0.34, 1.62, 0xf4f8fa).line([[-0.22, 1.76], [0.22, 1.76]], WHITE, 5);
    // the way through, floor by floor
    for (let floor = 0; floor < 3; floor++) for (let i = 0; i < 4; i++) if ((i + floor * 2 + serial) % 5) brush.box(-0.3 + i * 0.155, 0.68 + floor * 0.32, -0.17 + i * 0.155, 0.9 + floor * 0.32, [0xf0b8a8, 0xb8d8a8, 0xa8c8e8, 0xf0dc98][(i + floor + serial) % 4]!, GREY, 1);
    if (Math.sin(time * 5) > -0.3) brush.round(-0.2 + serial % 3 * 0.18, 0.8, 0.045, 0xd02020);
  },
  photoBooth: (brush, serial, hits, time) => {
    const colour = bright(serial + 1);
    brush.box(-0.65, 0, 0.65, 1.78, colour).box(-0.65, 1.78, 0.65, 2, flickers(time, serial) ? GLOW : 0xd8cfa0);
    for (let i = 0; i < 4; i++) brush.box(-0.3 + i * 0.17, 1.83, -0.2 + i * 0.17, 1.95, DARK, null);
    brush.box(-0.12, 0.3, 0.5, 1.7, 0x2a2628).box(0, 0.3, 0.32, 0.62, DARK);
    for (let i = 0; i < 4 - Math.min(2, hits); i++) brush.box(-0.12 + i * 0.13, 0.46, -0.01 + i * 0.13, 1.72, i % 2 ? 0x7a2030 : 0x962a3c, BLACK, 1);
    for (let i = 0; i < 4; i++) brush.box(-0.55, 0.62 + i * 0.25, -0.28, 0.84 + i * 0.25, WHITE, BLACK, 1).round(-0.415, 0.72 + i * 0.25, 0.055, SKIN, BLACK, 0.07);
  },
  arcade: (brush, serial, _, time) => {
    const colour = bright(serial + 3), beat = Math.floor(time * 4 + serial);
    brush.shape([[-0.37, 0], [0.37, 0], [0.37, 0.75], [0.33, 0.92], [0.35, 1.85], [-0.35, 1.85], [-0.33, 0.92], [-0.37, 0.75]], colour).box(-0.35, 1.62, 0.35, 1.84, NEON[serial % 4]!).line([[-0.22, 1.73], [0.22, 1.73]], WHITE, 5);
    brush.box(-0.28, 1, 0.28, 1.56, 0x14181c);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) if ((i + row + beat) % 5) brush.box(-0.21 + i * 0.11 + (beat % 4) * 0.012, 1.3 + row * 0.08, -0.15 + i * 0.11 + (beat % 4) * 0.012, 1.34 + row * 0.08, NEON[(row + serial) % 4]!, null);
    brush.shape([[-0.05 + Math.sin(time * 2 + serial) * 0.16, 1.05], [0.05 + Math.sin(time * 2 + serial) * 0.16, 1.05], [Math.sin(time * 2 + serial) * 0.16, 1.13]], WHITE, null);
    brush.box(-0.37, 0.76, 0.37, 0.92, DARK).line([[-0.18, 0.88], [-0.18, 0.99]], BLACK, 3).round(-0.18, 1, 0.035, 0xd02020);
    for (const [i, x] of [0.04, 0.14, 0.24].entries()) brush.round(x, 0.86, 0.028, NEON[i]!, BLACK);
    brush.box(-0.14, 0.3, 0.14, 0.56, DARK).line([[-0.06, 0.36], [-0.06, 0.46]], GLOW, 2.5).line([[0.06, 0.36], [0.06, 0.46]], GLOW, 2.5);
  },
  claw: (brush, serial, hits, time) => {
    const at = Math.sin(time * 0.8 + serial) * 0.26, low = 1.36 - Math.max(0, Math.sin(time * 1.6 + serial)) * 0.22;
    brush.box(-0.45, 0, 0.45, 0.72, bright(serial + 4)).box(-0.42, 0.72, 0.42, 1.68, GLASS);
    for (let i = 0; i < 9 - hits * 2; i++) brush.round(-0.32 + (i % 5) * 0.16 + Math.floor(i / 5) * 0.08, 0.8 + Math.floor(i / 5) * 0.12, 0.08, bright(serial + i), BLACK).round(-0.34 + (i % 5) * 0.16 + Math.floor(i / 5) * 0.08, 0.82 + Math.floor(i / 5) * 0.12, 0.012, BLACK, null);
    brush.line([[at, 1.68], [at, low]], DARK, 2.5).line([[at - 0.09, low - 0.14], [at - 0.07, low - 0.03], [at, low], [at + 0.07, low - 0.03], [at + 0.09, low - 0.14]], DARK, 3);
    brush.box(-0.45, 1.68, 0.45, 1.94, NEON[serial % 4]!).line([[-0.28, 1.81], [0.28, 1.81]], WHITE, 5).line([[-0.32, 0.82], [-0.2, 1.6]], WHITE, 3);
    brush.box(-0.38, 0.12, -0.02, 0.48, DARK).round(0.2, 0.52, 0.06, 0xd02020).line([[0.2, 0.3], [0.2, 0.4]], GLOW, 3);
  },
  gumball: (brush, serial, hits) => {
    brush.box(-0.16, 0, 0.16, 0.06, DARK).box(-0.05, 0.06, 0.05, 0.5, STEEL).shape([[-0.17, 0.5], [0.17, 0.5], [0.13, 0.78], [-0.13, 0.78]], bright(serial)).round(0, 0.62, 0.045, STEEL);
    brush.round(0, 0.98, 0.21, 0xf2fafc);
    if (!hits) for (let i = 0; i < 16; i++) brush.round(-0.13 + (i % 5) * 0.065 + (Math.floor(i / 5) % 2) * 0.02, 0.85 + Math.floor(i / 5) * 0.065, 0.034, bright(serial + i * 3), null);
    brush.box(-0.11, 1.17, 0.11, 1.24, bright(serial)).round(0, 1.27, 0.03, STEEL);
  },
  atm: (brush, serial, _, time) => {
    brush.box(-0.4, 0, 0.4, 1.66, 0x4f7fa8).box(-0.4, 1.66, 0.4, 1.9, WHITE).line([[-0.24, 1.78], [0.24, 1.78]], 0x2f5f88, 5);
    brush.box(-0.3, 1.05, 0.14, 1.52, 0x16222c).line([[-0.23, 1.4], [0.05, 1.4]], 0x9fe0a8, 2.5).line([[-0.23, 1.3], [-0.02 + serial % 3 * 0.03, 1.3]], 0x9fe0a8, 2.5);
    if (Math.sin(time * 4) > 0) brush.box(-0.23, 1.16, -0.17, 1.22, 0x9fe0a8, null);
    brush.box(0.2, 1.3, 0.33, 1.36, BLACK, null).box(-0.3, 0.8, 0.3, 0.98, STEEL);
    for (let i = 0; i < 8; i++) brush.box(-0.12 + (i % 4) * 0.07, 0.83 + Math.floor(i / 4) * 0.07, -0.08 + (i % 4) * 0.07, 0.87 + Math.floor(i / 4) * 0.07, DARK, null);
    brush.box(-0.3, 0.1, 0.3, 0.72, 0x44709a).line([[-0.18, 0.62], [0.18, 0.62]], BLACK, 4);
  },
  burgerBar: (brush, serial, hits, time) => {
    brush.box(-0.95, 0, 0.95, 0.82, 0xd0503c).box(-0.85, 0.1, -0.1, 0.72, 0xf0d9a0).box(0.02, 0.1, 0.85, 0.72, 0xf0d9a0).box(-0.95, 0.82, 0.95, 0.9, STEEL);
    for (const x of [-0.475, 0.435]) brush.shape([[x - 0.17, 0.44], [x + 0.17, 0.44], [x + 0.11, 0.58], [x - 0.11, 0.58]], 0xc98a40).box(x - 0.18, 0.37, x + 0.18, 0.44, 0x6a3a20).box(x - 0.16, 0.28, x + 0.16, 0.37, 0xc98a40);
    // under the heat lamp
    brush.line([[-0.85, 0.9], [-0.85, 1.28], [-0.1, 1.28], [-0.1, 0.9]], STEEL, 3).box(-0.8, 1.22, -0.15, 1.28, flickers(time, serial) ? 0xffb060 : 0xc08050);
    for (let i = 0; i < 3 - hits; i++) brush.box(-0.77 + i * 0.22, 0.9, -0.6 + i * 0.22, 1.02, bright(serial + i), BLACK, 1);
    brush.box(0.12, 0.9, 0.3, 1.1, 0xd05040, BLACK, 1).line([[0.23, 1.1], [0.27, 1.24]], WHITE, 3).box(0.4, 0.9, 0.85, 1.14, DARK).box(0.45, 1.14, 0.8, 1.3, 0x59636a);
  },
  menu: (brush, serial, _, time) => {
    brush.box(-0.85, 0, 0.85, 0.56, DARK);
    for (let i = 0; i < 3; i++) {
      const x = -0.79 + i * 0.54;
      brush.box(x, 0.05, x + 0.5, 0.51, flickers(time, serial, i) ? 0xfff6d8 : 0xe0d4ac, null).round(x + 0.13, 0.34, 0.09, [0xc98a40, 0xd05040, 0xe0b840][(serial + i) % 3]!, BLACK, 0.07);
      for (let row = 0; row < 3; row++) brush.line([[x + 0.27, 0.42 - row * 0.09], [x + 0.44, 0.42 - row * 0.09]], GREY, 2);
      brush.line([[x + 0.06, 0.13], [x + 0.3, 0.13]], 0xd05040, 4);
    }
  },
  cafeTable: (brush, serial, hits) => {
    for (const side of [-1, 1]) brush.line([[side * 0.62, 0.9], [side * 0.58, 0.44], [side * 0.36, 0.44]], DARK, 4).line([[side * 0.58, 0.44], [side * 0.62, 0]], DARK, 3).line([[side * 0.38, 0.44], [side * 0.34, 0]], DARK, 3).box(Math.min(side * 0.36, side * 0.58), 0.43, Math.max(side * 0.36, side * 0.58), 0.48, bright(serial));
    brush.line([[0, 0.05], [0, 0.72]], STEEL, 5).line([[-0.18, 0.03], [0.18, 0.03]], DARK, 5).box(-0.36, 0.72, 0.36, 0.77, WOOD);
    if (!hits) brush.shape([[-0.22, 0.77], [-0.12, 0.77], [-0.1, 0.94], [-0.24, 0.94]], 0xd05040, BLACK, 1).line([[-0.16, 0.94], [-0.13, 1]], WHITE, 2).round(0.12, 0.81, 0.09, WOOD, BLACK, 0.05).box(0.02, 0.77, 0.24, 0.785, WHITE, BLACK, 1);
  },
  fountain: (brush, serial, _, time) => {
    const stone = 0xdcd8d0;
    // from the top into the bowl, and from the bowl into the pool
    for (const side of [-1, 1]) for (const [reach, from, to] of [[0.32, 1.52, 1.22], [0.92, 1.24, 0.4]] as const) {
      const start = reach > 0.5 ? 0.4 : 0.02, arc = Array.from({ length: 7 }, (_, i): Corner => { const t = i / 6; return [side * (start + (reach - start) * t), from + (to - from) * t * t + 0.12 * t * (1 - t) * 4 * (1 + 0.15 * Math.sin(time * 5 + serial))]; });
      brush.line(arc, WATER, 5).line(arc, 0x8fc8e0, 1.5);
    }
    brush.box(-0.1, 0.3, 0.1, 1.14, stone).shape([[-0.42, 1.28], [0.42, 1.28], [0.16, 1.12], [-0.16, 1.12]], stone).round(0, 1.36, 0.1, stone);
    brush.box(-1.1, 0.3, 1.1, 0.42, WATER, null);
    for (let i = 0; i < 6; i++) brush.line([[-0.95 + i * 0.36 + Math.sin(time * 2 + i) * 0.05, 0.39], [-0.8 + i * 0.36 + Math.sin(time * 2 + i) * 0.05, 0.39]], WHITE, 2);
    brush.shape([[-1.2, 0.36], [1.2, 0.36], [1.12, 0], [-1.12, 0]], stone).box(-1.2, 0.3, 1.2, 0.38, shaded(stone, 1.05));
  },
  rocket: (brush, serial, _, time) => {
    const colour = bright(serial), bob = Math.sin(time * 1.4 + serial) * 0.03;
    brush.box(-0.5, 0, 0.5, 0.22, 0x4f5a62).box(0.3, 0.06, 0.42, 0.16, GLOW, BLACK, 1).box(-0.08, 0.22, 0.08, 0.5, STEEL);
    brush.shape([[-0.24, 0.42 + bob], [-0.52, 0.34 + bob], [-0.24, 0.78 + bob]], shaded(colour, 0.8)).shape([[0.24, 0.42 + bob], [0.52, 0.34 + bob], [0.24, 0.78 + bob]], shaded(colour, 0.8));
    brush.shape([[-0.24, 0.42 + bob], [0.24, 0.42 + bob], [0.24, 1.18 + bob], [-0.24, 1.18 + bob]], WHITE).shape([[-0.24, 1.18 + bob], [0.24, 1.18 + bob], [0.12, 1.38 + bob], [0, 1.47 + bob], [-0.12, 1.38 + bob]], colour);
    brush.round(0, 0.95 + bob, 0.12, 0x8fd0e8).box(-0.24, 0.5 + bob, 0.24, 0.6 + bob, colour, BLACK, 1);
  },
  // the tube is drawn twice, wide and faint, then thin and white, so that it glows
  neon: (brush, serial, _, time) => {
    const colour = NEON[serial % 4]!, on = Math.sin(time * 9 + serial) * Math.sin(time * 2.3 + serial * 2) > -0.75, tube = on ? colour : shaded(colour, 0.45);
    const signs: Corner[][][] = [
      [[[-0.5, 0.25], [0.2, 0.25]], [[0.02, 0.42], [0.22, 0.25], [0.02, 0.08]], [[0.32, 0.42], [0.5, 0.25], [0.32, 0.08]]],
      [[[-0.42, 0.44], [-0.2, 0.44], [-0.31, 0.24], [-0.42, 0.44]], [[-0.31, 0.24], [-0.31, 0.07]], [[-0.4, 0.06], [-0.22, 0.06]], [[0, 0.08], [0, 0.42], [0.12, 0.2], [0.24, 0.42], [0.24, 0.08]], [[0.42, 0.42], [0.42, 0.18]], [[0.42, 0.08], [0.42, 0.06]]],
      [[[-0.5, 0.1], [-0.3, 0.42], [-0.1, 0.1], [0.1, 0.42], [0.3, 0.1], [0.5, 0.42]]],
    ];
    brush.box(-0.55, 0, 0.55, 0.5, 0x2a2e33);
    for (const line of signs[serial % signs.length]!) {
      brush.line(line, tube, 6);
      if (on) brush.line(line, WHITE, 2);
    }
  },
  banner: (brush, serial, _, time) => {
    const colour = bright(serial), sway = Math.sin(time * 0.9 + serial) * 0.02;
    brush.shape([[-0.32, 1.26], [0.32, 1.26], [0.32 + sway, 0.12], [sway, 0], [-0.32 + sway, 0.12]], colour).line([[-0.35, 1.27], [0.35, 1.27]], DARK, 4);
    // so much off
    brush.line([[-0.14, 0.42], [0.14, 0.86]], WHITE, 5).round(-0.12, 0.78, 0.075, colour, WHITE).round(0.12, 0.5, 0.075, colour, WHITE);
  },
  toyShelf: (brush, serial, hits) => {
    brush.box(-0.6, 0, 0.6, 1.76, 0xf7f0d8).box(-0.6, 1.76, 0.6, 1.9, NEON[serial % 4]!);
    for (let row = 0; row < 3; row++) {
      const y = 0.1 + row * 0.55;
      brush.box(-0.6, y - 0.05, 0.6, y, bright(serial + row), BLACK, 1);
      for (let i = 0; i < 4; i++) {
        if ((i * 3 + row + serial) % 5 < hits) continue;
        const x = -0.42 + i * 0.28, colour = bright(serial + i * 2 + row);
        switch ((serial + i + row) % 4) {
          case 0: brush.round(x, y + 0.1, 0.1, WOOD).round(x - 0.07, y + 0.31, 0.035, WOOD).round(x + 0.07, y + 0.31, 0.035, WOOD).round(x, y + 0.24, 0.085, WOOD).round(x - 0.03, y + 0.26, 0.012, BLACK, null).round(x + 0.03, y + 0.26, 0.012, BLACK, null); break;
          case 1: brush.round(x, y + 0.11, 0.11, colour).line([[x - 0.1, y + 0.11], [x + 0.1, y + 0.11]], WHITE, 3); break;
          case 2: brush.box(x - 0.11, y + 0.04, x + 0.11, y + 0.14, colour, BLACK, 1).box(x - 0.05, y + 0.14, x + 0.07, y + 0.22, WHITE, BLACK, 1).round(x - 0.07, y + 0.04, 0.035, DARK).round(x + 0.07, y + 0.04, 0.035, DARK); break;
          default: brush.box(x - 0.08, y, x + 0.08, y + 0.2, colour, BLACK, 1).box(x - 0.06, y + 0.2, x + 0.06, y + 0.33, STEEL, BLACK, 1).round(x - 0.025, y + 0.27, 0.015, 0xd02020, null).round(x + 0.025, y + 0.27, 0.015, 0xd02020, null);
        }
      }
    }
  },
  pallet: (brush, serial, hits) => {
    brush.box(-0.6, 0.12, 0.6, 0.18, WOOD);
    for (const x of [-0.55, -0.06, 0.43]) brush.box(x, 0, x + 0.12, 0.12, shaded(WOOD, 0.8));
    for (const [i, [x, y, wide, tall]] of ([[-0.55, 0.18, 0.55, 0.42], [0, 0.18, 0.55, 0.42], [-0.55, 0.6, 0.6, 0.38], [0.05, 0.6, 0.45, 0.38], [-0.55, 0.98, 0.55, 0.48]] as const).entries()) {
      if (i >= 5 - Math.max(0, hits - 1)) continue;
      const colour = [0xcfa873, 0xd9b683, 0xc49a64][(serial + i) % 3]!;
      brush.box(x, y, x + wide, y + tall, colour).box(x + wide * 0.42, y, x + wide * 0.58, y + tall, shaded(colour, 0.88), null).box(x + 0.05, y + 0.06, x + 0.17, y + 0.15, WHITE, BLACK, 1);
    }
  },
};

// torn off a hand's breadth over the floor
const stump = (half: number, high: number, colour: number) => (brush: Brush): Brush => brush.shape([[-half, 0], [half, 0], [half, high * 0.8], [half * 0.5, high * 0.6], [half * 0.15, high], [-half * 0.3, high * 0.65], [-half * 0.65, high * 0.95], [-half, high * 0.7]], colour);
export const SHOP_REMAINS: Partial<Record<ShopKind, (brush: Brush) => void>> = {
  storeShelf: brush => stump(0.62, 0.7, 0xf0f2f3)(brush).box(-0.65, 0, 0.65, 0.14, DARK).shape([[-0.6, 0.2], [0.4, 0.46], [0.4, 0.51], [-0.6, 0.25]], STEEL),
  freezer: brush => stump(0.7, 0.9, 0xe6ebee)(brush).box(-0.7, 0, 0.7, 0.2, DARK).shape([[-0.6, 0.3], [-0.3, 0.3], [-0.55, 0.75]], GLASS, BLACK, 1).shape([[0.6, 0.3], [0.35, 0.3], [0.6, 0.6]], GLASS, BLACK, 1),
  checkout: brush => stump(0.8, 0.55, 0xe9e2d6)(brush).shape([[-0.7, 0.55], [0.3, 0.3], [0.32, 0.38], [-0.68, 0.63]], DARK),
  clothesRack: brush => brush.line([[-0.58, 0.04], [-0.5, 0.5], [0.1, 0.12]], STEEL, 4).shape([[-0.5, 0], [0.55, 0], [0.42, 0.1], [0.2, 0.06], [0, 0.17], [-0.3, 0.08]], 0xd05040),
  mannequin: brush => brush.box(-0.24, 0, 0.24, 0.05, DARK).line([[0, 0.05], [0.03, 0.5]], STEEL, 4),
  shoeWall: stump(0.6, 0.6, 0xf3e9da),
  tvWall: brush => brush.box(-0.7, 0.62, 0.7, 0.68, DARK).line([[-0.4, 0.62], [-0.3, 0.3], [-0.42, 0.1]], BLACK, 2).line([[0.3, 0.62], [0.36, 0.4]], 0xd05040, 2),
  perfume: brush => stump(0.6, 0.6, WHITE)(brush).shape([[-0.5, 0.5], [-0.35, 0.45], [-0.45, 0.72]], GLASS, BLACK, 1),
  seat: brush => brush.box(-0.54, 0, -0.46, 0.38, DARK).shape([[-0.6, 0.38], [0.5, 0], [0.55, 0.07], [-0.56, 0.46]], WOOD),
  palm: brush => brush.line([[0, 0.3], [0.05, 0.6]], 0x8a6a44, 9).shape([[-0.38, 0.4], [-0.2, 0.3], [0, 0.42], [0.2, 0.28], [0.36, 0.36], [0.32, 0], [-0.32, 0]], 0xd9d4ca),
  directory: brush => stump(0.4, 0.55, 0x3f474d)(brush).line([[0, 0.45], [0.08, 0.7], [0.02, 0.8]], 0xe0b840, 2),
  photoBooth: brush => stump(0.65, 0.7, 0xd05040)(brush).box(0, 0.1, 0.32, 0.34, DARK),
  arcade: brush => stump(0.37, 0.7, 0x4a7fc0)(brush).line([[-0.1, 0.5], [0, 0.85], [0.1, 0.75]], 0xe0b840, 2),
  claw: brush => stump(0.45, 0.6, 0xe08ac0)(brush).shape([[-0.42, 0.5], [-0.28, 0.5], [-0.4, 0.85]], GLASS, BLACK, 1),
  gumball: brush => brush.box(-0.16, 0, 0.16, 0.06, DARK).box(-0.05, 0.06, 0.05, 0.46, STEEL),
  atm: brush => stump(0.4, 0.8, 0x4f7fa8)(brush).box(-0.2, 0.15, 0.2, 0.4, BLACK),
  burgerBar: brush => stump(0.95, 0.55, 0xd0503c)(brush).shape([[-0.7, 0.5], [0.5, 0.32], [0.5, 0.4], [-0.7, 0.58]], STEEL),
  menu: brush => brush.box(-0.6, 0.5, 0.6, 0.54, DARK).line([[0.3, 0.5], [0.36, 0.25]], BLACK, 2),
  cafeTable: brush => brush.line([[-0.1, 0.03], [0.2, 0.3]], STEEL, 5).shape([[-0.4, 0], [-0.34, 0], [-0.02, 0.32], [-0.08, 0.34]], WOOD),
  fountain: brush => brush.box(-0.95, 0.05, 0.95, 0.16, WATER, null).shape([[-1.2, 0.36], [-0.8, 0.22], [-0.5, 0.3], [-0.2, 0.12], [0.3, 0.2], [0.7, 0.1], [1.2, 0.3], [1.12, 0], [-1.12, 0]], 0xdcd8d0).box(-0.1, 0.1, 0.1, 0.62, 0xdcd8d0),
  rocket: brush => brush.box(-0.5, 0, 0.5, 0.22, 0x4f5a62).box(-0.08, 0.22, 0.08, 0.4, STEEL).line([[0, 0.4], [0.1, 0.55]], 0xe0b840, 2),
  neon: brush => brush.box(-0.5, 0.2, 0.5, 0.24, DARK).line([[-0.2, 0.2], [-0.16, 0]], BLACK, 2),
  banner: brush => brush.line([[-0.35, 1.27], [0.35, 1.27]], DARK, 4).shape([[-0.32, 1.26], [-0.1, 1.26], [-0.16, 1.1], [-0.24, 1.18], [-0.3, 1]], 0xd05040),
  toyShelf: stump(0.6, 0.6, 0xf7f0d8),
  pallet: brush => brush.box(-0.6, 0.12, 0.6, 0.18, WOOD).box(-0.55, 0, -0.43, 0.12, WOOD).box(0.43, 0, 0.55, 0.12, WOOD).shape([[-0.5, 0.18], [0.1, 0.18], [0, 0.36], [-0.2, 0.28], [-0.42, 0.42]], 0xcfa873),
};

const TINS = [0xd05040, 0xe0b840, 0x4a8a5a, 0x4aa0e0, 0xf4f1e6];
export const SHOP_DEBRIS: Record<ShopKind, { pieces: number; size: number; colours: number[] }> = {
  storeShelf: { pieces: 46, size: 0.1, colours: [...TINS, 0xf0f2f3, STEEL] }, freezer: { pieces: 48, size: 0.1, colours: [GLASS, GLASS, WHITE, ...TINS] }, checkout: { pieces: 34, size: 0.1, colours: [0xe9e2d6, DARK, ...TINS] },
  clothesRack: { pieces: 24, size: 0.14, colours: [...BRIGHT] }, mannequin: { pieces: 16, size: 0.13, colours: [SKIN, SKIN, 0xd05040, 0x4a7fc0] }, shoeWall: { pieces: 28, size: 0.11, colours: [0xf3e9da, WOOD, ...BRIGHT] },
  tvWall: { pieces: 48, size: 0.09, colours: [0x1c1f22, 0x7fc4e8, GLASS, 0x2b3a6b] }, perfume: { pieces: 40, size: 0.07, colours: [GLASS, 0xf0a8c0, 0xc8a0e0, 0xf0d080] }, seat: { pieces: 18, size: 0.13, colours: [WOOD, shaded(WOOD, 0.8), DARK] },
  palm: { pieces: 32, size: 0.11, colours: [0xd9d4ca, 0x6b4a2f, LEAF, LEAF] }, directory: { pieces: 28, size: 0.09, colours: [0x3f474d, GLASS, 0xf4f8fa] }, photoBooth: { pieces: 38, size: 0.12, colours: [0xd05040, 0x962a3c, WHITE, GLOW] },
  arcade: { pieces: 34, size: 0.1, colours: [0x4a7fc0, 0x14181c, ...NEON] }, claw: { pieces: 42, size: 0.09, colours: [GLASS, GLASS, ...BRIGHT] }, gumball: { pieces: 36, size: 0.05, colours: [...BRIGHT, GLASS] },
  atm: { pieces: 30, size: 0.1, colours: [0x4f7fa8, STEEL, 0xa8c890, 0xa8c890] }, burgerBar: { pieces: 40, size: 0.11, colours: [0xd0503c, 0xf0d9a0, STEEL, 0xc98a40] }, menu: { pieces: 22, size: 0.08, colours: [0xfff6d8, DARK, 0xd05040] },
  cafeTable: { pieces: 18, size: 0.11, colours: [WOOD, DARK, WHITE, 0xd05040] }, fountain: { pieces: 52, size: 0.13, colours: [0xdcd8d0, 0xc8c4bc, WATER] }, rocket: { pieces: 28, size: 0.12, colours: [WHITE, 0xd05040, 0x8fd0e8, STEEL] },
  neon: { pieces: 24, size: 0.05, colours: [...NEON, WHITE] }, banner: { pieces: 10, size: 0.12, colours: [0xd05040, 0xe0b840] }, toyShelf: { pieces: 38, size: 0.1, colours: [0xf7f0d8, ...BRIGHT] }, pallet: { pieces: 34, size: 0.13, colours: [0xcfa873, 0xd9b683, WOOD] },
};

// seen from the side, with whatever somebody had meant to buy
export function cartArt({ body, serial, hits, speed }: Cart): Paint[] {
  const { x, y } = body.getPosition(), angle = body.getAngle(), low = CART.height / 2, brush = new Brush({ x: x + Math.sin(angle) * low, y: y - Math.cos(angle) * low }, angle);
  const handle = [0xd05040, 0x3f86c0, 0x4a8a5a][serial % 3]!, bent = Math.min(hits, 4) * 0.025, turned = x / 0.07;
  for (let i = 0; i < 4 - Math.min(3, hits); i++) {
    const at = -0.2 + i * 0.16, tall = 0.16 + (serial + i * 3) % 4 * 0.06, colour = bright(serial + i * 2);
    if (i % 2) brush.box(at - 0.06, 0.5, at + 0.06, 0.5 + tall, colour, BLACK, 1);
    else brush.round(at, 0.56, 0.08, colour, BLACK);
  }
  const basket: Corner[] = [[-0.38, 0.92 - bent], [0.44, 0.8 + bent], [0.32, 0.42], [-0.26, 0.42 + bent]], [backTop, frontTop, frontLow, backLow] = basket as [Corner, Corner, Corner, Corner];
  const along = (from: Corner, to: Corner, t: number): Corner => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  for (let i = 1; i < 8; i++) brush.line([along(backTop, frontTop, i / 8), along(backLow, frontLow, i / 8)], 0x8b969d, 1);
  for (let i = 1; i < 4; i++) brush.line([along(backTop, backLow, i / 4), along(frontTop, frontLow, i / 4)], 0x8b969d, 1);
  brush.line([...basket, basket[0]!], 0x5b666d, 3).line([[-0.38, 0.92 - bent], [-0.48, 1]], 0x5b666d, 3).line([[-0.52, 1], [-0.43, 1.01]], handle, 6);
  brush.line([[-0.26, 0.42 + bent], [-0.36, 0.17], [0.38, 0.17]], 0x5b666d, 3.5).line([[0.32, 0.42], [0.2, 0.19]], 0x5b666d, 2.5);
  for (const at of [-0.34, 0.35]) brush.round(at, 0.07, 0.07, DARK).line([[at - Math.cos(turned) * 0.05, 0.07 + Math.sin(turned) * 0.05], [at + Math.cos(turned) * 0.05, 0.07 - Math.sin(turned) * 0.05]], STEEL, 1.5);
  // so fast that it leaves a trace in the air
  if (Math.abs(speed) > 3.5) for (const [high, long] of [[0.35, 0.5], [0.62, 0.8], [0.85, 0.45]] as const) brush.line([[-Math.sign(speed) * 0.55, high], [-Math.sign(speed) * (0.55 + long), high]], GREY, 1.5);
  return brush.paints;
}
