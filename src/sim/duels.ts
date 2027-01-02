import type { AttackKind, Blow, Spot } from './attacks.ts';
import type { Gore } from './events.ts';
import { BACK_ROLL, type GetUp } from './getUps.ts';
import type { ItemKind } from './items.ts';
import type { Limb } from './skeleton.ts';
import { swapSides, pose, turned, type Pose } from './poses.ts';

// what happens as a beat begins
export type Deed = 'through' | 'out' | 'punch' | 'crack' | 'knee' | 'boot' | 'slash' | 'slam' | 'fire' | 'rack' | 'whip' | 'crackle' | 'bonk';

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
  hands?: 'head' | 'collar' | 'wrist' | 'wrists' | 'ankle';
  // the gun, or whatever is in his hand, goes here
  points?: Spot;
  // stands on the far leg, with the other foot against his belly, or on somebody lying there, this far short of the wound
  foot?: true | number;
  // stands on the far leg
  lifts?: true;
  // this fist goes for his chest, however near he stands
  jabs?: 'near' | 'far';
  // the fist goes to his chest
  fist?: true;
  // the blade goes through him here
  cuts?: 'neck' | 'waist';
  // the blade upright above the wound, its point this far off the floor
  tip?: number;
  // the gun is held this far short of what it points at and this high above it, or above the floor for somebody lying there, metres
  barrel?: { back: number; up: number; at?: 'chin' | 'belly' };
  // his shoulders come round towards the viewer, as in a move
  crosses?: [from: number, to: number, back?: number];
  // the blade pointing this way, degrees as in the poses, with the fist this far from the wound along it
  spike?: { depth: number; angle: number };
  // where a bat points, degrees as in the poses
  club?: number;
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
  // his near fist or foot goes this far through the other man's chest, metres
  impales?: { with: 'arm' | 'leg'; past: number };
  // has the other man's heart in his hand
  heart?: true;
  // comes off as it begins
  rips?: Limb;
  // what came off, held by the far end or the middle of it, degrees as in the poses, by him or by the man it belonged to
  limb?: { angle: number; by?: 'him'; grip?: 'middle' };
  // how many times its size the other man's head is
  swells?: number;
  // the far hand is at his face, or a finger at his forehead
  touches?: 'face' | 'brow';
  // and the hose of what he holds is in that hand
  hose?: true;
  gore?: Gore;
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
  // in half without a blade, and each half its own way
  snaps?: true;
  severs?: (Limb | 'head')[];
  // goes through him or takes him apart, so all of him has to be there, and bodies are no obstacle
  gory?: true;
  // only for somebody with nothing in his hands
  unarmed?: true;
  // only does what the stab itself does, and he may live
  skewers?: boolean;
  // only the point of it goes in, which hurts less and reaches nobody behind him
  shallow?: true;
  // for somebody lying on the floor, where the blade goes in. theirs is up to the floor
  floored?: 'chest' | 'neck' | 'head';
  // what it costs him, or every thrust of it, or else everything
  damage?: number;
  // comes down on the blade sitting up, or else flat
  seated?: true;
  // the other hand is free
  oneHanded?: true;
  // only for somebody whose head is the far end of him
  over?: true;
  // goes on round when he has let go
  rolls?: GetUp;
  // what he does with himself once he has let go, for weight
  after?: Beat[];
}

const DEEP = 0.15;
const OUT = 0.95;
export const DROPS: Blow = { damage: 0, launch: [0.5, 0], spin: 1.6, knockdown: true };
const STAYS_DOWN: Blow = { damage: 0, launch: [0, 0], spin: 0, knockdown: true };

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
  // hay over the shoulder
  {
    name: 'Pitchfork',
    beats: [
      INTO, { ...STUCK, seconds: 0.2 },
      { seconds: 0.26, his: pose(4, 8, [34, -14, 88], [-26, -38, 70], [110, 140], [100, 134]), theirs: { ...FACE_DOWN, torso: -60, head: -50 }, gap: 0.62, up: 1.6, spike: { depth: 0.4, angle: 130 } },
      { seconds: 0.4, his: HELD_UP, theirs: FACE_DOWN_LIMP, gap: 0.3, up: 2.14, spike: { depth: 0.3, angle: 178 } },
      { seconds: 0.16, his: pose(20, 30, [34, -20, 88], [-24, -46, 70], [196, 206], [186, 200]), theirs: turned(FACE_DOWN_LIMP, -50), gap: -0.6, up: 2.2, spike: { depth: OUT, angle: 215 }, does: 'out' },
    ],
    end: { damage: 0, launch: [-5, 2], spin: -4, knockdown: true },
  },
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
const ASTRIDE = pose(4, 10, [16, 2, 88], [-16, -20, 86], [30, 80], [-30, -12]);
const PINNING = pose(-4, -22, [74, -14, 88], [-10, -20, 84], [-10, 70], [40, 90]);
// well short of where the barrel points
const PINNED: Omit<Beat, 'seconds' | 'his'> = { theirs: LYING, gap: 0.92, foot: 0.64, barrel: { back: 0.66, up: 0.98 } };
// upright on one knee, with the other foot close to him
const KNELT_BY = pose(-8, -20, [84, -14, 88], [-4, -92, -60], [-10, 80], [40, 90]);
export const SHOTGUN_COUPS: Duel[] = [{
  name: 'Not worth a look', floored: 'head', oneHanded: true, obliterates: true, end: 'shoot',
  beats: [
    { seconds: 0.4, his: { ...ASTRIDE, head: -20 }, theirs: LYING, gap: 0.86, barrel: { back: 0.4, up: 1.02 } },
    { seconds: 0.5, his: { ...ASTRIDE, head: 24 }, theirs: LYING, gap: 0.86, barrel: { back: 0.38, up: 0.98 } },
  ],
  after: [{ seconds: 0.45, his: { ...ASTRIDE, torso: 10, head: 22 }, theirs: LYING, gap: 0.86, barrel: { back: 0.46, up: 1.14 } }],
}, {
  // held down with a boot
  name: 'Underfoot', floored: 'head', over: true, end: 'shoot',
  beats: [{ ...PINNED, seconds: 0.36, his: PINNING }, { ...PINNED, seconds: 0.34, his: { ...PINNING, torso: -10 } }],
  after: [{ ...PINNED, seconds: 0.34, his: { ...PINNING, torso: 6 }, barrel: { back: 0.72, up: 1.08 } }],
}, {
  // down on one knee to have a word with him first
  name: 'A quiet word', floored: 'head', obliterates: true, end: 'shoot',
  beats: [{ seconds: 0.36, his: ASTRIDE, theirs: LYING, gap: 1.04, barrel: { back: 0.6, up: 0.98 } }, { seconds: 0.3, his: KNELT_BY, theirs: LYING, gap: 1.04, barrel: { back: 0.7, up: 0.74 } }, { seconds: 0.4, his: { ...KNELT_BY, torso: -14, head: -26 }, theirs: LYING, gap: 1.04, barrel: { back: 0.66, up: 0.7 } }],
  after: [{ seconds: 0.35, his: { ...KNELT_BY, torso: 2 }, theirs: LYING, gap: 1.04, barrel: { back: 0.76, up: 0.84 } }],
}];

const JAB = pose(-10, -10, [26, -14, 88], [-22, -28, 78], [92, 90], [20, 130]);
const CROSS = pose(-16, -12, [28, -14, 88], [-24, -30, 76], [18, 134], [92, 90]);
// everything he has, from the back foot
const HAYMAKER = pose(-30, -14, [54, -6, 88], [-40, -46, 54], [92, 90], [-70, 10]);
const PUMMELLED = [pose(14, 26, [20, -8, 88], [-12, -26, 80], [26, 50], [-20, 10]), pose(-6, 10, [20, -10, 88], [-10, -26, 80], [40, 60], [-6, 30])] as const;
// one is in as the next sets off
const LANDED = { does: 'punch' } as const;
const barrage = Array.from({ length: 9 }, (_, i): Beat => ({ seconds: i === 0 ? 0.4 : 0.09, his: i % 2 === 0 ? JAB : CROSS, theirs: PUMMELLED[i % 2]!, gap: 0.7, jabs: i % 2 === 0 ? 'near' : 'far', ...(i === 0 ? { fist: true } : LANDED) }));

// the end of a heavy blow, now and then
const SLASHED = [pose(-14, -10, [48, -8, 88], [-34, -40, 60], [96, 84], [-30, 40]), pose(-6, -10, [44, -10, 88], [-30, -36, 66], [60, 70], [-10, 60])] as const;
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
},
// four cuts nobody saw, and one finger to prove it
{
  name: 'Some assembly required', gory: true, oneHanded: true,
  beats: [
    { seconds: 0.24, his: pose(-6, -10, [40, -20, 88], [-26, -40, 70], [-30, 30], [40, 120]), theirs: WARY, gap: 1.1 },
    { seconds: 0.11, his: SLASHED[0], theirs: DYING_UPRIGHT, gap: 1.02, does: 'slash' }, { seconds: 0.11, his: SLASHED[1], theirs: DYING_UPRIGHT, gap: 1, does: 'slash' },
    { seconds: 0.11, his: SLASHED[0], theirs: DYING_UPRIGHT, gap: 1, does: 'slash' }, { seconds: 0.13, his: SLASHED[1], theirs: DYING_UPRIGHT, gap: 1, does: 'slash' },
    { seconds: 0.4, his: pose(4, 24, [20, -4, 88], [-16, -20, 84], [-8, 16], [10, 40]), theirs: pose(2, -36, [14, -6, 88], [-10, -18, 84], [20, 80], [6, 66]), gap: 0.95 },
    { seconds: 0.45, his: pose(4, 26, [20, -4, 88], [-16, -20, 84], [-8, 16], [10, 40]), theirs: pose(4, 14, [14, -6, 88], [-10, -18, 84], [50, 130], [-50, -130]), gap: 0.95 },
    { seconds: 0.24, his: pose(-4, 10, [28, -10, 88], [-20, -28, 78], [-10, 16], [70, 100]), theirs: pose(4, 8, [14, -6, 88], [-10, -18, 84], [16, 30], [-10, 10]), gap: 0.72, touches: 'brow' },
  ],
  end: { damage: 0, launch: [-0.3, 0.8], spin: 1.2, knockdown: true }, halves: true, severs: ['head', 'nearUpperArm', 'farUpperArm'],
  after: [{ seconds: 0.5, his: pose(2, 6, [24, -8, 88], [-18, -24, 80], [-10, 16], [60, 110]), theirs: DYING, gap: 0.9, gore: 'flick' }],
}];

const PULLED_DOWN = { his: pose(-12, -24, [-14, -60, 40], [2, -12, 86], [60, 70], [54, 64]), theirs: pose(-66, -84, [30, -24, 88], [4, -36, 80], [30, 40], [20, 30]), gap: 1.06, hands: 'head', lifts: true } as const;
const KNEED = { his: pose(6, -14, [104, -30, 50], [0, -10, 86], [70, 60], [64, 54]), theirs: pose(-60, -50, [26, -20, 88], [0, -34, 80], [30, 30], [20, 20]), gap: 1, lifts: true } as const;

// by the collar, and over
const GRABBED: Beat = { seconds: 0.16, his: pose(-14, -10, [40, -20, 88], [-22, -36, 76], [84, 96], [76, 90]), theirs: pose(-14, -10, [18, -12, 88], [-10, -24, 80], [40, 100], [30, 90]), gap: 0.72, hands: 'collar' };
const HOISTED: Beat = { seconds: 0.2, his: pose(-4, 4, [44, -40, 88], [-8, -50, 80], [140, 150], [130, 144]), theirs: pose(-90, -80, [-60, -80, -10], [-70, -100, -20], [-10, 20], [0, 30]), gap: 0.62, up: 1.5 };
const TURNED_OVER: Beat = { seconds: 0.18, his: pose(2, 8, [24, -10, 88], [-16, -20, 82], [170, 176], [160, 170]), theirs: pose(-176, -170, [-150, -170, -100], [-190, -210, -130], [-120, -100], [-130, -110]), gap: 0.4, up: 2.15 };

// at the end of one arm. The wave starts at his wrist: chest first, then the hips, and the legs crack like a whip
const WAFTED: Beat[] = [
  { seconds: 0.15, his: pose(-16, -10, [24, -12, 88], [-18, -32, 76], [92, 100], [40, 70]), theirs: { ...pose(-46, -20, [-94, -96, -50], [-88, -98, -40], [122, 128], [40, 60]), fold: -46 }, gap: 1.36, up: 0.42, hands: 'wrist' },
  { seconds: 0.18, his: pose(6, 2, [24, -12, 88], [-18, -32, 76], [112, 120], [60, 90]), theirs: { ...pose(-88, -60, [-10, -44, 30], [-24, -64, 10], [104, 98], [20, 40]), fold: 62 }, gap: 1.4, up: 1.34, hands: 'wrist' },
  { seconds: 0.14, his: pose(-10, -6, [24, -12, 88], [-18, -32, 76], [84, 88], [40, 60]), theirs: { ...pose(-108, -124, [-150, -172, -120], [-136, -164, -110], [112, 112], [-20, 10]), fold: -48 }, gap: 1.5, up: 1.1, hands: 'wrist', does: 'crackle' },
];
const BEATEN: Beat = { seconds: 0.16, his: { ...pose(-46, -26, [24, -12, 88], [-18, -32, 76], [40, 46], [20, 40]), fold: 38 }, theirs: pose(-92, -84, [-88, -92, -40], [-94, -100, -50], [132, 140], [80, 86]), gap: 1.5, up: 0.14, hands: 'wrist' };
const FLAT: Beat = { ...BEATEN, seconds: 0.06, does: 'slam' };
const ON_HIS_BACK = pose(84, 60, [128, 40, 90], [112, 20, 80], [120, 150], [110, 140]);

const [HEAD_FIRST, SAT_DOWN] = [pose(-178, -172, [-170, -186, -110], [-186, -204, -130], [-150, -130], [-160, -140]), pose(-14, -24, [92, -46, 80], [80, -60, 70], [50, 86], [44, 80])];

const SPIKED = pose(-10, -6, [22, -14, 88], [-14, -30, 80], [40, 84], [30, 70]);
// his arms held apart, and his knees gone
const SKEWERED = pose(-14, -14, [46, -34, 88], [6, -58, 72], [118, 122], [58, 52]);
const HUNG = pose(-22, -48, [24, -18, 88], [-6, -34, 80], [4, 14], [-4, 8]);
const ELBOW_BACK = pose(4, -10, [30, -10, 88], [-28, -34, 74], [-70, 60], [70, 100]);
const FIST_THROUGH = pose(-20, -10, [48, -8, 88], [-38, -44, 56], [88, 90], [-60, 20]);
const KNEE_UP = pose(12, -8, [126, -8, 70], [-2, -12, 86], [74, 84], [66, 76]);
const FOOT_THROUGH = pose(26, -8, [112, 106, 190], [-6, -14, 84], [70, 80], [62, 72]);
const TWO_HANDED = pose(16, -6, [34, -8, 88], [-26, -30, 74], [84, 94], [76, 88]);
const ARM_BACK = pose(12, -6, [28, -8, 88], [-26, -32, 74], [-50, -20], [60, 110]);
const ARM_ROUND = pose(-20, -10, [50, -8, 88], [-38, -44, 56], [84, 88], [-50, 0]);
const ARM_HIGH = pose(8, -4, [30, -10, 88], [-26, -34, 74], [140, 170], [50, 100]);
const HOPPING = [pose(6, 10, [0, 0, 0], [10, -30, 70], [110, 140], [-90, -60]), pose(-6, -6, [0, 0, 0], [-4, -12, 86], [70, 100], [-120, -100])] as const;
const DUSTING = [pose(2, -14, [18, -4, 88], [-14, -20, 84], [40, 100], [56, 84]), pose(2, -14, [18, -4, 88], [-14, -20, 84], [56, 84], [40, 100])] as const;

// what no doctor can do anything about
const OVER_THE_TOP: Duel[] = [
  // by both wrists, and the foot all the way through
  {
    name: 'Foot in the door', gory: true, unarmed: true,
    beats: [
      { seconds: 0.22, his: pose(-12, -8, [34, -14, 88], [-24, -36, 74], [76, 84], [70, 78]), theirs: pose(-6, -4, [18, -8, 88], [-12, -24, 82], [70, 84], [62, 76]), gap: 0.95, hands: 'wrists' },
      { seconds: 0.24, his: KNEE_UP, theirs: pose(-14, 6, [22, -10, 88], [-12, -28, 80], [84, 90], [76, 84]), gap: 0.8, hands: 'wrists', lifts: true },
      { seconds: 0.1, his: FOOT_THROUGH, theirs: { ...SKEWERED, head: 20 }, gap: 0.68, hands: 'wrists', lifts: true, impales: { with: 'leg', past: 0.2 } },
      { seconds: 0.5, his: FOOT_THROUGH, theirs: SKEWERED, gap: 0.62, hands: 'wrists', lifts: true, impales: { with: 'leg', past: 0.2 }, gore: 'pierce' },
      { seconds: 0.36, his: { ...FOOT_THROUGH, head: 8 }, theirs: HUNG, gap: 0.62, lifts: true, impales: { with: 'leg', past: 0.2 } },
      { seconds: 0.2, his: KNEE_UP, theirs: HUNG, gap: 0.86, lifts: true, gore: 'withdraw' },
    ],
    end: DROPS, after: [{ seconds: 0.3, his: pose(0, -14, [30, -8, 88], [-18, -26, 80], [20, 50], [-10, 30]), theirs: DYING, gap: 0.9 }],
  },
  // still beating
  {
    name: 'Change of heart', gory: true,
    beats: [
      { seconds: 0.24, his: ELBOW_BACK, theirs: WARY, gap: 0.8 },
      { seconds: 0.1, his: FIST_THROUGH, theirs: WARY, gap: 0.66, impales: { with: 'arm', past: 0.24 } },
      { seconds: 0.3, his: FIST_THROUGH, theirs: SPIKED, gap: 0.64, impales: { with: 'arm', past: 0.25 }, heart: true, gore: 'pierce' },
      { seconds: 0.55, his: { ...FIST_THROUGH, head: 4 }, theirs: { ...SPIKED, torso: -2, head: -34 }, gap: 0.64, impales: { with: 'arm', past: 0.25 }, heart: true, gore: 'heartbeat' },
      { seconds: 0.55, his: { ...FIST_THROUGH, head: 4 }, theirs: { ...SPIKED, torso: -4, head: 16 }, gap: 0.64, impales: { with: 'arm', past: 0.25 }, heart: true, gore: 'heartbeat' },
      { seconds: 0.26, his: FIST_THROUGH, theirs: HUNG, gap: 0.64, impales: { with: 'arm', past: 0.25 }, gore: 'crush' },
      { seconds: 0.2, his: ELBOW_BACK, theirs: HUNG, gap: 0.84, gore: 'withdraw' },
    ],
    end: DROPS, after: [{ seconds: 0.35, his: pose(2, -24, [24, -8, 88], [-20, -26, 80], [40, 96], [-10, 20]), theirs: DYING, gap: 0.9 }],
  },
  // and he gets it back twice
  {
    name: 'Lend me a hand', gory: true,
    beats: [
      { seconds: 0.2, his: pose(-10, -8, [32, -12, 88], [-24, -34, 76], [80, 90], [74, 84]), theirs: pose(-8, -6, [18, -8, 88], [-12, -24, 82], [80, 90], [20, 90]), gap: 0.95, hands: 'wrist' },
      { seconds: 0.34, his: pose(16, -6, [100, 40, 120], [2, -12, 86], [84, 94], [76, 88]), theirs: pose(-20, 10, [26, -10, 88], [-14, -32, 78], [92, 94], [-40, 20]), gap: 0.84, hands: 'wrist', foot: true },
      { seconds: 0.3, his: TWO_HANDED, theirs: pose(30, 34, [30, -8, 88], [-20, -36, 72], [0, 0], [-60, 0]), gap: 1.42, rips: 'nearUpperArm', limb: { angle: 100 } },
      { seconds: 0.36, his: ARM_BACK, theirs: pose(-4, -34, [16, -8, 88], [-12, -22, 82], [0, 0], [50, 110]), gap: 1.14, limb: { angle: -80 } },
      { seconds: 0.13, his: ARM_ROUND, theirs: pose(0, 10, [16, -8, 88], [-12, -22, 82], [0, 0], [50, 130]), gap: 1.04, limb: { angle: 104 } },
      { seconds: 0.16, his: { ...ARM_ROUND, torso: -26 }, theirs: pose(18, 40, [24, -8, 88], [-20, -34, 74], [0, 0], [-20, 20]), gap: 1.04, limb: { angle: 120 }, gore: 'slap' },
      { seconds: 0.26, his: ARM_HIGH, theirs: pose(-10, -20, [20, -12, 88], [-10, -26, 80], [0, 0], [10, 30]), gap: 1.06, limb: { angle: 210 } },
      { seconds: 0.13, his: ARM_ROUND, theirs: pose(-10, -14, [20, -12, 88], [-10, -26, 80], [0, 0], [10, 30]), gap: 1.02, limb: { angle: 108 } },
    ],
    end: { damage: 0, launch: [4.4, 2.6], spin: 5, knockdown: true }, sounds: 'heavyPunch',
    after: [{ seconds: 0.26, his: { ...ARM_ROUND, torso: -26 }, theirs: DYING, gap: 1, limb: { angle: 80 }, gore: 'slap' }, { seconds: 0.45, his: pose(2, -20, [24, -8, 88], [-18, -26, 80], [40, 90], [-20, 0]), theirs: DYING, gap: 1, limb: { angle: 150 } }],
  },
  // takes it, thinks better of it, and hands it back
  {
    name: 'Last leg', gory: true,
    beats: [
      { seconds: 0.24, his: pose(-12, -8, [34, -14, 88], [-24, -36, 74], [60, 80], [54, 74]), theirs: pose(12, 0, [86, 74, 150], [-4, -14, 86], [120, 150], [-90, -60]), gap: 1.2, hands: 'ankle' },
      { seconds: 0.26, his: pose(16, -4, [30, -6, 88], [-24, -26, 78], [70, 92], [62, 86]), theirs: pose(20, -6, [94, 90, 166], [2, -8, 86], [90, 120], [-120, -90]), gap: 1.26, hands: 'ankle' },
      { seconds: 0.26, his: pose(14, -8, [36, -8, 88], [-28, -30, 72], [70, 100], [60, 96]), theirs: HOPPING[0], gap: 1.5, rips: 'nearThigh', limb: { angle: 90 } },
      { seconds: 0.22, his: pose(2, -14, [22, -6, 88], [-18, -24, 82], [50, 100], [40, 90]), theirs: HOPPING[1], gap: 1.36, limb: { angle: 100 } },
      { seconds: 0.22, his: pose(2, -14, [22, -6, 88], [-18, -24, 82], [50, 100], [40, 90]), theirs: HOPPING[0], gap: 1.36, limb: { angle: 110 } },
      { seconds: 0.36, his: pose(-8, -8, [30, -10, 88], [-22, -30, 78], [66, 86], [-20, 0]), theirs: pose(0, -10, [0, 0, 0], [4, -14, 86], [70, 90], [60, 84]), gap: 1.36, limb: { angle: 94 } },
      { seconds: 0.4, his: pose(0, 4, [22, -6, 88], [-16, -22, 82], [30, 60], [-20, 0]), theirs: pose(2, -36, [0, 0, 0], [2, -12, 86], [26, 110], [14, 116]), gap: 1.4, limb: { angle: 130, by: 'him', grip: 'middle' } },
      { seconds: 0.36, his: pose(4, 10, [20, -4, 88], [-14, -18, 86], [50, 130], [-50, -130]), theirs: pose(6, 10, [0, 0, 0], [4, -8, 86], [16, 118], [6, 126]), gap: 1.4, limb: { angle: 166, by: 'him', grip: 'middle' } },
    ],
    end: { damage: 0, launch: [0.6, 0], spin: 1.4, knockdown: true },
    after: [{ seconds: 0.5, his: pose(4, 14, [20, -4, 88], [-14, -18, 86], [50, 130], [-50, -130]), theirs: DYING, gap: 1.36 }],
  },
  // over his knee
  {
    name: 'Firewood', gory: true,
    beats: [
      GRABBED, HOISTED,
      { seconds: 0.34, his: pose(4, 10, [26, -10, 88], [-20, -26, 80], [170, 178], [164, 172]), theirs: FACE_UP, gap: 0.1, up: 2.1 },
      { seconds: 0.15, his: pose(-10, -14, [96, -4, 84], [-4, -18, 84], [70, 90], [60, 80]), theirs: { ...FACE_UP_LIMP, fold: -40 }, gap: 0.3, up: 0.8, lifts: true },
      { seconds: 0.45, his: pose(-14, -18, [96, -4, 84], [-4, -20, 84], [60, 80], [50, 70]), theirs: { ...FACE_UP_LIMP, torso: 124, fold: -76 }, gap: 0.3, up: 0.72, lifts: true, gore: 'snap' },
      { seconds: 0.14, his: pose(-6, -10, [98, -4, 84], [-4, -18, 84], [100, 120], [-20, 10]), theirs: { ...FACE_UP_LIMP, torso: 124, fold: -76 }, gap: 0.3, up: 0.72, lifts: true },
    ],
    end: { damage: 0, launch: [2.4, 1.6], spin: -2, knockdown: true }, halves: true, snaps: true,
    after: [{ seconds: 0.24, his: DUSTING[0], theirs: DYING, gap: 0.5 }, { seconds: 0.16, his: DUSTING[1], theirs: DYING, gap: 0.5 }, { seconds: 0.16, his: DUSTING[0], theirs: DYING, gap: 0.5 }],
  },
];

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
  // off his knee, off his instep, and then into the back row
  {
    name: 'Keepie-uppie',
    beats: [
      GRABBED, HOISTED,
      { seconds: 0.2, his: pose(12, -14, [112, -10, 70], [-2, -12, 86], [40, 90], [-40, 20]), theirs: FACE_UP, gap: 0.25, up: 1.2, lifts: true },
      { seconds: 0.26, his: pose(4, 30, [60, -30, 60], [-2, -12, 86], [60, 100], [-60, -10]), theirs: FACE_UP_LIMP, gap: 0.3, up: 1.75, lifts: true, does: 'punch' },
      { seconds: 0.22, his: pose(16, -10, [84, 40, 130], [-4, -14, 86], [60, 110], [-60, -20]), theirs: FACE_UP, gap: 0.5, up: 0.98, lifts: true },
      { seconds: 0.26, his: pose(4, 20, [104, -20, 60], [0, -12, 88], [70, 110], [-60, -30]), theirs: FACE_UP_LIMP, gap: 0.6, up: 1.75, lifts: true, does: 'punch' },
      { seconds: 0.16, his: pose(24, -8, [98, 90, 146], [-10, -20, 84], [-50, -10], [60, 100]), theirs: FACE_UP, gap: 0.75, up: 0.95, lifts: true, foot: true },
    ],
    end: { damage: 0, launch: [9, 3.4], spin: 6, knockdown: true }, sounds: 'heavyKick',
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
      GRABBED, ...WAFTED.slice(1), BEATEN, FLAT, ...WAFTED, BEATEN, FLAT, ...WAFTED, BEATEN, FLAT,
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
  // a long look, and the sole of his foot into the pit
  {
    name: 'This is Sparta',
    beats: [
      { seconds: 0.5, his: pose(4, 22, [20, -4, 88], [-16, -20, 84], [-12, 20], [-10, 24]), theirs: WARY, gap: 1 },
      { seconds: 0.24, his: pose(8, -8, [112, 14, 84], [2, -10, 86], [-40, 30], [40, 100]), theirs: FLINCHING, gap: 0.78, foot: true },
      { seconds: 0.12, his: pose(22, -8, [88, 82, 160], [-14, -22, 82], [-54, -16], [30, 84]), theirs: RUN_THROUGH, gap: 0.94, foot: true, does: 'boot' },
    ],
    end: { damage: 0, launch: [11, 3.2], spin: 3, knockdown: true }, sounds: 'heavyKick',
    after: [{ seconds: 0.45, his: pose(22, -6, [90, 84, 162], [-16, -24, 82], [-54, -16], [30, 84]), theirs: DYING, gap: 1.1 }],
  },
  // by the collar, down into his knees, and up after the fist until he leaves the ground too
  {
    name: 'Rising dragon',
    beats: [
      GRABBED,
      { seconds: 0.2, his: pose(-34, -20, [74, -40, 60], [50, -60, 40], [-40, 20], [50, 140]), theirs: FLINCHING, gap: 0.72 },
      { seconds: 0.18, his: pose(6, 24, [92, -20, 40], [-8, -20, 10], [172, 178], [-30, 40]), theirs: { ...ARCHED, head: 48 }, gap: 0.62, leaps: 4.2, does: 'punch' },
    ],
    end: { damage: 0, launch: [1.4, 9], spin: 6, knockdown: true }, sounds: 'heavyPunch',
    after: [{ seconds: 0.4, his: pose(6, 20, [70, -20, 50], [-6, -26, 30], [160, 176], [-40, 20]), theirs: DYING, gap: 0.8 }],
  },
  // one hand round his throat, up as high as it goes, and all the way down
  {
    name: 'Chokeslam',
    beats: [
      GRABBED,
      { seconds: 0.36, his: pose(4, 8, [26, -10, 88], [-20, -26, 80], [150, 160], [60, 110]), theirs: pose(8, 34, [10, -10, 50], [-6, -20, 50], [120, 150], [110, 140]), gap: 0.52, up: 1.2, hands: 'collar' },
      { seconds: 0.3, his: pose(6, 10, [26, -10, 88], [-20, -26, 80], [158, 166], [60, 110]), theirs: pose(10, 38, [16, -20, 40], [-10, -30, 40], [130, 160], [120, 150]), gap: 0.52, up: 1.3, hands: 'collar' },
      { seconds: 0.16, his: pose(-44, -30, [70, -24, 88], [-26, -64, 50], [46, 54], [38, 46]), theirs: FACE_UP, gap: 0.84, up: 0.2 },
      { seconds: 0.12, his: pose(-44, -30, [70, -24, 88], [-26, -64, 50], [46, 54], [38, 46]), theirs: FACE_UP_LIMP, gap: 0.86, up: 0.16, does: 'slam' },
    ],
    end: STAYS_DOWN, after: [{ seconds: 0.4, his: pose(-10, -30, [40, -14, 88], [-20, -34, 80], [30, 60], [20, 50]), theirs: FACE_UP_LIMP, gap: 0.9, up: 0.16 }],
  },
  // his head pulled down, and off the ground with an elbow straight down on top of it, as in Ong-Bak
  {
    name: 'Split the crown',
    beats: [
      { seconds: 0.16, his: pose(-8, -8, [24, -8, 88], [-22, -28, 78], [90, 104], [84, 98]), theirs: pose(-12, -8, [18, -12, 88], [-10, -24, 80], [36, 110], [28, 100]), gap: 0.74, hands: 'head' },
      { seconds: 0.2, ...PULLED_DOWN },
      { seconds: 0.24, his: pose(14, 10, [96, -40, 40], [56, -70, 20], [170, 290], [-40, 20]), theirs: pose(-60, -70, [30, -24, 88], [4, -36, 80], [30, 40], [20, 30]), gap: 0.7, leaps: 2.8 },
      { seconds: 0.12, his: pose(-40, -30, [50, -30, 70], [10, -50, 60], [40, 170], [-40, 20]), theirs: ON_HIS_KNEES, gap: 0.62, does: 'crack' },
    ],
    end: DROPS, sounds: 'heavyPunch',
    after: [{ seconds: 0.4, his: pose(-14, -20, [40, -14, 86], [6, -34, 70], [40, 120], [-20, 40]), theirs: DYING, gap: 0.8 }],
  },
  ...OVER_THE_TOP,
];

// Out of a flying kick: both legs round his neck, over backwards, and his head is the first thing that gets there.
const HAULED = pose(-120, -128, [-70, -100, -30], [-84, -118, -50], [-40, -20], [-60, -40]);
export const BLACK_WIDOW: Duel = {
  name: 'Black widow',
  beats: [
    { seconds: 0.16, his: pose(26, 6, [106, 50, 110], [98, 38, 100], [60, 100], [40, 80]), theirs: ARCHED, gap: 0.46, sits: 1.42 },
    { seconds: 0.16, his: pose(84, 60, [128, 70, 130], [120, 58, 120], [130, 150], [110, 130]), theirs: pose(-44, -56, [20, -30, 80], [-10, -50, 60], [60, 80], [40, 60]), gap: 0.4, sits: 1.24, up: 0.92 },
    { seconds: 0.18, his: pose(156, 130, [206, 150, 210], [198, 138, 200], [300, 320], [310, 330]), theirs: HAULED, gap: 0.1, sits: 0.98, up: 1.42 },
    { seconds: 0.14, his: pose(196, 164, [262, 214, 270], [254, 202, 260], [310, 318], [318, 326]), theirs: HEAD_FIRST, gap: -0.34, sits: 0.8, up: 0.94 },
    { seconds: 0.06, his: pose(208, 178, [270, 226, 280], [262, 214, 270], [316, 320], [322, 330]), theirs: HEAD_FIRST, gap: -0.42, sits: 0.78, up: 0.84, does: 'slam' },
  ],
  damage: 62, end: { damage: 0, launch: [-1.6, 0.8], spin: -3, knockdown: true }, sounds: 'heavyKick', rolls: { ...BACK_ROLL, drawings: BACK_ROLL.drawings.slice(3).map(drawing => turned(drawing, -360)), seconds: 0.42, travel: -0.5 },
};

// down on his knees first, and then once in the head
// a gun in close, tucked in at his ribs, and straight out
const CLOSE_IN = pose(-8, -14, [30, -10, 88], [-26, -32, 74], [-10, 84], [70, 96]);
const HELD_OUT = pose(2, -12, [26, -6, 88], [-24, -28, 78], [78, 82], [-14, 136]);
const LOOKING_AWAY = { ...HELD_OUT, head: 24 };
const BENT_OVER = pose(-44, -30, [70, -24, 88], [-26, -64, 50], [46, 54], [38, 46]);
// one foot and then the other, to somebody else's tune
const HOPS = pose(6, -20, [84, -24, 60], [-4, -14, 86], [110, 140], [-90, -120]);
const HANDS_UP = pose(4, 16, [20, -14, 88], [-14, -28, 80], [120, 175], [-60, -120]);
const dance = (his: Pose, last: Pose): Duel => ({
  name: 'Dance lesson',
  beats: [
    { seconds: 0.3, his, theirs: WARY, gap: 1.2, points: 'leg' }, ...[HOPS, swapSides(HOPS), HANDS_UP].map((theirs, i): Beat => ({ seconds: i === 2 ? 0.3 : 0.26, his, theirs, gap: 1.2, points: 'leg', does: 'fire' })),
    { seconds: 0.4, his: last, theirs: HANDS_UP, gap: 1.2, points: 'chest' },
  ],
  end: 'shoot',
});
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
    { seconds: 0.18, his: pose(-2, -8, [26, -12, 88], [-24, -26, 78], [84, 112], [-14, 136]), theirs: WARY, gap: 0.8, crosses: [0, 84] },
    { seconds: 0.09, his: pose(-10, -8, [38, -8, 88], [-32, -32, 66], [96, 100], [-14, 136]), theirs: WARY, gap: 0.76, crosses: [84, 0] },
    { seconds: 0.09, his: pose(-14, -8, [42, -8, 88], [-34, -34, 62], [100, 98], [-14, 136]), theirs: ARCHED, gap: 0.72, crosses: [0, -36], does: 'whip' },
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
}, dance(HELD_OUT, LOOKING_AWAY)];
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
  // pull!
  name: 'Clay pigeon',
  beats: [
    { seconds: 0.16, his: pose(8, -8, [60, -60, 20], [2, -10, 86], [-20, 80], [30, 90]), theirs: WARY, gap: 0.8, lifts: true },
    { seconds: 0.12, his: pose(18, -10, [104, 84, 140], [-6, -14, 84], [-20, 80], [30, 90]), theirs: pose(-30, -50, [40, 10, 60], [20, -10, 50], [20, 40], [10, 30]), gap: 0.78, up: 1.1, lifts: true },
    { seconds: 0.26, his: { ...AT_THE_HIP, torso: 6, head: 20 }, theirs: HOISTED.theirs, gap: 1.2, up: 2, does: 'boot' },
    { seconds: 0.3, his: { ...AT_THE_HIP, torso: 8, head: 20 }, theirs: TURNED_OVER.theirs, gap: 1.3, up: 1.7, points: 'chest' },
  ],
  end: 'shoot', after: [{ seconds: 0.4, his: AT_THE_HIP, theirs: DYING, gap: 1.4 }],
}, {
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
export const RIFLE_KILLS: Duel[] = [...LONG_GUN_KILLS, dance(AT_THE_HIP, AT_THE_HIP), {
  // walked backwards by it, one round for every step
  name: 'Walking papers',
  beats: [
    { seconds: 0.3, his: AT_THE_HIP, theirs: FLINCHING, gap: 1.2, points: 'chest' },
    ...[RUN_THROUGH, ARCHED, TUGGED, ARCHED].map((theirs): Beat => ({ seconds: 0.12, his: AT_THE_HIP, theirs, gap: 1.24, moves: 0.12, does: 'fire' })),
    { seconds: 0.34, his: AT_THE_HIP, theirs: DYING_UPRIGHT, gap: 1.3, points: 'head' },
  ],
  end: 'shoot', after: [{ seconds: 0.4, his: AT_THE_HIP, theirs: DYING, gap: 1.3 }],
}];

const HOSED = pose(-6, -8, [30, -10, 88], [-24, -30, 78], [10, 70], [70, 90]);
const FILLING = pose(6, 10, [14, 4, 50], [-6, -14, 50], [80, 96], [-80, -96]);
export const EXTINGUISHER_KILLS: Duel[] = [{
  // the strength tester at the fair
  name: 'High striker',
  beats: [
    { seconds: 0.2, his: pose(6, -8, [28, -10, 88], [-26, -32, 74], [-50, -20], [20, 60]), theirs: WARY, gap: 1 },
    { seconds: 0.11, his: pose(-20, -10, [48, -8, 88], [-34, -40, 60], [34, 60], [44, 70]), theirs: WARY, gap: 0.95 },
    { seconds: 0.26, his: pose(-26, -20, [60, -30, 88], [-30, -64, 50], [-30, -10], [20, 50]), theirs: RUN_THROUGH, gap: 0.95, gore: 'clank' },
    { seconds: 0.11, his: pose(4, 0, [40, -6, 88], [-32, -32, 64], [84, 100], [70, 96]), theirs: { ...ARCHED, head: 48 }, gap: 0.8 },
  ],
  end: { damage: 0, launch: [0.5, 5.4], spin: 2, knockdown: true }, sounds: 'heavyPunch',
  after: [{ seconds: 0.5, his: pose(12, 6, [36, -6, 88], [-30, -28, 66], [112, 128], [84, 114]), theirs: DYING, gap: 1, gore: 'clank' }],
}, {
  // the hose in his mouth, until there is no more room
  name: 'Under pressure', gory: true, obliterates: true,
  beats: [
    { seconds: 0.2, his: pose(6, -8, [28, -10, 88], [-26, -32, 74], [-30, 50], [40, 90]), theirs: WARY, gap: 0.95 },
    { seconds: 0.11, his: pose(-18, -10, [46, -8, 88], [-34, -40, 60], [10, 56], [30, 80]), theirs: WARY, gap: 0.82 },
    { seconds: 0.18, his: pose(-20, -10, [48, -8, 88], [-34, -40, 60], [20, 60], [30, 80]), theirs: RUN_THROUGH, gap: 0.82, gore: 'clank' },
    { seconds: 0.26, his: HOSED, theirs: FLINCHING, gap: 0.86, touches: 'face', hose: true },
    { seconds: 0.28, his: HOSED, theirs: FILLING, gap: 0.86, touches: 'face', hose: true, swells: 1.35, gore: 'inflate' }, { seconds: 0.28, his: HOSED, theirs: FILLING, gap: 0.88, touches: 'face', hose: true, swells: 1.75 },
    { seconds: 0.3, his: { ...HOSED, torso: 4 }, theirs: { ...FILLING, nearUpperArm: 100, farUpperArm: -100 }, gap: 0.94, touches: 'face', hose: true, swells: 2.2 },
    { seconds: 0.34, his: pose(18, 14, [28, -8, 88], [-28, -30, 72], [10, 60], [110, 170]), theirs: FILLING, gap: 1.05, swells: 2.3 },
  ],
  end: DROPS, after: [{ seconds: 0.5, his: pose(12, 6, [26, -8, 88], [-24, -28, 76], [10, 60], [96, 160]), theirs: DYING, gap: 1.1 }],
}];

const COCKED_BAT = pose(14, 0, [30, -30, 74], [-18, -24, 84], [40, 158], [54, 166]);
const LOOKING_UP = { ...WARY, head: 38 };
const [TAPPING, TAP] = [pose(2, -8, [22, -8, 88], [-20, -26, 80], [84, 128], [76, 124]), pose(-2, -10, [24, -8, 88], [-22, -28, 78], [80, 122], [72, 118])];
// over his head and all the way down, for somebody on the floor
const BAT_UP = pose(12, -14, [34, -14, 88], [-24, -34, 72], [150, 200], [142, 194]), BAT_CHOPS = pose(-16, -14, [48, -10, 88], [-34, -42, 58], [92, 100], [84, 94]), BAT_DOWN = pose(-42, -30, [70, -34, 88], [-26, -68, 40], [52, 56], [44, 50]);
const BAT_LOW = pose(-30, -22, [62, -26, 88], [-34, -62, 46], [44, 60], [38, 54]), SPENT = pose(-10, -34, [28, -10, 88], [-22, -30, 76], [6, 24], [-8, 14]);
const PRONE = pose(-92, -84, [-88, -92, -40], [-94, -100, -50], [-150, -120], [-60, -100]), PRONE_JOLTED = { ...pose(-98, -110, [-84, -120, -60], [-96, -136, -70], [-130, -90], [-40, -70]), fold: 16 };
const SWEPT = pose(48, 30, [96, 60, 120], [80, 40, 110], [130, 160], [100, 140]), RIBS_JOLTED = { ...pose(76, 40, [66, 4, 80], [78, 20, 90], [50, 100], [30, 80]), fold: -34 };
// up with it and down again. he jerks as it lands
const pounded = (lies: Pose, jolted: Pose, gap: number, lifts: number, far: boolean, gore: Gore = 'pulp'): Beat[] => [
  { seconds: lifts, his: { ...BAT_UP, torso: far ? 16 : 8 }, theirs: lies, gap, up: 0.14, club: 212 }, { seconds: 0.07, his: BAT_DOWN, theirs: lies, gap, up: 0.14, club: 34 }, { seconds: 0.06, his: BAT_DOWN, theirs: jolted, gap, up: 0.16, club: 36, gore },
];
export const BAT_KILLS: Duel[] = [
  // shows them where it is going, and then sends it there
  {
    name: 'Called shot', beheads: true,
    beats: [
      { seconds: 0.55, his: pose(4, 6, [20, -4, 88], [-16, -20, 84], [112, 118], [-20, 20]), theirs: LOOKING_UP, gap: 1.35, club: 118 },
      { seconds: 0.32, his: COCKED_BAT, theirs: LOOKING_UP, gap: 1.3, club: 232, crosses: [0, 140] },
      { seconds: 0.2, his: pose(-10, -8, [52, -6, 88], [-40, -44, 54], [90, 98], [82, 104]), theirs: LOOKING_UP, gap: 1.1, club: 96, crosses: [140, 0], cuts: 'neck' },
    ],
    end: DROPS, sounds: 'heavyPunch', after: [{ seconds: 0.2, his: pose(-4, -4, [50, -8, 88], [-40, -46, 52], [98, 130], [92, 130]), theirs: DYING, gap: 1.2, club: 130, crosses: [0, -130] }, { seconds: 0.6, his: pose(6, 14, [30, -6, 88], [-26, -30, 74], [-10, 20], [70, 190]), theirs: DYING, gap: 1.2, club: 40 }],
  },
  // on the crown, down on his face, and then the rest of him goes after it, faster and faster
  {
    name: 'Tenderizer', gory: true, obliterates: true,
    beats: [
      { seconds: 0.3, his: BAT_UP, theirs: LOOKING_UP, gap: 1.2, club: 214 }, { seconds: 0.09, his: BAT_CHOPS, theirs: LOOKING_UP, gap: 1.1, club: 92 }, { seconds: 0.14, his: BAT_DOWN, theirs: ON_HIS_KNEES, gap: 1.35, club: 50, gore: 'pulp' },
      { seconds: 0.2, his: BAT_UP, theirs: PRONE, gap: 1.62, up: 0.14, club: 214 },
      ...[0.17, 0.14, 0.11, 0.1].flatMap((lifts, i) => pounded(PRONE, PRONE_JOLTED, 1.62, lifts, i % 2 === 1)),
      { seconds: 0.4, his: { ...BAT_UP, torso: 22, nearUpperArm: 166, farUpperArm: 158 }, theirs: PRONE, gap: 1.62, up: 0.14, club: 236 }, { seconds: 0.1, his: BAT_DOWN, theirs: PRONE, gap: 1.62, up: 0.14, club: 34 }, { seconds: 0.08, his: BAT_DOWN, theirs: PRONE, gap: 1.62, up: 0.14, club: 34 },
    ],
    end: STAYS_DOWN, sounds: 'heavyPunch', after: [{ seconds: 0.3, his: BAT_DOWN, theirs: DYING, gap: 1.62, club: 34 }, { seconds: 0.6, his: SPENT, theirs: DYING, gap: 1.66, club: 12 }],
  },
  // his knees first, then every rib there is, and all of him behind the last one
  {
    name: 'Rug beating', gory: true,
    beats: [
      { seconds: 0.24, his: { ...COCKED_BAT, torso: 4 }, theirs: WARY, gap: 1.2, club: 222, crosses: [0, 140] }, { seconds: 0.12, his: BAT_LOW, theirs: WARY, gap: 1.12, club: 62, crosses: [140, 0] },
      { seconds: 0.2, his: BAT_LOW, theirs: SWEPT, gap: 1.05, up: 0.5, club: 80, gore: 'snap' }, { seconds: 0.18, his: BAT_UP, theirs: FACE_UP_LIMP, gap: 0.84, up: 0.14, club: 214, does: 'slam' },
      ...[0.16, 0.13, 0.11, 0.1, 0.1].flatMap((lifts, i) => pounded(FACE_UP_LIMP, RIBS_JOLTED, 0.84, lifts, i % 2 === 1, 'thud')),
      { seconds: 0.36, his: { ...BAT_UP, nearThigh: 60, nearShin: -40 }, theirs: FACE_UP_LIMP, gap: 0.86, up: 0.14, club: 226, leaps: 3 }, { seconds: 0.1, his: BAT_DOWN, theirs: FACE_UP_LIMP, gap: 0.84, up: 0.14, club: 34 },
      { seconds: 0.12, his: BAT_DOWN, theirs: RIBS_JOLTED, gap: 0.84, up: 0.14, club: 34, gore: 'pulp' },
    ],
    end: STAYS_DOWN, sounds: 'heavyPunch', after: [{ seconds: 0.6, his: SPENT, theirs: DYING, gap: 0.9, club: 12 }],
  },
  // done with him, until he thinks of something else
  {
    name: 'And another thing', gory: true, obliterates: true,
    beats: [
      { seconds: 0.2, his: { ...COCKED_BAT, torso: 6 }, theirs: LOOKING_UP, gap: 1.25, club: 228, crosses: [0, 140] }, { seconds: 0.12, his: BAT_CHOPS, theirs: LOOKING_UP, gap: 1.1, club: 96, crosses: [140, 0] },
      { seconds: 0.14, his: BAT_DOWN, theirs: ON_HIS_KNEES, gap: 1.35, club: 60, gore: 'pulp' }, { seconds: 0.2, his: BAT_UP, theirs: PRONE, gap: 1.62, up: 0.14, club: 200, does: 'slam' },
      ...[0.09, 0.09, 0.09, 0.09].flatMap((lifts, i) => pounded(PRONE, PRONE_JOLTED, 1.62, lifts, i % 2 === 0)),
      { seconds: 0.3, his: SPENT, theirs: PRONE, gap: 1.75, up: 0.14, club: 14 }, { seconds: 0.45, his: { ...SPENT, torso: 6, head: 40 }, theirs: PRONE, gap: 1.95, up: 0.14, club: 6 },
      { seconds: 0.24, his: { ...BAT_UP, nearThigh: 48 }, theirs: PRONE, gap: 1.64, up: 0.14, club: 230 }, { seconds: 0.1, his: BAT_DOWN, theirs: PRONE, gap: 1.62, up: 0.14, club: 34 }, { seconds: 0.08, his: BAT_DOWN, theirs: PRONE, gap: 1.62, up: 0.14, club: 34 },
    ],
    end: STAYS_DOWN, sounds: 'heavyPunch', after: [{ seconds: 0.35, his: BAT_DOWN, theirs: DYING, gap: 1.62, club: 34 }, { seconds: 0.5, his: SPENT, theirs: DYING, gap: 1.7, club: 12 }],
  },
  // is anybody home? he looks up to see who it is, and then it is about his legs
  {
    name: 'Knock, knock',
    beats: [
      // what a beat does it does as it begins, so the tap comes as the bat goes up again
      { seconds: 0.2, his: TAPPING, theirs: WARY, gap: 1.05, club: 150 }, { seconds: 0.1, his: TAP, theirs: WARY, gap: 1.05, club: 104 }, { seconds: 0.14, his: TAPPING, theirs: { ...WARY, head: -24 }, gap: 1.05, club: 150, does: 'bonk' },
      { seconds: 0.1, his: TAP, theirs: WARY, gap: 1.05, club: 104 }, { seconds: 0.4, his: COCKED_BAT, theirs: LOOKING_UP, gap: 1.15, club: 232, crosses: [0, 140], does: 'bonk' },
      { seconds: 0.18, his: pose(-24, -18, [58, -24, 88], [-34, -60, 50], [40, 54], [44, 58]), theirs: LOOKING_UP, gap: 1.05, club: 68, crosses: [140, 0], cuts: 'waist' },
    ],
    end: { damage: 0, launch: [0.4, 3.2], spin: -8, knockdown: true }, sounds: 'heavyPunch',
  },
];

// What he may do with somebody he gets hold of instead of throwing him. They all live through it
const FLATTENED = pose(-262, -244, [-226, -300, -212], [-240, -316, -226], [-250, -220], [-270, -250]);
const DROPPED_WITH = pose(-30, -20, [56, -34, 88], [-30, -60, 54], [50, 60], [42, 52]);
export const GRAPPLES: Duel[] = [
  // both his wrists, down with his guard, and then as fast as it goes
  {
    name: 'Sticky hands', damage: 18,
    beats: [
      { seconds: 0.16, his: pose(-8, -10, [26, -12, 88], [-22, -28, 78], [70, 96], [62, 90]), theirs: pose(-4, -6, [18, -8, 88], [-12, -24, 82], [60, 120], [50, 110]), gap: 0.7, hands: 'wrists' },
      { seconds: 0.14, his: pose(-4, -12, [30, -20, 88], [-22, -36, 76], [30, 60], [24, 54]), theirs: pose(-22, -30, [24, -16, 88], [-10, -32, 80], [20, 40], [14, 34]), gap: 0.68, hands: 'wrists' },
      { seconds: 0.12, his: JAB, theirs: PUMMELLED[0]!, gap: 0.7, jabs: 'near' }, { seconds: 0.09, his: CROSS, theirs: PUMMELLED[1]!, gap: 0.7, jabs: 'far', does: 'punch' },
      { seconds: 0.09, his: JAB, theirs: PUMMELLED[0]!, gap: 0.7, jabs: 'near', does: 'punch' }, { seconds: 0.09, his: CROSS, theirs: PUMMELLED[1]!, gap: 0.7, jabs: 'far', does: 'punch' },
      { seconds: 0.14, his: pose(-18, -8, [54, -4, 88], [-40, -46, 50], [88, 94], [78, 86]), theirs: ARCHED, gap: 0.76, does: 'punch' },
    ],
    end: { damage: 0, launch: [4.2, 1.8], spin: 2, knockdown: true }, sounds: 'heavyPunch',
  },
  // up, over, boom
  {
    name: 'Body slam', damage: 24,
    beats: [GRABBED, HOISTED, TURNED_OVER, { seconds: 0.16, his: DROPPED_WITH, theirs: FLATTENED, gap: 0.74, up: 0.2 }, { seconds: 0.12, his: DROPPED_WITH, theirs: FLATTENED, gap: 0.74, up: 0.16, does: 'slam' }],
    end: { damage: 0, launch: [0, 0], spin: 0, knockdown: true },
  },
];
// the same with a wall at his back: his head against it, twice, and down it he slides
const [HAULED_IN, SHOVED_BACK] = [pose(8, -6, [26, -10, 88], [-24, -32, 76], [70, 110], [62, 104]), pose(-26, -14, [56, -10, 88], [-40, -48, 52], [92, 96], [84, 90])];
const [PULLED, BANGED] = [pose(-24, -20, [26, -18, 88], [-8, -32, 80], [60, 100], [50, 90]), pose(14, 50, [14, -8, 88], [-10, -20, 82], [20, 50], [-10, 20])];
export const WALL_GRAPPLES: Duel[] = [{
  name: 'Mind the wall', damage: 22,
  beats: [
    { seconds: 0.16, his: pose(-18, -10, [44, -12, 88], [-32, -38, 64], [92, 102], [84, 96]), theirs: pose(-10, -8, [18, -12, 88], [-10, -24, 80], [40, 110], [30, 100]), gap: 0.7, hands: 'head' },
    { seconds: 0.16, his: HAULED_IN, theirs: PULLED, gap: 0.62, hands: 'head' }, { seconds: 0.1, his: SHOVED_BACK, theirs: BANGED, gap: 0.74, moves: 0.3, hands: 'head' },
    { seconds: 0.18, his: HAULED_IN, theirs: PULLED, gap: 0.62, hands: 'head', does: 'crack' }, { seconds: 0.1, his: SHOVED_BACK, theirs: BANGED, gap: 0.74, moves: 0.3, hands: 'head' },
    { seconds: 0.3, his: WARY, theirs: pose(6, -20, [34, -30, 88], [6, -44, 76], [6, 20], [-4, 10]), gap: 0.9, does: 'crack' },
  ],
  end: { damage: 0, launch: [0.1, 0], spin: 0.4, knockdown: true },
}];

// how he can finish somebody off with what he has in his hand
const KILLS: Record<ItemKind, Duel[]> = { sword: SWORD_KILLS, gun: PISTOL_KILLS, shotgun: SHOTGUN_KILLS, rifle: LONG_GUN_KILLS, assault: RIFLE_KILLS, sniper: LONG_GUN_KILLS, extinguisher: EXTINGUISHER_KILLS, bat: BAT_KILLS };
export const killsWith = (weapon: ItemKind | null): Duel[] => weapon ? KILLS[weapon] : FIST_KILLS;

// how much room over the floor it takes to swing somebody about
const OVERHEAD = 0.75;
export const headroomFor = ({ beats }: Duel): number => Math.max(0, ...beats.map(({ up = 0 }) => up && up + OVERHEAD));
export const roundsFor = ({ beats, end }: Duel): number => beats.filter(({ does }) => does === 'fire').length + Number(end === 'shoot');
