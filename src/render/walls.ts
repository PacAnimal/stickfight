import { Brush, type Corner, type Paint, WHITE } from './brush.ts';
import type { Interior } from '../sim/level.ts';
import type { Point } from '../sim/ragdoll.ts';
import type { Theme } from '../sim/rooms.ts';

// What is behind it all: the walls of the rooms, and what can be seen far away outdoors. Pale, so that he stands out.

interface Wall { brush: Brush; from: number; to: number; high: number; style: number }

const every = (from: number, to: number, apart: number, draw: (x: number, i: number) => void): void => {
  for (let i = 1, x = from + apart; x < to - 0.02; x = from + ++i * apart) draw(x, i);
};
const between = (at: number, from: number, to: number): number => Math.max(from, Math.min(to, at));
const grid = ({ brush, from, to }: Wall, low: number, top: number, wide: number, tall: number, colour: number): void => {
  every(from, to, wide, x => brush.line([[x, low], [x, top]], colour, 1));
  every(low, top, tall, y => brush.line([[from, y], [to, y]], colour, 1));
};

const PAPERS = [0xf7efdc, 0xe9f0f4, 0xf1e9f3, 0xe8f0e2, 0xf6e8e2];
const INKS = [0xeadcb8, 0xd3e0e8, 0xe0d0e4, 0xd2e0c6, 0xebd0c6];

// stripes, diamonds, sprigs or panels
const PATTERNS: ((wall: Wall, ink: number) => void)[] = [
  ({ brush, from, to, high }, ink) => every(from, to, 0.5, x => brush.box(x - 0.09, 0, Math.min(to, x + 0.09), high, ink, null)),
  ({ brush, from, to, high }, ink) => every(from, to, 0.55, (x, i) => {
    for (let y = i % 2 ? 0.35 : 0.72; y < high - 0.1; y += 0.74) brush.shape([[x - 0.1, y], [x, y - 0.17], [between(x + 0.1, from, to), y], [x, y + 0.17]], ink, null);
  }),
  ({ brush, from, to, high }, ink) => every(from, to, 0.48, (x, i) => {
    for (let y = i % 2 ? 0.4 : 0.75; y < high - 0.15; y += 0.7) brush.line([[x, y - 0.1], [x, y + 0.08]], ink, 2).line([[x - 0.07, y + 0.05], [x, y - 0.02], [x + 0.07, y + 0.05]], ink, 2);
  }),
  ({ brush, from, to, high }, ink) => {
    brush.box(from, 0, to, 1.05, ink, null);
    every(from, to, 0.7, x => brush.line([[x, 0.1], [x, 1]], WHITE, 2));
    brush.box(from, 1.05, to, 1.12, WHITE, null).box(from, high - 0.12, to, high, WHITE, null);
  },
];

const papered = (wall: Wall): void => {
  const { brush, from, to, high, style } = wall;
  brush.box(from, 0, to, high, PAPERS[style % PAPERS.length]!, null);
  PATTERNS[style % PATTERNS.length]!(wall, INKS[style % INKS.length]!);
  brush.box(from, 0, to, 0.1, 0xd8d2c6, null);
};

// small ones all the way up, and a row of darker ones at the height of his chest
function tiled(wall: Wall, colour: number, border: number): void {
  const { brush, from, to, high } = wall;
  brush.box(from, 0, to, high, colour, null);
  grid(wall, 0, high, 0.3, 0.3, 0xcfdde0);
  brush.box(from, 1.2, to, 1.35, border, null).box(from, 0, to, 0.1, border, null);
}

// a painted wall with a band in the colour of the shop, as it says over the door
const shop = (fill: number, band: number, floor = 0xd8d2c6): ((wall: Wall) => void) => ({ brush, from, to, high }) => void brush.box(from, 0, to, high, fill, null).box(from, high - 0.55, to, high - 0.4, band, null).box(from, 0, to, 0.1, floor, null);

const WALLS: Record<Theme, (wall: Wall) => void> = {
  // marble, pillars, and daylight from above
  concourse: ({ brush, from, to, high, style }) => {
    brush.box(from, 0, to, high, 0xf8f6f1, null).box(from, high - 0.3, to, high, 0xe2f1f7, null).box(from, 0, to, 0.14, 0xd9d2c4, null);
    every(from, to, 0.75, x => brush.line([[x, high - 0.3], [x, high]], 0xc4d4db, 2));
    every(from, to, 3.4, (x, i) => brush.box(x - 0.18, 0, Math.min(to, x + 0.18), high - 0.3, 0xece6d9, 0xd9d2c4, 1).line([[x - 0.1, 0.4 + (i + style) % 3 * 0.5], [x + 0.08, 0.8 + (i + style) % 3 * 0.5]], 0xdcd4c4, 1.5));
  },
  supermarket: wall => {
    shop(0xf6faf4, [0x7fbf7a, 0xe08a5a, 0x7aa8d8][wall.style % 3]!)(wall);
    every(wall.from, wall.to, 1.4, x => wall.brush.line([[x - 1.1, wall.high - 0.12], [x - 0.4, wall.high - 0.12]], 0xdfe8ea, 6));
  },
  fashion: wall => {
    shop([0xf8ecee, 0xefeaf6, 0xf4efe6][wall.style % 3]!, 0x4a4246)(wall);
    every(wall.from, wall.to, 1.1, x => wall.brush.line([[x, 0.1], [x, wall.high - 0.55]], 0xe4d6da, 1.5));
  },
  electronics: wall => {
    shop(0xe9eef4, 0x3f86c0)(wall);
    grid(wall, 0.1, wall.high - 0.55, 1.2, 0.7, 0xd3dde8);
  },
  toys: wall => {
    shop(0xfff7dc, 0xe08ac0)(wall);
    every(wall.from, wall.to, 0.8, (x, i) => wall.brush.round(x, 0.6 + (i * 5 + wall.style) % 7 * 0.24, 0.07, [0xf6c8d4, 0xc8e4f0, 0xd6ecc0, 0xf8dca0][(i + wall.style) % 4]!, null));
  },
  arcade: wall => {
    shop(0xdcd6ea, 0x7a5ab0, 0xb8aed0)(wall);
    every(wall.from, wall.to, 0.9, (x, i) => wall.brush.line([[x - 0.3, 0.7 + i % 3 * 0.5], [x - 0.1, 0.9 + i % 3 * 0.5], [x + 0.05, 0.7 + i % 3 * 0.5]], [0xf0a0c8, 0xa0d8e8, 0xf0d090][(i + wall.style) % 3]!, 3));
  },
  foodcourt: wall => {
    tiled(wall, 0xfdf6ea, 0xe0a060);
    wall.brush.box(wall.from, wall.high - 0.4, wall.to, wall.high - 0.25, 0xd0503c, null);
  },
  stockroom: wall => concrete(wall, 0xeceae4, 0xd6d3ca),
  bare: ({ brush, from, to, high }) => void brush.box(from, 0, to, high, WHITE, null).box(from, 0, to, 0.1, 0xe4e4e4, null),
  office: papered,
  lounge: papered,
  // tiles as high as the cupboards
  kitchen: wall => {
    const { brush, from, to, high, style } = wall;
    brush.box(from, 0, to, high, 0xfbf6e6, null).box(from, 0, to, 1.5, WHITE, null);
    grid(wall, 0, 1.5, 0.25, 0.25, 0xd9e2e4);
    brush.box(from, 1.42, to, 1.52, [0x9cc3cf, 0xd9a58c, 0xa9c79a][style % 3]!, null);
  },
  // wooden panels, and a gallery nobody can reach
  library: ({ brush, from, to, high }) => {
    brush.box(from, 0, to, high, 0xf0e2c8, null).box(from, 0, to, 0.16, 0xc9ad80, null).box(from, high - 0.2, to, high, 0xd9c199, null);
    every(from, to, 0.9, x => brush.box(x - 0.05, 0.16, Math.min(to, x + 0.05), high - 0.2, 0xe2cda5, null).line([[x - 0.05, 0.16], [x - 0.05, high - 0.2]], 0xc9ad80, 1));
  },
  // steel, a tray of cables under the ceiling, and a floor that is all vents
  servers: ({ brush, from, to, high, style }) => {
    brush.box(from, 0, to, high, 0xe6ecf0, null);
    every(from, to, 1.2, x => brush.line([[x, 0], [x, high]], 0xc8d2d9, 1.5));
    for (const [i, colour] of [0x7fa8c9, 0xd8a24a, 0x86b58a].entries()) brush.line(Array.from({ length: 13 }, (_, n) => [from + (to - from) * n / 12, high - 0.3 - i * 0.05 - (n % 2 ? 0.05 + (n * 7 + style + i) % 4 * 0.015 : 0)] as const), colour, 2.5);
    brush.box(from, high - 0.26, to, high - 0.2, 0xb5c0c8, null).box(from, 0, to, 0.12, 0xc3ced6, null);
    every(from, to, 0.16, x => brush.line([[x, 0.03], [x, 0.09]], 0x8d9aa4, 1.5));
  },
  // bricks here and there, girders, and yellow and black where somebody might trip
  factory: ({ brush, from, to, high, style }) => {
    brush.box(from, 0, to, high, 0xece7e0, null);
    for (let i = 0; i < (to - from) * 3; i++) {
      const x = between(from + (i * 0.618 + style * 0.13) % 1 * (to - from), from, to - 0.24), y = 0.2 + (i * 5 + style) % 17 * 0.15;
      brush.box(x, y, x + 0.24, y + 0.1, 0xe0cfc2, 0xd2bdae, 1);
    }
    brush.box(from, high - 0.3, to, high - 0.24, 0xb9bec2, null).box(from, high - 0.08, to, high, 0xb9bec2, null);
    every(from, to, 0.4, (x, i) => brush.line([[x - 0.4, i % 2 ? high - 0.24 : high - 0.08], [x, i % 2 ? high - 0.08 : high - 0.24]], 0xb9bec2, 2.5));
    brush.box(from, 0, to, 0.12, 0xf0cf50, null);
    every(from, to, 0.24, x => brush.shape([[x - 0.12, 0], [x - 0.02, 0], [Math.min(to, x + 0.08), 0.12], [x - 0.02, 0.12]], 0x555555, null));
  },
  washroom: wall => tiled(wall, 0xe9f1f2, 0x7fb0b8),
  showers: wall => tiled(wall, 0xe6eef4, 0x7a9cc0),
  laboratory: wall => {
    const { brush, from, to, high } = wall;
    brush.box(from, 0, to, high, 0xf4faf9, null);
    grid(wall, 0, high, 0.6, 0.5, 0xdbe9e7);
    brush.box(from, 1, to, 1.12, 0x9fd3cb, null).box(from, 0, to, 0.08, 0xc4d8d5, null);
  },
  tunnel: wall => {
    concrete(wall, 0xe3e3df, 0xcfcfca);
  },
  // brick under an arch every few metres, green as far up as it has ever been
  sewer: ({ brush, from, to, high, style }) => {
    brush.box(from, 0, to, high, 0xdde0d6, null);
    every(0, high, 0.3, (y, i) => {
      brush.line([[from, y], [to, y]], 0xcbd0c2, 1);
      every(from, to, 0.9, (x, n) => brush.line([[x - (i % 2) * 0.45, y - 0.3], [x - (i % 2) * 0.45, y]], (n * 5 + i + style) % 7 ? 0xcbd0c2 : 0xb7bfa9, 1));
    });
    every(from, to, 4.2, x => brush.box(x - 0.2, 0, Math.min(to, x + 0.2), high, 0xc9cdbf, 0xb4b9a8, 1));
    every(from + 2.1, to, 4.2, x => brush.round(x - 0.3, 0.85, 0.34, 0x8f9688, 0x6f766a).round(x - 0.3, 0.85, 0.24, 0x3c423a, null).box(x - 0.42, 0.1, x - 0.18, 0.72, 0xa9c79a, null));
    brush.box(from, 0, to, 0.32, 0xb4c49f, null);
  },
  // glass all along, with the street below
  walkway: ({ brush, from, to, high }) => {
    brush.box(from, 0, to, high, 0xe4f3f9, null).box(from, 0, to, 0.5, 0xd3dde2, null).box(from, high - 0.25, to, high, 0xd3dde2, null);
    every(from, to, 1.1, x => brush.box(x - 0.04, 0.5, Math.min(to, x + 0.04), high - 0.25, 0xb5c3ca, null).line([[x - 0.75, 1.1], [x - 0.35, 1.9]], WHITE, 3));
  },
  barracks: wall => {
    const { brush, from, to, high } = wall;
    brush.box(from, 0, to, high, 0xf0efe2, null).box(from, 0, to, 1.2, 0xc3cbb0, null).box(from, 1.2, to, 1.25, 0x8f9a78, null);
    every(from, to, 1.2, x => brush.line([[x, 0], [x, 1.2]], 0xb3bc9e, 1));
  },
  bunker: wall => {
    concrete(wall, 0xdcdcd6, 0xc4c4bd);
    wall.brush.box(wall.from, 0.95, wall.to, 1.05, 0xc9805a, null);
  },
  // a number for every bay
  carpark: wall => {
    const { brush, from, to, high } = wall;
    concrete(wall, 0xe6e6e2, 0xd6d6d0);
    every(from, to, 3.7, x => brush.box(x - 0.18, 0, Math.min(to, x + 0.18), high, 0xcfcfc9, 0xb9b9b2, 1).box(x - 0.18, 0.4, Math.min(to, x + 0.18), 0.95, 0xf0cf50, null));
    brush.box(from, 1.3, to, 1.42, 0x9fc0d6, null);
  },
  works: wall => {
    concrete(wall, 0xdfe0dc, 0xcdcec9);
    stripes(wall, 0, 0.1, 0.24);
  },
  // rock, where somebody has been in a hurry
  shaft: ({ brush, from, to, high, style }) => {
    brush.box(from, 0, to, high, 0xcfcfca, null);
    every(0, high, 0.55, (y, i) => brush.line([[from, y - 0.1], [from + (to - from) * (0.3 + (i * 7 + style) % 5 * 0.1), y - 0.22], [to, y - 0.05]], 0xb5b5ae, 1.5));
  },
  // no windows, no names
  vault: wall => {
    const { brush, from, to, high } = wall;
    brush.box(from, 0, to, high, 0xe9e8f0, null);
    every(from, to, 1.4, (x, i) => brush.box(x - 1.3, 0.3, Math.min(to, x - 0.1), high - 0.35, i % 2 ? 0xdedce9 : 0xe3e2ec, 0xcbc8da, 1));
    brush.box(from, high - 0.22, to, high - 0.14, 0xc9a0e0, null).box(from, 0, to, 0.1, 0xbdb9cf, null);
  },
};

// rough concrete, where the boards were
const concrete = ({ brush, from, to, high, style }: Wall, fill: number, seam: number): void => {
  brush.box(from, 0, to, high, fill, null);
  every(from, to, 1.5, x => brush.line([[x, 0], [x, high]], seam, 1.5));
  brush.line([[from, high * 0.52], [to, high * 0.52]], seam, 1.5);
  every(from, to, 1.5, (x, i) => brush.round(x - 0.2, high * 0.52 + 0.2, 0.03, seam, null).round(x - 1.3, high * 0.52 - 0.2, 0.03, seam, null).line([[x - 0.9, 0.3 + (i * 7 + style) % 5 * 0.3], [x - 0.7, 0.2 + (i * 7 + style) % 5 * 0.3]], seam, 1));
};
const stripes = ({ brush, from, to }: Wall, low: number, high: number, apart: number): void => {
  brush.box(from, low, to, high, 0xf0cf50, null);
  every(from, to, apart, x => brush.shape([[x - apart / 2, low], [x - apart / 12, low], [Math.min(to, x + apart / 3), high], [x - apart / 12, high]], 0x555555, null));
};

export function interiorShape({ from, to, y, top, style, theme }: Interior): Paint[] {
  const brush = new Brush({ x: 0, y });
  WALLS[theme]({ brush, from, to, high: top - y, style });
  return brush.paints;
}

// what they wade through in there, in front of them
export function sewage({ from, to, y, theme }: Interior, time: number): Paint[] {
  if (theme !== 'sewer') return [];
  const top = Array.from({ length: Math.ceil((to - from) / 0.25) + 1 }, (_, i): Point => {
    const x = Math.min(to, from + i * 0.25);
    return { x, y: y + 0.13 + 0.018 * Math.sin(x * 3.1 + time * 1.7) + 0.01 * Math.sin(x * 7.3 - time * 2.3) };
  });
  return [{ points: [{ x: from, y }, ...top, { x: to, y }], fill: 0x7fa06a, opacity: 0.6 }];
}

// how far it is between two kinds of view, and how much slower than him they go by
const VISTA = { apart: 70, drift: 0.65, begins: 40, wide: 2.6 };
const FAINT = 0xeef1f3, FAINTER = 0xf6f8f9;
const noise = (i: number, salt: number): number => Math.abs(Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1;

const VISTAS: ((brush: Brush, x: number, i: number, low: number) => void)[] = [
  // hills
  (brush, x, i, low) => {
    const high = 2.5 + noise(i, 1) * 3, crest = Array.from({ length: 9 }, (_, n): Corner => [x + (n - 4) * 0.9, high * Math.cos((n - 4) * Math.PI / 9) ** 2]);
    brush.shape([[x - 3.6, low], ...crest, [x + 3.6, low]], i % 2 ? FAINT : FAINTER, null);
  },
  // a town, with some of its windows lit
  (brush, x, i, low) => {
    const high = 3 + noise(i, 2) * 5, half = 0.8 + noise(i, 3) * 0.5;
    brush.box(x - half, low, x + half, high, i % 2 ? FAINT : FAINTER, null);
    for (let y = high - 0.6; y > 0.5; y -= 0.75) for (const across of [-0.45, 0.1]) if (noise(i * 7 + Math.round(y * 4), across) > 0.45) brush.box(x + across, y, x + across + 0.3, y + 0.35, 0xe0e7eb, null);
  },
  // chimneys and saw-toothed roofs
  (brush, x, i, low) => {
    if (i % 3 === 0) brush.shape([[x - 0.35, low], [x + 0.35, low], [x + 0.22, 6 + noise(i, 4) * 2.5], [x - 0.22, 6 + noise(i, 4) * 2.5]], FAINT, null);
    const high = 2.2 + noise(i, 5);
    brush.shape([[x - 1.3, low], [x + 1.3, low], [x + 1.3, high], [x + 0.45, high + 0.8], [x + 0.45, high], [x - 0.42, high + 0.8], [x - 0.42, high], [x - 1.3, high + 0.8]], FAINTER, null);
  },
  // firs
  (brush, x, i, low) => {
    for (const [off, salt] of [[-0.7, 6], [0.6, 7]] as const) {
      const high = 2.4 + noise(i, salt) * 2.6, at = x + off;
      brush.box(at - 0.08, low, at + 0.08, 0.6, FAINT, null);
      for (const share of [0, 0.28, 0.54]) brush.shape([[at - 0.85 * (1 - share), 0.4 + high * share], [at + 0.85 * (1 - share), 0.4 + high * share], [at, 0.4 + high * Math.min(1, share + 0.5)]], salt === 6 ? FAINT : FAINTER, null);
    }
  },
];

// what he sees between here and there, standing on a floor that high. nothing at first
export function vista(from: number, to: number, floor: number, low: number): Paint[] {
  const middle = (from + to) / 2, shift = middle * VISTA.drift, brush = new Brush({ x: shift, y: floor * VISTA.drift });
  for (let i = Math.floor((from - shift) / VISTA.wide) - 2; i <= (to - shift) / VISTA.wide + 2; i++) {
    const x = i * VISTA.wide, there = x / (1 - VISTA.drift);
    if (there > VISTA.begins) VISTAS[Math.floor(there / VISTA.apart) % VISTAS.length]!(brush, x, i, low - floor * VISTA.drift);
  }
  return brush.paints;
}
