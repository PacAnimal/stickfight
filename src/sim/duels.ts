import type { AttackKind, Blow, Spot } from './attacks.ts';
import type { ItemKind } from './items.ts';
import { pose, type Pose } from './poses.ts';

// what happens as a beat begins
export type Deed = 'through' | 'out' | 'punch' | 'crack' | 'knee' | 'boot' | 'slash';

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
  hands?: 'head' | 'collar';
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
  // only does what the stab itself does, and he may live
  skewers?: boolean;
  // only the point of it goes in, which hurts less and reaches nobody behind him
  shallow?: true;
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
const POINT = 0.72;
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
];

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
}];

const PULLED_DOWN = { his: pose(-12, -24, [-14, -60, 40], [2, -12, 86], [60, 70], [54, 64]), theirs: pose(-66, -84, [30, -24, 88], [4, -36, 80], [30, 40], [20, 30]), gap: 1.06, hands: 'head', lifts: true } as const;
const KNEED = { his: pose(6, -14, [104, -30, 50], [0, -10, 86], [70, 60], [64, 54]), theirs: pose(-60, -50, [26, -20, 88], [0, -34, 80], [30, 30], [20, 20]), gap: 1, lifts: true } as const;

export const FIST_KILLS: Duel[] = [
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
];

// down on his knees first, and then once in the head
export const PISTOL_KILLS: Duel[] = [{
  name: 'Execution',
  beats: [
    { seconds: 0.26, his: pose(0, -14, [22, -8, 88], [-20, -26, 80], [40, 80], [-14, 136]), theirs: ON_HIS_KNEES, gap: 0.95 },
    { seconds: 0.6, his: pose(4, -22, [22, -6, 88], [-20, -24, 82], [70, 74], [-14, 136]), theirs: { ...ON_HIS_KNEES, head: 8 }, gap: 1.3, points: 'head' },
  ],
  end: 'shoot',
  after: [{ seconds: 0.4, his: pose(4, -22, [22, -6, 88], [-20, -24, 82], [76, 80], [-14, 136]), theirs: ON_HIS_KNEES, gap: 1.3 }],
}];
// shoved off with the sole of his foot, and both barrels
export const LONG_GUN_KILLS: Duel[] = [{
  name: 'Parting shot',
  beats: [
    { seconds: 0.2, his: pose(8, -8, [110, 14, 84], [2, -10, 86], [-20, 80], [30, 90]), theirs: RUN_THROUGH, gap: 0.82, foot: true },
    { seconds: 0.12, his: pose(22, -14, [84, 78, 150], [-6, -14, 84], [-20, 80], [30, 90]), theirs: DYING, gap: 1, foot: true, does: 'boot' },
    { seconds: 0.32, his: pose(-4, -8, [26, -8, 88], [-22, -28, 78], [-10, 76], [40, 90]), theirs: ARCHED, gap: 1.3, points: 'chest' },
  ],
  end: 'shoot',
}];

// how he can finish somebody off with what he has in his hand
export const killsWith = (weapon: ItemKind | null): Duel[] =>
  weapon === null ? FIST_KILLS : weapon === 'sword' ? SWORD_KILLS : weapon === 'gun' ? PISTOL_KILLS : LONG_GUN_KILLS;
