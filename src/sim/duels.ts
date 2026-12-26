import type { AttackKind, Blow, Spot } from './attacks.ts';
import type { ItemKind } from './items.ts';
import { pose, type Pose } from './poses.ts';

// what happens as a beat begins
export type Deed = 'through' | 'out' | 'punch' | 'crack' | 'knee' | 'boot' | 'slash' | 'slam' | 'fire' | 'rack' | 'whip';

// one moment of two men busy with each other
export interface Beat {
  // the longest it takes, when it ends as something gets there: a fist, a blade or an aim
  seconds: number;
  his: Pose;
  theirs: Pose;
  // between their middles, metres
  gap: number;
  // how far his fist is from the wound, with the blade level. a whole blade is out at 0.95
  blade?: number;
  // both hands go here
  hands?: 'head' | 'collar' | 'wrist';
  // the gun, or whatever is in his hand, goes here
  points?: Spot;
  // stands on the far leg, with the other foot against his belly
  foot?: true;
  // stands on the far leg
  lifts?: true;
  // the fist goes to his chest
  fist?: true;
  // the blade goes through him here
  cuts?: 'neck' | 'waist';
  // the blade upright above the wound, its point this far off the floor
  tip?: number;
  // the gun is held this far short of what it points at and this high above it, or above the floor for somebody lying there, metres
  barrel?: { back: number; up: number; at?: 'chin' | 'belly' };
  // the blade pointing this way, degrees as in the poses, with the fist this far from the wound along it
  spike?: { depth: number; angle: number };
  // carries him, with his hips this far off the floor
  up?: number;
  // goes down on the floor himself, with his hips this far off it
  sits?: number;
  // takes the other man along, metres. gap is what is left between them at the end
  moves?: number;
  // takes off as it begins, m/s
  leaps?: number;
  // he clutches the blade
  clutches?: true;
  does?: Deed;
}

export interface Duel {
  name: string;
  beats: Beat[];
  // how he is let go of. shoot is up to the gun
  end: Blow | 'shoot';
  // what is heard when he is
  sounds?: AttackKind;
  beheads?: true;
  halves?: true;
  // nothing left of his head
  obliterates?: true;
  // only does what the stab itself does, and he may live
  skewers?: boolean;
  // only the point of it goes in, which hurts less and reaches nobody behind him
  shallow?: true;
  // for somebody lying on the floor, where the blade goes in. theirs is up to the floor
  floored?: 'chest' | 'neck' | 'head';
  // what every thrust costs him there, or else everything
  damage?: number;
  // comes down on the blade sitting up, or else flat
  seated?: true;
  // the other hand is free
  oneHanded?: true;
  // what he does with himself once he has let go, for weight
  after?: Beat[];
}

const DEEP = 0.15;
const OUT = 0.95;
export const DROPS: Blow = { damage: 0, launch: [0.5, 0], spin: 1.6, knockdown: true };

const LUNGE = pose(-14, -10, [46, -4, 88], [-34, -36, 62], [80, 84], [-70, -40]);
const BRACED = pose(-12, -14, [36, -10, 88], [-28, -34, 70], [60, 86], [-40, 20]);
const HAULING = pose(12, -4, [28, 0, 88], [-24, -36, 70], [-40, 80], [-30, 40]);
const RUN_THROUGH = pose(-16, -44, [26, -16, 88], [-8, -30, 80], [40, 90], [30, 84]);
const ARCHED = pose(16, 30, [18, -10, 88], [-12, -26, 80], [40, 80], [-30, 30]);
const TUGGED = pose(-20, -34, [22, -14, 88], [-14, -30, 78], [36, 80], [24, 70]);
const DYING = pose(-14, -56, [28, -22, 88], [-4, -34, 80], [8, 20], [-2, 12]);
const DYING_UPRIGHT = pose(4, -20, [16, -10, 88], [-10, -22, 82], [16, 50], [-10, 24]);
const ON_HIS_KNEES = pose(-4, -26, [24, -84, -70], [6, -88, -76], [12, 30], [-6, 16]);

const INTO: Beat = { seconds: 0.15, his: LUNGE, theirs: ARCHED, gap: 0.8, blade: DEEP };
const STUCK: Beat = { seconds: 0.18, his: BRACED, theirs: RUN_THROUGH, gap: 0.82, blade: DEEP, clutches: true, does: 'through' };
const TUG: Beat = { seconds: 0.1, his: BRACED, theirs: TUGGED, gap: 0.86, blade: DEEP + 0.06, clutches: true };
const PULL: Beat = { seconds: 0.3, his: HAULING, theirs: TUGGED, gap: 1.14, blade: OUT, does: 'out' };

const LOW_LUNGE = pose(-30, -14, [66, -12, 88], [-42, -58, 40], [70, 78], [-90, -60]);
const HEAVED = pose(2, 4, [34, -10, 88], [-26, -34, 70], [70, 100], [-50, 30]);
const LIFTED = pose(8, 34, [10, -10, 50], [-6, -20, 50], [60, 80], [20, 50]);
const SHOULDERING = pose(-28, -30, [44, -14, 88], [-38, -46, 56], [20, 90], [40, 110]);
const TWISTING = pose(-6, -14, [34, -14, 88], [-26, -34, 72], [84, 76], [30, 90]);

// every stab: in to the hilt, stuck, and straight back out the way it came
export const SKEWER: Duel = { name: 'Skewer', skewers: true, beats: [INTO, STUCK, TUG, PULL], end: { damage: 0, launch: [0.5, 0], spin: 0, knockdown: false, rocks: true } };

// Back out of him first, he stands that close. Then only the point, in and out again before he knows it.
const DRAWN = 0.98;
const POINT = 0.75;
const WARY = pose(2, -4, [18, -4, 88], [-12, -20, 84], [30, 150], [-10, 110]);
const FLINCHING = pose(6, 14, [18, -10, 88], [-14, -26, 78], [44, 110], [-20, 70]);
const prick = (name: string, his: Pose, back: Pose, theirs: Pose, times = 1, pace = 1): Duel => ({
  ...SKEWER, name, shallow: true,
  beats: [
    { seconds: 0.1, his: back, theirs: WARY, gap: 1.16, blade: DRAWN },
    ...Array.from({ length: times }, (): Beat[] => [{ seconds: 0.07 * pace, his, theirs, gap: 1.06, blade: POINT }, { seconds: 0.09 * pace, his: back, theirs, gap: 1.18, blade: DRAWN, does: 'out' }]).flat(),
  ],
});
const POINTED = pose(-16, -10, [48, -4, 88], [-38, -36, 58], [88, 90], [-80, -20]);
const UPRIGHT = pose(-10, -10, [40, -4, 88], [-34, -32, 66], [80, 90], [-60, 10]);
const FLAT_OUT = pose(-26, -10, [64, -4, 88], [-46, -56, 42], [88, 90], [-92, -90]);
const DRAWN_BACK = pose(-4, -10, [30, -10, 88], [-28, -34, 74], [10, 90], [-70, 20]);
const PRICKED_LOW = pose(-18, -20, [22, -16, 88], [-12, -30, 78], [40, 84], [10, 70]);

export const SKEWERS: Duel[] = [
  prick('Prick', POINTED, DRAWN_BACK, FLINCHING),
  prick('Flat out', FLAT_OUT, DRAWN_BACK, PRICKED_LOW),
  prick('Double tap', POINTED, DRAWN_BACK, FLINCHING, 2),
  prick('Needlework', UPRIGHT, DRAWN_BACK, FLINCHING, 3, 1.35),
  SKEWER,
  // twice, before he knows about the first one
  { ...SKEWER, name: 'In and out', beats: [{ ...INTO, seconds: 0.12 }, { ...STUCK, seconds: 0.08 }, { ...PULL, seconds: 0.18, gap: 1.08 }, { ...INTO, seconds: 0.13, his: LOW_LUNGE, theirs: TUGGED }, { ...STUCK, seconds: 0.12 }, PULL] },
  // round once while it is in there
  { ...SKEWER, name: 'Twist', beats: [INTO, { ...STUCK, seconds: 0.14 }, { ...TUG, seconds: 0.12, his: TWISTING, theirs: ARCHED, blade: DEEP }, { ...TUG, seconds: 0.1, blade: DEEP + 0.03 }, PULL] },
  // from below, until he is up on his toes
  { ...SKEWER, name: 'Under the ribs', beats: [{ ...INTO, his: LOW_LUNGE, gap: 0.84 }, { ...STUCK, seconds: 0.2, his: HEAVED, theirs: LIFTED, gap: 0.76 }, { ...TUG, his: HEAVED }, PULL] },
  // caught on something in there: he hauls, and the man comes along, and only the third time it lets go
  {
    ...SKEWER, name: 'Stuck fast',
    beats: [
      INTO, { ...STUCK, seconds: 0.26, gap: 0.76 },
      { ...TUG, seconds: 0.14, his: HAULING, blade: DEEP + 0.08, gap: 0.84 }, { ...TUG, seconds: 0.12, theirs: RUN_THROUGH, blade: DEEP + 0.02, gap: 0.78 },
      { ...TUG, seconds: 0.16, his: HAULING, blade: DEEP + 0.16, gap: 0.9 }, { ...TUG, seconds: 0.12, theirs: RUN_THROUGH, blade: DEEP + 0.1, gap: 0.84 }, { ...PULL, seconds: 0.26 },
    ],
  },
  // his shoulder goes in after the blade, and pushes him off it
  { ...SKEWER, name: 'Shoulder first', beats: [INTO, { ...STUCK, seconds: 0.2, his: SHOULDERING, gap: 0.68 }, { ...PULL, seconds: 0.24, his: LUNGE }], end: { damage: 0, launch: [2.4, 0.4], spin: 0, knockdown: false } },
];

// Somebody who jumped down onto a raised blade. His own weight takes him down along it.
const HELD_UP = pose(6, 24, [36, -18, 88], [-28, -46, 66], [168, 176], [156, 170]);
const SAGGING = pose(2, 20, [54, -34, 88], [-30, -66, 54], [160, 170], [150, 164]);
const TIPPING = pose(-20, -14, [50, -8, 88], [-38, -44, 56], [92, 98], [84, 90]);
const FACE_DOWN = pose(-88, -66, [-70, -100, -40], [-90, -130, -60], [10, 30], [-20, 0]);
const FACE_DOWN_LIMP = pose(-92, -108, [-40, -52, 0], [-54, -70, -10], [4, 8], [-6, 2]);
const FACE_UP = pose(88, 66, [110, 60, 120], [84, 30, 100], [40, 70], [-10, 20]);
const FACE_UP_LIMP = pose(92, 108, [40, 30, 80], [54, 44, 90], [6, 10], [-6, -2]);
const SEATED = pose(4, 26, [78, -20, 60], [60, -44, 40], [140, 170], [130, 160]);
const KICKING = pose(-2, 30, [30, -60, 20], [84, 4, 70], [120, 160], [150, 176]);
export const RAISED_BLADE_KILLS: Duel[] = [
  // slides all the way down to the hilt, and is tipped off over it
  {
    name: 'Coat rack',
    beats: [
      { seconds: 0.12, his: HELD_UP, theirs: FACE_DOWN, gap: 0.32, up: 2.46, spike: { depth: 0.66, angle: 178 }, does: 'through' },
      { seconds: 0.4, his: SAGGING, theirs: FACE_DOWN, gap: 0.32, up: 2.14, spike: { depth: 0.3, angle: 178 } },
      { seconds: 0.36, his: { ...SAGGING, head: 34 }, theirs: FACE_DOWN_LIMP, gap: 0.32, up: 2.1, spike: { depth: 0.28, angle: 180 } },
      { seconds: 0.26, his: TIPPING, theirs: { ...DYING, torso: -44 }, gap: 0.8, moves: 0.3, up: 1.02, spike: { depth: 0.34, angle: 100 } },
      { seconds: 0.18, his: HAULING, theirs: DYING, gap: 1.16, moves: 0.25, up: 0.86, spike: { depth: OUT, angle: 94 }, does: 'out' },
    ],
    end: DROPS,
  },
  // the worst way to land
  {
    name: 'Take a seat', seated: true,
    beats: [
      { seconds: 0.12, his: HELD_UP, theirs: SEATED, gap: 0.16, up: 2.42, spike: { depth: 0.72, angle: 178 }, does: 'through' },
      { seconds: 0.3, his: SAGGING, theirs: KICKING, gap: 0.16, up: 2.14, spike: { depth: 0.4, angle: 178 } },
      { seconds: 0.2, his: SAGGING, theirs: SEATED, gap: 0.16, up: 2.1, spike: { depth: 0.36, angle: 180 } }, { seconds: 0.2, his: { ...SAGGING, head: 36 }, theirs: KICKING, gap: 0.16, up: 2.06, spike: { depth: 0.32, angle: 180 } },
      { seconds: 0.28, his: TIPPING, theirs: DYING, gap: 0.82, up: 0.92, spike: { depth: 0.4, angle: 104 } },
      { seconds: 0.18, his: HAULING, theirs: DYING, gap: 1.16, up: 0.86, spike: { depth: OUT, angle: 94 }, does: 'out' },
    ],
    end: DROPS,
  },
  // caught on his back, and planted in the floor
  {
    name: 'Express delivery',
    beats: [
      { seconds: 0.12, his: HELD_UP, theirs: FACE_UP, gap: -0.12, up: 2.42, spike: { depth: 0.62, angle: 178 }, does: 'through' },
      { seconds: 0.26, his: SAGGING, theirs: FACE_UP_LIMP, gap: -0.12, up: 2.14, spike: { depth: 0.32, angle: 182 } },
      { seconds: 0.16, his: TIPPING, theirs: FACE_UP, gap: 0.5, up: 1.4, spike: { depth: 0.3, angle: 120 } },
      { seconds: 0.14, his: pose(-44, -24, [66, -14, 88], [-36, -62, 48], [58, 56], [50, 50]), theirs: FACE_UP_LIMP, gap: 0.86, up: 0.2, spike: { depth: 0.32, angle: 52 }, does: 'slam' },
      { seconds: 0.2, his: pose(-40, -30, [66, -14, 88], [-36, -62, 48], [58, 56], [50, 50]), theirs: FACE_UP_LIMP, gap: 0.86, up: 0.16, spike: { depth: 0.32, angle: 52 } },
      { seconds: 0.2, his: HAULING, theirs: FACE_UP_LIMP, gap: 0.96, up: 0.16, spike: { depth: OUT, angle: 52 }, does: 'out' },
    ],
    end: { damage: 0, launch: [0, 0], spin: 0, knockdown: true },
  },
  // one hand, eyes on the floor, and out from under him
  {
    name: 'Umbrella', oneHanded: true,
    beats: [
      { seconds: 0.12, his: { ...HELD_UP, farUpperArm: -16, farForearm: 20 }, theirs: FACE_DOWN, gap: 0.3, up: 2.44, spike: { depth: 0.62, angle: 180 }, does: 'through' },
      { seconds: 0.34, his: pose(0, -24, [22, -8, 88], [-20, -24, 82], [172, 180], [-20, 26]), theirs: FACE_DOWN_LIMP, gap: 0.3, up: 2.2, spike: { depth: 0.32, angle: 182 } },
      { seconds: 0.44, his: pose(2, -34, [20, -8, 88], [-18, -22, 84], [172, 180], [-24, 20]), theirs: FACE_DOWN_LIMP, gap: 0.3, up: 2.18, spike: { depth: 0.3, angle: 182 } },
      // back a step, and the blade straight out from under him
      { seconds: 0.3, his: pose(8, -22, [34, -12, 88], [-30, -40, 66], [120, 140], [-30, 30]), theirs: FACE_DOWN, gap: 0.92, up: 2.1, spike: { depth: OUT, angle: 142 }, does: 'out' },
    ],
    end: { damage: 0, launch: [0.2, 0], spin: 0, knockdown: true },
  },
];

export const SWORD_KILLS: Duel[] = [
  { ...SKEWER, name: 'Run through', skewers: false, beats: [INTO, { ...STUCK, seconds: 0.28 }, { ...TUG, theirs: DYING }, { ...PULL, theirs: DYING }], end: DROPS },
  // it will not come out, so he does
  {
    name: 'Boot off the blade',
    beats: [
      INTO, { ...STUCK, seconds: 0.24 }, { ...TUG, seconds: 0.12 }, { ...TUG, seconds: 0.1, blade: DEEP },
      // the knee first, or he only pushes off from the floor
      { seconds: 0.16, his: pose(8, -8, [122, -20, 70], [2, -10, 86], [70, 88], [-50, 20]), theirs: DYING, gap: 0.74, blade: DEEP, lifts: true },
      { seconds: 0.18, his: pose(10, -8, [116, 40, 110], [2, -10, 86], [70, 88], [-50, 20]), theirs: DYING, gap: 0.72, blade: DEEP, foot: true },
      { seconds: 0.1, his: pose(24, -16, [84, 78, 150], [-8, -16, 84], [70, 90], [-70, -20]), theirs: DYING, gap: 0.92, blade: 0.32, foot: true, does: 'boot' },
    ],
    end: { damage: 0, launch: [6, 1.7], spin: 1.5, knockdown: true }, sounds: 'heavyKick',
  },
  // out again, once round over his shoulder, and the head comes off
  {
    name: 'Executioner',
    beats: [
      INTO, STUCK, PULL,
      { seconds: 0.34, his: pose(16, -2, [30, -10, 88], [-30, -34, 74], [168, 226], [150, 206]), theirs: DYING, gap: 1.1 },
      { seconds: 0.25, his: pose(-20, -12, [48, -6, 88], [-38, -42, 56], [84, 74], [72, 66]), theirs: DYING, gap: 0.94, does: 'slash', cuts: 'neck' },
    ],
    end: DROPS, beheads: true,
    after: [
      { seconds: 0.09, his: pose(-34, -20, [56, -8, 88], [-42, -50, 50], [62, 62], [54, 58]), theirs: DYING, gap: 0.9 },
      { seconds: 0.34, his: pose(-36, -16, [58, -8, 88], [-42, -50, 50], [54, 58], [46, 54]), theirs: DYING, gap: 0.9 },
    ],
  },
  // the pommel to his forehead, and then slowly, from below
  {
    ...SKEWER, name: 'Slow goodbye', skewers: false,
    beats: [
      INTO, { ...STUCK, seconds: 0.2 }, { ...TUG, seconds: 0.34, his: HEAVED, theirs: LIFTED, gap: 0.72, blade: DEEP }, { ...TUG, seconds: 0.4, his: { ...HEAVED, head: 22 }, theirs: DYING, gap: 0.74, blade: DEEP }, { ...PULL, seconds: 0.2, theirs: DYING },
    ],
    end: DROPS,
  },
  // down on his knees first, and then off with it
  {
    name: 'Last bow',
    beats: [
      INTO, { ...STUCK, seconds: 0.14 }, { ...PULL, seconds: 0.22 },
      { seconds: 0.42, his: pose(6, -16, [24, -8, 88], [-24, -28, 80], [150, 200], [140, 190]), theirs: ON_HIS_KNEES, gap: 1.06 },
      { seconds: 0.25, his: pose(-26, -16, [54, -6, 88], [-38, -46, 52], [64, 52], [54, 44]), theirs: ON_HIS_KNEES, gap: 0.92, does: 'slash', cuts: 'neck' },
    ],
    after: [{ seconds: 0.4, his: pose(-22, 18, [50, -6, 88], [-36, -44, 54], [40, 30], [-40, -20]), theirs: ON_HIS_KNEES, gap: 0.92 }],
    end: DROPS, beheads: true,
  },
];

// Somebody on the floor. He stands or kneels over him, and the blade goes straight down until it meets the boards.
const LYING = DYING;
const KNEELING = pose(-22, -30, [86, -6, 88], [-4, -92, -60], [50, 100], [50, 100]);
const OVER_HIM = pose(-4, -30, [46, -22, 88], [-24, -52, 60], [120, 160], [120, 160]);
const BEARING_DOWN = pose(-34, -34, [62, -26, 88], [-30, -66, 40], [50, 90], [50, 90]);
const TALL = pose(8, -34, [18, -6, 88], [-14, -22, 80], [130, 170], [130, 170]);
const down = (seconds: number, his: Pose, gap: number, tip: number, more: Partial<Beat> = {}): Beat => ({ seconds, his, theirs: LYING, gap, tip, ...more });
const floorStab = (name: string, beats: Beat[], damage?: number, oneHanded = false): Duel => ({ name, floored: 'chest', beats, end: DROPS, ...(damage && { damage }), ...(oneHanded && { oneHanded }) });

export const FLOOR_STABS: Duel[] = [
  floorStab('Staked', [down(0.15, OVER_HIM, 0.42, 0.34), down(0.08, BEARING_DOWN, 0.42, 0), down(0.12, BEARING_DOWN, 0.42, 0, { does: 'through' }), down(0.15, OVER_HIM, 0.44, 0.34, { does: 'out' })], 55),
  floorStab('On one knee', [down(0.15, OVER_HIM, 0.44, 0.3), down(0.1, KNEELING, 0.42, 0), down(0.16, KNEELING, 0.42, 0, { does: 'through' }), down(0.16, OVER_HIM, 0.46, 0.34, { does: 'out' })], 55),
  // in, out and in again
  floorStab('Sewing machine', [
    down(0.14, OVER_HIM, 0.42, 0.26), down(0.07, BEARING_DOWN, 0.42, 0), down(0.05, BEARING_DOWN, 0.42, 0, { does: 'through' }), down(0.09, OVER_HIM, 0.42, 0.26, { does: 'out' }),
    down(0.07, BEARING_DOWN, 0.42, 0), down(0.08, BEARING_DOWN, 0.42, 0, { does: 'through' }), down(0.14, OVER_HIM, 0.44, 0.34, { does: 'out' }),
  ], 28),
];

export const COUPS_DE_GRACE: Duel[] = [
  // up as high as he can get it, and all his weight after it
  floorStab('Nailed down', [
    down(0.36, TALL, 0.4, 0.62), down(0.08, KNEELING, 0.42, 0), down(0.34, KNEELING, 0.42, 0, { does: 'through' }),
    down(0.12, { ...KNEELING, torso: -30 }, 0.4, 0), down(0.3, OVER_HIM, 0.46, 0.4, { does: 'out' }),
  ]),
  // off the ground, and down on him with both feet and the blade
  floorStab('Death from above', [
    down(0.16, BEARING_DOWN, 0.44, 0.24), down(0.3, pose(6, -30, [96, -40, 40], [70, -70, 20], [140, 176], [140, 176]), 0.42, 0.78, { leaps: 3.4 }), down(0.2, KNEELING, 0.42, 0),
    down(0.4, KNEELING, 0.42, 0, { does: 'through' }), down(0.28, OVER_HIM, 0.46, 0.4, { does: 'out' }),
  ]),
  // one hand, and his eyes on something else
  floorStab('Not even looking', [
    down(0.34, pose(6, 26, [24, -10, 88], [-18, -26, 80], [110, 160], [20, 120]), 0.42, 0.44), down(0.09, pose(-12, 24, [48, -18, 88], [-20, -48, 60], [60, 50], [24, 110]), 0.42, 0),
    down(0.6, pose(-10, 28, [48, -18, 88], [-20, -48, 60], [60, 50], [24, 100]), 0.42, 0, { does: 'through' }), down(0.24, pose(4, 10, [24, -10, 88], [-18, -26, 80], [100, 150], [20, 120]), 0.44, 0.4, { does: 'out' }),
  ], undefined, true),
  // a foot on him to hold him still, and to get it out again
  floorStab('Hold still', [
    down(0.24, pose(-2, -30, [74, -14, 88], [-8, -20, 84], [120, 160], [120, 160]), 0.36, 0.44, { foot: true }), down(0.08, pose(-26, -34, [80, -16, 88], [-12, -30, 78], [50, 90], [50, 90]), 0.36, 0, { foot: true }),
    down(0.24, pose(-26, -34, [80, -16, 88], [-12, -30, 78], [50, 90], [50, 90]), 0.36, 0, { foot: true, does: 'through' }), down(0.14, pose(-14, -34, [80, -16, 88], [-12, -30, 78], [50, 90], [50, 90]), 0.36, 0.05, { foot: true }),
    down(0.22, pose(8, -30, [74, -14, 88], [-8, -20, 84], [120, 160], [120, 160]), 0.36, 0.5, { foot: true, does: 'out' }),
  ]),
  // like firewood
  {
    name: 'Off at the neck', floored: 'neck', beheads: true, end: DROPS,
    beats: [
      { seconds: 0.4, his: pose(14, -20, [30, -10, 88], [-30, -34, 74], [168, 226], [150, 206]), theirs: LYING, gap: 1.2 },
      { seconds: 0.25, his: pose(-40, -30, [78, -20, 88], [-34, -76, 30], [46, 58], [36, 50]), theirs: LYING, gap: 1.18, does: 'slash', cuts: 'neck' },
    ],
    after: [{ seconds: 0.4, his: pose(-42, -34, [80, -20, 88], [-34, -78, 28], [42, 54], [34, 48]), theirs: LYING, gap: 1.16 }],
  },
];

// astride him, one arm out and his eyes on something else
const ASTRIDE = pose(4, 10, [28, 16, 88], [-26, -20, 84], [30, 80], [-48, -30]);
const PINNING = pose(-6, -28, [74, -14, 88], [-10, -20, 84], [30, 80], [60, 90]);
export const SHOTGUN_COUPS: Duel[] = [{
  name: 'Not worth a look', floored: 'head', oneHanded: true, obliterates: true, end: 'shoot',
  beats: [
    { seconds: 0.36, his: { ...ASTRIDE, head: -20 }, theirs: LYING, gap: 0.24, barrel: { back: 0.04, up: 1.12 } },
    { seconds: 0.5, his: { ...ASTRIDE, head: 24 }, theirs: LYING, gap: 0.24, barrel: { back: 0.04, up: 1.08 } },
  ],
  after: [{ seconds: 0.45, his: { ...ASTRIDE, torso: 8, head: 22 }, theirs: LYING, gap: 0.24, barrel: { back: 0.1, up: 1.24 } }],
}, {
  // held down with a boot
  name: 'Underfoot', floored: 'chest', end: 'shoot',
  beats: [{ seconds: 0.3, his: PINNING, theirs: LYING, gap: 0.4, foot: true, barrel: { back: 0.3, up: 1.12 } }, { seconds: 0.3, his: { ...PINNING, torso: -12 }, theirs: LYING, gap: 0.4, foot: true, barrel: { back: 0.24, up: 1 } }],
  after: [{ seconds: 0.3, his: { ...PINNING, torso: 6 }, theirs: LYING, gap: 0.42, foot: true, barrel: { back: 0.34, up: 1.2 } }],
}, {
  // down on one knee to have a word with him first
  name: 'A quiet word', floored: 'head', obliterates: true, end: 'shoot',
  beats: [{ seconds: 0.34, his: KNEELING, theirs: LYING, gap: 0.86, barrel: { back: 0.66, up: 0.62 } }, { seconds: 0.4, his: { ...KNEELING, torso: -28, head: -34 }, theirs: LYING, gap: 0.84, barrel: { back: 0.62, up: 0.56 } }],
  after: [{ seconds: 0.35, his: { ...KNEELING, torso: -8 }, theirs: LYING, gap: 0.88, barrel: { back: 0.72, up: 0.72 } }],
}];

const JAB = pose(-10, -10, [26, -14, 88], [-22, -28, 78], [92, 90], [20, 130]);
const CROSS = pose(-16, -12, [28, -14, 88], [-24, -30, 76], [18, 134], [92, 90]);
// everything he has, from the back foot
const HAYMAKER = pose(-30, -14, [54, -6, 88], [-40, -46, 54], [92, 90], [-70, 10]);
const PUMMELLED = [pose(14, 26, [20, -8, 88], [-12, -26, 80], [26, 50], [-20, 10]), pose(-6, 10, [20, -10, 88], [-10, -26, 80], [40, 60], [-6, 30])] as const;
// one is in as the next sets off
const LANDED = { does: 'punch' } as const;
const barrage = Array.from({ length: 9 }, (_, i): Beat => ({ seconds: i === 0 ? 0.4 : 0.09, his: i % 2 === 0 ? JAB : CROSS, theirs: PUMMELLED[i % 2]!, gap: 0.7, ...(i === 0 ? { fist: true } : LANDED) }));

// the end of a heavy blow, now and then
export const SWORD_CLEAVES: Duel[] = [{
  name: 'Two halves',
  beats: [
    { seconds: 0.46, his: pose(14, -4, [36, -22, 88], [-28, -40, 72], [-66, -84], [60, 100]), theirs: DYING_UPRIGHT, gap: 1.12 },
    { seconds: 0.45, his: pose(-22, -10, [66, -14, 88], [-44, -62, 40], [48, 90], [-90, -60]), theirs: DYING_UPRIGHT, gap: 0.98, does: 'slash', cuts: 'waist' },
  ],
  end: { damage: 0, launch: [1.3, 2.6], spin: 2.6, knockdown: true }, halves: true,
  after: [
    { seconds: 0.09, his: pose(-32, -14, [72, -12, 88], [-46, -66, 36], [104, 124], [-100, -80]), theirs: DYING, gap: 0.94 },
    { seconds: 0.5, his: pose(-34, -12, [74, -12, 88], [-46, -68, 34], [118, 138], [-104, -86]), theirs: DYING, gap: 0.94 },
  ],
},
// through him and past him, and for a moment nothing has happened
{
  name: 'Passing cut',
  beats: [
    { seconds: 0.26, his: pose(-30, -10, [60, -30, 88], [-20, -64, 50], [-30, 88], [-10, 70]), theirs: DYING_UPRIGHT, gap: 1.25 },
    { seconds: 0.5, his: pose(-22, -10, [66, -10, 88], [-44, -60, 42], [92, 94], [-90, -70]), theirs: DYING_UPRIGHT, gap: -0.7, does: 'slash', cuts: 'waist' },
    { seconds: 0.25, his: pose(-12, -4, [50, -10, 88], [-38, -44, 58], [100, 96], [-60, -30]), theirs: DYING_UPRIGHT, gap: -0.95 },
    { seconds: 0.5, his: pose(-6, -34, [26, -8, 88], [-22, -28, 78], [50, 44], [-30, -8]), theirs: DYING_UPRIGHT, gap: -0.95 },
  ],
  end: { damage: 0, launch: [0.3, 1.2], spin: 1.6, knockdown: true }, halves: true,
}];

const PULLED_DOWN = { his: pose(-12, -24, [-14, -60, 40], [2, -12, 86], [60, 70], [54, 64]), theirs: pose(-66, -84, [30, -24, 88], [4, -36, 80], [30, 40], [20, 30]), gap: 1.06, hands: 'head', lifts: true } as const;
const KNEED = { his: pose(6, -14, [104, -30, 50], [0, -10, 86], [70, 60], [64, 54]), theirs: pose(-60, -50, [26, -20, 88], [0, -34, 80], [30, 30], [20, 20]), gap: 1, lifts: true } as const;

// by the collar, and over
const GRABBED: Beat = { seconds: 0.16, his: pose(-14, -10, [40, -20, 88], [-22, -36, 76], [84, 96], [76, 90]), theirs: pose(-14, -10, [18, -12, 88], [-10, -24, 80], [40, 100], [30, 90]), gap: 0.72, hands: 'collar' };
const HOISTED: Beat = { seconds: 0.2, his: pose(-4, 4, [44, -40, 88], [-8, -50, 80], [140, 150], [130, 144]), theirs: pose(-90, -80, [-60, -80, -10], [-70, -100, -20], [-10, 20], [0, 30]), gap: 0.62, up: 1.5 };
const TURNED_OVER: Beat = { seconds: 0.18, his: pose(2, 8, [24, -10, 88], [-16, -20, 82], [170, 176], [160, 170]), theirs: pose(-176, -170, [-150, -170, -100], [-190, -210, -130], [-120, -100], [-130, -110]), gap: 0.4, up: 2.15 };

// at the end of one arm, up in the air and flat on the floor
const SWUNG: Beat = { seconds: 0.32, his: pose(12, 4, [30, -14, 88], [-24, -34, 74], [104, 112], [96, 106]), theirs: pose(-84, -70, [-74, -90, -30], [-90, -112, -50], [98, 92], [60, 70]), gap: 1.6, up: 1.5, hands: 'wrist' };
const BEATEN: Beat = { seconds: 0.2, his: pose(-50, -30, [66, -20, 88], [-24, -58, 56], [44, 50], [36, 44]), theirs: pose(-92, -84, [-88, -92, -40], [-94, -100, -50], [132, 140], [80, 86]), gap: 1.6, up: 0.14, hands: 'wrist' };
const ON_HIS_BACK = pose(84, 60, [128, 40, 90], [112, 20, 80], [120, 150], [110, 140]);

const [HEAD_FIRST, SAT_DOWN] = [pose(-178, -172, [-170, -186, -110], [-186, -204, -130], [-150, -130], [-160, -140]), pose(-14, -24, [92, -46, 80], [80, -60, 70], [50, 86], [44, 80])];
export const FIST_KILLS: Duel[] = [
  // both legs round his neck, and all of him down after them
  {
    name: 'Scissors',
    beats: [
      { seconds: 0.18, his: pose(-10, -10, [60, -30, 60], [20, -50, 40], [70, 110], [60, 100]), theirs: WARY, gap: 0.62 },
      { seconds: 0.2, his: pose(26, 10, [108, 60, 120], [96, 40, 110], [40, 90], [20, 60]), theirs: ARCHED, gap: 0.5, sits: 1.3, leaps: 3.4 },
      { seconds: 0.16, his: pose(84, 60, [104, 84, 150], [92, 66, 130], [70, 60], [50, 40]), theirs: { ...RUN_THROUGH, torso: -30 }, gap: 0.46, sits: 1.26 },
      { seconds: 0.2, his: pose(120, 96, [60, 40, 110], [50, 24, 90], [110, 100], [96, 84]), theirs: pose(-90, -80, [-40, -70, -10], [-60, -90, -20], [0, 20], [-10, 10]), gap: 0.4, sits: 0.66, up: 0.72 },
      { seconds: 0.12, his: ON_HIS_BACK, theirs: pose(-150, -166, [-120, -150, -80], [-136, -170, -100], [-90, -70], [-110, -90]), gap: 0.4, sits: 0.16, up: 0.6 },
      { seconds: 0.2, his: ON_HIS_BACK, theirs: pose(-120, -140, [-100, -130, -60], [-110, -140, -70], [-60, -50], [-70, -60]), gap: 0.4, sits: 0.16, up: 0.4, does: 'slam' },
    ],
    end: { damage: 0, launch: [1.6, 1], spin: 2, knockdown: true }, sounds: 'heavyKick',
    after: [{ seconds: 0.24, his: pose(-20, -10, [118, -10, 86], [96, -40, 80], [70, 90], [60, 80]), theirs: DYING, gap: 0.6, sits: 0.24 }, { seconds: 0.24, his: pose(-34, -20, [100, -34, 88], [60, -70, 60], [20, 60], [-10, 40]), theirs: DYING, gap: 0.6, sits: 0.4 }],
  },
  // body, body, knee, and one from the floor to send him home
  {
    name: 'Four of a kind',
    beats: [
      { seconds: 0.22, his: JAB, theirs: RUN_THROUGH, gap: 0.66, fist: true }, { seconds: 0.07, his: CROSS, theirs: RUN_THROUGH, gap: 0.68, does: 'punch' },
      { seconds: 0.2, his: JAB, theirs: TUGGED, gap: 0.66, fist: true }, { seconds: 0.08, his: CROSS, theirs: TUGGED, gap: 0.7, does: 'punch' },
      { seconds: 0.2, ...PULLED_DOWN }, { seconds: 0.08, ...KNEED },
      { seconds: 0.2, his: pose(10, -4, [28, -10, 88], [-22, -34, 76], [70, 190], [40, 120]), theirs: ARCHED, gap: 0.74, does: 'knee' },
      { seconds: 0.25, his: HAYMAKER, theirs: DYING, gap: 0.8, fist: true },
    ],
    after: [{ seconds: 0.3, his: HAYMAKER, theirs: DYING, gap: 0.72 }],
    end: { damage: 0, launch: [5, 3], spin: 5, knockdown: true }, sounds: 'heavyPunch',
  },
  {
    name: 'Neck breaker',
    beats: [
      { seconds: 0.2, his: pose(-6, -8, [22, -10, 88], [-20, -28, 80], [96, 110], [90, 104]), theirs: pose(-10, -6, [16, -10, 88], [-10, -22, 82], [36, 128], [28, 120]), gap: 0.66, hands: 'head' },
      { seconds: 0.26, his: pose(4, -8, [22, -10, 88], [-20, -28, 80], [96, 110], [90, 104]), theirs: pose(-14, 24, [16, -10, 88], [-10, -22, 82], [44, 136], [34, 126]), gap: 0.62, hands: 'head' },
      { seconds: 0.16, his: pose(-16, -8, [26, -14, 88], [-24, -32, 76], [60, 120], [130, 80]), theirs: pose(0, -70, [16, -10, 88], [-10, -22, 82], [0, 4], [-4, 2]), gap: 0.66, does: 'crack' },
    ],
    end: { damage: 0, launch: [0.1, 0], spin: 0.6, knockdown: true },
  },
  {
    name: 'Face to knee',
    beats: [
      { seconds: 0.16, his: pose(-8, -8, [24, -8, 88], [-22, -28, 78], [90, 104], [84, 98]), theirs: pose(-12, -8, [18, -12, 88], [-10, -24, 80], [36, 110], [28, 100]), gap: 0.74, hands: 'head' },
      { seconds: 0.17, ...PULLED_DOWN }, { seconds: 0.08, ...KNEED },
      // once more, with feeling
      { seconds: 0.2, ...PULLED_DOWN, does: 'knee' }, { seconds: 0.08, ...KNEED }, { seconds: 0.04, ...KNEED, does: 'knee' },
    ],
    end: { damage: 0, launch: [2.4, 5], spin: 7, knockdown: true }, sounds: 'heavyKick',
  },
  {
    name: 'Hundred fists',
    beats: [...barrage, { ...LANDED, seconds: 0.3, his: pose(20, -4, [40, -14, 88], [-20, -40, 72], [-84, 96], [74, 116]), theirs: DYING, gap: 0.98 }, { seconds: 0.25, his: HAYMAKER, theirs: DYING, gap: 0.84, fist: true }],
    after: [{ seconds: 0.36, his: HAYMAKER, theirs: DYING, gap: 0.72 }],
    end: { damage: 0, launch: [9, 3.4], spin: 6, knockdown: true }, sounds: 'heavyPunch',
  },
  // up over his head, and kicked out of the air on the way down
  {
    name: 'Special delivery',
    beats: [
      GRABBED, HOISTED, { ...TURNED_OVER, seconds: 0.22 },
      { seconds: 0.2, his: pose(4, -8, [110, 0, 60], [-4, -14, 86], [60, 100], [40, 110]), theirs: pose(-70, -90, [-20, -50, 20], [-30, -60, 10], [20, 60], [40, 80]), gap: 0.86, up: 1.2, lifts: true },
      { seconds: 0.12, his: pose(26, 2, [102, 100, 156], [-10, -20, 84], [-50, -10], [60, 100]), theirs: pose(-40, -76, [30, -10, 50], [20, -20, 50], [60, 80], [70, 90]), gap: 0.7, up: 0.86, lifts: true },
    ],
    end: { damage: 0, launch: [8.4, 3.6], spin: 5, knockdown: true }, sounds: 'heavyKick',
    after: [{ seconds: 0.24, his: pose(26, 2, [104, 102, 156], [-10, -20, 84], [-50, -10], [60, 100]), theirs: DYING, gap: 0.84 }],
  },
  // up over his head, up after him, and back down with a heel on top
  {
    name: 'Return to sender',
    beats: [
      GRABBED, HOISTED, TURNED_OVER,
      { seconds: 0.26, his: pose(4, -8, [60, -40, 40], [10, -20, 40], [84, 90], [-80, -90]), theirs: pose(-250, -230, [-190, -200, -120], [-180, -190, -110], [-120, -100], [-110, -90]), gap: 0.5, up: 1.75, leaps: 4.6 },
      { seconds: 0.12, his: pose(10, -14, [142, 146, 180], [30, -50, 20], [60, 70], [-60, -60]), theirs: pose(-262, -240, [-190, -200, -120], [-180, -190, -110], [-120, -100], [-110, -90]), gap: 0.4, up: 1.55 },
      { seconds: 0.17, his: pose(-8, -20, [66, 60, 140], [30, -50, 20], [-20, 20], [-60, -40]), theirs: pose(-268, -250, [-200, -200, -120], [-190, -190, -110], [-120, -100], [-110, -90]), gap: 0.4, up: 1.44 },
    ],
    end: { damage: 0, launch: [1.6, -7], spin: 0, knockdown: true }, sounds: 'heavyKick',
    after: [{ seconds: 0.4, his: pose(-6, -14, [40, -10, 80], [20, -30, 70], [-20, 20], [50, 90]), theirs: DYING, gap: 0.8 }],
  },
  // like a carpet that needs it
  {
    name: 'Spring cleaning',
    beats: [
      GRABBED, SWUNG, BEATEN, { ...SWUNG, does: 'slam' }, BEATEN, { ...SWUNG, does: 'slam' }, BEATEN, { ...BEATEN, seconds: 0.08, does: 'slam' },
    ],
    end: { damage: 0, launch: [0.6, 1.6], spin: 0, knockdown: true },
    after: [{ seconds: 0.35, his: pose(-20, -14, [40, -16, 88], [-24, -40, 70], [20, 40], [-10, 30]), theirs: DYING, gap: 1.2 }],
  },
  // down on his back, a foot in his stomach, and on he goes
  {
    name: 'Single to the floor',
    beats: [
      GRABBED,
      { seconds: 0.2, his: pose(40, 20, [112, 20, 70], [70, -30, 70], [104, 112], [96, 104]), theirs: pose(-50, -30, [-10, -40, 20], [-24, -60, 10], [60, 80], [50, 70]), gap: 0.62, sits: 0.42, up: 0.86, hands: 'collar' },
      { seconds: 0.2, his: pose(84, 60, [172, 160, 230], [110, 10, 80], [150, 160], [140, 150]), theirs: pose(-84, -64, [-60, -90, -30], [-76, -110, -40], [30, 50], [20, 40]), gap: 0.12, moves: -0.5, sits: 0.16, up: 1.1, lifts: true },
      { seconds: 0.16, his: pose(90, 66, [214, 206, 270], [116, 20, 86], [160, 170], [150, 160]), theirs: pose(-126, -110, [-100, -130, -70], [-116, -150, -80], [-10, 10], [-20, 0]), gap: -0.5, moves: -0.62, sits: 0.16, up: 1.42, lifts: true },
    ],
    end: { damage: 0, launch: [-6, 2.6], spin: -5, knockdown: true }, sounds: 'heavyKick',
    after: [
      { seconds: 0.2, his: ON_HIS_BACK, theirs: DYING, gap: -0.6, sits: 0.14 },
      { seconds: 0.22, his: pose(20, -10, [118, -10, 86], [96, -40, 80], [70, 90], [60, 80]), theirs: DYING, gap: -0.6, sits: 0.2 },
      { seconds: 0.24, his: pose(-34, -20, [100, -34, 88], [60, -70, 60], [20, 60], [-10, 40]), theirs: DYING, gap: -0.6, sits: 0.4 },
    ],
  },
  // round his neck like a scarf, back on his feet, and off with a boot
  {
    name: 'Round trip',
    beats: [
      GRABBED, { ...HOISTED, gap: 0.24, up: 1.52 },
      { seconds: 0.18, his: pose(2, 4, [22, -12, 88], [-16, -22, 82], [140, 170], [100, 150]), theirs: pose(-160, -150, [-120, -150, -90], [-150, -180, -110], [-100, -80], [-110, -90]), gap: 0.46, up: 1.5 },
      { seconds: 0.16, his: pose(-4, -6, [24, -12, 88], [-18, -26, 80], [96, 110], [70, 120]), theirs: pose(-262, -250, [-200, -240, -170], [-230, -260, -190], [-200, -180], [-220, -200]), gap: 0.74, up: 1.3 },
      { seconds: 0.16, his: pose(14, -8, [122, 24, 80], [-6, -12, 86], [-30, 40], [60, 120]), theirs: pose(-346, -356, [-330, -368, -280], [-352, -386, -290], [-320, -290], [-340, -310]), gap: 0.86, up: 0.96, lifts: true },
      { seconds: 0.12, his: pose(30, 4, [108, 106, 158], [-12, -20, 84], [-50, -10], [60, 100]), theirs: pose(-352, -372, [-326, -366, -280], [-346, -386, -290], [-320, -290], [-340, -310]), gap: 0.74, up: 0.9, lifts: true },
    ],
    end: { damage: 0, launch: [8.8, 3.2], spin: 4, knockdown: true }, sounds: 'heavyKick',
    after: [{ seconds: 0.24, his: pose(30, 4, [100, 98, 152], [-12, -20, 84], [-50, -10], [60, 100]), theirs: DYING, gap: 0.86 }],
  },
  // two taps with one knuckle, and he turns his attention elsewhere
  {
    name: 'Already over',
    beats: [
      { seconds: 0.22, his: pose(-12, -10, [30, -12, 88], [-24, -30, 76], [84, 92], [-20, 110]), theirs: WARY, gap: 0.72, fist: true },
      { seconds: 0.12, his: pose(-12, -10, [30, -12, 88], [-24, -30, 76], [-20, 120], [84, 92]), theirs: FLINCHING, gap: 0.72, does: 'punch' },
      { seconds: 0.16, his: pose(2, -12, [18, -4, 88], [-14, -20, 84], [70, 100], [-20, 40]), theirs: FLINCHING, gap: 0.8, does: 'punch' },
      { seconds: 0.7, his: pose(4, 26, [20, -4, 88], [-14, -18, 86], [-24, -4], [-30, -8]), theirs: DYING_UPRIGHT, gap: 0.95 },
    ],
    end: DROPS,
  },
  // upside down, and sits down with him
  {
    name: 'Basement tour',
    beats: [
      GRABBED, HOISTED, { seconds: 0.3, his: pose(4, -6, [34, -24, 88], [-26, -38, 76], [60, 96], [52, 90]), theirs: HEAD_FIRST, gap: 0.34, up: 1.35 },
      { seconds: 0.14, his: SAT_DOWN, theirs: HEAD_FIRST, gap: 0.34, sits: 0.42, up: 0.92 },
      { seconds: 0.3, his: SAT_DOWN, theirs: pose(-176, -208, [-150, -180, -110], [-196, -220, -140], [-130, -90], [-230, -216]), gap: 0.36, sits: 0.42, up: 0.88, does: 'slam' },
    ],
    end: DROPS,
  },
];

// down on his knees first, and then once in the head
// a gun in close, tucked in at his ribs, and straight out
const CLOSE_IN = pose(-8, -14, [30, -10, 88], [-26, -32, 74], [-10, 84], [70, 96]);
const HELD_OUT = pose(2, -12, [26, -6, 88], [-24, -28, 78], [78, 82], [-14, 136]);
const LOOKING_AWAY = { ...HELD_OUT, head: 24 };
const BENT_OVER = pose(-44, -30, [70, -24, 88], [-26, -64, 50], [46, 54], [38, 46]);
export const PISTOL_KILLS: Duel[] = [{
  name: 'Execution',
  beats: [
    { seconds: 0.26, his: pose(0, -14, [22, -8, 88], [-20, -26, 80], [40, 80], [-14, 136]), theirs: ON_HIS_KNEES, gap: 0.95 },
    { seconds: 0.6, his: pose(4, -22, [22, -6, 88], [-20, -24, 82], [70, 74], [-14, 136]), theirs: { ...ON_HIS_KNEES, head: 8 }, gap: 1.3, points: 'head' },
  ],
  end: 'shoot',
  after: [{ seconds: 0.4, his: pose(4, -22, [22, -6, 88], [-20, -24, 82], [76, 80], [-14, 136]), theirs: ON_HIS_KNEES, gap: 1.3 }],
}, {
  // by the collar, one in the ribs, and one more once he looks up
  name: 'Paid in full',
  beats: [
    { seconds: 0.2, his: CLOSE_IN, theirs: FLINCHING, gap: 0.8, points: 'chest' }, { seconds: 0.16, his: CLOSE_IN, theirs: RUN_THROUGH, gap: 0.82, points: 'chest', does: 'fire' },
    { seconds: 0.2, his: CLOSE_IN, theirs: TUGGED, gap: 0.86, points: 'chest', does: 'fire' }, { seconds: 0.4, his: HELD_OUT, theirs: ARCHED, gap: 1.1, points: 'head' },
  ],
  end: 'shoot', after: [{ seconds: 0.34, his: HELD_OUT, theirs: DYING, gap: 1.1 }],
}, {
  // up under his chin, until he is on his toes
  name: 'Chin up',
  beats: [
    { seconds: 0.18, his: CLOSE_IN, theirs: FLINCHING, gap: 0.62, barrel: { back: 0.16, up: -0.56, at: 'chin' } },
    { seconds: 0.34, his: { ...CLOSE_IN, torso: -4 }, theirs: LIFTED, gap: 0.56, barrel: { back: 0.1, up: -0.44, at: 'chin' } },
  ],
  end: 'shoot', after: [{ seconds: 0.32, his: { ...CLOSE_IN, torso: 4 }, theirs: DYING, gap: 0.7 }],
}, {
  // the knee, and the rest without looking
  name: 'Mind the step',
  beats: [
    { seconds: 0.24, his: HELD_OUT, theirs: FLINCHING, gap: 1.05, points: 'leg' }, { seconds: 0.34, his: HELD_OUT, theirs: ON_HIS_KNEES, gap: 1.1, does: 'fire' },
    { seconds: 0.5, his: LOOKING_AWAY, theirs: { ...ON_HIS_KNEES, head: 10 }, gap: 1.2, points: 'head' },
  ],
  end: 'shoot', after: [{ seconds: 0.4, his: LOOKING_AWAY, theirs: ON_HIS_KNEES, gap: 1.2 }],
}, {
  // steel across the jaw, a boot for some room, and the shot while he staggers
  name: 'Room to breathe',
  beats: [
    { seconds: 0.18, his: pose(-6, -12, [26, -12, 88], [-24, -26, 78], [120, 190], [-14, 136]), theirs: WARY, gap: 0.8 },
    { seconds: 0.12, his: pose(-18, -10, [42, -8, 88], [-34, -34, 62], [92, 84], [-14, 136]), theirs: ARCHED, gap: 0.7, does: 'whip' },
    { seconds: 0.2, his: pose(8, -8, [110, 14, 84], [2, -10, 86], [20, 90], [-14, 136]), theirs: RUN_THROUGH, gap: 0.76, foot: true },
    { seconds: 0.12, his: pose(20, -14, [84, 78, 150], [-6, -14, 84], [20, 90], [-14, 136]), theirs: DYING, gap: 0.94, foot: true, does: 'boot' },
    { seconds: 0.36, his: HELD_OUT, theirs: ARCHED, gap: 1.3, points: 'head' },
  ],
  end: 'shoot', after: [{ seconds: 0.3, his: HELD_OUT, theirs: DYING, gap: 1.3 }],
}, {
  // over his hip, and what is left of the argument on the floor
  name: 'House policy',
  beats: [
    { ...GRABBED },
    { seconds: 0.2, his: pose(-6, -10, [52, -26, 88], [-30, -44, 66], [70, 100], [60, 92]), theirs: pose(20, 30, [60, 20, 80], [50, 0, 70], [60, 90], [40, 70]), gap: 0.66, up: 0.8, hands: 'collar' },
    { seconds: 0.16, his: BENT_OVER, theirs: FACE_UP, gap: 0.84, up: 0.18 }, { seconds: 0.12, his: BENT_OVER, theirs: FACE_UP_LIMP, gap: 0.86, up: 0.16, does: 'slam' },
    { seconds: 0.45, his: pose(-10, -24, [88, -8, 88], [-4, -92, -60], [70, 74], [-14, 136]), theirs: FACE_UP_LIMP, gap: 0.9, up: 0.16, points: 'head' },
  ],
  end: 'shoot',
}];
// shoved off with the sole of his foot, and both barrels
const AT_THE_HIP = pose(-8, -10, [36, -8, 88], [-30, -32, 70], [-10, 76], [40, 90]);
const BUTT_RAISED = pose(6, -8, [24, -10, 88], [-24, -30, 76], [60, 150], [70, 130]);
const BUTT_IN = pose(-20, -12, [46, -8, 88], [-34, -40, 58], [84, 110], [80, 100]);
export const LONG_GUN_KILLS: Duel[] = [{
  name: 'Parting shot',
  beats: [
    { seconds: 0.2, his: pose(8, -8, [110, 14, 84], [2, -10, 86], [-20, 80], [30, 90]), theirs: RUN_THROUGH, gap: 0.82, foot: true },
    { seconds: 0.12, his: pose(22, -14, [84, 78, 150], [-6, -14, 84], [-20, 80], [30, 90]), theirs: DYING, gap: 1, foot: true, does: 'boot' },
    { seconds: 0.32, his: pose(-4, -8, [26, -8, 88], [-22, -28, 78], [-10, 76], [40, 90]), theirs: ARCHED, gap: 1.3, points: 'chest' },
  ],
  end: 'shoot',
}, {
  // the butt in his face, and the barrel where he is still looking for it
  name: 'Special offer',
  beats: [
    { seconds: 0.18, his: BUTT_RAISED, theirs: WARY, gap: 0.82 }, { seconds: 0.1, his: BUTT_IN, theirs: ARCHED, gap: 0.76 }, { seconds: 0.14, his: BUTT_IN, theirs: ARCHED, gap: 0.78, does: 'whip' },
    { seconds: 0.4, his: AT_THE_HIP, theirs: DYING_UPRIGHT, gap: 1.26, points: 'chest' },
  ],
  end: 'shoot', after: [{ seconds: 0.4, his: AT_THE_HIP, theirs: DYING, gap: 1.3 }],
}];
// from the hip, with all of him behind it
const RAMMING = pose(-24, -14, [58, -8, 88], [-42, -52, 46], [-10, 84], [50, 90]);
export const SHOTGUN_KILLS: Duel[] = [...LONG_GUN_KILLS, {
  // the barrel goes in as far as it can, and off it goes
  name: 'Gut feeling',
  beats: [
    { seconds: 0.2, his: { ...AT_THE_HIP, torso: 8 }, theirs: WARY, gap: 1.24, barrel: { back: 0.86, up: 0, at: 'belly' } },
    { seconds: 0.11, his: RAMMING, theirs: WARY, gap: 1, barrel: { back: 0.62, up: 0, at: 'belly' } },
    { seconds: 0.13, his: RAMMING, theirs: { ...RUN_THROUGH, torso: -34 }, gap: 0.96, barrel: { back: 0.6, up: 0, at: 'belly' }, does: 'whip' },
  ],
  end: 'shoot', after: [{ seconds: 0.4, his: AT_THE_HIP, theirs: DYING, gap: 1.2 }],
}, {
  // on his knees, and nothing left to look up with
  name: 'Hat trick', obliterates: true,
  beats: [
    { seconds: 0.3, his: AT_THE_HIP, theirs: FLINCHING, gap: 1.2, points: 'leg' }, { seconds: 0.4, his: AT_THE_HIP, theirs: ON_HIS_KNEES, gap: 1.24, does: 'fire' },
    { seconds: 0.2, his: AT_THE_HIP, theirs: ON_HIS_KNEES, gap: 1.26, does: 'rack' }, { seconds: 0.4, his: AT_THE_HIP, theirs: { ...ON_HIS_KNEES, head: 12 }, gap: 1.26, points: 'head' },
  ],
  end: 'shoot', after: [{ seconds: 0.45, his: AT_THE_HIP, theirs: ON_HIS_KNEES, gap: 1.28 }],
}];
export const RIFLE_KILLS: Duel[] = [...LONG_GUN_KILLS, {
  // walked backwards by it, one round for every step
  name: 'Walking papers',
  beats: [
    { seconds: 0.3, his: AT_THE_HIP, theirs: FLINCHING, gap: 1.2, points: 'chest' },
    ...[RUN_THROUGH, ARCHED, TUGGED, ARCHED].map((theirs): Beat => ({ seconds: 0.12, his: AT_THE_HIP, theirs, gap: 1.24, moves: 0.12, does: 'fire' })),
    { seconds: 0.34, his: AT_THE_HIP, theirs: DYING_UPRIGHT, gap: 1.3, points: 'head' },
  ],
  end: 'shoot', after: [{ seconds: 0.4, his: AT_THE_HIP, theirs: DYING, gap: 1.3 }],
}];

// how he can finish somebody off with what he has in his hand
export const killsWith = (weapon: ItemKind | null): Duel[] =>
  weapon === null ? FIST_KILLS : weapon === 'sword' ? SWORD_KILLS : weapon === 'gun' ? PISTOL_KILLS : weapon === 'shotgun' ? SHOTGUN_KILLS : RIFLE_KILLS;

// how much room over the floor it takes to swing somebody about
const OVERHEAD = 0.75;
export const headroomFor = ({ beats }: Duel): number => Math.max(0, ...beats.map(({ up = 0 }) => up && up + OVERHEAD));
export const roundsFor = ({ beats, end }: Duel): number => beats.filter(({ does }) => does === 'fire').length + Number(end === 'shoot');
