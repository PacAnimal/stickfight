import { playDrawings, pose, POSES, swapSides, withNearArm, type Arm, type Leg, type Pose } from './poses.ts';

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
  // bends him in the middle, if that is where it lands
  buckles?: boolean;
}

// one way of doing an attack
export interface Move {
  // played evenly over the phase, the last one held. an empty phase goes straight back to standing
  drawings: Record<AttackPhase, Pose[]>;
  seconds: Record<AttackPhase, number>;
  // how fast he steps into it
  lunge?: number;
  // only for the air, where he goes forwards at least this fast
  aloft?: number;
  // hits with his elbow or knee instead of the end of the limb
  joint?: 'nearUpperArm' | 'nearThigh';
  // how much nearer than usual he gets for it, metres
  close?: number;
  // takes him off the ground, m/s
  leaps?: number;
  // which way the weapon points from his forearm, degrees
  wrist?: number;
  // goes all the way round him, and hits everybody it meets, in front and behind
  round?: true;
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
  // head over heels
  flips?: true;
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
  seconds: { windUp: 0.2, strike: 0.17, recover: 0.14 }, lunge: 1.8,
};
// both hands at once, out of a deep stance
export const DOUBLE_PALM: Move = {
  drawings: { windUp: [pose(6, -12, [34, -22, 88], [-22, -38, 76], [-46, 78], [-38, 84])], strike: [pose(-18, -8, [54, -4, 88], [-40, -46, 50], [88, 94], [78, 86])], recover: [] },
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

// round with his back to them and out on the other side, foot tucked up clear of the floor
const SPIN = [pose(-2, 0, [34, -48, 50], [-4, -12, 88], [12, 20], [-12, -5]), pose(6, -6, [22, -78, 20], [4, -6, 88], [-44, -14], [42, 70])];
const SPIN_SECONDS = { windUp: 0.24, strike: 0.2, recover: 0.18 };
export const SPINNING_BACK_KICK: Move = {
  drawings: {
    windUp: [...SPIN, pose(22, 8, [98, -20, 60], [0, -10, 86], [-66, -24], [50, 108])],
    strike: [pose(42, 16, [101, 100, 152], [-14, -20, 84], [-62, -24], [70, 62])],
    recover: [pose(18, 4, [70, -10, 70], [-6, -16, 86], [-40, 10], [46, 100])],
  },
  seconds: SPIN_SECONDS,
};
export const SPINNING_HEEL_KICK: Move = {
  drawings: {
    windUp: [...SPIN, pose(16, 0, [110, -14, 60], [2, -10, 86], [-70, -40], [60, 96])],
    strike: [pose(32, 10, [132, 126, 168], [-8, -16, 84], [-84, -60], [84, 90]), pose(36, 12, [142, 144, 180], [-12, -20, 84], [-50, -30], [40, 70])],
    recover: [pose(14, 0, [72, 6, 74], [-6, -16, 86], [-30, 10], [40, 96])],
  },
  seconds: SPIN_SECONDS,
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
  seconds: { windUp: 0.28, strike: 0.3, recover: 0.18 },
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

// Showing off, with nothing in his hands and with something in the near one
export interface Taunt { drawings: Pose[]; seconds: number; whole?: true }
const COME = pose(-2, -4, [20, 6, 88], [-14, -16, 88], [70, 96], [-26, 100]), HERE = { ...COME, nearForearm: 158 };
const FLOURISHED = { torso: -2, head: -6 };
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
  seconds: { windUp: 0.13, strike: 0.6, recover: 0.14 }, leaps: 4.4, close: 0.2,
};

const TUCKED = pose(-6, -10, [96, -24, 50], [52, -58, 20], [-40, 30], [40, 120]);
const LANDING = pose(-4, -8, [36, -10, 86], [6, -30, 70], [-30, 10], [30, 70]);
const JUMP_SECONDS = { windUp: 0.12, strike: 0.44, recover: 0.12 };
const jumpKick = (...strike: Pose[]): Move => ({ drawings: { windUp: [TUCKED], strike: [...strike, ...strike, LANDING], recover: [] }, seconds: JUMP_SECONDS, aloft: 0 });
// straight up: snapped out in front, both ways at once, and over everybody's heads
export const JUMP_KICKS: Move[] = [
  FLIP_KICK,
  jumpKick(pose(16, -8, [100, 98, 150], [44, -66, 10], [-50, -10], [54, 110])),
  { ...jumpKick(pose(0, -4, [92, 90, 130], [-92, -90, -40], [66, 30], [-66, -30])), round: true },
  jumpKick(pose(24, -6, [132, 134, 176], [16, -72, 0], [-60, -30], [40, 90])),
  // the crane, both wings up
  jumpKick(pose(4, -4, [108, 112, 160], [70, -60, 20], [118, 60], [-118, -60])),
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
export const FLYING_KICKS: Move[] = [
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
  seconds: { windUp: 0.03, strike: 0.5, recover: 0.14 }, aloft: 1.2, whole: true, spot: 'head', blow: { damage: 30, launch: [2, 6.2], spin: 6, knockdown: true },
};

// with somebody on either side, one fist each
export const BOTH_SIDES: Move = {
  drawings: { windUp: [pose(0, -10, [24, -14, 88], [-22, -20, 82], [30, 150], [20, 140])], strike: [pose(0, 0, [38, -4, 88], [-38, -30, 66], [90, 92], [-88, -84])], recover: [] },
  seconds: { windUp: 0.12, strike: 0.2, recover: 0.14 }, round: true,
};

export const ATTACKS: Record<AttackKind, Attack> = {
  lightPunch: {
    limb: 'arm', power: [14, 0], moves: [...LIGHT_PUNCHES, BACKFIST],
    blow: { damage: 6, launch: [0.7, 0], spin: 0, knockdown: false }, finish: { damage: 14, launch: [4, 2.6], spin: 3, knockdown: true },
  },
  heavyPunch: {
    limb: 'arm', power: [22, 18], moves: [...HEAVY_PUNCHES, ONE_INCH_PUNCH, SPINNING_BACKFIST, DOUBLE_PALM, TIGER_CLAW],
    blow: { damage: 12, launch: [1.3, 0.4], spin: 0, knockdown: false, buckles: true }, finish: { damage: 24, launch: [4, 4.8], spin: 5, knockdown: true },
  },
  lightKick: {
    limb: 'leg', power: [50, 3], moves: LIGHT_KICKS,
    blow: { damage: 8, launch: [1, 0], spin: 0, knockdown: false }, finish: { damage: 18, launch: [5, 2.8], spin: 3, knockdown: true },
  },
  heavyKick: {
    limb: 'leg', power: [88, 12], moves: [...STANDING_KICKS, SPINNING_BACK_KICK, SPINNING_HEEL_KICK, SPINNING_HOOK_KICK, AXE_KICK, PUSH_KICK, SIDE_KICK, HOOK_KICK, GROIN_KICK],
    blow: { damage: 15, launch: [1.7, 0.6], spin: 0, knockdown: false, buckles: true }, finish: { damage: 28, launch: [7, 3.6], spin: 5, knockdown: true },
  },
};

// blade in line with the arm
export const IN_LINE = -90;
// turning on the spot with the blade at arm's length: past his chest, out behind, and round to the front again
const SWORD_SPIN: Move = {
  drawings: {
    windUp: [pose(-4, -6, [26, -10, 88], [-24, -26, 80], [40, 130], [50, 110])],
    strike: [
      pose(-6, -4, [34, -6, 88], [-30, -26, 74], [90, 88], [-80, -70]),
      pose(0, 0, [14, -14, 88], [-14, -20, 84], [10, 60], [10, 50]),
      pose(4, 4, [30, -10, 88], [-30, -26, 74], [-88, -92], [70, 60]),
      pose(0, 0, [12, -16, 88], [-12, -20, 84], [0, 40], [-10, 40]),
      pose(-12, -8, [42, -6, 88], [-36, -34, 62], [92, 78], [-90, -76]),
    ],
    recover: [],
  },
  seconds: { windUp: 0.12, strike: 0.46, recover: 0.16 }, wrist: IN_LINE, round: true,
};
// the same on the run, his legs carry on
export const SWORD_SPINS: Move[] = [
  SWORD_SPIN,
  // twice round, low then high
  {
    ...SWORD_SPIN,
    drawings: { ...SWORD_SPIN.drawings, strike: [pose(-14, -4, [34, -6, 88], [-30, -26, 74], [66, 64], [-80, -70]), pose(0, 0, [14, -14, 88], [-14, -20, 84], [6, 60], [10, 50]), pose(6, 4, [30, -10, 88], [-30, -26, 74], [-70, -74], [70, 60]), pose(0, 0, [12, -16, 88], [-12, -20, 84], [10, 70], [-10, 40]), pose(-6, 4, [42, -6, 88], [-36, -34, 62], [112, 110], [-90, -76]), pose(0, 0, [14, -14, 88], [-14, -20, 84], [20, 90], [10, 50]), pose(2, 4, [30, -10, 88], [-30, -26, 74], [-100, -106], [70, 60])] },
    seconds: { windUp: 0.12, strike: 0.6, recover: 0.16 },
  },
];
// knees up under him, the sword over his head in both hands, and down on whoever is below
export const SWORD_DROPS: Move[] = [{
  drawings: {
    windUp: [pose(16, 10, [92, -50, 30], [64, -78, 10], [178, 236], [168, 214])],
    strike: [pose(4, 0, [98, -46, 30], [70, -76, 10], [164, 190], [150, 178]), pose(-20, -18, [80, -30, 60], [40, -70, 20], [84, 66], [76, 64]), pose(-30, -24, [62, -20, 80], [10, -70, 30], [40, 20], [34, 22]), pose(-30, -24, [58, -20, 86], [0, -64, 40], [36, 16], [30, 20])],
    recover: [],
  },
  seconds: { windUp: 0.18, strike: 0.42, recover: 0.2 }, aloft: 1.4, whole: true,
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
    // rising cut
    {
      drawings: {
        windUp: [pose(-8, -25, [30, 8, 88], [-33, -20, 62], [20, -5], [-41, -14])],
        strike: [
          pose(-6, -13, [31, 5, 88], [-44, -34, 57], [92, 93], [-41, 33]),
          pose(-3, -7, [26, -2, 88], [-34, -28, 70], [130, 140], [-16, 4]),
          pose(-3, -8, [24, -6, 88], [-24, -20, 80], [165, 185], [0, 50]),
        ],
        recover: [],
      },
      seconds: { windUp: 0.12, strike: 0.24, recover: 0.16 }, lunge: 1.4,
    },
  ],
};

export const SHOULDERED: Arm = [22, 108];

const whip = (windUp: Pose, strike: Pose[], seconds = 0.16): Move => ({ drawings: { windUp: [windUp], strike, recover: [] }, seconds: { windUp: 0.1, strike: seconds, recover: 0.1 }, lunge: 1.8, melee: true });
export const PISTOL_WHIPS: Move[] = [
  // steel to the temple
  whip(pose(2, -6, [20, -10, 88], [-20, -20, 82], [120, 200], [-14, 136]), [pose(-18, -10, [42, -8, 88], [-34, -34, 62], [92, 84], [-14, 136])], 0.15),
  // back across the jaw
  whip(pose(-8, -14, [26, -12, 88], [-24, -26, 78], [40, 176], [-14, 136]), [pose(-14, -6, [40, -8, 88], [-34, -34, 62], [100, 104], [-40, 90])]),
  // the butt of it down on his head
  whip(pose(8, 0, [18, -8, 88], [-20, -24, 82], [160, 230], [-14, 136]), [pose(-10, -10, [34, -8, 88], [-30, -30, 70], [126, 116], [-14, 136]), pose(-28, -20, [48, -8, 88], [-38, -42, 56], [88, 66], [-14, 136])], 0.18),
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
export const SHOTGUN_MOVES: Partial<Record<AttackKind, Move[]>> = { lightPunch: shouldered(0.16, 0.42), heavyPunch: [BUTT_STROKE] };
export const RIFLE_MOVES: Partial<Record<AttackKind, Move[]>> = { lightPunch: shouldered(0.18, 0.1), heavyPunch: [BUTT_STROKE] };

const BULLET: Blow = { damage: 34, launch: [1.8, 0.3], spin: 0, knockdown: false };
// whatever he had left
const LEG_SHOT: Blow = { damage: 20, launch: [0.6, 0], spin: 0, knockdown: false };
const GROIN_SHOT: Blow = { damage: 34, launch: [0.5, 0.2], spin: 0, knockdown: false, doubles: true };
const HEADSHOT: Blow = { damage: Infinity, launch: [1.6, 0.8], spin: 4, knockdown: true };
export const BULLETS: Record<Spot, Blow> = { chest: BULLET, leg: LEG_SHOT, groin: GROIN_SHOT, head: HEADSHOT };

// where he puts his shots at one man, one after another, and how often
interface Drill { spots: Spot[]; weight: number }
const MOZAMBIQUE: Drill = { spots: ['chest', 'chest', 'head'], weight: 6 };
export const DRILLS: { close: Drill[]; far: Drill[] } = {
  close: [MOZAMBIQUE, { spots: ['chest', 'groin', 'groin'], weight: 2 }, { spots: ['chest', 'chest', 'chest'], weight: 2 }],
  far: [{ spots: ['leg', 'chest', 'head'], weight: 5 }, { ...MOZAMBIQUE, weight: 5 }],
};

// progress runs from 0 to 1 through the phase
export const drawingAt = ({ drawings }: Move, phase: AttackPhase, progress: number): Pose | null => playDrawings(drawings[phase], progress);

// a kick from the crouch takes the legs out, lifting the foot first so the floor doesn't hold it back
// for as long as he slides, so it takes away the legs of anybody in his way
export const SLIDE_KICK: Move = {
  drawings: { windUp: [POSES.slide], strike: [POSES.slide], recover: [] },
  seconds: { windUp: 0.08, strike: 0.6, recover: 0.1 }, throws: true,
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
export const LOW_KICKS: Record<'lightKick' | 'heavyKick', Move[]> = {
  lightKick: [
    // along the floor at his shins, as Ryu does
    { drawings: { windUp: [LOW_COIL], strike: [LOW_KICK], recover: [LOW_COIL] }, seconds: frames(5, 7, 7), low: true },
    // lying back on it and up at his knee, like Cammy
    { drawings: { windUp: [LOW_COIL], strike: [pose(60, 24, [100, 99, 176], [64, -54, 90], [10, 96], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(4, 7, 7), low: true },
    // heel first with the toes pulled back, Guile
    { drawings: { windUp: [pose(8, -6, [136, -4, 90], [84, -62, 90], [30, 132], [-24, 0])], strike: [pose(44, 8, [92, 90, 188], [72, -60, 90], [34, 120], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(7, 6, 8), low: true },
  ],
  heavyKick: [
    // Guile's: one leg, all the way round on it, and the other
    {
      drawings: {
        windUp: [LOW_COIL],
        strike: [LOW_KICK, LOW_KICK, LOW_TURN, swapSides(LOW_COIL), swapSides(LOW_KICK), swapSides(LOW_KICK)],
        recover: [],
      },
      seconds: frames(8, 34, 11), low: true, round: true, twice: true, throws: true, blow: { damage: 10, launch: [0.4, 0], spin: 0, knockdown: false },
    },
    // Ken's: he turns his back, and the heel comes round from behind
    {
      drawings: { windUp: [swapSides(LOW_TURN), LOW_TURN], strike: [LOW_COIL, LOW_KICK, LOW_KICK, LOW_KICK], recover: [LOW_COIL] },
      seconds: frames(9, 20, 14), low: true, round: true, blow: SWEPT,
    },
    // one long leg to the front, and it stays there
    { drawings: { windUp: [LOW_COIL], strike: [pose(54, 18, [90, 88, 172], [66, -56, 90], [20, 104], FLOOR_ARM)], recover: [LOW_COIL] }, seconds: frames(6, 11, 16), low: true, blow: SWEPT },
    // leaning back on both hands, the heel up under his chin
    {
      drawings: { windUp: [LOW_COIL], strike: [pose(66, 32, [134, 132, 196], [48, -34, 88], [-30, -20], FLOOR_ARM)], recover: [LOW_COIL] },
      seconds: frames(9, 12, 14), low: true, blow: { damage: 18, launch: [1.6, 4.6], spin: 4, knockdown: true },
    },
  ],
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
