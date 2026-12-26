import { BLACK, WHITE, type Brush } from './brush.ts';

// The paintings on the walls, each inside its frame: from -0.31 to 0.31 across, and from 0.05 to 0.51 up.
const LEFT = -0.31, RIGHT = 0.31, LOW = 0.05, HIGH = 0.51;
const DAY = 0xcfe6f2, DUSK = 0xf4c9a0, NIGHT = 0x26304f, SEA = 0x6fa9c9, SAND = 0xead9a4, WOOD = 0x6b4a2b, PINE = 0x2f6b4a;

const sky = (brush: Brush, colour: number): Brush => brush.box(LEFT, LOW, RIGHT, HIGH, colour, undefined);
const ground = (brush: Brush, colour: number, ...tops: (readonly [number, number])[]): Brush => brush.shape([[LEFT, LOW], [RIGHT, LOW], ...tops], colour, undefined);
const pine = (brush: Brush, x: number, y: number, size: number, colour = PINE): void => {
  brush.box(x - size * 0.06, y, x + size * 0.06, y + size * 0.2, WOOD, undefined);
  for (const [low, wide] of [[0.15, 0.34], [0.4, 0.26], [0.64, 0.17]] as const) brush.shape([[x - size * wide, y + size * low], [x + size * wide, y + size * low], [x, y + size * (low + 0.4)]], colour, undefined);
};

export const PICTURES: ((brush: Brush) => void)[] = [
  // hills under a sun
  brush => {
    sky(brush, DAY).round(0.14, 0.38, 0.06, 0xf0b429, undefined);
    ground(brush, 0x9cc08a, [RIGHT, 0.2], [0.12, 0.27], [-0.1, 0.17], [-0.2, 0.25], [LEFT, 0.21]);
    ground(brush, 0x7fa878, [RIGHT, 0.13], [0.05, 0.12], [-0.15, 0.17], [LEFT, 0.12]);
  },
  // a sail
  brush => {
    sky(brush, DAY).box(LEFT, LOW, RIGHT, 0.18, SEA, undefined).shape([[-0.12, 0.17], [0.14, 0.17], [0.09, 0.12], [-0.08, 0.12]], WOOD, undefined);
    brush.shape([[0, 0.19], [0, 0.44], [0.15, 0.19]], WHITE, BLACK, 1);
  },
  // an island with a single palm tree
  brush => {
    sky(brush, DAY).round(-0.19, 0.41, 0.045, 0xf5c542, undefined).box(LEFT, LOW, RIGHT, 0.17, 0x4fb3bf, undefined);
    brush.shape([[-0.16, 0.13], [0.2, 0.13], [0.12, 0.18], [0.02, 0.2], [-0.08, 0.18]], SAND, undefined);
    brush.line([[0, 0.19], [0.02, 0.27], [0.06, 0.35]], WOOD, 3);
    for (const [x, y] of [[-0.12, -0.02], [-0.09, 0.05], [0.02, 0.08], [0.12, 0.04], [0.13, -0.04]] as const) brush.shape([[0.06, 0.34], [0.06 + x * 0.55, 0.375 + y * 0.8], [0.06 + x, 0.35 + y], [0.06 + x * 0.5, 0.345 + y * 0.6]], 0x3f8f4f, undefined);
    brush.line([[-0.27, 0.1], [-0.2, 0.1]], WHITE, 1).line([[0.14, 0.08], [0.25, 0.08]], WHITE, 1);
  },
  // a mountain range, snow on top
  brush => {
    sky(brush, DUSK);
    ground(brush, 0xa9a3bd, [RIGHT, 0.26], [0.2, 0.36], [0.06, 0.24], [-0.06, 0.38], [-0.2, 0.25], [LEFT, 0.32]);
    for (const [x, top, wide] of [[-0.15, 0.4, 0.19], [0.13, 0.44, 0.21]] as const) {
      const left = Math.max(LEFT, x - wide), right = Math.min(RIGHT, x + wide), at = (side: number): number => LOW + (top - LOW) * (1 - Math.abs(side - x) / wide);
      brush.shape([[left, LOW], [right, LOW], [right, at(right)], [x, top], [left, at(left)]], 0x6d6a86, undefined);
      brush.shape([[x, top], [x + wide * 0.27, top - (top - LOW) * 0.27], [x + 0.02, top - 0.07], [x - 0.02, top - 0.1], [x - wide * 0.27, top - (top - LOW) * 0.27]], WHITE, undefined);
    }
  },
  // snow, and some more snow coming
  brush => {
    sky(brush, 0xc3cfdb);
    ground(brush, 0xe6edf3, [RIGHT, 0.24], [0.1, 0.29], [-0.12, 0.2], [LEFT, 0.25]);
    pine(brush, 0.2, 0.22, 0.16, 0x5b8574);
    pine(brush, 0.09, 0.2, 0.2);
    ground(brush, WHITE, [RIGHT, 0.12], [0.05, 0.19], [LEFT, 0.13]);
    pine(brush, -0.18, 0.12, 0.3);
    for (let i = 0; i < 14; i++) brush.round(LEFT + 0.03 + i * 11 % 14 * 0.042, 0.16 + i * 5 % 14 * 0.024, 0.006, WHITE, undefined);
  },
  // a stream, from far away and past the viewer
  brush => {
    sky(brush, DAY);
    ground(brush, 0x8fae9a, [RIGHT, 0.33], [0.16, 0.38], [0, 0.31], [-0.17, 0.39], [LEFT, 0.33]);
    ground(brush, 0x8fbf6a, [RIGHT, 0.3], [LEFT, 0.31]);
    brush.shape([[-0.17, LOW], [0.12, LOW], [0.03, 0.12], [0.1, 0.18], [0.02, 0.24], [0.03, 0.3], [0.01, 0.3], [-0.03, 0.24], [0.02, 0.18], [-0.09, 0.12]], SEA, undefined);
    brush.line([[-0.08, 0.08], [-0.01, 0.09]], WHITE, 1).line([[0.03, 0.17], [0.06, 0.18]], WHITE, 1);
    pine(brush, -0.2, 0.17, 0.22);
    pine(brush, 0.22, 0.22, 0.17);
  },
  // the moon over a lake
  brush => {
    sky(brush, NIGHT).round(0.1, 0.4, 0.05, 0xf4efd2, undefined);
    for (const [x, y] of [[-0.25, 0.46], [-0.14, 0.39], [-0.03, 0.47], [0.22, 0.45], [0.26, 0.35]] as const) brush.round(x, y, 0.005, WHITE, undefined);
    brush.shape([[LEFT, 0.2], [RIGHT, 0.2], [RIGHT, 0.27], [0.18, 0.24], [-0.05, 0.3], [-0.2, 0.24], [LEFT, 0.28]], 0x151b30, undefined).box(LEFT, LOW, RIGHT, 0.2, 0x34466f, undefined);
    for (const [y, half] of [[0.17, 0.025], [0.14, 0.04], [0.11, 0.03], [0.08, 0.05]] as const) brush.line([[0.1 - half, y], [0.1 + half, y]], 0xf4efd2, 1.5);
  },
  // a desert, with nobody in it but a cactus
  brush => {
    sky(brush, 0xf7dcae).round(-0.12, 0.33, 0.07, 0xe8743b, undefined);
    ground(brush, 0xe0a458, [RIGHT, 0.25], [0.1, 0.2], [-0.1, 0.26], [LEFT, 0.2]);
    ground(brush, 0xc98a45, [RIGHT, 0.13], [0, 0.17], [LEFT, 0.1]);
    brush.line([[0.17, 0.12], [0.17, 0.36]], PINE, 5).line([[0.17, 0.2], [0.24, 0.2], [0.24, 0.29]], PINE, 4).line([[0.17, 0.23], [0.11, 0.23], [0.11, 0.31]], PINE, 4);
  },
  // a lighthouse in the evening
  brush => {
    sky(brush, DUSK).box(LEFT, LOW, RIGHT, 0.16, 0x57809c, undefined).shape([[0.13, 0.4], [LEFT, 0.48], [LEFT, 0.34]], 0xfbe7b0, undefined);
    brush.shape([[0, LOW], [RIGHT, LOW], [RIGHT, 0.18], [0.08, 0.15]], 0x5c5a55, undefined);
    brush.shape([[0.09, 0.15], [0.21, 0.15], [0.18, 0.37], [0.12, 0.37]], WHITE, undefined).box(0.103, 0.2, 0.197, 0.25, 0xc23b3b, undefined).box(0.113, 0.3, 0.187, 0.34, 0xc23b3b, undefined);
    brush.box(0.125, 0.37, 0.175, 0.42, 0xfff2b0, undefined).shape([[0.11, 0.42], [0.19, 0.42], [0.15, 0.46]], 0xc23b3b, undefined);
  },
  // a waterfall
  brush => {
    sky(brush, DAY).shape([[LEFT, LOW], [-0.07, LOW], [-0.06, 0.4], [LEFT, 0.45]], 0x6f7f6a, undefined).shape([[0.09, LOW], [RIGHT, LOW], [RIGHT, 0.43], [0.08, 0.39]], 0x5f7060, undefined);
    brush.shape([[-0.08, LOW], [0.1, LOW], [0.08, 0.39], [-0.06, 0.4]], 0xd8eef7, undefined);
    for (const x of [-0.03, 0.01, 0.05]) brush.line([[x, 0.37], [x + 0.004, 0.14]], 0x9fcbe0, 1.5);
    brush.box(LEFT, LOW, RIGHT, 0.11, SEA, undefined);
    for (const x of [-0.07, -0.01, 0.06, 0.11]) brush.round(x, 0.115, 0.03, WHITE, undefined);
    pine(brush, -0.22, 0.4, 0.1);
  },
  // a volcano having a bad day
  brush => {
    sky(brush, 0x5b4660);
    for (const [x, y, size] of [[0.02, 0.4, 0.04], [0.07, 0.44, 0.05], [0.15, 0.46, 0.04]] as const) brush.round(x, y, size, 0x8b7f8e, undefined);
    brush.shape([[-0.27, LOW], [0.27, LOW], [0.05, 0.36], [-0.05, 0.36]], 0x3b3236, undefined).shape([[-0.05, 0.36], [0.05, 0.36], [0.03, 0.26], [0.06, 0.15], [0.01, 0.2], [-0.02, 0.12], [-0.02, 0.27]], 0xe8542b, undefined);
  },
  // blocks of colour, very expensive
  brush => {
    sky(brush, WHITE).box(-0.26, 0.1, -0.02, 0.46, 0xcc5544, undefined).box(0.04, 0.27, 0.26, 0.46, 0x3f6fa8, undefined).box(0.04, 0.1, 0.26, 0.22, 0xe8c24a, undefined);
  },
  // an ancestor
  brush => {
    sky(brush, 0x7a6a4f).line([[0, LOW], [0, 0.27]], BLACK, 6).line([[-0.12, 0.09], [-0.09, 0.2], [0, 0.26], [0.09, 0.2], [0.12, 0.09]], BLACK, 5);
    brush.round(0, 0.35, 0.075, BLACK, undefined).box(-0.11, 0.4, 0.11, 0.415, BLACK, undefined).box(-0.065, 0.41, 0.065, 0.485, BLACK, undefined);
  },
];
