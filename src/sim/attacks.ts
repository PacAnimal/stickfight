import type { BoneName } from './skeleton.ts';
import type { ItemKind } from './items.ts';
import { playDrawings, pose, POSES, swapSides, withNearArm, type Arm, type Leg, type Pose, turned } from './poses.ts';

export type AttackKind = 'lightPunch' | 'heavyPunch' | 'lightKick' | 'heavyKick';
export type AttackPhase = 'windUp' | 'strike' | 'recover';

// what a blow does to a person
export type Spot = 'chest' | 'head' | 'groin' | 'leg';
// doubles leaves him bent over it, topples does that first and then tips him over, rocks keeps him on the spot
export interface Blow {
  damage: number;
  // speed he is sent off with, away from the blow and up
  launch: [x: number, y: number];
  // backwards, radians a second
  spin: number;
  knockdown: boolean;
  // held up against the wall behind him before he falls
  pins?: boolean; doubles?: boolean; topples?: boolean; rocks?: boolean;
  // a bullet in the chest, which may keep him on his feet for a moment even if it kills him
  shot?: boolean;
  // two heads against each other
  clonks?: true;
  // bends him in the middle, if that is where it lands
  buckles?: boolean;
  // folds him up round it, arms and legs trailing behind, for the first part of the way
  flings?: boolean;
}

// Somebody close, in front or behind, hit this far into the strike, with the end of a bone or of what he holds.
// holds keeps hold of him, hops throws the one who kicks off again: back from him and up, m/s
export interface Touch { at: number; side: 'front' | 'back'; with: BoneName | 'tip' | 'butt' | 'shot'; spot?: Spot; blow?: Blow; holds?: true; hops?: [back: number, up: number] }

// one way of doing an attack
export interface Move {
  // played evenly over the phase, the last one held. an empty phase goes straight back to standing
  drawings: Record<AttackPhase, Pose[]>;
  seconds: Record<AttackPhase, number>;
  // how fast he steps into it
  lunge?: number;
  // only for the air, where he goes forwards at least this fast
  aloft?: number;
  // comes down this far in front of whoever is below him, metres
  lands?: number;
  // if it kills, there are two of him
  halves?: true;
  // hits with his elbow or knee instead of the end of the limb
  joint?: 'nearUpperArm' | 'nearThigh' | 'head';
  // how much nearer than usual he gets for it, metres
  close?: number;
  // takes him off the ground, m/s
  leaps?: number;
  // which way the weapon points from his forearm, degrees
  wrist?: number;
  // goes all the way round him, and hits everybody it meets, in front and behind
  round?: true;
  // whom of the two beside him it hits, in turn or at once
  touches?: Touch[];
  // how far round he is at each drawing of the strike, degrees
  yaws?: number[];
  // where the heads he has hold of are at each drawing of the strike, metres: how far each is from the middle, and how high
  heads?: { apart: number[]; up: number[] };
  // how far into the strike he really turns round, for bullets
  halfTurns?: number[];
  // round about his own axis, toward the viewer first, between these seconds from the start of the move. drawn as seen from the side, and seen in the round
  spins?: [from: number, to: number];
  // how many times, if not once
  turns?: number;
  // headlong, and rolls when he lands
  dives?: true;
  // time goes slowly until he lands, and the first shot is for the head
  slows?: true;
  // the same with a sword, all through the strike. it hits whoever is on the side the blade is on
  whirls?: number;
  // where the blade points at each drawing of the strike, like the arms: 90 is ahead, 270 behind him
  blade?: number[];
  // across somebody as he sees it: degrees his upper body is turned towards the viewer before and after, over feet that stay, and once more if there is a blow back
  crosses?: [from: number, to: number, back?: number];
  // held up for somebody on his way down
  awaits?: true;
  // only hits in front of him until this far into the strike, and only behind him after that
  behind?: number;
  // goes for this on whoever he is fighting
  spot?: Spot;
  // instead of what the key usually does, and instead of how it usually ends an exchange
  blow?: Blow;
  finish?: Blow;
  // nobody stays standing
  throws?: true;
  // hits with the gun instead of firing it
  melee?: true;
  // takes hold of whoever is in front of him, and lets go of him behind
  grabs?: true;
  // goes into him and has to come out again
  thrusts?: true;
  // lets go of what he holds, at somebody's head
  hurls?: true;
  // fires at both sides in turn, wherever the drawing points the gun
  kata?: true;
  // hangs in the air and kicks once for every press, higher each time
  rapid?: true;
  // hauls him in as the blow starts, m/s
  pulls?: number;
  // from the crouch, and he stays there. a kick puts a hand on the floor
  low?: true;
  // at somebody lying on the floor, this far in front of his hips
  floored?: number;
  // the second half may hit him again
  twice?: true;
  // never at thin air, or at a thing
  wants?: true;
  // hurts nobody until this far into the strike, seconds
  late?: number;
  // head over heels
  flips?: true;
  // stays up there until he strikes
  hangs?: true;
  // takes a leg, whatever is nearest
  mows?: true;
  // over somebody's head, and turns round to him
  vaults?: true;
  // comes up between somebody's legs
  scoops?: true;
  // may take his head along
  homers?: true;
  // legs and all, even when they were busy with something else
  whole?: true;
}

interface Attack {
  limb: 'arm' | 'leg';
  // momentum given to a thing it hits, forwards and up
  power: [x: number, y: number];
  blow: Blow;
  // the one that ends an exchange
  finish: Blow;
  // picked at random
  moves: Move[];
}

// Near side first. Punches keep both feet planted and kicks keep the arms in, so the two can be combined.

// The classics of the kung fu films, our own drawings of moves everybody knows

// the fist goes up for everybody to see, and arrives from the floor
export const BAIT_AND_SWITCH: Move = {
  drawings: {
    windUp: [pose(12, 4, [16, -12, 88], [-20, -26, 84], [164, 206], [30, 146]), pose(12, 4, [16, -12, 88], [-20, -26, 84], [170, 214], [30, 146]), pose(-34, -22, [58, -38, 88], [-10, -68, 58], [-30, 30], [24, 150])],
    strike: [pose(-14, 2, [38, -14, 88], [-28, -40, 66], [70, 128], [-6, 120]), pose(6, 22, [22, -2, 86], [-24, -28, 62], [142, 172], [-36, 20])], recover: [],
  },
  seconds: { windUp: 0.26, strike: 0.2, recover: 0.16 }, lunge: 2.2,
};
// both ears at once
export const THUNDERCLAP: Move = {
  drawings: { windUp: [pose(8, -4, [20, -12, 88], [-20, -26, 82], [126, 190], [114, 178])], strike: [pose(-14, -6, [42, -10, 88], [-34, -36, 60], [100, 108], [94, 102])], recover: [] },
  seconds: { windUp: 0.16, strike: 0.15, recover: 0.16 }, lunge: 1.8, close: 0.1, blow: { damage: 13, launch: [0.2, 0], spin: 0, knockdown: false, rocks: true },
};
// hardly moves, and yet
export const ONE_INCH_PUNCH: Move = {
  drawings: { windUp: [pose(2, -8, [16, -6, 88], [-18, -14, 84], [52, 112], [-20, 100])], strike: [pose(-16, -10, [30, -8, 88], [-34, -24, 64], [87, 89], [-48, 70])], recover: [] },
  seconds: { windUp: 0.2, strike: 0.16, recover: 0.16 }, lunge: 2.4,
};
// round the long way, knuckles first
export const SPINNING_BACKFIST: Move = {
  drawings: {
    windUp: [pose(-4, 0, [14, -6, 88], [-14, -14, 86], [36, 120], [30, 130]), pose(4, 4, [10, -8, 88], [-16, -14, 86], [-62, -10], [40, 110])],
    strike: [pose(-6, -6, [30, -8, 88], [-32, -24, 68], [98, 92], [-80, -60])],
    recover: [],
  },
  seconds: { windUp: 0.2, strike: 0.17, recover: 0.14 }, lunge: 1.8, spins: [0, 0.27],
};
// both hands at once, out of a deep stance
export const DOUBLE_PALM: Move = {
  drawings: { windUp: [pose(6, -12, [34, -22, 88], [-22, -38, 76], [-46, 78], [-38, 84])], strike: [pose(-18, -8, [54, -4, 88], [-32, -34, 66], [88, 94], [78, 86])], recover: [] },
  seconds: { windUp: 0.16, strike: 0.18, recover: 0.14 }, lunge: 2.4,
};
// one arm out in front, the other cocked high behind him like a tail
export const TIGER_CLAW: Move = {
  drawings: { windUp: [pose(2, -14, [30, -20, 88], [-18, -34, 80], [150, 190], [60, 130])], strike: [pose(-22, -8, [52, -10, 88], [-40, -44, 52], [74, 96], [-130, -160])], recover: [] },
  seconds: { windUp: 0.14, strike: 0.18, recover: 0.14 }, lunge: 2.2,
};
// flicked from across the chest
export const BACKFIST: Move = {
  drawings: { windUp: [pose(-4, -12, [18, -10, 88], [-18, -16, 85], [58, 176], [12, 148])], strike: [pose(-8, -10, [24, -10, 88], [-26, -16, 78], [94, 100], [-30, 120])], recover: [] },
  seconds: { windUp: 0.08, strike: 0.13, recover: 0.12 }, lunge: 1.2,
};

// The action films: moves everybody has seen a hero do
// off the back foot with the knee up, and the fist comes down over the top
export const SUPERMAN_PUNCH: Move = {
  drawings: {
    windUp: [pose(6, -10, [16, -8, 88], [-20, -24, 84], [40, 120], [-20, 100]), pose(-6, -12, [40, -20, 88], [60, -40, 40], [20, 130], [-40, 80])],
    strike: [pose(-24, -12, [58, -10, 88], [-40, -60, 40], [110, 100], [-80, -40]), pose(-26, -14, [62, -12, 88], [-44, -54, 46], [94, 88], [-86, -50])], recover: [],
  },
  seconds: { windUp: 0.16, strike: 0.18, recover: 0.16 }, lunge: 3, wants: true,
};
// both fists together, and down on his head like a hammer on a nail
export const HAMMER_FIST: Move = {
  drawings: {
    windUp: [pose(12, 10, [20, -10, 88], [-20, -26, 82], [172, 196], [166, 190])],
    strike: [pose(-16, -14, [34, -8, 88], [-22, -24, 76], [120, 110], [114, 106]), pose(-30, -22, [40, -10, 88], [-22, -24, 76], [76, 60], [72, 58])], recover: [],
  },
  seconds: { windUp: 0.2, strike: 0.18, recover: 0.16 }, lunge: 1.8, spot: 'head', blow: { damage: 16, launch: [0.3, -0.6], spin: 0, knockdown: false, buckles: true },
};
// once round on the ball of his foot, and the point of the elbow across his jaw
export const SPINNING_ELBOW: Move = {
  drawings: {
    windUp: [pose(-4, -6, [24, -8, 88], [-16, -20, 84], [40, 150], [20, 140]), pose(4, 0, [14, -10, 88], [-14, -16, 86], [-20, 40], [80, 160])],
    strike: [pose(-14, -8, [36, -10, 88], [-30, -30, 70], [130, 250], [-40, 30]), pose(-14, -10, [40, -10, 88], [-32, -34, 66], [126, 244], [-50, 20])], recover: [],
  },
  seconds: { windUp: 0.18, strike: 0.2, recover: 0.16 }, lunge: 1.8, spins: [0, 0.24], joint: 'nearUpperArm', close: 0.25,
};
// round and round like a windmill until he looks at it, and then from underneath
export const BOLO_PUNCH: Move = {
  drawings: {
    windUp: [pose(4, -10, [20, -8, 88], [-18, -20, 84], [-60, -20], [20, 140]), pose(2, -14, [20, -8, 88], [-18, -20, 84], [60, 100], [20, 140]), pose(6, -10, [20, -8, 88], [-18, -20, 84], [170, 200], [20, 140]), pose(-22, -16, [40, -24, 88], [-20, -44, 74], [-40, 0], [20, 140])],
    strike: [pose(-8, 6, [30, -12, 88], [-24, -34, 70], [80, 140], [-10, 110]), pose(6, 18, [20, 0, 86], [-24, -30, 62], [130, 170], [-30, 30])], recover: [],
  },
  seconds: { windUp: 0.42, strike: 0.18, recover: 0.16 }, lunge: 2,
};
// the edge of the hand, flat, into his windpipe
export const THROAT_CHOP: Move = {
  drawings: { windUp: [pose(2, -12, [20, -8, 88], [-18, -18, 84], [60, 170], [-10, 120])], strike: [pose(-14, -12, [26, -10, 88], [-20, -18, 82], [96, 96], [-40, 100])], recover: [] },
  seconds: { windUp: 0.09, strike: 0.13, recover: 0.12 }, lunge: 1.4, spot: 'head',
};
// the heel of the hand up under his nose, as spies do
export const PALM_HEEL: Move = {
  drawings: { windUp: [pose(-4, -14, [22, -12, 88], [-18, -18, 84], [10, 110], [-20, 130])], strike: [pose(-10, -6, [26, -10, 88], [-20, -18, 82], [104, 130], [-40, 110])], recover: [] },
  seconds: { windUp: 0.07, strike: 0.13, recover: 0.11 }, lunge: 1.3, spot: 'head',
};
// straight down the middle, one fist rolling over the other, too fast to count
const CHAINED = [pose(-10, -12, [26, -10, 88], [-22, -20, 80], [88, 92], [40, 120]), pose(-10, -12, [26, -10, 88], [-22, -20, 80], [40, 120], [86, 90])] as const;
export const CHAIN_PUNCHES: Move = {
  drawings: { windUp: [pose(-4, -12, [22, -8, 88], [-20, -18, 82], [40, 120], [50, 130])], strike: [...CHAINED, ...CHAINED, ...CHAINED], recover: [] },
  seconds: { windUp: 0.06, strike: 0.42, recover: 0.12 }, lunge: 1.6, twice: true, blow: { damage: 5, launch: [0.5, 0], spin: 0, knockdown: false },
};
const FISTS_UP = pose(-7, -23, [21, -12, 88], [-16, -17, 85], [71, -46], [-76, 86]);
const LIGHT_PUNCHES: Move[] = [
  // straight
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-13, -14, [20, -9, 88], [-30, -10, 75], [84, 100], [-84, 88])], recover: [FISTS_UP] },
    seconds: { windUp: 0.08, strike: 0.14, recover: 0.1 }, lunge: 1,
  },
  // to the ribs
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-16, -20, [32, -14, 88], [-28, -22, 72], [62, 72], [-70, 70])], recover: [FISTS_UP] },
    seconds: { windUp: 0.07, strike: 0.13, recover: 0.1 }, lunge: 1,
  },
  // rising to the chin
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-11, -8, [18, -8, 88], [-28, -12, 74], [98, 120], [-72, 80])], recover: [FISTS_UP] },
    seconds: { windUp: 0.07, strike: 0.13, recover: 0.1 }, lunge: 1,
  },
  // quick flick, barely leaning
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-5, -16, [18, -10, 88], [-18, -16, 85], [88, 92], [-70, 100])], recover: [FISTS_UP] },
    seconds: { windUp: 0.05, strike: 0.1, recover: 0.1 }, lunge: 0.6,
  },
  // whole shoulder behind it
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-22, -18, [36, -8, 88], [-38, -26, 66], [86, 92], [-95, 60])], recover: [FISTS_UP] },
    seconds: { windUp: 0.09, strike: 0.15, recover: 0.1 }, lunge: 1.6,
  },
  // hooked, elbow out
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-8, -12, [22, -10, 88], [-26, -16, 78], [70, 128], [-60, 95])], recover: [FISTS_UP] },
    seconds: { windUp: 0.08, strike: 0.14, recover: 0.1 }, lunge: 1,
  },
  // ducking under
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-30, -34, [48, -20, 88], [-26, -44, 66], [92, 104], [-66, 84])], recover: [FISTS_UP] },
    seconds: { windUp: 0.08, strike: 0.14, recover: 0.1 }, lunge: 1.2,
  },
];

const HEAVY_PUNCHES: Move[] = [
  // lunging to the body
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-19, -26, [59, 2, 85], [-36, -55, 41], [66, 74], [-61, 64])], recover: [] },
    seconds: { windUp: 0.1, strike: 0.17, recover: 0.12 }, lunge: 2.2,
  },
  // lunging to the head
  {
    drawings: { windUp: [FISTS_UP], strike: [pose(-20, -14, [59, -8, 85], [-42, -56, 40], [104, 118], [-39, 90])], recover: [] },
    seconds: { windUp: 0.1, strike: 0.17, recover: 0.12 }, lunge: 2.2,
  },
  {
    drawings: {
      windUp: [
        pose(6, -14, [48, 0, 90], [-4, -53, 55], [10, 70], [-46, 14]),
        pose(-18, -28, [53, -10, 90], [-29, -52, 50], [14, 36], [-62, -48]),
      ],
      strike: [
        pose(-26, -16, [50, -28, 90], [-44, -56, 40], [58, 135], [-74, -42]),
        pose(-6, 8, [32, -6, 90], [-26, -36, 60], [95, 173], [-36, -26]),
        pose(6, 22, [24, -2, 90], [-20, -24, 75], [155, 185], [-24, -20]),
      ],
      recover: [pose(2, 5, [28, -8, 90], [-12, -18, 85], [70, 170], [-40, 2])],
    },
    seconds: { windUp: 0.13, strike: 0.22, recover: 0.14 }, lunge: 2.2,
  },
];

const QUICK_SECONDS = { windUp: 0.07, strike: 0.14, recover: 0.1 };
// up with the knee, then out with the foot and the hips behind it. the standing leg tips forward over its heel
const KNEE_SECONDS = { windUp: 0.12, strike: 0.17, recover: 0.1 };
const kneeFirst = (knee: number, thigh: number, shin: number, back: number): Move => ({
  drawings: {
    windUp: [pose(-4, -10, [knee, knee - 125, 55], [6, -10, 86], [-24, 56], [44, 136])],
    strike: [pose(back, -12, [thigh, shin, shin + 56], [-15, -19, 84], [-44, 6], [58, 128])],
    recover: [pose(2, -10, [knee - 12, knee - 110, 62], [-6, -14, 86], [-30, 44], [50, 134])],
  },
  seconds: KNEE_SECONDS,
});
export const SHIN_KICK: Move = { ...kneeFirst(98, 66, 62, 4), close: 0.1 };
// the knee up high, and all of his weight behind the heel
export const STOMP: Move = {
  drawings: {
    windUp: [pose(8, 0, [128, 4, 84], [4, -6, 88], [70, 130], [-60, -10])],
    strike: [pose(-12, -30, [34, 6, 84], [14, -38, 84], [-40, 10], [30, 100])],
    recover: [pose(-4, -14, [70, -20, 80], [0, -14, 86], [10, 80], [20, 90])],
  },
  seconds: { windUp: 0.2, strike: 0.2, recover: 0.16 }, floored: 0.3, blow: { damage: 18, launch: [0, 1.7], spin: 0, knockdown: false },
};
// the toe in his ribs
export const FLOOR_KICK: Move = {
  drawings: {
    windUp: [pose(-4, -14, [84, -34, 70], [6, -8, 88], [40, 100], [-20, 60])],
    strike: [pose(4, -20, [70, 30, 84], [-10, -18, 84], [-30, 20], [44, 110]), pose(6, -22, [44, 26, 84], [-10, -18, 84], [-30, 20], [44, 110])],
    recover: [],
  },
  seconds: { windUp: 0.12, strike: 0.15, recover: 0.12 }, floored: 0.38, blow: { damage: 7, launch: [1.1, 0.5], spin: 0, knockdown: false },
};
export const STOMACH_KICK = kneeFirst(108, 92, 88, 10);
export const CHEST_KICK = kneeFirst(120, 110, 106, 18);
export const FACE_KICK = kneeFirst(150, 152, 160, 24);
// on one leg, heel folded in by his hip, ready for the next one
const HANGING: Pose = pose(6, -8, [122, -20, 50], [0, -6, 86], [18, 146], [42, 150]);
// nobody stands still like that: the knee drifts, his back and arms make up for it. two rhythms, so it never repeats
export function hangingAt(seconds: number): Pose {
  const drift = 0.65 * Math.sin(seconds * 4.3) + 0.35 * Math.sin(seconds * 7.1 + 1), late = 0.65 * Math.sin(seconds * 4.3 - 0.7) + 0.35 * Math.sin(seconds * 7.1 + 0.3);
  return {
    ...HANGING, torso: HANGING.torso + 4 * late, head: HANGING.head - 2 * late, nearThigh: HANGING.nearThigh + 9 * drift, nearShin: HANGING.nearShin + 13 * late, nearFoot: HANGING.nearFoot + 13 * late,
    farThigh: HANGING.farThigh + 2 * late, farShin: HANGING.farShin - 3 * drift, nearUpperArm: HANGING.nearUpperArm - 9 * late, nearForearm: HANGING.nearForearm - 7 * drift, farUpperArm: HANGING.farUpperArm + 8 * drift, farForearm: HANGING.farForearm + 5 * late,
  };
}
// from there only the shin has to go anywhere, but the head takes a higher knee
const fromHanging = (spot: Spot, knee: number, leg: number, back: number, windUp: number, strike = 0.13): Move => ({
  drawings: {
    windUp: [{ ...HANGING, torso: HANGING.torso + back / 3, nearThigh: knee, nearShin: knee - 142 }],
    strike: [pose(back, -10, [leg, leg - 3, leg + 52], [-8, -14, 85], [-40, 40], [56, 134])], recover: [HANGING],
  },
  seconds: { windUp, strike, recover: 0.1 }, spot,
});
export const HANGING_KICKS: Move[] = [fromHanging('groin', 112, 88, 8, 0.03), fromHanging('chest', 124, 114, 18, 0.03), fromHanging('head', 146, 142, 28, 0.07, 0.18)];
export const STOP_KICK: Move = {
  drawings: {
    windUp: [pose(4, -8, [74, -34, 70], [2, -10, 86], [-24, 70], [46, 136])], strike: [pose(18, -8, [56, 46, 150], [-8, -18, 84], [-44, 0], [56, 130])],
    recover: [pose(4, -8, [52, -24, 70], [-2, -12, 86], [-20, 60], [48, 134])],
  },
  seconds: QUICK_SECONDS, spot: 'leg', wants: true,
};
export const LIGHT_KICKS: Move[] = [
  // thrust
  {
    drawings: {
      windUp: [pose(0, -5, [100, -5, 60], [-2, -10, 85], [-26, 60], [56, 140])],
      strike: [pose(7, -15, [88, 85, 140], [-1, -11, 85], [-26, 23], [56, 121])],
      recover: [pose(3, -12, [85, 10, 70], [0, -7, 85], [-29, 60], [60, 140])],
    },
    seconds: QUICK_SECONDS,
  },
  {
    drawings: {
      windUp: [pose(-10, -20, [89, -53, 45], [3, -10, 88], [-60, 0], [10, 9])],
      strike: [pose(20, 12, [112, 94, 150], [-19, -28, 85], [-37, -13], [62, 87])],
      recover: [pose(8, 0, [70, 10, 80], [-10, -20, 88], [-36, -10], [42, 41])],
    },
    seconds: QUICK_SECONDS,
  },
  // short, to the stomach
  {
    drawings: {
      windUp: [pose(-6, -12, [70, -30, 50], [-2, -14, 86], [-30, 50], [50, 130])],
      strike: [pose(9, -14, [94, 80, 134], [-6, -14, 86], [-34, 30], [52, 125])],
      recover: [pose(0, -10, [50, -10, 70], [-3, -10, 86], [-28, 40], [50, 120])],
    },
    seconds: QUICK_SECONDS,
  },
  STOMACH_KICK, CHEST_KICK,
  // the sole down on his knee, leaning away from it
  STOP_KICK,
];

const KICK_SECONDS = { windUp: 0.12, strike: 0.18, recover: 0.16 };
export const STANDING_KICKS: Move[] = [
  {
    drawings: {
      windUp: [pose(-4, -8, [66, -2, 60], [0, -8, 80], [-52, -8], [29, 95])],
      strike: [
        pose(8, -6, [108, 100, 140], [-5, -7, 88], [-75, -28], [62, 158]),
        pose(12, -8, [127, 118, 160], [-4, -10, 88], [-40, -8], [65, 103]),
      ],
      recover: [pose(11, 6, [64, 11, 62], [-4, -15, 88], [-49, 12], [38, 80])],
    },
    seconds: KICK_SECONDS,
  },
  // to the head
  {
    drawings: {
      windUp: [pose(10, -8, [105, 10, 60], [8, -18, 85], [-20, 60], [55, 150])],
      strike: [pose(16, -20, [138, 141, 165], [22, -15, 85], [-38, 23], [40, 130])],
      recover: [pose(12, -13, [75, 15, 70], [15, -16, 85], [-14, 20], [-10, 109])],
    },
    seconds: KICK_SECONDS,
  },
  // leaning away
  {
    drawings: {
      windUp: [pose(8, 0, [95, 5, 60], [-5, -15, 85], [-30, 0], [20, 80])],
      strike: [
        pose(34, 8, [120, 108, 146], [-14, -30, 82], [-42, -16], [72, 70]),
        pose(29, -3, [101, 84, 115], [-20, -38, 82], [-60, -28], [63, 73]),
      ],
      recover: [pose(22, 5, [72, 45, 99], [-20, -36, 80], [-42, -16], [54, 73])],
    },
    seconds: KICK_SECONDS,
  },
];

// Kicks that never put the foot down where the last one went
export const SIDE_THRUST: Move = {
  drawings: {
    windUp: [pose(2, -6, [84, -40, 40], [-2, -8, 88], [40, 110], [-30, 20])],
    strike: [pose(20, -4, [104, 80, 120], [-6, -10, 88], [92, 96], [-86, -70]), pose(26, 0, [96, 100, 146], [-8, -12, 88], [96, 90], [-90, -84])],
    recover: [pose(8, -4, [80, -10, 60], [-4, -8, 88], [60, 100], [-50, -20])],
  },
  seconds: KICK_SECONDS,
};
export const HIGH_ROUND: Move = {
  drawings: {
    windUp: [pose(6, -4, [88, -30, 40], [2, -6, 88], [80, 110], [-40, 10])],
    strike: [pose(34, 10, [124, 108, 150], [-6, -10, 88], [40, 140], [-60, -90]), pose(40, 18, [126, 124, 166], [-8, -10, 88], [30, 150], [-70, -100])],
    recover: [pose(14, 0, [88, -4, 60], [-2, -8, 88], [70, 110], [-50, -10])],
  },
  seconds: { ...KICK_SECONDS, strike: 0.2 },
};
// one cheek and then the other, without putting the foot down
const slap = (windUp: Pose, strike: Pose): Move => ({ drawings: { windUp: [windUp], strike: [strike], recover: [] }, seconds: { windUp: 0.1, strike: 0.15, recover: 0.12 }, close: 0.16 });
const [SLAPPED_IN, SLAPPED_OUT] = [pose(14, -8, [142, 150, 200], [-4, -8, 88], [70, 110], [-44, -20]), pose(20, -2, [150, 138, 150], [-6, -10, 88], [40, 60], [-60, -40])];
export const SLAPS: [Move, Move] = [slap(pose(4, -10, [112, -10, 50], [2, -6, 88], [50, 110], [-30, 20]), SLAPPED_IN), slap(pose(10, -10, [118, 86, 130], [0, -8, 88], [60, 100], [-40, -10]), SLAPPED_OUT)];
// up off the ground, one knee and then the other foot
export const LEAPING_KICK: Move = {
  drawings: {
    windUp: [pose(-22, -14, [70, -40, 88], [-12, -66, 60], [-50, 20], [-60, 10])],
    strike: [
      pose(-6, -8, [30, -50, 20], [98, -10, 50], [90, 120], [-60, -20]), pose(6, -6, [66, -40, 30], [60, -40, 30], [60, 100], [-30, 20]),
      pose(18, -8, [106, 106, 152], [20, -60, 10], [-60, -20], [80, 110]), pose(16, -6, [100, 98, 146], [18, -56, 20], [-60, -20], [80, 110]), pose(-6, -8, [36, -14, 86], [6, -34, 70], [-30, 10], [40, 80]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.14, strike: 0.52, recover: 0.16 }, leaps: 3.4, aloft: 1.6, late: 0.16,
};
const TOUCHING_DOWN = pose(-6, -8, [36, -14, 86], [6, -34, 70], [-30, 10], [40, 80]);
// leaning right back, and the sole of his foot straight up under the chin
export const SUPERKICK: Move = {
  drawings: {
    windUp: [pose(4, -8, [112, 4, 60], [2, -10, 86], [-20, 60], [40, 120])],
    strike: [pose(34, 12, [134, 136, 222], [-10, -18, 84], [-60, -30], [70, 100]), pose(38, 14, [138, 140, 226], [-12, -20, 84], [-70, -40], [76, 104])],
    recover: [pose(12, -2, [92, -4, 64], [-4, -12, 86], [-20, 50], [40, 110])],
  },
  seconds: { windUp: 0.22, strike: 0.2, recover: 0.18 }, spot: 'head',
};
// a blur of kicks on one leg, as Chun-Li does
const FLUTTER = [pose(14, -8, [116, 106, 160], [-8, -14, 86], [-40, 20], [60, 120]), pose(8, -8, [112, 40, 100], [-6, -12, 86], [-40, 20], [60, 120])] as const;
export const LIGHTNING_LEGS: Move = {
  drawings: { windUp: [pose(4, -8, [110, -10, 60], [0, -10, 86], [-30, 40], [50, 130])], strike: [...FLUTTER, ...FLUTTER, ...FLUTTER, FLUTTER[0]], recover: [pose(4, -8, [90, -10, 60], [-2, -12, 86], [-20, 50], [40, 120])] },
  seconds: { windUp: 0.12, strike: 0.5, recover: 0.16 }, twice: true, wants: true, blow: { damage: 7, launch: [0.5, 0], spin: 0, knockdown: false },
};
// off both feet from where he stands, the knee first and all of him behind it, Muay Thai
export const FLYING_KNEE: Move = {
  drawings: {
    windUp: [pose(-18, -12, [60, -40, 88], [-14, -60, 66], [60, 90], [50, 84])],
    strike: [pose(6, -8, [112, -20, 30], [-20, -50, 0], [120, 130], [110, 124]), pose(14, -8, [124, -20, 30], [-34, -62, -10], [74, 60], [66, 56]), pose(14, -8, [124, -20, 30], [-34, -62, -10], [70, 56], [62, 52]), TOUCHING_DOWN],
    recover: [],
  },
  seconds: { windUp: 0.14, strike: 0.5, recover: 0.16 }, leaps: 3.4, aloft: 1.4, joint: 'nearThigh', close: 0.3, whole: true,
};
// both elbows up, off the ground, and down through the top of his head, Ong-Bak
export const ELBOW_CRUSH: Move = {
  drawings: {
    windUp: [pose(-20, -14, [60, -40, 88], [-14, -60, 66], [-40, 20], [-30, 30])],
    strike: [pose(14, 10, [90, -40, 40], [50, -70, 20], [176, 300], [170, 296]), pose(-10, -14, [80, -30, 50], [30, -60, 30], [130, 264], [124, 260]), pose(-40, -30, [50, -30, 70], [10, -50, 60], [76, 210], [70, 204]), TOUCHING_DOWN],
    recover: [],
  },
  seconds: { windUp: 0.16, strike: 0.5, recover: 0.18 }, leaps: 3.6, aloft: 0.8, joint: 'nearUpperArm', whole: true, wants: true,
  blow: { damage: 18, launch: [0.6, -0.8], spin: 0, knockdown: false, buckles: true },
};
// sweep the leg: the front one, out from under him
export const LEG_SWEEP: Move = {
  drawings: {
    windUp: [pose(-6, -10, [60, -30, 50], [2, -12, 86], [40, 110], [-20, 60])],
    strike: [pose(18, -10, [62, 60, 116], [-10, -20, 84], [-30, 20], [60, 110]), pose(24, -8, [40, 38, 100], [-12, -22, 82], [-40, 10], [70, 110])],
    recover: [pose(4, -10, [40, -10, 70], [-4, -14, 86], [-10, 60], [40, 110])],
  },
  seconds: { windUp: 0.12, strike: 0.18, recover: 0.16 }, spot: 'leg', wants: true, throws: true, blow: { damage: 10, launch: [-0.4, 2.2], spin: 6, knockdown: true },
};
// spun up into the air, and out of the tuck comes the other foot
export const BOSS_SPIN: Move = {
  drawings: {
    windUp: [pose(-6, 0, [30, -30, 60], [-10, -20, 88], [-60, -20], [160, 200]), pose(4, 4, [50, -60, 20], [-4, -10, 88], [120, 160], [-80, -40])],
    strike: [
      pose(8, -6, [104, 106, 156], [-2, -20, 60], [100, 130], [-50, 0]), pose(-4, -10, [92, 30, 80], [40, -40, 40], [84, 90], [-30, 30]),
      pose(-12, -16, [80, -30, 40], [84, -20, 50], [70, 130], [60, 120]),
      pose(16, -4, [44, -54, 20], [112, 112, 160], [-50, -10], [96, 100]), pose(18, -4, [30, -56, 20], [106, 104, 152], [-70, -30], [90, 94]),
      pose(-8, -8, [40, -18, 84], [16, -34, 70], [-30, 20], [50, 90]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.22, strike: 0.58, recover: 0.16 }, spins: [0.04, 0.6], leaps: 4, aloft: 2, late: 0.26, close: 0.1,
};

// round with his back to them and out on the other side, foot tucked up clear of the floor
const SPIN = [pose(-2, 0, [34, -48, 50], [-4, -12, 88], [12, 20], [-12, -5]), pose(6, -6, [22, -78, 20], [4, -6, 88], [-44, -14], [42, 70])];
const SPIN_SECONDS = { windUp: 0.24, strike: 0.2, recover: 0.18 };
export const SPINNING_BACK_KICK: Move = {
  drawings: {
    windUp: [...SPIN, pose(22, 8, [98, -20, 60], [0, -10, 86], [-66, -24], [50, 108])],
    strike: [pose(42, 16, [101, 100, 152], [-14, -20, 84], [-62, -24], [70, 62])],
    recover: [pose(18, 4, [70, -10, 70], [-6, -16, 86], [-40, 10], [46, 100])],
  },
  seconds: SPIN_SECONDS, spins: [0, 0.34],
};
export const SPINNING_HEEL_KICK: Move = {
  drawings: {
    windUp: [...SPIN, pose(16, 0, [110, -14, 60], [2, -10, 86], [-70, -40], [60, 96])],
    strike: [pose(32, 10, [132, 126, 168], [-8, -16, 84], [-84, -60], [84, 90]), pose(36, 12, [142, 144, 180], [-12, -20, 84], [-50, -30], [40, 70])],
    recover: [pose(14, 0, [72, 6, 74], [-6, -16, 86], [-30, 10], [40, 96])],
  },
  seconds: SPIN_SECONDS, spins: [0, 0.34],
};
// up on his toes, back to the target, the knee comes round and the heel hooks across the head while he drops away from it
export const SPINNING_HOOK_KICK: Move = {
  drawings: {
    windUp: [pose(-4, -4, [28, -6, 70], [-10, -14, 70], [50, 120], [-20, 40]), ...SPIN.slice(1), pose(20, 4, [104, -30, 50], [2, -8, 86], [-50, 20], [44, 110])],
    strike: [
      pose(44, 14, [122, 112, 160], [-6, -12, 86], [-70, -20], [60, 120]),
      pose(56, 18, [140, 140, 184], [-10, -14, 86], [-60, 0], [76, 130]),
      pose(52, 16, [138, 130, 176], [-10, -14, 86], [-50, 10], [70, 130]),
      pose(40, 10, [122, 50, 100], [-8, -14, 86], [-40, 30], [56, 130]),
    ],
    recover: [pose(14, 0, [76, -30, 50], [-4, -12, 86], [-20, 70], [30, 130])],
  },
  seconds: { windUp: 0.28, strike: 0.3, recover: 0.18 }, spins: [0, 0.38],
};
// The leg is out while he is still coming round, so it is seen going all the way. Nobody is hurt until it is in front of him again.
const [ROUND_KNEE, ROUND_LOW] = [pose(8, 0, [84, -40, 40], [0, -8, 88], [70, 120], [-60, -20]), pose(-20, -8, [70, -30, 60], [6, -46, 76], [60, 90], [-70, -40])];
// a roundhouse the long way, level with his head
export const WHEEL_KICK: Move = {
  drawings: {
    windUp: [pose(-6, -4, [30, -34, 60], [-10, -16, 88], [60, 110], [-40, 10]), ROUND_KNEE],
    strike: [pose(26, 4, [104, 100, 154], [-4, -8, 88], [80, 90], [-80, -60]), pose(34, 8, [122, 120, 166], [-8, -12, 88], [60, 70], [-84, -70]), pose(36, 10, [126, 122, 168], [-8, -12, 88], [40, 60], [-80, -60]), pose(24, 4, [104, 60, 120], [-6, -12, 88], [30, 70], [-50, -10])],
    recover: [pose(10, 0, [76, -10, 64], [-4, -12, 86], [-20, 50], [30, 110])],
  },
  seconds: { windUp: 0.2, strike: 0.34, recover: 0.16 }, spins: [0.02, 0.44], late: 0.18,
};
// once round low, and once more with the same leg up at his head
export const CORKSCREW_KICK: Move = {
  drawings: {
    windUp: [pose(-14, -8, [44, -50, 60], [-6, -40, 80], [40, 100], [-50, 0]), ROUND_LOW],
    strike: [
      pose(4, 0, [70, 60, 130], [6, -36, 80], [70, 80], [-80, -60]), pose(10, 0, [80, 74, 134], [2, -20, 86], [80, 90], [-84, -70]), pose(22, 4, [98, 92, 146], [-4, -12, 88], [90, 100], [-88, -80]),
      pose(34, 8, [122, 118, 166], [-8, -12, 88], [60, 80], [-80, -60]), pose(40, 10, [134, 132, 176], [-8, -12, 88], [40, 60], [-80, -60]), pose(24, 4, [104, 50, 110], [-6, -12, 88], [30, 70], [-50, -10]),
    ],
    recover: [pose(10, 0, [76, -10, 64], [-4, -12, 86], [-20, 50], [30, 110])],
  },
  seconds: { windUp: 0.2, strike: 0.6, recover: 0.18 }, spins: [0.02, 0.7], turns: 2, late: 0.47, wants: true,
};
// off the ground and round again up there
export const TORNADO_KICK: Move = {
  drawings: {
    windUp: [pose(-16, -8, [60, -40, 88], [-14, -60, 66], [-50, 10], [-60, 0])],
    strike: [
      pose(-4, -4, [100, -20, 50], [10, -60, 20], [120, 150], [-70, -30]), pose(10, 0, [70, -40, 30], [50, -50, 30], [90, 120], [-60, -20]), pose(24, 4, [106, 104, 156], [30, -70, 0], [70, 90], [-80, -50]),
      pose(32, 8, [122, 120, 168], [24, -70, 0], [50, 70], [-84, -60]), pose(30, 6, [118, 114, 164], [20, -60, 10], [40, 60], [-80, -50]), pose(-4, -6, [44, -14, 84], [8, -34, 70], [-30, 20], [44, 90]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.16, strike: 0.62, recover: 0.16 }, spins: [0.04, 0.62], turns: 2, leaps: 4, aloft: 1.8, late: 0.42, close: 0.1,
};
// back to him, and the heel straight in under his ribs. short enough for a quick one
export const TURNING_HEEL: Move = {
  drawings: {
    windUp: [pose(4, 0, [70, -50, 40], [0, -8, 88], [50, 120], [-40, 40])],
    strike: [pose(18, 4, [90, 40, 110], [-4, -12, 88], [40, 80], [-60, -20]), pose(30, 10, [98, 96, 154], [-8, -16, 86], [-40, 0], [60, 90]), pose(30, 10, [98, 96, 154], [-8, -16, 86], [-50, -10], [60, 90])],
    recover: [pose(8, -4, [66, -20, 64], [-2, -10, 86], [-20, 60], [40, 110])],
  },
  seconds: { windUp: 0.08, strike: 0.24, recover: 0.12 }, spins: [0, 0.24], late: 0.1,
};

// the leg goes all the way up first, and it is the heel coming down that hurts
export const AXE_KICK: Move = {
  drawings: {
    windUp: [pose(2, -8, [118, 20, 60], [2, -10, 86], [-36, 30], [48, 130]), pose(14, -4, [144, 148, 176], [-2, -10, 86], [-58, -20], [56, 110])],
    strike: [pose(6, -12, [138, 140, 190], [-8, -16, 84], [-30, 10], [40, 110]), pose(-12, -22, [96, 92, 170], [-14, -24, 80], [-10, 50], [20, 100]), pose(-18, -24, [62, 54, 130], [-16, -28, 78], [-4, 60], [14, 104])],
    recover: [pose(-10, -14, [34, 8, 88], [-14, -22, 84], [-6, 60], [20, 120])],
  },
  seconds: { windUp: 0.24, strike: 0.2, recover: 0.16 },
};
// the sole of the foot and everything he weighs
export const PUSH_KICK: Move = {
  drawings: {
    windUp: [pose(6, -10, [126, 4, 70], [4, -10, 86], [-30, 50], [50, 130])],
    strike: [pose(26, -4, [97, 95, 172], [-20, -26, 82], [-54, -16], [30, 84])],
    recover: [pose(8, -8, [80, -8, 70], [-8, -16, 86], [-30, 40], [48, 126])],
  },
  seconds: { windUp: 0.16, strike: 0.22, recover: 0.16 },
};
// with nothing but air behind him
export const PUSHED_OFF: Move = { ...PUSH_KICK, throws: true, blow: { damage: 15, launch: [7.5, 2], spin: 2, knockdown: true } };

// knee to the chest, then laid out flat behind the heel
export const SIDE_KICK: Move = {
  drawings: {
    windUp: [pose(14, -4, [118, 24, 70], [0, -10, 86], [40, 110], [20, 130])],
    strike: [pose(46, 24, [100, 99, 158], [-12, -20, 84], [74, 78], [-70, -20])],
    recover: [pose(14, -2, [96, 6, 70], [-4, -14, 86], [30, 110], [20, 130])],
  },
  seconds: { windUp: 0.15, strike: 0.21, recover: 0.16 },
};
// past his ear, and back into it with the heel
// a run-up and straight up between the legs
// all of a straight leg into his thigh
export const LOW_ROUND: Move = {
  drawings: {
    windUp: [pose(-6, -6, [-4, -70, 20], [8, -8, 88], [60, 130], [30, 120]), pose(4, -8, [72, -40, 50], [0, -12, 88], [20, 80], [50, 130])],
    strike: [pose(16, -6, [66, 60, 114], [-8, -16, 86], [-50, -20], [70, 130]), pose(18, -4, [64, 62, 118], [-10, -18, 84], [-60, -30], [64, 126])],
    recover: [pose(4, -8, [50, -20, 60], [-6, -14, 86], [-10, 60], [50, 130])],
  },
  seconds: { windUp: 0.2, strike: 0.2, recover: 0.14 }, spot: 'leg', wants: true,
};
// goes for the stomach, and turns up over his guard at the knee
export const QUESTION_MARK: Move = {
  drawings: {
    windUp: [pose(4, -8, [92, -10, 50], [0, -10, 86], [-20, 70], [50, 136])],
    strike: [pose(12, -6, [104, 30, 90], [-4, -12, 86], [-34, 40], [54, 130]), pose(26, 2, [136, 60, 120], [-8, -16, 85], [-50, 0], [60, 126]), pose(32, 6, [138, 130, 176], [-10, -18, 84], [-60, -20], [64, 120])],
    recover: [pose(12, -4, [96, -10, 60], [-4, -12, 86], [-20, 60], [50, 130])],
  },
  seconds: { windUp: 0.16, strike: 0.26, recover: 0.16 }, late: 0.13,
};
export const GROIN_KICK: Move = {
  drawings: {
    windUp: [pose(-8, -8, [-12, -104, -14], [8, -10, 88], [54, 96], [-50, -10]), pose(-2, -10, [44, -60, 30], [2, -10, 87], [10, 60], [0, 50])],
    strike: [pose(16, -16, [92, 90, 142], [-12, -18, 85], [-58, -20], [70, 110])],
    recover: [pose(4, -10, [64, 0, 74], [-6, -12, 86], [-30, 30], [44, 110])],
  },
  seconds: { windUp: 0.26, strike: 0.2, recover: 0.2 }, spot: 'groin', blow: { damage: 24, launch: [0.2, 1.5], spin: 0, knockdown: false, topples: true },
};
export const HOOK_KICK: Move = {
  drawings: {
    windUp: [pose(12, -4, [116, 20, 70], [2, -10, 86], [30, 110], [16, 136])],
    strike: [pose(34, 12, [136, 140, 176], [-10, -18, 84], [-50, -20], [50, 90]), pose(34, 12, [130, 92, 120], [-12, -20, 84], [-60, -30], [40, 80])],
    recover: [pose(14, 0, [92, 0, 70], [-4, -14, 86], [-20, 60], [26, 120])],
  },
  seconds: { windUp: 0.16, strike: 0.24, recover: 0.16 },
};

// round on one foot with his arms out, and the leg up past a face
const ROUND_AGAIN = [pose(-2, 4, [40, -62, 20], [-6, -6, 88], [84, 78], [-78, -34]), pose(12, 4, [48, -84, 0], [-8, 4, 88], [138, 164], [-50, -20])];
export const CRESCENT_KICK: Move = {
  drawings: {
    windUp: ROUND_AGAIN,
    strike: [pose(12, 0, [128, 96, 150], [-10, -4, 88], [100, 134], [-60, -20]), pose(16, -2, [140, 142, 176], [-16, -4, 88], [96, 120], [-70, -30])],
    recover: [pose(2, 0, [92, 34, 90], [-4, -6, 88], [82, 96], [-40, -10])],
  },
  seconds: SPIN_SECONDS, spins: [0, 0.34],
};
// the same, but the floor is gone, and it is the other leg that lands
export const WHIRLWIND_KICK: Move = {
  drawings: {
    windUp: ROUND_AGAIN,
    strike: [
      pose(14, 0, [126, 124, 170], [10, -40, 30], [98, 130], [-60, -20]), pose(8, 0, [122, 118, 164], [30, -60, 20], [90, 110], [-50, -10]),
      pose(-8, -4, [66, -28, 40], [60, -34, 40], [60, 100], [40, 110]),
      pose(14, 0, [40, -60, 10], [112, 110, 158], [-60, -20], [90, 110]), pose(16, 0, [20, -50, 30], [108, 104, 150], [-70, -30], [84, 90]),
      pose(-6, -4, [40, -20, 80], [20, -30, 70], [-30, 20], [50, 90]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.24, strike: 0.6, recover: 0.16 }, spins: [0, 0.54], leaps: 3.8, aloft: 2.4, late: 0.26, close: 0.1,
};

// backwards over his own head, the foot going up under somebody's chin on the way
const overhead = (turned: number, thigh: number, shin: number, tuck: number): Pose =>
  pose(turned, turned, [turned + thigh, turned + shin, turned + shin + 50], [turned + tuck, turned + tuck - 70, turned + tuck - 20], [turned - 50, turned - 20], [turned + 40, turned + 70]);
export const FLIP_KICK: Move = {
  drawings: {
    windUp: [pose(-14, -10, [40, -50, 40], [30, -50, 40], [-60, -20], [-50, -10])],
    strike: [overhead(30, 80, 76, 40), overhead(100, 84, 80, 60), overhead(190, 90, 40, 90), overhead(280, 96, -10, 96), overhead(345, 50, -20, 30), overhead(360, 30, -12, 4)],
    recover: [],
  },
  seconds: { windUp: 0.05, strike: 0.56, recover: 0.14 }, aloft: 0, flips: true,
};

// a blade in line with the arm
export const IN_LINE = -90;

// Showing off, with nothing in his hands and with something in the near one
// puffs is when he blows, in seconds
export interface Taunt { drawings: Pose[]; seconds: number; whole?: true; wrist?: number; puffs?: number }
const COME = pose(-2, -4, [20, 6, 88], [-14, -16, 88], [70, 96], [-26, 100]), HERE = { ...COME, nearForearm: 158 };
const FLOURISHED = { torso: -2, head: -6 };
// everything from his heels up into both palms, and nothing comes out
const [GATHERING, RELEASED, PUZZLED, SHRUG] = [
  pose(-10, -14, [46, -20, 88], [-28, -44, 72], [-50, 30], [-40, 36]), pose(-20, -10, [56, -10, 88], [-40, -48, 50], [88, 94], [80, 88]),
  pose(-2, -34, [24, -2, 88], [-16, -20, 86], [44, 112], [36, 108]), pose(4, -14, [20, 6, 88], [-14, -16, 88], [24, 92], [-24, 70]),
];
// fist in palm
const [GREETING, BOWED] = [pose(-4, -8, [14, 2, 88], [-8, -10, 88], [56, 128], [46, 124]), pose(-34, -44, [18, 4, 88], [-4, -8, 88], [40, 112], [30, 108])];
const HOPPING = pose(4, 12, [20, 2, 78], [-12, -22, 70], [166, 178], [160, 174]), CHAMPION = pose(-4, 4, [32, -14, 88], [-8, -36, 78], [84, 172], [60, 160]);
// bent over backwards, with a gun pointed at him
const LEANT_BACK = pose(70, 88, [46, -32, 88], [26, -46, 88], [-20, -10], [-40, -30]);
export const BULLET_LEAN: Taunt & { sinks: true } = { drawings: [LEANT_BACK, { ...LEANT_BACK, nearUpperArm: -44, farUpperArm: -10 }, { ...LEANT_BACK, nearUpperArm: 4, farUpperArm: -60 }, LEANT_BACK], seconds: 1.5, whole: true, sinks: true };
// what he found, held up for everybody to see
export const FOUND: Taunt = { drawings: Array(3).fill(pose(6, 20, [20, 6, 88], [-14, -16, 88], [172, 178], [-24, -10])), seconds: 1.1, wrist: IN_LINE };

export const TAUNTS: Record<'fists' | 'blade' | 'pistol', Taunt[]> = {
  fists: [
    // come here, with four fingers
    { drawings: [COME, COME, HERE, COME, HERE, COME, COME], seconds: 1.5 },
    // thumb across the nose
    { drawings: [pose(-8, -10, [20, 6, 88], [-14, -16, 88], [30, 172], [-30, 118]), pose(-10, 6, [20, 6, 88], [-14, -16, 88], [44, 176], [-30, 118]), pose(-6, -14, [20, 6, 88], [-14, -16, 88], [70, 120], [-30, 118])], seconds: 0.9 },
    // one shoulder, then the other, and the neck
    { drawings: [pose(4, 24, [20, 6, 88], [-14, -16, 88], [-10, 40], [10, 40]), pose(2, -30, [20, 6, 88], [-14, -16, 88], [-20, 30], [20, 50]), pose(6, 22, [20, 6, 88], [-14, -16, 88], [-14, 40], [6, 36]), pose(-4, -8, [20, 6, 88], [-14, -16, 88], [24, 100], [-24, 100])], seconds: 1.4 },
    // the crane again, on one leg until somebody comes
    { drawings: [pose(0, -4, [84, -8, 50], [2, -4, 88], [100, 40], [-100, -40]), pose(2, -6, [96, -14, 40], [2, -4, 88], [122, 62], [-122, -62]), pose(0, -4, [90, -10, 46], [2, -4, 88], [112, 48], [-112, -48]), pose(2, -6, [96, -14, 40], [2, -4, 88], [122, 62], [-122, -62])], seconds: 1.8, whole: true },
    { drawings: [GATHERING, GATHERING, RELEASED, RELEASED, RELEASED, PUZZLED, PUZZLED, SHRUG], seconds: 2.2, whole: true },
    { drawings: [GREETING, BOWED, BOWED, GREETING], seconds: 1.4, whole: true },
    // as if he had just run up all the stairs in town
    { drawings: [CHAMPION, HOPPING, CHAMPION, HOPPING, CHAMPION, HOPPING], seconds: 1.5, whole: true },
  ],
  blade: [
    // a figure of eight
    { drawings: [[60, 120], [120, 170], [70, 40], [10, -20], [60, 120], [120, 170], [60, 90]].map(([upper, fore]) => ({ ...COME, ...FLOURISHED, nearUpperArm: upper!, nearForearm: fore! })), seconds: 1.2 },
    // upright in front of his face, and down to the side
    { drawings: [[40, 172], [40, 172], [84, 100], [40, 20]].map(([upper, fore]) => ({ ...COME, ...FLOURISHED, nearUpperArm: upper!, nearForearm: fore! })), seconds: 1.3 },
  ],
  // the barrel up to his lips
  pistol: [{ drawings: [{ ...COME, nearUpperArm: 44, nearForearm: 150 }, { ...COME, head: -14, nearUpperArm: 50, nearForearm: 160 }, { ...COME, nearUpperArm: 44, nearForearm: 150 }], seconds: 1.2 }],
};

// the same from the ground, out of the knees
export const FLASH_KICK: Move = {
  ...FLIP_KICK,
  drawings: { ...FLIP_KICK.drawings, windUp: [pose(-26, -20, [66, -44, 90], [30, -66, 70], [-70, -30], [-60, -20])] },
  seconds: { windUp: 0.13, strike: 0.6, recover: 0.14 }, leaps: 4.4, close: 0.3,
};

// forwards, over somebody else's
export const VAULT: Move = {
  drawings: {
    windUp: [pose(-16, -4, [50, -50, 20], [-20, -60, 0], [110, 120], [90, 110])],
    strike: [overhead(-60, 10, -50, 40), overhead(-130, 20, -40, 60), overhead(-200, 40, -30, 80), overhead(-275, 60, -20, 70), overhead(-335, 50, -10, 30), overhead(-360, 34, -14, 0)],
    recover: [],
  },
  seconds: { windUp: 0.05, strike: 0.72, recover: 0.16 }, aloft: 0, flips: true, vaults: true, whole: true,
};

const TUCKED = pose(-6, -10, [96, -24, 50], [52, -58, 20], [-40, 30], [40, 120]);
const LANDING = pose(-4, -8, [36, -10, 86], [6, -30, 70], [-30, 10], [30, 70]);
const JUMP_SECONDS = { windUp: 0.12, strike: 0.44, recover: 0.12 };
const jumpKick = (...strike: Pose[]): Move => ({ drawings: { windUp: [TUCKED], strike: [...strike, ...strike, LANDING], recover: [] }, seconds: JUMP_SECONDS, aloft: 0 });
const CRANED = pose(10, -8, [102, 98, 152], [46, -64, 10], [80, 96], [-76, -60]);
// one leg out like a rotor blade, and everybody within reach of it gets some
const ROTOR = [pose(4, -4, [94, 92, 146], [30, -80, -10], [96, 100], [-96, -100]), pose(8, -4, [98, 96, 150], [36, -84, -10], [92, 96], [-92, -96])];
const whirling = (seconds: number, turns: number, aloft: number): Move => ({
  drawings: { windUp: [pose(-10, -8, [70, -50, 30], [40, -70, 10], [60, 120], [-60, -10])], strike: [...ROTOR, ...ROTOR, ...ROTOR, LANDING], recover: [] },
  seconds: { windUp: 0.1, strike: seconds, recover: 0.14 }, spins: [0, seconds], turns, aloft, round: true, late: seconds / turns - 0.1,
});
// The hurricane kick: twice round in the air on a long straight leg.
// the other one goes up past his head on the side towards the viewer, and dips on the far side
const [DIPS, BEHIND, OVERHEAD, ACROSS] = [
  pose(-12, -10, [42, 34, 90], [2, -26, 40], [60, 130], [40, 120]), pose(2, -4, [90, 84, 140], [2, -20, 40], [70, 150], [-20, 80]),
  pose(14, -4, [136, 132, 190], [-2, -22, 40], [80, 160], [-50, 40]), pose(12, -6, [114, 110, 166], [4, -24, 40], [90, 150], [-40, 60]),
];
export const HURRICANE_KICK: Move = {
  drawings: {
    windUp: [pose(-16, -8, [26, -30, 50], [-34, -66, 0], [100, 104], [-84, -88]), pose(-24, -14, [30, -20, 60], [-20, -70, 0], [150, 160], [-120, -124])],
    strike: [DIPS, BEHIND, OVERHEAD, ACROSS, DIPS, BEHIND, OVERHEAD, ACROSS, LANDING], recover: [],
  },
  seconds: { windUp: 0.12, strike: 0.6, recover: 0.14 }, spins: [0.04, 0.66], turns: 2, aloft: 4.3, round: true, late: 0.15,
  twice: true, throws: true, blow: { damage: 14, launch: [0.5, 0.2], spin: 0, knockdown: false },
};
// flat out in the air, and his legs come over one after the other
const BUTTERFLY: Move = {
  drawings: {
    windUp: [pose(-40, -20, [40, -50, 40], [-30, -70, 10], [70, 90], [-60, -80])],
    strike: [
      pose(-64, -24, [-50, -56, 0], [20, -30, 40], [40, 50], [-90, -110]), pose(-20, -10, [40, 30, 90], [-60, -66, -10], [80, 90], [-90, -100]), pose(40, 14, [112, 110, 164], [40, -20, 40], [70, 90], [-80, -90]),
      pose(50, 16, [118, 116, 168], [80, 60, 120], [50, 70], [-70, -80]), pose(44, 14, [110, 106, 160], [70, 30, 90], [40, 60], [-60, -60]), LANDING,
    ],
    recover: [],
  },
  seconds: { windUp: 0.1, strike: 0.62, recover: 0.14 }, spins: [0.04, 0.46], aloft: 3.4, late: 0.24,
};
// his back to somebody halfway there, and the heel out behind the turn
const FLYING_HEEL: Move = {
  drawings: {
    windUp: [pose(-10, -6, [80, -30, 50], [30, -60, 20], [80, 120], [-60, -10])],
    strike: [pose(6, 0, [96, -36, 30], [50, -70, 0], [60, 110], [-40, 20]), pose(26, 6, [104, 60, 130], [46, -76, 0], [20, 60], [-60, -10]), pose(44, 14, [104, 102, 158], [40, -70, 0], [-50, -10], [70, 80]), pose(44, 14, [104, 102, 158], [40, -70, 0], [-60, -20], [70, 80]), LANDING],
    recover: [],
  },
  seconds: { windUp: 0.1, strike: 0.6, recover: 0.12 }, spins: [0, 0.36], aloft: 3.6, late: 0.12,
};

// straight up: snapped out in front, both ways at once, and over everybody's heads
export const JUMP_KICKS: Move[] = [
  FLIP_KICK,
  jumpKick(pose(16, -8, [100, 98, 150], [44, -66, 10], [-50, -10], [54, 110])),
  { ...jumpKick(pose(0, -4, [92, 90, 130], [-92, -90, -40], [66, 30], [-66, -30])), round: true },
  jumpKick(pose(24, -6, [132, 134, 176], [16, -72, 0], [-60, -30], [40, 90])),
  // the crane, both wings up
  jumpKick(pose(4, -4, [108, 112, 160], [70, -60, 20], [118, 60], [-118, -60])),
  // everything stops while he hangs there with his arms out, and then it doesn't
  {
    drawings: {
      windUp: [pose(0, 2, [44, -30, 40], [4, -20, 40], [150, 166], [-150, -166]), pose(-4, 0, [78, -24, 50], [54, -42, 20], [90, 94], [-88, -94]), pose(-6, 0, [84, -30, 50], [58, -46, 20], [88, 90], [-92, -98])],
      strike: [CRANED, CRANED, CRANED, LANDING], recover: [],
    },
    seconds: { windUp: 0.62, strike: 0.36, recover: 0.12 }, aloft: 0, hangs: true, whole: true,
  },
  whirling(0.5, 2, 0),
  // pedalling: the far foot first, then the near one over it
  { ...jumpKick(pose(8, -6, [40, -60, 20], [96, 94, 140], [50, 110], [-50, -10]), pose(18, -8, [112, 112, 156], [30, -64, 10], [-50, -10], [54, 110])), seconds: { windUp: 0.08, strike: 0.5, recover: 0.12 } },
];

// one leg after the other, too quick to follow
const SHADOW = [pose(24, -8, [104, 102, 150], [46, -50, 20], [-40, 20], [60, 120]), pose(24, -8, [50, -46, 20], [104, 102, 150], [-30, 30], [50, 120])] as const;
// hanging in front of him, walking up his chest with one foot
const CHAMBERED = pose(18, -6, [118, 2, 60], [58, -72, 10], [-70, -20], [50, 110]);
const climbing = (angle: number): Pose => pose(28, 0, [angle, angle, angle + 55], [50, -80, 0], [-84, -50], [62, 96]);
export const RAPID_SECONDS = 0.17;
export const RAPID_KICKS = 4;
export const CLIMBING_KICKS: Move = {
  drawings: { windUp: [CHAMBERED], strike: [90, 98, 108, 120].flatMap(angle => [climbing(angle), CHAMBERED]), recover: [] },
  seconds: { windUp: 0.07, strike: RAPID_KICKS * RAPID_SECONDS, recover: 0.12 }, aloft: 0, rapid: true, whole: true,
};
const FLY_SECONDS = { windUp: 0.1, strike: 0.6, recover: 0.12 };
// feet together and all of him behind them
const BOTH_FEET = pose(58, 14, [97, 95, 160], [89, 87, 152], [-30, 10], [30, 80]);
// all of him one straight line, down through somebody
const DIVE = pose(16, -6, [62, 58, 112], [74, -66, 0], [-60, -20], [70, 120]);
const DIVE_KICK: Move = { drawings: { windUp: [pose(-12, -10, [96, -30, 40], [70, -60, 10], [-40, 40], [40, 110])], strike: [DIVE, DIVE, DIVE, LANDING], recover: [] }, seconds: FLY_SECONDS, aloft: 3.4 };
// head over heels, with a heel at the end of it
const ROLLING_THUNDER: Move = {
  drawings: { windUp: [pose(-24, -20, [70, -50, 30], [50, -70, 10], [60, 100], [40, 90])], strike: [overhead(-90, 70, -60, 70), overhead(-190, 90, -40, 90), overhead(-280, 86, 60, 60), overhead(-330, 104, 102, 40), overhead(-352, 64, 58, 30), turned(LANDING, -360)], recover: [] },
  seconds: { windUp: 0.06, strike: 0.6, recover: 0.16 }, aloft: 3, flips: true, late: 0.3,
};
export const FLYING_KICKS: Move[] = [
  DIVE_KICK, ROLLING_THUNDER,
  HURRICANE_KICK, whirling(0.66, 3, 3.2), BUTTERFLY, FLYING_HEEL,
  {
    drawings: { windUp: [TUCKED], strike: [...SHADOW, ...SHADOW, ...SHADOW, SHADOW[0], LANDING], recover: [] },
    seconds: { ...FLY_SECONDS, strike: 0.66 }, aloft: 3.4,
  },
  {
    drawings: {
      windUp: [pose(-8, -10, [100, -30, 60], [84, -46, 50], [-60, 30], [40, 90])],
      strike: [BOTH_FEET, BOTH_FEET, BOTH_FEET, pose(24, 0, [70, 20, 90], [48, -10, 80], [-20, 20], [40, 90]), LANDING],
      recover: [],
    },
    seconds: FLY_SECONDS, aloft: 3.8,
  },
  {
    drawings: {
      windUp: [pose(-15, -10, [45, -20, 88], [20, -35, 88], [-60, 40], [20, 60])],
      strike: [
        pose(-4, 5, [100, 58, 120], [-38, 35, 10], [-76, 60], [84, 60]),
        pose(11, -3, [93, 84, 120], [-38, 50, 10], [-19, 60], [120, 88]),
        pose(26, -10, [99, 95, 130], [-45, 51, 10], [10, 60], [120, 140]),
        pose(26, -10, [99, 95, 130], [-45, 51, 10], [10, 60], [120, 140]),
        pose(11, -10, [77, 29, 76], [-43, 60, 12], [-56, -4], [43, 62]),
        pose(0, -8, [45, -5, 85], [-5, -30, 60], [-40, 0], [30, 50]),
      ],
      recover: [],
    },
    seconds: FLY_SECONDS, aloft: 3.6,
  },
  {
    drawings: {
      windUp: [pose(-15, -10, [45, -20, 88], [20, -35, 88], [-60, 40], [20, 60])],
      strike: [
        pose(12, 5, [112, 10, 40], [-25, 40, -10], [-40, 40], [22, 145]),
        pose(18, 0, [112, 103, 145], [-36, 80, 15], [-42, 52], [66, 100]),
        pose(18, 0, [112, 103, 145], [-36, 80, 15], [-42, 52], [66, 100]),
        pose(18, 0, [112, 103, 145], [-36, 80, 15], [-42, 52], [66, 100]),
        pose(19, 2, [92, 30, 90], [-28, 70, 0], [-30, -24], [66, 92]),
        pose(6, 0, [50, -10, 80], [-8, -20, 50], [-18, 0], [50, 100]),
      ],
      recover: [],
    },
    seconds: FLY_SECONDS, aloft: 3.6,
  },
  // knee first
  {
    drawings: {
      windUp: [pose(-14, -10, [40, -30, 70], [-10, -50, 40], [90, 110], [80, 100])],
      strike: [pose(10, -8, [112, -26, 30], [-22, -50, 0], [50, 90], [40, 84]), pose(16, -8, [118, -24, 30], [-34, -60, -10], [-30, 20], [60, 120]), pose(16, -8, [118, -24, 30], [-34, -60, -10], [-30, 20], [60, 120]), LANDING], recover: [],
    },
    seconds: FLY_SECONDS, aloft: 3.6, joint: 'nearThigh', close: 0.3,
  },
];

// with his fists from up there
export const AIR_PUNCHES: Record<'lightPunch' | 'heavyPunch', Move[]> = {
  lightPunch: [
    // flying behind one straight arm
    {
      drawings: { windUp: [pose(-6, -10, [40, -30, 50], [-10, -60, 20], [-50, 70], [60, 110])], strike: [pose(-42, 26, [-10, -60, 0], [-50, -74, -10], [70, 72], [-60, -20])], recover: [] },
      seconds: { windUp: 0.08, strike: 0.34, recover: 0.12 }, aloft: 2.4, whole: true,
    },
  ],
  heavyPunch: [
    // off the top rope, elbow first
    {
      drawings: { windUp: [pose(20, 6, [60, -40, 30], [34, -60, 20], [176, 300], [60, 110])], strike: [pose(-10, -10, [70, -30, 40], [20, -70, 10], [120, 262], [-40, 20]), pose(-48, -34, [30, -50, 20], [-20, -70, 0], [72, 206], [-90, -50])], recover: [] },
      seconds: { windUp: 0.14, strike: 0.36, recover: 0.18 }, aloft: 1.2, whole: true,
    },
    // both fists together, down like a hammer
    {
      drawings: {
        windUp: [pose(16, 12, [50, -50, 30], [30, -70, 20], [176, 206], [170, 200])],
        strike: [pose(-20, -20, [70, -40, 40], [50, -60, 30], [96, 86], [92, 82]), pose(-34, -26, [60, -30, 60], [40, -50, 40], [44, 34], [40, 30])],
        recover: [],
      },
      seconds: { windUp: 0.14, strike: 0.34, recover: 0.16 }, aloft: 0.8, whole: true,
    },
  ],
};

// by the collar, onto his shoulders and over
export const THROW: Move = {
  drawings: {
    windUp: [pose(-16, -8, [34, -24, 88], [-26, -32, 76], [82, 96], [74, 92])],
    strike: [
      pose(2, 2, [44, -44, 88], [-6, -52, 82], [140, 150], [132, 146]),
      pose(18, 12, [26, -16, 88], [-22, -24, 80], [184, 194], [176, 190]),
      pose(24, 16, [22, -6, 88], [-26, -18, 78], [222, 214], [212, 206]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.18, strike: 0.36, recover: 0.2 }, grabs: true, blow: { damage: 20, launch: [3.4, 5.6], spin: 4, knockdown: true },
};

export const THROWS: Move[] = [
  THROW,
  // over backwards with him, until they both see the wall behind upside down
  {
    ...THROW,
    drawings: {
      windUp: [pose(-22, -12, [44, -34, 88], [-20, -42, 74], [82, 96], [74, 92])],
      strike: [pose(-4, 8, [46, -44, 88], [4, -56, 80], [116, 140], [108, 134]), pose(34, 52, [56, -36, 88], [14, -50, 82], [160, 176], [152, 170]), pose(62, 90, [70, -40, 88], [24, -58, 80], [204, 214], [196, 208])],
      recover: [pose(20, 20, [50, -34, 88], [-4, -46, 78], [80, 110], [60, 100])],
    },
    seconds: { windUp: 0.2, strike: 0.38, recover: 0.26 }, blow: { damage: 22, launch: [2.4, 4.6], spin: 6, knockdown: true },
  },
  // drops in under him, and he goes over low
  {
    ...THROW,
    drawings: {
      windUp: [pose(-18, -10, [40, -28, 88], [-22, -36, 76], [82, 96], [74, 92])],
      strike: [pose(-6, -4, [84, -30, 88], [2, -84, -10], [150, 176], [142, 170]), pose(-34, -20, [92, -22, 88], [-4, -98, -30], [160, 166], [152, 160])], recover: [],
    },
    blow: { damage: 20, launch: [4.8, 3.6], spin: 6, knockdown: true },
  },
  // once round with him at arm's length, and off he goes
  {
    ...THROW,
    drawings: { windUp: [pose(-12, -8, [34, -24, 88], [-26, -32, 76], [82, 96], [74, 92]), pose(10, 4, [24, -18, 88], [-14, -26, 82], [84, 90], [76, 84])], strike: [pose(-20, -10, [52, -10, 88], [-38, -44, 56], [88, 86], [80, 80])], recover: [] },
    seconds: { windUp: 0.4, strike: 0.22, recover: 0.18 }, spins: [0.05, 0.42], blow: { damage: 20, launch: [-6.5, 2.4], spin: -4, knockdown: true },
  },
];

// from his haunches straight up under a chin, and the rest of him goes along
export const RISING_UPPERCUT: Move = {
  drawings: {
    windUp: [pose(-34, -20, [74, -40, 60], [50, -60, 40], [-40, 20], [50, 140])],
    strike: [
      pose(-12, 4, [70, -30, 50], [10, -40, 20], [120, 150], [10, 110]),
      pose(6, 24, [92, -20, 40], [-8, -20, 10], [172, 178], [-30, 40]),
      pose(10, 30, [96, -24, 36], [-12, -22, 10], [178, 182], [-46, 10]),
      pose(6, 20, [70, -20, 50], [-6, -26, 30], [160, 176], [-40, 20]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.03, strike: 0.5, recover: 0.14 }, spins: [0.2, 0.5], aloft: 1.2, whole: true, spot: 'head', blow: { damage: 30, launch: [2, 6.2], spin: 6, knockdown: true },
};

export const ATTACKS: Record<AttackKind, Attack> = {
  lightPunch: {
    limb: 'arm', power: [14, 0], moves: [...LIGHT_PUNCHES, BACKFIST, THROAT_CHOP, PALM_HEEL, CHAIN_PUNCHES],
    blow: { damage: 6, launch: [0.7, 0], spin: 0, knockdown: false }, finish: { damage: 14, launch: [4, 2.6], spin: 3, knockdown: true },
  },
  heavyPunch: {
    limb: 'arm', power: [22, 18], moves: [...HEAVY_PUNCHES, ONE_INCH_PUNCH, SPINNING_BACKFIST, DOUBLE_PALM, TIGER_CLAW, BAIT_AND_SWITCH, THUNDERCLAP, SUPERMAN_PUNCH, HAMMER_FIST, SPINNING_ELBOW, BOLO_PUNCH, ELBOW_CRUSH],
    blow: { damage: 12, launch: [1.3, 0.4], spin: 0, knockdown: false, buckles: true }, finish: { damage: 24, launch: [4, 4.8], spin: 5, knockdown: true },
  },
  lightKick: {
    limb: 'leg', power: [50, 3], moves: [...LIGHT_KICKS, TURNING_HEEL, LEG_SWEEP],
    blow: { damage: 8, launch: [1, 0], spin: 0, knockdown: false }, finish: { damage: 18, launch: [5, 2.8], spin: 3, knockdown: true },
  },
  heavyKick: {
    limb: 'leg', power: [88, 12], moves: [...STANDING_KICKS, SPINNING_BACK_KICK, SPINNING_HEEL_KICK, SPINNING_HOOK_KICK, WHEEL_KICK, CORKSCREW_KICK, AXE_KICK, PUSH_KICK, SIDE_KICK, HOOK_KICK, GROIN_KICK, SIDE_THRUST, HIGH_ROUND, LOW_ROUND, QUESTION_MARK, SUPERKICK, LIGHTNING_LEGS],
    blow: { damage: 15, launch: [1.7, 0.6], spin: 0, knockdown: false, buckles: true }, finish: { damage: 28, launch: [7, 3.6], spin: 5, knockdown: true },
  },
};

// all of him turns with the blade out at arm's length, and the free arm the other way. his feet meet halfway round
const APART: [near: Leg, far: Leg] = [[40, -6, 88], [-34, -32, 66]];
const TOGETHER: [near: Leg, far: Leg] = [[16, -22, 88], [-10, -26, 80]];
const swungOut = (height: number, torso = -8, [near, far] = APART): Pose => pose(torso, torso / 2, near, far, [height, height - 2], [-84, -70]);
const drawnBack = (height: number, torso = 0, [near, far] = TOGETHER): Pose => pose(torso, 0, near, far, [height - 60, height], [14, 70]);
const DEEP: [near: Leg, far: Leg] = [[72, -30, 88], [-20, -66, 50]];
const CURLED: [near: Leg, far: Leg] = [[76, -40, 40], [24, -70, 20]];
export const SWORD_SPINS: Move[] = [
  // once round, flat across the chest
  {
    drawings: { windUp: [drawnBack(88, 8)], strike: [swungOut(88, -10), swungOut(88, 4, TOGETHER), swungOut(88, 6, TOGETHER), swungOut(88, -10), swungOut(86, -14)], recover: [] },
    seconds: { windUp: 0.13, strike: 0.44, recover: 0.16 }, whirls: 1, lunge: 2.4, wrist: IN_LINE, round: true, whole: true,
  },
  // twice, first low and then at their necks
  {
    drawings: { windUp: [drawnBack(80, -8, DEEP)], strike: [swungOut(74, -24, DEEP), swungOut(74, -18, DEEP), swungOut(80, -10, DEEP), swungOut(90, 0, TOGETHER), swungOut(94, 6, TOGETHER), swungOut(94, -6), swungOut(92, -10)], recover: [] },
    seconds: { windUp: 0.15, strike: 0.78, recover: 0.18 }, whirls: 2, lunge: 2, wrist: IN_LINE, round: true, whole: true,
  },
  // round in the air, knees up
  {
    drawings: { windUp: [drawnBack(80, -18, [[64, -46, 88], [-6, -62, 66]])], strike: [swungOut(90, 6, CURLED), swungOut(90, 10, CURLED), swungOut(88, 4, CURLED), swungOut(84, -14), swungOut(78, -22, DEEP), swungOut(78, -22, DEEP)], recover: [] },
    seconds: { windUp: 0.14, strike: 0.6, recover: 0.2 }, whirls: 1, leaps: 3.3, aloft: 1.8, wrist: IN_LINE, round: true, whole: true,
  },
];
// down on the one in front, the blade round in his hand, and past his hip into the one behind without so much as a look
const RAISED = pose(10, 0, [22, -12, 88], [-22, -28, 80], [164, 214], [146, 196]);
const CHOPPED = [pose(-12, -10, [44, -8, 88], [-34, -36, 62], [96, 84], [80, 74]), pose(-26, -18, [54, -14, 88], [-40, -48, 54], [44, 30], [36, 28])];
const TWIRLED = pose(-10, -8, [34, -12, 88], [-28, -34, 72], [18, 74], [-30, 40]);
const BLIND = pose(6, -4, [30, -6, 88], [-34, -26, 74], [-58, -36], [44, 100]);
export const BLIND_THRUST: Move = {
  drawings: { windUp: [RAISED], strike: [...CHOPPED, CHOPPED[1]!, TWIRLED, TWIRLED, BLIND, BLIND, BLIND, TWIRLED, TWIRLED], recover: [] },
  seconds: { windUp: 0.16, strike: 0.86, recover: 0.16 }, blade: [84, 30, 30, 110, 250, 270, 270, 270, 262, 100], behind: 0.45, wrist: IN_LINE, round: true, whole: true,
};
// both hands over his head, and the point straight up at whoever is coming down
export const RAISED_BLADE: Move = {
  drawings: { windUp: [pose(4, 10, [30, -24, 88], [-24, -44, 70], [120, 150], [104, 138])], strike: [pose(6, 26, [36, -18, 88], [-28, -46, 66], [168, 176], [156, 170])], recover: [] },
  seconds: { windUp: 0.12, strike: 1.1, recover: 0.2 }, blade: [176], awaits: true, whole: true,
};
// on one knee with a hand on the floor, and the blade all the way round
const KNEELING_CUT: [near: Leg, far: Leg] = [[98, -14, 88], [14, -88, 0]];
export const CROUCHED_SPIN: Move = {
  drawings: { windUp: [drawnBack(80, -40, KNEELING_CUT)], strike: [-46, -36, -36, -46, -48].map(torso => ({ ...swungOut(84, torso, KNEELING_CUT), farUpperArm: -6, farForearm: 6 })), recover: [] },
  seconds: { windUp: 0.13, strike: 0.44, recover: 0.16 }, whirls: 1, wrist: IN_LINE, round: true, whole: true, low: true,
};
// knees up under him, the sword over his head in both hands, and down on whoever is below
export const SWORD_DROPS: Move[] = [{
  drawings: {
    windUp: [pose(16, 10, [92, -50, 30], [64, -78, 10], [178, 236], [168, 214])],
    strike: [pose(4, 0, [98, -46, 30], [70, -76, 10], [164, 190], [150, 178]), pose(-20, -18, [80, -30, 60], [40, -70, 20], [84, 66], [76, 64]), pose(-30, -24, [62, -20, 80], [10, -70, 30], [40, 20], [34, 22]), pose(-30, -24, [58, -20, 86], [0, -64, 40], [36, 16], [30, 20])],
    recover: [],
  },
  seconds: { windUp: 0.18, strike: 0.42, recover: 0.2 }, aloft: 1.4, whole: true,
},
// level, one hand on it, and past him before he knows
{
  drawings: {
    windUp: [pose(14, 6, [84, -40, 30], [30, -84, 0], [40, 150], [-40, 20])],
    strike: [pose(2, -4, [92, 10, 70], [-20, -90, -20], [92, 112], [-80, -60]), pose(-14, -10, [90, 20, 80], [-44, -80, -10], [86, 84], [-110, -96]), pose(-18, -10, [70, 0, 80], [-30, -70, 10], [70, 64], [-110, -96])], recover: [],
  },
  seconds: { windUp: 0.14, strike: 0.4, recover: 0.2 }, aloft: 2.4, whole: true, wrist: IN_LINE, crosses: [70, -40],
},
// the point first, and all of him behind it
{
  drawings: {
    windUp: [pose(4, -4, [88, -50, 20], [60, -74, 10], [120, 170], [110, 160])],
    strike: [pose(-24, -26, [80, -40, 40], [50, -70, 20], [70, 84], [62, 80]), pose(-30, -28, [70, -30, 70], [30, -70, 30], [48, 50], [40, 46])], recover: [],
  },
  seconds: { windUp: 0.18, strike: 0.42, recover: 0.2 }, aloft: 1.4, whole: true, wrist: IN_LINE, blade: [30, 20],
}];

const EN_GARDE = pose(2, -10, [26, -10, 88], [-20, -26, 82], [24, 84], [-120, -170]);
// drawn back behind his hip, or up by his ear
const COCKED = pose(8, -12, [30, -14, 88], [-20, -32, 80], [-64, 30], [60, 110]);
const OVERHAND = pose(6, -8, [24, -8, 88], [-22, -28, 80], [130, 190], [50, 100]);
const STAB: Blow = { damage: 11, launch: [0.7, 0], spin: 0, knockdown: false };
const thrust = (strike: Pose, lunge: number, strikeSeconds = 0.15, windUp = EN_GARDE): Move =>
  ({ drawings: { windUp: [windUp], strike: [strike], recover: [EN_GARDE] }, seconds: { windUp: 0.07, strike: strikeSeconds, recover: 0.1 }, lunge, wrist: IN_LINE, thrusts: true, blow: STAB });

export const SWORD_MOVES: Partial<Record<AttackKind, Move[]>> = {
  // fencing: the point goes in and out again, the free arm is for balance
  lightPunch: [
    thrust(pose(-12, -10, [44, -2, 88], [-36, -34, 60], [88, 90], [-100, -84]), 1.6),
    // over his guard
    thrust(pose(-8, -6, [36, -6, 88], [-32, -28, 68], [104, 108], [-96, -80]), 1.4),
    // under it
    thrust(pose(-22, -18, [54, -10, 88], [-36, -46, 54], [66, 72], [-104, -88]), 1.6),
    // flat out, as far as he can reach
    thrust(pose(-24, -8, [64, 4, 88], [-46, -48, 44], [90, 90], [-92, -90]), 2.6, 0.2),
    // from the hip, his whole side behind it
    thrust(pose(-20, -14, [50, -4, 88], [-40, -42, 52], [78, 84], [-60, 20]), 2, 0.16, COCKED),
    // over the top and down into him
    thrust(pose(-18, -16, [46, -8, 88], [-36, -40, 58], [118, 100], [-40, 40]), 1.8, 0.17, OVERHAND),
    // the back foot passes the front one
    thrust(pose(-16, -10, [-32, -36, 64], [48, -4, 88], [92, 88], [-80, -40]), 2.2, 0.17, COCKED),
    // right down under his guard, the free hand by the floor
    { ...thrust(pose(-52, -22, [90, -22, 88], [-14, -98, 0], [94, 90], [-6, 2]), 2.2, 0.19), whole: true },
    // the flèche: off the front foot at a run, the back leg passing as the point goes in
    { ...thrust(pose(-34, -14, [-30, -60, 40], [60, -10, 88], [92, 90], [-110, -140]), 3.4, 0.22), whole: true, wants: true },
  ],
  heavyPunch: [
    // from right behind his back, over his head and down to the floor
    {
      drawings: {
        windUp: [pose(14, 6, [20, -10, 88], [-22, -28, 82], [186, 250], [150, 210])],
        strike: [pose(0, -8, [30, -6, 88], [-30, -26, 72], [140, 150], [110, 130]), pose(-22, -18, [50, -6, 88], [-40, -44, 54], [80, 62], [60, 60]), pose(-34, -24, [56, -10, 88], [-42, -50, 50], [58, 64], [48, 56])],
        recover: [],
      },
      seconds: { windUp: 0.2, strike: 0.2, recover: 0.18 }, lunge: 2.2,
    },
    // lunging cut
    {
      drawings: {
        windUp: [pose(-5, -14, [15, 8, 88], [-25, -24, 75], [150, 200], [-20, 60])],
        strike: [
          pose(-10, -17, [34, 13, 85], [-33, -32, 65], [112, 104], [-80, -46]),
          pose(-13, -8, [44, 13, 85], [-34, -38, 70], [86, 64], [-74, -47]),
          pose(-16, -10, [46, 13, 85], [-36, -40, 70], [62, 42], [-70, -45]),
        ],
        recover: [],
      },
      seconds: { windUp: 0.12, strike: 0.2, recover: 0.14 }, lunge: 2,
    },
    // from over his right shoulder down past his left knee, close to him at the top and at arm's length at the bottom
    {
      drawings: {
        windUp: [pose(12, -4, [24, -12, 88], [-26, -32, 76], [146, 206], [136, 196])],
        strike: [pose(4, -8, [32, -10, 88], [-30, -30, 70], [136, 172], [126, 162]), pose(-14, -14, [48, -10, 88], [-38, -42, 58], [104, 100], [96, 94]), pose(-30, -22, [60, -16, 88], [-42, -54, 48], [80, 70], [74, 62]), pose(-36, -24, [64, -18, 88], [-44, -56, 48], [76, 62], [70, 56])],
        recover: [],
      },
      seconds: { windUp: 0.17, strike: 0.26, recover: 0.18 }, lunge: 1.8, wrist: IN_LINE, crosses: [70, -28],
    },
    // from up at his shoulder, across and down to the ground
    {
      drawings: {
        windUp: [pose(8, -4, [22, -12, 88], [-24, -30, 78], [150, 206], [100, 160])],
        strike: [pose(-8, -10, [38, -8, 88], [-32, -32, 66], [116, 112], [84, 100]), pose(-24, -18, [54, -14, 88], [-40, -50, 52], [66, 50], [50, 44]), pose(-32, -22, [60, -20, 88], [-42, -56, 48], [36, 24], [28, 22])],
        recover: [],
      },
      seconds: { windUp: 0.16, strike: 0.22, recover: 0.18 }, lunge: 1.8, wrist: IN_LINE,
    },
    // over the top and down on one knee with it
    {
      drawings: {
        windUp: [pose(12, -2, [24, -12, 88], [-26, -32, 76], [160, 216], [146, 204])],
        strike: [pose(-4, -8, [60, -20, 88], [-14, -60, 40], [130, 150], [118, 140]), pose(-28, -18, [88, -16, 88], [4, -84, 0], [84, 80], [74, 70]), pose(-34, -20, [94, -14, 88], [10, -88, 0], [78, 74], [70, 68])],
        recover: [],
      },
      seconds: { windUp: 0.18, strike: 0.24, recover: 0.2 }, lunge: 1.6, wrist: IN_LINE, whole: true,
    },
    // level with his neck all the way, the shoulders first and the blade after
    {
      drawings: {
        windUp: [pose(6, -4, [26, -14, 88], [-24, -32, 76], [40, 150], [30, 140])],
        strike: [pose(-6, -8, [42, -10, 88], [-34, -36, 62], [86, 100], [78, 96]), pose(-14, -12, [54, -10, 88], [-40, -46, 54], [90, 90], [82, 86]), pose(-14, -10, [56, -10, 88], [-40, -48, 52], [88, 84], [-70, -40])],
        recover: [],
      },
      seconds: { windUp: 0.16, strike: 0.24, recover: 0.18 }, lunge: 2, wrist: IN_LINE, crosses: [75, -45],
    },
    // down past him, and back again at his neck before he has stopped looking at the first one
    {
      drawings: {
        windUp: [pose(10, -2, [22, -12, 88], [-24, -30, 78], [150, 206], [140, 196])],
        strike: [
          pose(-14, -14, [48, -10, 88], [-38, -42, 58], [104, 96], [96, 90]), pose(-28, -20, [58, -14, 88], [-42, -52, 50], [56, 48], [48, 42]), pose(-10, -8, [50, -14, 88], [-34, -44, 60], [50, 150], [44, 146]),
          pose(-12, -10, [54, -10, 88], [-40, -46, 54], [80, 92], [-40, 0]), pose(-6, -8, [52, -10, 88], [-38, -44, 56], [98, 100], [-80, -50]),
        ],
        recover: [],
      },
      seconds: { windUp: 0.16, strike: 0.5, recover: 0.18 }, lunge: 1.8, wrist: IN_LINE, twice: true, round: true,
    },
    // the blade back along his forearm, and the cut goes past his face on the way out, as in Zatoichi
    {
      drawings: {
        windUp: [pose(4, -10, [22, -8, 88], [-20, -24, 82], [40, 150], [60, 130])],
        strike: [pose(-10, -10, [40, -10, 88], [-32, -34, 66], [70, 100], [50, 110]), pose(-16, -12, [46, -10, 88], [-36, -40, 60], [84, 92], [-60, -20])], recover: [],
      },
      seconds: { windUp: 0.12, strike: 0.18, recover: 0.16 }, lunge: 2, wrist: IN_LINE, crosses: [80, -50],
    },
    // both hands over his head, and straight down through him like the samurai do
    {
      drawings: {
        windUp: [pose(16, 6, [24, -12, 88], [-24, -30, 78], [176, 220], [170, 214])],
        strike: [pose(-4, -8, [50, -14, 88], [-34, -40, 60], [130, 140], [120, 132]), pose(-26, -18, [62, -18, 88], [-40, -56, 46], [76, 70], [70, 66])], recover: [],
      },
      seconds: { windUp: 0.24, strike: 0.16, recover: 0.2 }, lunge: 2.6, wrist: IN_LINE,
    },
    // one cut down one shoulder, the blade turned in his hand, and down the other
    {
      drawings: {
        windUp: [pose(10, -4, [24, -12, 88], [-24, -30, 78], [150, 206], [140, 196])],
        strike: [
          pose(-16, -14, [48, -10, 88], [-38, -42, 58], [96, 86], [88, 80]), pose(-24, -18, [54, -12, 88], [-40, -48, 52], [56, 46], [48, 40]), pose(0, -6, [40, -12, 88], [-32, -36, 64], [130, 196], [120, 186]),
          pose(-16, -14, [48, -10, 88], [-38, -42, 58], [96, 86], [88, 80]), pose(-24, -18, [54, -12, 88], [-40, -48, 52], [56, 46], [48, 40]),
        ],
        recover: [],
      },
      seconds: { windUp: 0.14, strike: 0.46, recover: 0.18 }, lunge: 1.6, wrist: IN_LINE, twice: true, round: true, crosses: [60, -40],
    },
    // a cut on his way out
    {
      drawings: {
        windUp: [pose(6, -6, [24, -12, 88], [-24, -30, 78], [140, 190], [130, 180])],
        strike: [pose(-4, -10, [60, -30, 50], [-6, -50, 50], [112, 120], [104, 112]), pose(-18, -16, [56, -10, 70], [-16, -60, 40], [80, 74], [72, 68])], recover: [],
      },
      seconds: { windUp: 0.12, strike: 0.3, recover: 0.18 }, lunge: -2.2, leaps: 1.6, wrist: IN_LINE, whole: true, wants: true,
    },
  ],
};

// with somebody further up the stairs: at his legs, or the point up into him
const LUNGED_UP: [near: Leg, far: Leg] = [[66, -22, 88], [-28, -44, 60]];
export const UPHILL: Record<'lightPunch' | 'heavyPunch', Move[]> = {
  lightPunch: [
    thrust(pose(-2, 10, ...LUNGED_UP, [118, 124], [-70, -50]), 1.4),
    thrust(pose(4, 18, ...LUNGED_UP, [132, 136], [-84, -66]), 1.2, 0.16, COCKED),
    thrust(pose(-12, 0, ...LUNGED_UP, [98, 104], [-90, -80]), 1.8, 0.18),
  ],
  heavyPunch: [
    // flat, about as high as his shins are
    {
      drawings: { windUp: [pose(6, 4, [34, -20, 88], [-24, -36, 72], [36, 146], [26, 136])], strike: [pose(-8, 4, ...LUNGED_UP, [82, 98], [74, 92]), pose(-16, 2, ...LUNGED_UP, [88, 90], [80, 84]), pose(-16, 2, ...LUNGED_UP, [84, 76], [-60, -30])], recover: [] },
      seconds: { windUp: 0.16, strike: 0.24, recover: 0.18 }, lunge: 1.8, wrist: IN_LINE, crosses: [70, -40],
    },
    // from down by his hip, up with both hands and both legs
    {
      drawings: { windUp: [pose(-16, 8, [58, -36, 88], [-10, -60, 60], [-26, 56], [-14, 50])], strike: [pose(-6, 12, ...LUNGED_UP, [84, 108], [74, 100]), pose(6, 20, [44, -8, 88], [-32, -34, 66], [134, 142], [122, 134]), pose(6, 20, [44, -8, 88], [-32, -34, 66], [136, 144], [124, 136])], recover: [] },
      seconds: { windUp: 0.17, strike: 0.22, recover: 0.18 }, lunge: 1.8, wrist: IN_LINE,
    },
  ],
};
// and with him further down: all of his weight behind it
export const DOWNHILL: Record<'lightPunch' | 'heavyPunch', Move[]> = {
  lightPunch: [
    thrust(pose(-22, -26, [46, -14, 88], [-30, -46, 56], [62, 58], [-104, -90]), 1.2, 0.16, OVERHAND),
    thrust(pose(-30, -30, [54, -20, 88], [-34, -56, 48], [54, 50], [-80, -40]), 1.4, 0.18, OVERHAND),
  ],
  heavyPunch: [
    // level from way down in his knees, at the neck of somebody further down
    {
      drawings: {
        windUp: [pose(-6, -14, [60, -30, 88], [-4, -66, 50], [30, 130], [20, 120])],
        strike: [pose(-30, -26, [86, -22, 88], [-10, -86, 10], [70, 84], [62, 80]), pose(-40, -30, [92, -22, 88], [-18, -96, 0], [72, 70], [64, 66]), pose(-38, -28, [92, -22, 88], [-18, -96, 0], [62, 56], [-60, -30])], recover: [],
      },
      seconds: { windUp: 0.17, strike: 0.24, recover: 0.2 }, lunge: 1.2, wrist: IN_LINE, crosses: [75, -45], whole: true,
    },
    // over his head and on past his own feet
    {
      drawings: { windUp: [pose(14, 4, [22, -12, 88], [-22, -30, 78], [176, 232], [164, 216])], strike: [pose(-4, -14, [36, -12, 88], [-28, -34, 68], [134, 140], [122, 130]), pose(-32, -28, [56, -24, 88], [-34, -58, 46], [74, 54], [66, 50]), pose(-42, -32, [62, -30, 88], [-36, -64, 40], [44, 26], [38, 24])], recover: [] },
      seconds: { windUp: 0.18, strike: 0.22, recover: 0.2 }, lunge: 1.6, wrist: IN_LINE,
    },
    // off the step he is on, and down on him with the blade first
    {
      drawings: { windUp: [pose(16, 8, [80, -48, 30], [40, -74, 20], [178, 236], [168, 214])], strike: [pose(2, -4, [86, -46, 30], [44, -74, 14], [150, 176], [140, 166]), pose(-24, -20, [70, -26, 66], [16, -66, 30], [80, 62], [72, 60]), pose(-32, -24, [58, -22, 86], [-6, -64, 44], [44, 24], [38, 24])], recover: [] },
      seconds: { windUp: 0.16, strike: 0.36, recover: 0.2 }, leaps: 2.4, lunge: 2.4, wrist: IN_LINE, whole: true,
    },
  ],
};
// the blade up between them just in time: across his chest, over his head, or point down by his hip
const FENDED: [near: Leg, far: Leg] = [[30, -14, 88], [-30, -36, 70]];
export const GUARDS: Taunt[] = ([[[50, 150], [40, 120]], [[120, 190], [104, 160]], [[70, 40], [50, 100]]] as [Arm, Arm][])
  .map(([near, far]) => ({ drawings: [pose(10, -4, ...FENDED, near, far), pose(6, -6, ...FENDED, near, far)], seconds: 0.32, whole: true }));

// the biggest thing he has
export const HEADBUTT: Move = {
  drawings: { windUp: [pose(14, 34, [26, -8, 88], [-22, -28, 78], [74, 104], [66, 98])], strike: [pose(-20, -46, [34, -8, 88], [-32, -34, 64], [50, 116], [42, 110])], recover: [] },
  seconds: { windUp: 0.16, strike: 0.2, recover: 0.16 }, lunge: 2.8, joint: 'head', spot: 'head', close: 0.3,
};
// nose to nose, where there is no room for an arm
export const HEADBUTTS: Move[] = [
  // a peck, over before he has seen it
  { ...HEADBUTT, drawings: { windUp: [pose(6, 20, [24, -8, 88], [-20, -26, 80], [60, 128], [50, 120])], strike: [pose(-18, -42, [32, -8, 88], [-30, -32, 66], [36, 120], [30, 112])], recover: [] }, seconds: { windUp: 0.08, strike: 0.14, recover: 0.12 } },
  // holds him by the collar, and leans well back first
  { ...HEADBUTT, drawings: { windUp: [pose(18, 38, [28, -10, 88], [-20, -30, 76], [84, 96], [76, 90])], strike: [pose(-22, -48, [36, -8, 88], [-32, -36, 62], [40, 118], [34, 110])], recover: [] }, seconds: { windUp: 0.13, strike: 0.16, recover: 0.14 }, pulls: 1.2 },
];
// with somebody so close that a foot would come out behind him
const knee = (windUp: Pose, strike: Pose, seconds: [windUp: number, strike: number], more: Partial<Move> = {}): Move =>
  ({ drawings: { windUp: [windUp], strike: [strike], recover: [] }, seconds: { windUp: seconds[0], strike: seconds[1], recover: 0.13 }, joint: 'nearThigh', close: 0.35, ...more });
export const KNEES: Record<'lightKick' | 'heavyKick', Move[]> = {
  lightKick: [
    // straight up into his stomach
    knee(pose(-6, -12, [-6, -50, 50], [6, -10, 88], [50, 130], [60, 120]), pose(8, -10, [102, -8, 54], [-10, -18, 84], [36, 118], [22, 96]), [0.09, 0.16]),
    // leaning away, the hip behind it
    knee(pose(2, -8, [-18, -58, 40], [8, -8, 88], [60, 120], [40, 130]), pose(22, 4, [96, 4, 66], [-20, -26, 78], [20, 110], [-30, 60]), [0.1, 0.17]),
    // a short one, to the thigh or worse
    knee(pose(-8, -14, [10, -44, 60], [4, -14, 86], [56, 134], [48, 126]), pose(-2, -14, [84, -28, 44], [-8, -18, 84], [44, 128], [36, 120]), [0.07, 0.14]),
  ],
  heavyKick: [
    // both hands behind his neck, and up through his guard
    knee(pose(-16, -12, [-26, -60, 40], [18, 0, 88], [84, 100], [78, 96]), pose(16, -20, [106, -10, 50], [-14, -18, 84], [58, 40], [52, 36]), [0.13, 0.2], { pulls: 1.6 }),
    // up on his toes, under the chin
    knee(pose(-20, -16, [-20, -66, 30], [22, -14, 88], [70, 110], [60, 104]), pose(20, 6, [134, 2, 62], [-6, -10, 66], [-20, 50], [-34, 40]), [0.14, 0.2]),
    // everything he has, the other leg straight under him
    knee(pose(-18, -14, [30, -60, 60], [26, -48, 70], [-40, 40], [-50, 30]), pose(8, -8, [116, -16, 44], [-20, -30, 74], [96, 150], [60, 130]), [0.12, 0.2]),
  ],
};

const SHOULDERED: Arm = [22, 108];

// flat round from one side, all shoulders and hips, and it hurts nobody until it is in front of him
const whip = (windUp: Pose, strike: Pose[], from: number, to: number): Move => ({
  drawings: { windUp: [windUp], strike, recover: [] }, seconds: { windUp: 0.13, strike: 0.22, recover: 0.12 }, lunge: 1.8, melee: true, late: 0.07, crosses: [from, to],
});
export const PISTOL_WHIPS: Move[] = [
  // the grip straight down on his head, order in the court
  {
    drawings: { windUp: [pose(8, 2, [22, -12, 88], [-22, -28, 78], [150, 204], [-14, 136])], strike: [pose(-8, -8, [38, -8, 88], [-32, -32, 66], [120, 134], [-14, 136]), pose(-22, -14, [50, -10, 88], [-38, -44, 58], [92, 86], [-20, 120])], recover: [] },
    seconds: { windUp: 0.13, strike: 0.2, recover: 0.13 }, blade: [214, 160], wrist: -24, melee: true, lunge: 1.8, late: 0.05,
  },
  // steel to the temple
  whip(pose(4, -4, [22, -10, 88], [-22, -22, 82], [84, 112], [-14, 136]), [pose(-6, -6, [34, -8, 88], [-30, -28, 70], [106, 104], [-14, 136]), pose(-14, -8, [42, -8, 88], [-34, -34, 62], [112, 100], [-14, 136])], 86, -34),
  // and the back of his hand across the jaw
  whip(pose(-4, -10, [26, -12, 88], [-24, -26, 78], [80, 116], [-14, 136]), [pose(-8, -6, [36, -8, 88], [-32, -30, 66], [106, 102], [-30, 110]), pose(-10, -4, [40, -8, 88], [-34, -34, 62], [112, 98], [-40, 90])], -80, 40),
  // out of a deep step, with everything he has
  whip(pose(-10, -12, [36, -26, 88], [-22, -40, 74], [78, 104], [-20, 120]), [pose(-16, -10, [48, -12, 88], [-36, -40, 60], [98, 104], [-40, 80]), pose(-20, -8, [54, -10, 88], [-40, -46, 54], [104, 104], [-60, 50])], 96, -48),
];

// standing as he is, only the arm comes up
const aimed = (arm: Arm): Move[] => [{
  drawings: { windUp: [withNearArm(POSES.idle, arm)], strike: [withNearArm(POSES.idle, arm)], recover: [] },
  seconds: { windUp: 0.08, strike: 0.16, recover: 0.12 },
}];
export const GUN_MOVES: Partial<Record<AttackKind, Move[]>> = {
  lightPunch: aimed([78, 90]),
  heavyPunch: PISTOL_WHIPS,
};

// his legs go, and the rest of him stays where it was for a moment
const MOWN: Blow = { damage: 12, launch: [-0.4, 2.2], spin: 6, knockdown: true };

// a baseball bat, both hands on it. nobody it catches properly stays where he was
const BATTED: { blow: Blow; finish: Blow } = { blow: { damage: 19, launch: [2, 0.5], spin: 0, knockdown: false, buckles: true }, finish: { damage: 28, launch: [6, 3], spin: 4, knockdown: true } };
const OUT_OF_THE_PARK: { blow: Blow; finish: Blow } = { blow: { damage: 36, launch: [8.8, 3.6], spin: 2.2, knockdown: true, flings: true }, finish: { damage: 40, launch: [10, 3.9], spin: 2.6, knockdown: true, flings: true } };
const NUTCRACKER: { blow: Blow; finish: Blow } = { blow: { damage: 38, launch: [0.6, 3.2], spin: 0, knockdown: false, topples: true }, finish: { damage: 42, launch: [1.6, 4.4], spin: -2, knockdown: true } };
const bat = (windUp: Pose, strike: Pose[], blade: number[], cocked: number, seconds: [windUp: number, strike: number, recover: number], more: Partial<Move>, recover: Pose[] = []): Move =>
  ({ drawings: { windUp: [windUp], strike, recover }, seconds: { windUp: seconds[0], strike: seconds[1], recover: seconds[2] }, blade, wrist: cocked + IN_LINE - windUp.nearForearm, melee: true, ...more });
// the bat stays level from his hip to the other man
const ram = (windUp: Pose, strike: Pose, level: number, seconds: number, blow: { blow: Blow; finish: Blow }, more: Partial<Move> = {}): Move =>
  bat(windUp, [strike], [level], level, [0.08, seconds, 0.11], { ...blow, lunge: 2.3, ...more });
// Round him, not at him. In the plane both hands hold it out in front of him, and turning his upper body with it is what makes it a swing:
// at 90 it points at the viewer, further back than that behind him, and below 0 it is on its way round the other shoulder.
const swing = (cocked: Pose, reaching: Pose, through: Pose, blade: [cocked: number, met: number, through: number], crosses: Move['crosses'], seconds: [windUp: number, strike: number, recover: number], more: Partial<Move>): Move =>
  bat(cocked, [reaching, reaching, through], [blade[1], blade[1], blade[2]], blade[0], seconds, { crosses, ...more });
export const BAT_MOVES: Partial<Record<AttackKind, Move[]>> = {
  // short ones, all wrists and shoulders
  lightPunch: [
    // level, into the ribs
    swing(pose(6, -4, [24, -14, 88], [-20, -28, 78], [40, 150], [50, 156]), pose(-12, -8, [46, -8, 88], [-36, -40, 60], [80, 92], [72, 90]), pose(-8, -8, [46, -8, 88], [-36, -40, 60], [88, 112], [80, 110]), [176, 90, 116], [135, -80], [0.09, 0.2, 0.13], { ...BATTED, lunge: 2.3, late: 0.05 }),
    // from the other shoulder, with the back of his hand first
    swing(pose(-6, -10, [32, -24, 88], [-26, -40, 72], [16, 86], [24, 90]), pose(-14, -10, [52, -8, 88], [-40, -46, 54], [74, 86], [66, 82]), pose(-8, -8, [50, -8, 88], [-40, -46, 54], [76, 98], [68, 94]), [90, 88, 98], [-125, 95], [0.09, 0.2, 0.13], { ...BATTED, lunge: 2.4, late: 0.055 }),
    // up at the side of his head
    swing(pose(2, -10, [28, -20, 88], [-22, -36, 74], [24, 110], [34, 116]), pose(-6, -4, [42, -8, 88], [-34, -36, 62], [94, 108], [86, 104]), pose(4, 0, [40, -8, 88], [-32, -34, 64], [112, 146], [104, 142]), [120, 110, 158], [125, -90], [0.1, 0.2, 0.14], { ...BATTED, lunge: 2.2, late: 0.055 }),
    // down across the hip, with a long step
    swing(pose(8, -4, [30, -20, 88], [-22, -38, 74], [70, 164], [78, 170]), pose(-20, -14, [54, -10, 88], [-40, -46, 54], [70, 78], [62, 76]), pose(-22, -14, [54, -10, 88], [-40, -46, 54], [56, 64], [50, 62]), [205, 80, 58], [130, -70], [0.1, 0.21, 0.14], { ...BATTED, lunge: 2.6, late: 0.055 }),
    // one way, and back again before he knows it
    swing(pose(6, -4, [24, -14, 88], [-20, -28, 78], [40, 150], [50, 156]), pose(-12, -8, [48, -8, 88], [-36, -42, 58], [80, 90], [72, 88]), pose(-10, -6, [48, -8, 88], [-36, -42, 58], [86, 98], [78, 96]), [170, 88, 102], [120, -85, 95], [0.09, 0.38, 0.13], { twice: true, round: true, lunge: 1.8, late: 0.05, blow: { damage: 10, launch: [0.6, 0.1], spin: 0, knockdown: false }, finish: BATTED.finish }),    // choked up short, a quick chop at his wrist and the guard is gone
    swing(pose(4, -8, [26, -16, 88], [-20, -30, 78], [60, 160], [70, 166]), pose(-14, -10, [48, -10, 88], [-36, -42, 58], [66, 72], [60, 70]), pose(-16, -12, [50, -10, 88], [-38, -44, 56], [54, 60], [48, 58]), [190, 76, 56], [120, -70], [0.08, 0.18, 0.12], { ...BATTED, lunge: 2.2, late: 0.045 }),
    // the one-handed backhand, the free arm flung out the other way like Negan
    swing(pose(-8, -10, [30, -20, 88], [-24, -36, 74], [10, 80], [20, 84]), pose(-8, -6, [46, -8, 88], [-36, -40, 60], [96, 104], [-40, -10]), pose(0, -2, [44, -8, 88], [-34, -38, 62], [104, 124], [-70, -40]), [84, 98, 124], [-130, 100], [0.1, 0.2, 0.14], { ...BATTED, lunge: 2.3, late: 0.055 }),
  ],
  // from as far back as he can turn, and all the way round to the other side
  heavyPunch: [
    // at his knees
    swing(pose(2, -8, [34, -28, 88], [-24, -44, 70], [30, 124], [40, 130]), pose(-32, -16, [66, -24, 88], [-38, -64, 48], [58, 66], [54, 62]), pose(-28, -14, [66, -24, 88], [-38, -64, 48], [66, 88], [60, 84]), [150, 60, 74], [160, -120], [0.18, 0.28, 0.2], { blow: MOWN, finish: MOWN, throws: true, mows: true, late: 0.08, lunge: 2 }),
    // a home run, and the follow-through over the other shoulder
    swing(pose(14, 0, [32, -32, 72], [-18, -24, 84], [50, 160], [62, 168]), pose(-10, -8, [52, -6, 88], [-40, -44, 54], [82, 92], [76, 92]), pose(4, -4, [52, -8, 88], [-40, -46, 52], [104, 150], [98, 150]), [205, 90, 200], [165, -150], [0.2, 0.32, 0.36], { ...OUT_OF_THE_PARK, lunge: 2.6, late: 0.09, throws: true, homers: true }),
    // left-handed, for a change
    swing(pose(10, -2, [30, -26, 78], [-20, -28, 80], [54, 156], [62, 162]), pose(-10, -8, [50, -6, 88], [-38, -42, 56], [82, 92], [76, 92]), pose(4, -4, [50, -8, 88], [-38, -44, 54], [102, 146], [96, 146]), [196, 90, 190], [-160, 140], [0.2, 0.32, 0.32], { ...OUT_OF_THE_PARK, lunge: 2.6, late: 0.09, throws: true }),
    // once all the way round on his heel first
    swing(pose(8, -4, [28, -18, 88], [-22, -32, 76], [56, 120], [62, 124]), pose(-8, -8, [48, -8, 88], [-38, -42, 56], [82, 92], [76, 92]), pose(-2, -4, [50, -8, 88], [-38, -44, 54], [98, 134], [92, 134]), [140, 90, 160], [95, -100], [0.14, 0.4, 0.3], { ...OUT_OF_THE_PARK, lunge: 2.4, spins: [0.04, 0.36], late: 0.17, throws: true }),
    // down through him from one shoulder to the other hip
    bat(pose(16, 2, [24, -14, 88], [-28, -34, 74], [136, 200], [130, 194]), [pose(-2, -8, [36, -10, 88], [-30, -32, 66], [118, 146], [110, 140]), pose(-24, -16, [56, -16, 88], [-40, -50, 52], [84, 82], [78, 78]), pose(-32, -20, [62, -20, 88], [-42, -56, 48], [56, 48], [52, 44])], [180, 112, 70, 40], 250, [0.2, 0.26, 0.2],
      { ...OUT_OF_THE_PARK, blow: { damage: 40, launch: [1.6, 1.2], spin: 1, knockdown: true }, finish: { damage: 42, launch: [1.6, 1.2], spin: 1, knockdown: true }, lunge: 2.4, late: 0.07, crosses: [120, -110], throws: true }),
    // a step and a hop into it like a cricket drive, everything off the back foot and into his ribs
    swing(pose(12, -2, [-10, -40, 60], [-26, -34, 76], [54, 160], [64, 166]), pose(-14, -10, [58, -8, 88], [-40, -50, 50], [78, 88], [72, 86]), pose(0, -4, [58, -8, 88], [-40, -50, 50], [100, 140], [94, 140]), [200, 86, 180], [160, -140], [0.22, 0.3, 0.32], { ...OUT_OF_THE_PARK, lunge: 3, late: 0.09, throws: true }),
    // all the way round twice, faster the second time, and he lets it carry him
    swing(pose(6, -4, [26, -16, 88], [-22, -30, 78], [50, 130], [58, 136]), pose(-8, -8, [48, -8, 88], [-38, -42, 56], [84, 92], [78, 92]), pose(0, -4, [50, -8, 88], [-38, -44, 54], [100, 140], [94, 140]), [150, 90, 170], [100, -110], [0.14, 0.5, 0.32], { ...OUT_OF_THE_PARK, lunge: 2.2, spins: [0.04, 0.5], turns: 2, late: 0.3, throws: true }),
    // off the tee: all the way down past his own feet and up between somebody's legs
    ...Array<Move>(2).fill(bat(pose(-4, -14, [20, -16, 88], [-20, -28, 80], [70, 172], [84, 178]), [pose(-14, -20, [28, -20, 88], [-24, -36, 74], [36, 60], [40, 64]), pose(-18, -22, [34, -22, 88], [-28, -40, 70], [22, 30], [26, 34]), pose(-10, -12, [40, -14, 88], [-32, -38, 64], [40, 56], [44, 60]), pose(4, -6, [42, -10, 88], [-34, -36, 62], [70, 104], [74, 108])], [265, 310, 360, 420, 480], 245, [0.2, 0.3, 0.24], { ...NUTCRACKER, lunge: 2.2, late: 0.17, crosses: [105, -95], scoops: true })),
  ],
};

// from up there, down through the hoop
export const CLUB_DROPS: Move[] = [bat(
  pose(18, 10, [94, -50, 30], [60, -80, 10], [170, 226], [160, 216]),
  [pose(2, -2, [90, -44, 30], [56, -76, 10], [140, 160], [132, 152]), pose(-26, -20, [70, -26, 66], [24, -66, 30], [84, 78], [76, 72]), pose(-34, -24, [58, -20, 86], [0, -64, 40], [50, 44], [44, 40])],
  [170, 75, 36], 260, [0.18, 0.42, 0.2], { aloft: 1.4, whole: true, throws: true, blow: { damage: 40, launch: [2, 3.4], spin: 3, knockdown: true }, finish: { damage: 40, launch: [2, 3.4], spin: 3, knockdown: true } },
)];
// feet first along the floor with it, and nobody is safe at the plate
export const CLUB_SLIDES: Move[] = [bat(
  pose(60, 20, [90, 72, 142], [64, -62, 10], [-60, -10], [40, 70]),
  [pose(40, 4, [84, 86, 150], [66, -58, 10], [30, 54], [-30, 10]), pose(18, -12, [80, 88, 150], [70, -62, 10], [80, 82], [-80, -60]), pose(12, -10, [80, 86, 150], [72, -64, 10], [60, 66], [-90, -80])],
  [50, 74, 66], 66, [0.14, 0.27, 0.16], { mows: true, throws: true, whole: true, crosses: [130, -90], late: 0.07, blow: MOWN, finish: MOWN },
)];

// What there is room for under a doorway or a low ceiling, instead of the big swings.
const RAMMED: { blow: Blow; finish: Blow } = { blow: { damage: 32, launch: [6.5, 2.4], spin: 3, knockdown: true }, finish: { damage: 38, launch: [7.5, 3], spin: 4, knockdown: true } };
export const CRAMPED: Partial<Record<ItemKind, Move[]>> = {
  sword: [
    // the other hand along the blade, like a cue
    { ...thrust(pose(-28, -14, [60, -6, 88], [-44, -54, 46], [62, 88], [96, 90]), 2.6, 0.2, pose(4, -10, [30, -20, 88], [-24, -36, 74], [-56, 62], [40, 96])), throws: true },
    // both hands on it and all of him behind it
    { ...thrust(pose(-26, -14, [58, -6, 88], [-44, -52, 46], [82, 86], [70, 80]), 2.8, 0.2, COCKED), throws: true },
    { ...thrust(pose(-20, -12, [-36, -40, 62], [54, -6, 88], [90, 88], [-80, -40]), 3, 0.22, COCKED), throws: true },
  ],
  bat: [
    // level all the way, and low, from the one hip to the other and the other way round
    swing(pose(2, -12, [32, -26, 88], [-24, -42, 70], [16, 84], [24, 88]), pose(-18, -12, [54, -8, 88], [-42, -48, 52], [70, 82], [62, 78]), pose(-14, -10, [54, -8, 88], [-42, -48, 52], [70, 92], [62, 88]), [88, 86, 92], [135, -85], [0.09, 0.2, 0.13], { ...RAMMED, throws: true, lunge: 2.8, late: 0.05 }),
    swing(pose(-4, -12, [32, -26, 88], [-26, -42, 70], [16, 84], [24, 88]), pose(-18, -12, [54, -8, 88], [-42, -48, 52], [70, 82], [62, 78]), pose(-14, -10, [54, -8, 88], [-42, -48, 52], [70, 92], [62, 88]), [88, 86, 92], [-130, 90], [0.09, 0.2, 0.13], { ...RAMMED, throws: true, lunge: 2.8, late: 0.05 }),
    ram(pose(6, -8, [28, -20, 88], [-26, -36, 72], [-44, 62], [4, 78]), pose(-22, -12, [56, -8, 88], [-42, -48, 52], [80, 88], [68, 84]), 90, 0.18, RAMMED, { throws: true, lunge: 3 }),
    ram(pose(-4, -12, [32, -26, 88], [-26, -42, 70], [-40, 70], [8, 80]), pose(-16, -6, [50, -8, 88], [-40, -46, 54], [94, 110], [86, 106]), 108, 0.17, RAMMED, { throws: true, lunge: 2.8 }),
  ],
};

// full of foam and made of steel, swung by its neck
const CLOBBERED: { blow: Blow; finish: Blow } = { blow: { damage: 16, launch: [2.2, 0.5], spin: 0, knockdown: false, buckles: true }, finish: { damage: 28, launch: [5, 3], spin: 4, knockdown: true } };
export const EXTINGUISHER_MOVES: Partial<Record<AttackKind, Move[]>> = {
  // heavy, so he swings it round him with both hands, and only now and then pokes
  lightPunch: [
    // the bottom of it, straight into his face
    bat(pose(4, -8, [22, -12, 88], [-22, -26, 78], [10, 120], [30, 130]), [pose(-16, -10, [46, -8, 88], [-38, -38, 58], [88, 94], [70, 84])], [92], 96, [0.13, 0.2, 0.16], { ...CLOBBERED, lunge: 2.4 }),
    // level, round into his ribs
    swing(pose(6, -4, [24, -14, 88], [-20, -28, 78], [40, 146], [50, 152]), pose(-12, -8, [46, -8, 88], [-36, -40, 60], [80, 92], [72, 90]), pose(-8, -8, [46, -8, 88], [-36, -40, 60], [90, 112], [82, 110]), [170, 92, 116], [130, -75], [0.13, 0.22, 0.17], { ...CLOBBERED, lunge: 2.2, late: 0.07 }),
    // back the other way, from over his far shoulder
    swing(pose(-6, -10, [32, -24, 88], [-26, -40, 72], [16, 86], [24, 90]), pose(-14, -10, [52, -8, 88], [-40, -46, 54], [74, 86], [66, 82]), pose(-8, -8, [50, -8, 88], [-40, -46, 54], [76, 98], [68, 94]), [90, 88, 98], [-120, 90], [0.13, 0.22, 0.17], { ...CLOBBERED, lunge: 2.3, late: 0.07 }),
    // round and up into the side of his head
    swing(pose(2, -10, [28, -20, 88], [-22, -36, 74], [24, 110], [34, 116]), pose(-6, -4, [42, -8, 88], [-34, -36, 62], [96, 110], [88, 106]), pose(4, 0, [40, -8, 88], [-32, -34, 64], [114, 146], [106, 142]), [120, 112, 158], [125, -85], [0.14, 0.22, 0.17], { ...CLOBBERED, lunge: 2.1, late: 0.07 }),
    // round and down across his collarbone
    swing(pose(10, -2, [30, -20, 88], [-22, -36, 74], [80, 170], [88, 176]), pose(-18, -12, [52, -10, 88], [-40, -46, 54], [76, 84], [68, 82]), pose(-22, -14, [54, -10, 88], [-40, -46, 54], [58, 66], [52, 64]), [205, 84, 60], [130, -80], [0.15, 0.22, 0.18], { ...CLOBBERED, lunge: 2.5, late: 0.07 }),
    // up from the floor and round, under his chin
    swing(pose(-14, -14, [32, -26, 88], [-22, -40, 74], [-14, 40], [10, 60]), pose(-6, -8, [36, -14, 88], [-28, -34, 70], [60, 80], [50, 76]), pose(10, -2, [36, -6, 88], [-30, -28, 66], [112, 128], [86, 112]), [20, 90, 132], [110, -70], [0.14, 0.22, 0.17], { ...CLOBBERED, lunge: 2, late: 0.06 }),
    // one way and back again, the weight of it doing the work
    swing(pose(6, -4, [24, -14, 88], [-20, -28, 78], [40, 146], [50, 152]), pose(-12, -8, [48, -8, 88], [-36, -42, 58], [80, 90], [72, 88]), pose(-10, -6, [48, -8, 88], [-36, -42, 58], [86, 98], [78, 96]), [166, 88, 102], [115, -80, 90], [0.13, 0.42, 0.18], { twice: true, round: true, lunge: 1.8, late: 0.07, blow: { damage: 12, launch: [0.8, 0.2], spin: 0, knockdown: false }, finish: CLOBBERED.finish }),
    // up over his head, and the bottom of it straight down on the top of his
    swing(pose(14, 6, [24, -14, 88], [-26, -32, 76], [150, 206], [142, 200]), pose(-14, -12, [50, -12, 88], [-38, -46, 56], [96, 100], [88, 96]), pose(-26, -18, [56, -14, 88], [-40, -50, 52], [56, 60], [50, 56]), [220, 110, 60], [110, -70], [0.18, 0.2, 0.2], { ...CLOBBERED, lunge: 2.2, late: 0.06 }),
    // low and level, the whole weight of it into his knee
    swing(pose(0, -12, [34, -28, 88], [-24, -44, 70], [24, 100], [34, 110]), pose(-26, -14, [62, -22, 88], [-38, -60, 48], [60, 68], [54, 64]), pose(-22, -12, [62, -22, 88], [-38, -60, 48], [68, 86], [62, 82]), [140, 62, 76], [140, -100], [0.15, 0.24, 0.18], { blow: MOWN, finish: MOWN, throws: true, mows: true, lunge: 2, late: 0.07 }),
    // once round on his heel with it at arm's length, and the rest is up to the weight
    swing(pose(8, -4, [28, -18, 88], [-22, -32, 76], [56, 120], [62, 124]), pose(-8, -8, [48, -8, 88], [-38, -42, 56], [84, 92], [78, 92]), pose(-2, -4, [50, -8, 88], [-38, -44, 54], [98, 130], [92, 130]), [140, 90, 150], [95, -95], [0.16, 0.42, 0.26], { ...CLOBBERED, finish: RAMMED.finish, lunge: 2.2, spins: [0.05, 0.4], late: 0.18 }),
  ],
  heavyPunch: [
    // once round with it first
    {
      drawings: { windUp: [pose(6, -6, [24, -14, 88], [-22, -30, 78], [-40, -20], [-20, 0]), pose(16, 2, [16, -22, 88], [-10, -26, 80], [82, 88], [76, 84])], strike: [pose(-18, -10, [52, -10, 88], [-38, -44, 56], [92, 100], [84, 94])], recover: [] },
      seconds: { windUp: 0.4, strike: 0.2, recover: 0.22 }, hurls: true, spins: [0.05, 0.42], wrist: IN_LINE,
    },
    // over his head with both hands, and gone
    { drawings: { windUp: [pose(16, 4, [24, -14, 88], [-28, -34, 74], [150, 212], [142, 206])], strike: [pose(-24, -14, [52, -12, 88], [-40, -46, 54], [84, 76], [78, 70])], recover: [] }, seconds: { windUp: 0.2, strike: 0.2, recover: 0.2 }, hurls: true },
    // or slung from the hip
    { drawings: { windUp: [pose(2, -8, [26, -20, 88], [-24, -34, 76], [-60, -40], [40, 70])], strike: [pose(-8, -8, [48, -8, 88], [-38, -40, 58], [84, 92], [-40, 0])], recover: [] }, seconds: { windUp: 0.18, strike: 0.2, recover: 0.2 }, hurls: true },
    // shot-put, from under his chin with all of him behind it
    { drawings: { windUp: [pose(14, -4, [-6, -40, 60], [-20, -30, 80], [30, 150], [60, 110])], strike: [pose(-26, -12, [60, -8, 88], [-42, -52, 46], [92, 96], [-60, -30])], recover: [] }, seconds: { windUp: 0.22, strike: 0.18, recover: 0.22 }, hurls: true },
  ],
};

// it is empty, and he is not done yet
export const GUN_THROW: Move = {
  drawings: { windUp: [pose(12, 4, [26, -12, 88], [-24, -26, 78], [150, 250], [50, 80])], strike: [pose(-20, -10, [44, -6, 88], [-38, -38, 58], [70, 74], [-40, 20])], recover: [] },
  seconds: { windUp: 0.13, strike: 0.2, recover: 0.12 }, hurls: true,
};
// the gun goes to his chest while he turns round, and straight out again at whoever is there
const KATA_TURN = pose(0, -2, [14, -12, 88], [-10, -18, 84], [30, 158], [-14, 136]);
const kataAim = (torso: number, near: [number, number, number], far: [number, number, number]): Pose[] => Array(2).fill(pose(torso, -4, near, far, [88, 90], [-14, 136]));
export const GUN_KATA: Move = {
  drawings: {
    windUp: [pose(0, -4, [26, -14, 88], [-26, -26, 78], [40, 150], [-40, 120])],
    strike: [
      ...kataAim(-6, [40, -8, 88], [-34, -32, 66]), KATA_TURN, ...kataAim(-10, [54, -6, 88], [-42, -46, 52]), KATA_TURN,
      ...kataAim(4, [30, -26, 88], [-34, -28, 70]), KATA_TURN, ...kataAim(-8, [46, -6, 88], [-40, -38, 58]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.12, strike: 1.25, recover: 0.16 }, kata: true, whole: true,
};
// the same shots, with the free hand somewhere else on guard every time
const form = (aim: Pose): Pose[] => [aim, aim];
export const GUN_KATA_LOW: Move = {
  ...GUN_KATA,
  drawings: {
    ...GUN_KATA.drawings,
    strike: [
      ...form(pose(-4, -8, [88, -14, 88], [-6, -90, -10], [88, 90], [4, 152])), KATA_TURN, ...form(pose(12, -6, [60, -22, 88], [-40, -42, 60], [88, 90], [-34, 116])), KATA_TURN,
      ...form(pose(-14, -10, [62, -8, 88], [-44, -54, 46], [88, 90], [-24, 126])), KATA_TURN, ...form(pose(2, -14, [30, -6, 88], [-30, -28, 74], [88, 90], [10, 160])),
    ],
  },
};
// on one leg, out of a long step, down on one knee, and with a boot out
const GUN_KATA_CRANE: Move = {
  ...GUN_KATA,
  drawings: {
    ...GUN_KATA.drawings,
    strike: [
      ...form(pose(6, -6, [104, -14, 60], [-4, -8, 88], [88, 90], [-30, 134])), KATA_TURN, ...form(pose(-22, -12, [66, -10, 88], [-48, -56, 44], [88, 90], [-4, 152])), KATA_TURN,
      ...form(pose(-10, -8, [92, -10, 88], [-4, -92, -10], [88, 90], [10, 158])), KATA_TURN, ...form(pose(22, 2, [92, 86, 150], [-8, -24, 82], [88, 90], [-40, 116])),
    ],
  },
};
export const GUN_KATAS: Move[] = [GUN_KATA, GUN_KATA_LOW, GUN_KATA_CRANE];
// flat out in the air, and one for every press until he lands
const DIVING = pose(-80, -48, [-68, -84, -22], [-86, -106, -46], [88, 90], [-14, 120]);
export const DIVE_SHOT: Move = {
  drawings: { windUp: [pose(-30, -14, [36, -40, 40], [-24, -60, 10], [60, 88], [-14, 136])], strike: [DIVING], recover: [] },
  seconds: { windUp: 0.08, strike: 1.2, recover: 0.1 }, aloft: 3.4, whole: true, dives: true,
};
export const BULLET_DIVE: Move = { ...DIVE_SHOT, slows: true };
// how far into it he has turned round, and fires
export const KATA_TURNS = [0.2, 0.47, 0.74];
export const KATA_SHOTS = [0.12, 0.39, 0.66, 0.93];
// shouldered, the trigger hand by his chin
const shouldered = (strike: number, recover: number): Move[] => [{
  drawings: { windUp: [withNearArm(POSES.idle, SHOULDERED)], strike: [withNearArm(POSES.idle, SHOULDERED)], recover: [withNearArm(POSES.idle, SHOULDERED)] },
  seconds: { windUp: 0.1, strike, recover },
}];
// the other end of it, up under the chin
const BUTT_STROKE: Move = {
  drawings: { windUp: [pose(6, -8, [22, -12, 88], [-22, -24, 80], [-20, 60], [30, 90])], strike: [pose(-20, -8, [48, -8, 88], [-38, -38, 58], [84, 112], [60, 100])], recover: [] },
  seconds: { windUp: 0.13, strike: 0.18, recover: 0.16 }, lunge: 2.2, wrist: 60, melee: true, throws: true,
};
// somebody too close for a long gun gets the gun itself, and is out of the way for the next one
// the muzzle into his breastbone, and it never goes off
const BAYONET: Move = {
  drawings: { windUp: [pose(8, -10, [28, -14, 88], [-22, -32, 78], [-58, 48], [30, 84])], strike: [pose(-24, -14, [60, -6, 88], [-44, -50, 48], [72, 86], [84, 88])], recover: [] },
  seconds: { windUp: 0.11, strike: 0.17, recover: 0.15 }, blade: [90], wrist: -48, melee: true, throws: true, lunge: 2.6,
};
// the stock comes down on him like an axe
const WOODCHOPPER: Move = {
  drawings: { windUp: [pose(12, 2, [24, -14, 88], [-26, -32, 76], [140, 190], [110, 170])], strike: [pose(-6, -8, [38, -10, 88], [-32, -34, 64], [118, 140], [96, 120]), pose(-24, -16, [54, -14, 88], [-40, -48, 54], [92, 84], [70, 64])], recover: [] },
  seconds: { windUp: 0.16, strike: 0.2, recover: 0.18 }, blade: [245, 234], wrist: -30, melee: true, throws: true, lunge: 2, blow: { damage: 26, launch: [1.4, 0.8], spin: 1, knockdown: true },
};
const LONG_GUN_BLOWS = [BUTT_STROKE, BAYONET, WOODCHOPPER];
const SHOVE: Blow = { damage: 9, launch: [3.2, 0.3], spin: 0, knockdown: false };
const quick = (windUp: Pose, strike: Pose, more: Partial<Move> = {}): Move => ({ drawings: { windUp: [windUp], strike: [strike], recover: [] }, seconds: { windUp: 0.09, strike: 0.17, recover: 0.1 }, blow: SHOVE, finish: { ...SHOVE, launch: [4.4, 1.2] }, ...more });
// the key it is thrown with, and how
interface Shove { with: AttackKind; move: Move }
// a boot in the stomach, and a knee for whoever is closer still. the gun stays up
const BOOTED: Shove = { with: 'lightKick', move: quick(pose(4, -10, [122, 8, 74], [4, -12, 86], [40, 120], [50, 120]), pose(18, -6, [92, 84, 160], [-14, -22, 82], [30, 110], [30, 100])) };
const KNEED: Shove = { with: 'lightKick', move: quick(pose(-6, -12, [30, -50, 40], [-8, -18, 84], [50, 130], [60, 120]), pose(6, -8, [104, -10, 60], [-12, -18, 82], [40, 120], [20, 90]), { joint: 'nearThigh', close: 0.2 }) };
export const GUN_SHOVES: Shove[] = [
  // the butt, or the whole length of it held across him
  { with: 'lightPunch', move: { ...BUTT_STROKE, seconds: { windUp: 0.09, strike: 0.16, recover: 0.1 }, throws: undefined, blow: SHOVE } },
  { with: 'lightPunch', move: quick(pose(4, -8, [22, -12, 88], [-22, -24, 80], [0, 110], [20, 120]), pose(-20, -8, [48, -8, 88], [-38, -40, 56], [74, 92], [80, 90]), { melee: true, lunge: 2, wrist: 0 }) },
  BOOTED, KNEED,
];
export const SHOTGUN_MOVES: Partial<Record<AttackKind, Move[]>> = { lightPunch: shouldered(0.16, 0.42), heavyPunch: LONG_GUN_BLOWS };
export const RIFLE_MOVES: Partial<Record<AttackKind, Move[]>> = { lightPunch: shouldered(0.18, 0.14), heavyPunch: LONG_GUN_BLOWS };
export const ASSAULT_MOVES: Partial<Record<AttackKind, Move[]>> = { lightPunch: shouldered(0.18, 0.1), heavyPunch: LONG_GUN_BLOWS };
export const SNIPER_MOVES: Partial<Record<AttackKind, Move[]>> = { lightPunch: shouldered(0.2, 0.4), heavyPunch: LONG_GUN_BLOWS };

const BULLET: Blow = { damage: 34, launch: [1.8, 0.3], spin: 0, knockdown: false };
// whatever he had left
const LEG_SHOT: Blow = { damage: 20, launch: [0.6, 0], spin: 0, knockdown: false };
const GROIN_SHOT: Blow = { damage: 34, launch: [0.5, 0.2], spin: 0, knockdown: false, doubles: true };
const HEADSHOT: Blow = { damage: Infinity, launch: [1.6, 0.8], spin: 4, knockdown: true };
export const BULLETS: Record<Spot, Blow> = { chest: BULLET, leg: LEG_SHOT, groin: GROIN_SHOT, head: HEADSHOT };

// where he puts his shots at one man, one after another, and how often
interface Drill { spots: Spot[]; weight: number }
const MOZAMBIQUE: Drill = { spots: ['chest', 'chest', 'head'], weight: 6 };
export const DRILLS: { close: Drill[]; far: Drill[]; floored: Drill[] } = {
  close: [MOZAMBIQUE, { spots: ['chest', 'groin', 'groin'], weight: 2 }, { spots: ['chest', 'chest', 'chest'], weight: 2 }],
  far: [{ spots: ['leg', 'chest', 'head'], weight: 5 }, { ...MOZAMBIQUE, weight: 5 }],
  floored: [{ spots: ['chest', 'head'], weight: 3 }, { ...MOZAMBIQUE, weight: 1 }],
};

// progress runs from 0 to 1 through the phase
export const drawingAt = ({ drawings }: Move, phase: AttackPhase, progress: number): Pose | null => playDrawings(drawings[phase], progress);

// a kick from the crouch takes the legs out, lifting the foot first so the floor doesn't hold it back
// for as long as he slides, so it takes away the legs of anybody in his way
export const SLIDE_KICK: Move = {
  drawings: { windUp: [POSES.slide], strike: [POSES.slide], recover: [] },
  seconds: { windUp: 0.08, strike: 0.6, recover: 0.1 }, throws: true,
};

// the same with a sword: the point first, or the whole blade through everybody's legs
const sliding = (torso: number, arm: Arm): Pose => ({ ...withNearArm(POSES.slide, arm), torso });
export const SWORD_SLIDES: Record<'lightPunch' | 'heavyPunch', Move[]> = {
  lightPunch: [[94, 96], [108, 104]].map(([upper, fore]): Move => ({
    drawings: { windUp: [sliding(50, [10, 110])], strike: [sliding(40, [upper!, fore!])], recover: [] },
    seconds: { windUp: 0.07, strike: 0.17, recover: 0.06 }, wrist: IN_LINE, thrusts: true, throws: true, blow: STAB, finish: MOWN,
  })),
  heavyPunch: [
    // drawn all the way back past his hip, and flat through their shins with his whole body behind it
    {
      drawings: {
        windUp: [pose(58, -20, [84, 80, 146], [66, -58, 10], [-50, -20], [30, 60]), pose(64, -24, [92, 70, 140], [62, -64, 10], [-84, -70], [50, 84])],
        strike: [
          pose(40, -20, [84, 86, 150], [66, -58, 10], [30, 50], [-30, 10]), pose(16, -12, [80, 88, 150], [70, -62, 10], [82, 80], [-80, -60]),
          pose(4, -8, [78, 88, 150], [74, -66, 10], [80, 82], [-104, -90]), pose(10, -10, [78, 88, 150], [72, -64, 10], [54, 60], [-90, -80]),
        ],
        recover: [],
      },
      seconds: { windUp: 0.17, strike: 0.27, recover: 0.16 }, wrist: IN_LINE, whole: true, throws: true, mows: true, finish: MOWN,
    },
    // throws himself forward off the floor, both hands over his head, and down with it
    {
      drawings: {
        windUp: [pose(50, -10, [86, 60, 140], [66, -60, 10], [150, 200], [136, 186]), pose(34, 0, [92, 20, 110], [60, -72, 10], [172, 226], [158, 210])],
        strike: [
          pose(-6, -10, [96, 6, 96], [40, -84, 0], [140, 136], [126, 124]), pose(-36, -22, [98, -4, 90], [16, -90, 0], [84, 66], [74, 60]),
          pose(-48, -28, [98, -8, 90], [8, -92, 0], [50, 36], [42, 32]), pose(-48, -28, [98, -8, 90], [8, -92, 0], [48, 34], [40, 30]),
        ],
        recover: [],
      },
      seconds: { windUp: 0.18, strike: 0.27, recover: 0.18 }, wrist: IN_LINE, whole: true, throws: true, finish: MOWN,
    },
    // all the way round on his hip, for whoever is on either side
    {
      drawings: {
        windUp: [pose(54, -20, [84, 60, 140], [66, -70, 10], [20, 70], [40, 80])],
        strike: [pose(30, -14, [84, 84, 150], [66, -58, 10], [84, 80], [-90, -76]), pose(26, -12, [92, 0, 80], [78, -54, 30], [84, 80], [-90, -76]), pose(20, -12, [82, 88, 150], [68, -60, 10], [84, 80], [-90, -76])],
        recover: [],
      },
      seconds: { windUp: 0.12, strike: 0.42, recover: 0.14 }, whirls: 1, wrist: IN_LINE, whole: true, round: true, throws: true, mows: true, finish: MOWN,
    },
  ],
};

// From the crouch, with a hand on the floor to lean on. The hips go back while the knee comes up, and forward as the leg shoots out.
// Timed after Street Fighter II, whose frames last a 60th of a second.
const frames = (windUp: number, strike: number, recover: number): Move['seconds'] => ({ windUp: windUp / 60, strike: strike / 60, recover: recover / 60 });
const FLOOR_ARM: Arm = [-16, -10];
const LOW_COIL = pose(20, 0, [128, 8, 78], [84, -62, 90], [36, 128], [-20, 10]);
const LOW_KICK = pose(50, 14, [88, 86, 168], [70, -60, 90], [26, 112], FLOOR_ARM);
// his back turned, curled up over both knees with his hands down
const LOW_TURN = pose(-38, -20, [112, -34, 70], [84, -62, 90], [44, 30], [28, 18]);
const SWEPT: Blow = { damage: 16, launch: [-0.6, 2.4], spin: 7, knockdown: true };
// swept round with him while he turns on the other foot
const LOW_SWEEP = pose(46, 10, [90, 88, 170], [72, -60, 90], [40, 110], FLOOR_ARM);
const LOW_HOOK = pose(58, 20, [104, 98, 184], [62, -52, 90], [10, 90], FLOOR_ARM);
const UP_FROM_BELOW: Blow = { damage: 19, launch: [1.8, 4.6], spin: 4, knockdown: true };
const SWATTED: Blow = { damage: 18, launch: [4.6, 2], spin: 4, knockdown: true };
export const LOW_KICKS: Record<'lightKick' | 'heavyKick', Move[]> = {
  // straight at him, quick, and never with his back turned
  lightKick: [
    // along the floor at his shins, as Ryu does
    { drawings: { windUp: [LOW_COIL], strike: [LOW_KICK], recover: [LOW_COIL] }, seconds: frames(5, 7, 7), low: true },
    // lying back on it and up at his knee, like Cammy
    { drawings: { windUp: [LOW_COIL], strike: [pose(60, 24, [100, 99, 176], [64, -54, 90], [10, 96], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(4, 7, 7), low: true },
    // heel first with the toes pulled back, Guile
    { drawings: { windUp: [pose(8, -6, [136, -4, 90], [84, -62, 90], [30, 132], [-24, 0])], strike: [pose(44, 8, [92, 90, 188], [72, -60, 90], [34, 120], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(7, 6, 8), low: true },
    // one long leg to the front
    { drawings: { windUp: [LOW_COIL], strike: [pose(54, 18, [90, 88, 172], [66, -56, 90], [20, 104], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(6, 8, 9), low: true },
    // leaning back on both hands, the heel up under his chin
    { drawings: { windUp: [LOW_COIL], strike: [pose(66, 32, [134, 132, 196], [48, -34, 88], [-30, -20], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(7, 8, 9), low: true },
    // the knee stays up, and he does it again
    {
      drawings: { windUp: [LOW_COIL], strike: [LOW_KICK, LOW_KICK, LOW_COIL, LOW_KICK, LOW_KICK, LOW_KICK], recover: [LOW_COIL] },
      seconds: frames(5, 24, 8), low: true, round: true, twice: true, blow: { damage: 5, launch: [0.3, 0], spin: 0, knockdown: false },
    },
    // down on his toes from above
    { drawings: { windUp: [pose(30, 4, [142, 60, 130], [80, -60, 90], [30, 120], [-24, 0])], strike: [pose(42, 8, [94, 80, 184], [74, -62, 90], [32, 116], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(7, 7, 7), low: true },
  ],
  // round on one foot, nearly all of them
  heavyKick: [
    // Guile's: one leg, all the way round on it, and the other
    {
      drawings: { windUp: [LOW_COIL], strike: [LOW_KICK, LOW_KICK, LOW_TURN, swapSides(LOW_COIL), swapSides(LOW_KICK), swapSides(LOW_KICK)], recover: [] },
      seconds: frames(8, 34, 11), spins: [0.18, 0.43], low: true, round: true, twice: true, throws: true, blow: { damage: 10, launch: [0.4, 0], spin: 0, knockdown: false },
    },
    // Ken's: he turns his back, and the heel comes round from behind
    {
      drawings: { windUp: [swapSides(LOW_TURN), LOW_TURN], strike: [LOW_COIL, LOW_KICK, LOW_KICK, LOW_KICK], recover: [LOW_COIL] },
      seconds: frames(9, 20, 14), spins: [0, 0.2], low: true, round: true, blow: SWEPT,
    },
    // the iron broom: the leg is out all the way round
    { drawings: { windUp: [LOW_COIL], strike: [LOW_SWEEP], recover: [LOW_COIL] }, seconds: frames(8, 24, 13), spins: [0.1, 0.44], late: 0.2, low: true, round: true, blow: SWEPT },
    // twice round with it, faster and faster
    { drawings: { windUp: [LOW_COIL], strike: [LOW_SWEEP], recover: [LOW_COIL] }, seconds: frames(8, 36, 14), spins: [0.08, 0.6], turns: 2, late: 0.38, low: true, round: true, blow: { ...SWEPT, damage: 19, spin: 9 } },
    // round with his back first, and the heel hooks up at his jaw
    { drawings: { windUp: [swapSides(LOW_TURN), LOW_TURN], strike: [LOW_COIL, LOW_HOOK, pose(66, 32, [134, 132, 196], [48, -34, 88], [-30, -20], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(9, 21, 14), spins: [0, 0.24], late: 0.06, low: true, round: true, blow: UP_FROM_BELOW },
    // the other leg, for whoever has learnt to watch the first one
    { drawings: { windUp: [LOW_COIL, LOW_TURN], strike: [swapSides(LOW_COIL), swapSides(LOW_KICK), swapSides(LOW_KICK), swapSides(LOW_KICK)], recover: [] }, seconds: frames(10, 24, 14), spins: [0.04, 0.32], late: 0.06, low: true, round: true, blow: SWEPT },
    // flat on his back with both legs apart, like a windmill
    { drawings: { windUp: [pose(30, 4, [120, 20, 90], [100, -10, 80], [-10, 10], [-24, -10])], strike: [pose(66, 26, [98, 94, 176], [-70, -84, 0], [-20, -14], FLOOR_ARM), pose(66, 26, [98, 94, 176], [-40, -90, 10], [-20, -14], FLOOR_ARM), pose(62, 24, [100, 98, 178], [60, -50, 80], [-20, -14], FLOOR_ARM)], recover: [LOW_COIL] },
      seconds: frames(9, 28, 15), spins: [0.08, 0.5], late: 0.24, low: true, round: true, blow: { ...SWEPT, launch: [1.4, 3] } },
    // a fake at his shins, once round, and the sole of his foot in his stomach
    { drawings: { windUp: [LOW_COIL], strike: [pose(30, 4, [104, 50, 130], [80, -62, 90], [36, 120], FLOOR_ARM), LOW_TURN, LOW_COIL, LOW_HOOK, LOW_HOOK, LOW_HOOK], recover: [LOW_COIL] }, seconds: frames(6, 32, 14), spins: [0.12, 0.38], late: 0.26, low: true, round: true, blow: SWATTED },
    // folded up like a spring, and then both feet. the only one that does not go round
    {
      drawings: { windUp: [pose(24, 0, [128, 0, 80], [118, -10, 70], [-24, -8], [-34, -14])], strike: [pose(66, 26, [108, 106, 184], [100, 98, 176], [-20, -14], FLOOR_ARM)], recover: [pose(24, 2, [120, 0, 80], [84, -52, 86], [-14, 30], [-20, 0])] },
      seconds: frames(10, 12, 16), low: true, blow: { damage: 20, launch: [5.5, 2.4], spin: 3, knockdown: true },
    },
  ],
};

// without looking, at somebody who thought he had not been seen
export const BACK_KICK: Move = {
  drawings: {
    windUp: [pose(-24, -20, [58, -66, 30], [4, -14, 88], [30, 80], [20, 70])],
    strike: [pose(-62, -34, [-98, -94, -30], [8, -8, 88], [-20, 20], [40, 90])],
    recover: [pose(-40, -24, [10, -80, 10], [4, -12, 88], [10, 60], [20, 70])],
  },
  seconds: { windUp: 0.14, strike: 0.2, recover: 0.18 }, round: true, late: 0.06, throws: true, blow: { damage: 20, launch: [5, 2.6], spin: 4, knockdown: true },
};

// hands on the floor, and the heel goes up into whoever is behind him
export const MULE_KICK: Move = {
  drawings: {
    windUp: [pose(-60, -30, [60, -60, 40], [40, -50, 80], [10, 4], [30, 20])],
    strike: [pose(-84, -52, [-118, -112, -40], [6, -26, 86], [6, 0], [24, 14])],
    recover: [pose(-56, -30, [10, -80, 10], [30, -50, 80], [10, 10], [30, 40])],
  },
  seconds: { windUp: 0.14, strike: 0.22, recover: 0.2 }, low: true, round: true, late: 0.09, throws: true, blow: { damage: 22, launch: [4.4, 4.2], spin: 5, knockdown: true },
};

// below the belt, from one knee
const KNEELING: [near: Leg, far: Leg] = [[86, -26, 90], [-8, -114, 5]];
const HALFWAY: [near: Leg, far: Leg] = [[72, -16, 90], [-14, -74, 30]];
const RISEN: [near: Leg, far: Leg] = [[54, -6, 88], [-22, -46, 60]];
const LOW_GUARD: Arm = [30, 157];
const GROIN_JAB: Blow = { damage: 6, launch: [0.1, 0.7], spin: 0, knockdown: false, doubles: true };
const ONE_TOO_MANY: Blow = { damage: 12, launch: [0.2, 1.7], spin: 0, knockdown: false, topples: true };
const groinPunch = (torso: number, back: Arm, arm: Arm): Move => ({
  drawings: { windUp: [pose(torso + 12, -14, ...KNEELING, back, LOW_GUARD)], strike: [pose(torso, -12, ...KNEELING, arm, LOW_GUARD)], recover: [pose(-28, -12, ...KNEELING, [4, 140], LOW_GUARD)] },
  seconds: { windUp: 0.05, strike: 0.12, recover: 0.09 }, low: true, spot: 'groin', blow: GROIN_JAB, finish: ONE_TOO_MANY,
});
const groinUppercut = (far: [down: Arm, up: Arm]): Move => ({
  drawings: {
    windUp: [pose(-40, -16, ...KNEELING, [-56, -20], far[0])],
    strike: [pose(-34, -10, ...KNEELING, [14, 40], far[0]), pose(-16, 0, ...HALFWAY, [70, 100], far[1]), pose(-2, 12, ...RISEN, [110, 150], far[1])],
    recover: [pose(-24, -10, ...HALFWAY, [20, 140], LOW_GUARD)],
  },
  seconds: { windUp: 0.13, strike: 0.24, recover: 0.18 }, low: true, spot: 'groin', blow: { damage: 22, launch: [0.3, 2.6], spin: 0, knockdown: false, topples: true },
});
export const LOW_PUNCHES: Record<'lightPunch' | 'heavyPunch', Move[]> = {
  // straight, dug in from below, and flicked with the back of the hand
  lightPunch: [groinPunch(-36, [-50, 60], [84, 88]), groinPunch(-30, [-60, 10], [52, 90]), groinPunch(-26, [30, 150], [82, 98])],
  // with one fist, or with everything he has
  heavyPunch: [groinUppercut([LOW_GUARD, [-30, 60]]), groinUppercut([[-46, -10], [64, 94]])],
};

export const ATTACK_KINDS = Object.keys(ATTACKS) as AttackKind[];
