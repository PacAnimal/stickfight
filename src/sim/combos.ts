import { HEADBUTT, ATTACKS, AXE_KICK, BACKFIST, BAIT_AND_SWITCH, LOW_ROUND, QUESTION_MARK, STOP_KICK, THUNDERCLAP, BOSS_SPIN, CHEST_KICK, CORKSCREW_KICK, CRESCENT_KICK, DOUBLE_PALM, FACE_KICK, FLYING_KNEE, FLASH_KICK, HIGH_ROUND, HOOK_KICK, LEAPING_KICK, LIGHT_KICKS, ONE_INCH_PUNCH, SHIN_KICK, SIDE_KICK, SIDE_THRUST, SLAPS, SPINNING_BACKFIST, STOMACH_KICK, SPINNING_BACK_KICK, SPINNING_HEEL_KICK, SPINNING_HOOK_KICK, STANDING_KICKS, TORNADO_KICK, TURNING_HEEL, WHEEL_KICK, WHIRLWIND_KICK, type AttackKind, type Blow, type Move } from './attacks.ts';
import { pose, type Arm, type Pose } from './poses.ts';

// Keys that belong together when they land on somebody close. Every blow but the last rocks him on the spot, the last one throws him.
// No combo may begin with all of another, or that one could never be finished, unless both are one key over and over: the first blow settles which.
// Several with the same keys take turns.
export interface Combo { name: string; keys: AttackKind[]; moves: Move[] }

// near arm punches, the other hand stays by the chin. all our own
const COCKED = pose(-8, -14, [22, -10, 88], [-22, -18, 82], [-24, 122], [14, 150]);
const quick = (strike: Pose, lunge: number, windUp = COCKED): Move =>
  ({ drawings: { windUp: [windUp], strike: [strike], recover: [COCKED] }, seconds: { windUp: 0.05, strike: 0.12, recover: 0.08 }, lunge });
const JAB = quick(pose(-9, -12, [22, -8, 88], [-24, -16, 80], [88, 92], [12, 148]), 1.2);
const CROSS = quick(pose(-20, -14, [32, -8, 88], [-36, -28, 62], [90, 95], [-20, 140]), 1.5);
const CHAIN = quick(pose(-6, -8, [20, -8, 88], [-20, -14, 82], [82, 92], [40, 120]), 1);
const HOOK = quick(pose(-10, -4, [24, -12, 88], [-26, -14, 78], [74, 130], [14, 150]), 1.3);
const BODY_HOOK = quick(pose(-27, -22, [42, -20, 88], [-26, -42, 66], [60, 84], [16, 150]), 1.3);
const SHORT_UPPERCUT: Move = { ...quick(pose(-3, 4, [20, -4, 88], [-22, -14, 80], [66, 152], [10, 146]), 1.3, pose(-20, -18, [34, -26, 88], [-16, -44, 76], [4, 70], [14, 150])), close: 0.3 };

// whole body behind it, but the next one is already on its way
const heavy = (windUp: Pose, strike: Pose): Move => ({ drawings: { windUp: [windUp], strike: [strike], recover: [COCKED] }, seconds: { windUp: 0.1, strike: 0.15, recover: 0.1 }, lunge: 1.8 });
const LIVER = heavy(pose(-24, -20, [48, -32, 90], [-10, -58, 64], [-48, 50], [22, 150]), pose(-30, -18, [54, -18, 88], [-36, -52, 54], [58, 90], [-40, 110]));
const HAYMAKER = heavy(pose(4, -10, [18, -12, 88], [-20, -26, 82], [-66, 40], [26, 148]), pose(-20, -4, [44, -8, 88], [-42, -36, 54], [86, 116], [-60, 60]));

const winding = { windUp: 0.13, strike: 0.2, recover: 0.16 };
const OVERHAND: Move = {
  drawings: { windUp: [pose(12, 2, [12, -12, 88], [-20, -26, 84], [168, 226], [28, 146])], strike: [pose(-29, -18, [50, -10, 88], [-46, -42, 48], [92, 84], [-56, 50])], recover: [] },
  seconds: winding, lunge: 2.4,
};
// out of the knees and all the way through
const UPPERCUT: Move = {
  drawings: {
    windUp: [pose(-32, -26, [54, -38, 90], [-8, -66, 60], [-24, 56], [20, 150])],
    strike: [pose(-8, 4, [30, -12, 88], [-24, -36, 70], [82, 146], [-10, 110]), pose(8, 20, [18, 0, 84], [-24, -30, 58], [138, 174], [-36, 16])], recover: [],
  },
  seconds: winding, lunge: 2.4,
};
const BIG_HOOK: Move = {
  drawings: { windUp: [pose(4, -18, [16, -14, 88], [-20, -30, 82], [-58, 60], [22, 150])], strike: [pose(-17, 2, [50, -6, 88], [-46, -42, 46], [82, 122], [-78, 30])], recover: [] },
  seconds: winding, lunge: 2.4,
};

// the knee comes up before the foot goes out
const chambered = (move: Move, windUp: number, strike: number): Move => ({ ...move, seconds: { windUp, strike, recover: 0.12 } });
// the same, only faster, and he has to turn faster too
const hurried = ({ seconds: { windUp, strike, recover }, spins: [from, to] = [0, 0], late = 0, ...move }: Move, by: number): Move => ({ ...move, seconds: { windUp: windUp * by, strike: strike * by, recover }, spins: [from * by, to * by], late: late * by });
const [QUICK_CORKSCREW, QUICK_TORNADO] = [CORKSCREW_KICK, TORNADO_KICK].map(move => hurried(move, 0.68)) as [Move, Move];
const [THRUST, SNAP, STOMACH] = LIGHT_KICKS.map(move => chambered(move, 0.11, 0.14)) as [Move, Move, Move];
const QUICK_ROUND = chambered(LOW_ROUND, 0.14, 0.18);
const [ROUNDHOUSE, HEAD_KICK] = STANDING_KICKS.map(move => chambered(move, 0.15, 0.24)) as [Move, Move];

// Muay Thai: the elbow across, then both hands behind his neck and the knee up into him
const ELBOW: Move = { ...heavy(pose(2, -8, [22, -14, 88], [-20, -30, 82], [-30, 110], [26, 148]), pose(-24, -6, [44, -10, 88], [-40, -38, 54], [92, 196], [-30, 90])), joint: 'nearUpperArm', close: 0.3 };
const KNEE: Move = {
  drawings: {
    windUp: [pose(-16, -12, [-26, -60, 40], [18, 0, 88], [84, 100], [78, 96])],
    strike: [pose(16, -20, [100, -10, 50], [-14, -18, 84], [58, 40], [52, 36])], recover: [],
  },
  seconds: { windUp: 0.13, strike: 0.2, recover: 0.14 }, joint: 'nearThigh', close: 0.55, pulls: 2,
};
// drunken: he sways out of the way, trips over his own feet, and there is always a cup in his hand
const TIPSY = quick(pose(-22, 14, [44, -6, 88], [-14, -46, 76], [78, 104], [-60, -96]), 1.6, pose(20, 24, [14, -16, 88], [-6, -34, 84], [-20, 128], [70, 150]));
const [STUMBLE, REEL] = [[84, 78, 26], [112, 108, 38]].map(([thigh, shin, back]): Move => ({
  drawings: { windUp: [pose(-18, 20, [70, -46, 60], [4, -16, 86], [96, 130], [-70, -30])], strike: [pose(back!, 26, [thigh!, shin!, shin! + 56], [-14, -24, 80], [70, 128], [-80, -110])], recover: [] },
  seconds: { windUp: 0.13, strike: 0.2, recover: 0.12 },
})) as [Move, Move];

// down in the horse stance, one fist and then the other
const riding = (torso: number, near: Arm, far: Arm): Pose => pose(torso, torso / 2, [58, -14, 88], [-50, -20, 84], near, far);
const [HORSE, STIRRUP] = [[82, 90, 20, 120], [70, 86, -40, 90]].map(([upper, fore, other, otherFore]): Move => ({
  drawings: { windUp: [riding(4, [-40, 70], [40, 120])], strike: [riding(-8, [upper!, fore!], [other!, otherFore!])], recover: [riding(0, [10, 110], [30, 120])] },
  seconds: { windUp: 0.1, strike: 0.15, recover: 0.1 }, lunge: 1.4,
})) as [Move, Move];

// Muay Thai again: straight up under his chin
const RISING_ELBOW: Move = { ...heavy(pose(-14, -10, [36, -28, 88], [-18, -44, 74], [-24, 90], [28, 148]), pose(-8, 6, [32, -10, 88], [-32, -32, 64], [132, 292], [-30, 90])), joint: 'nearUpperArm', close: 0.3 };
// his head goes round in a figure of eight, and a hook comes out of either end of it
const weaving = (strike: Pose, under: Pose): Move => ({ ...quick(strike, 1.3, under), seconds: { windUp: 0.1, strike: 0.13, recover: 0.06 } });
const WEAVE_UP = weaving(pose(-8, -2, [28, -12, 88], [-28, -22, 74], [72, 136], [14, 150]), pose(-44, -30, [56, -34, 88], [-10, -62, 64], [-20, 110], [20, 150]));
const WEAVE_OVER = weaving(pose(-24, -16, [42, -16, 88], [-30, -42, 64], [70, 116], [16, 150]), pose(14, -6, [14, -26, 88], [-14, -34, 82], [-40, 100], [24, 150]));
// sways back drunk, and then all of him falls into the other man
const IRON_SHOULDER: Move = {
  drawings: { windUp: [pose(18, 26, [20, -16, 88], [-10, -34, 84], [-10, 120], [70, 150])], strike: [pose(-38, -20, [60, -10, 88], [-44, -54, 46], [34, 170], [-70, -40])], recover: [] },
  seconds: { windUp: 0.18, strike: 0.18, recover: 0.18 }, lunge: 3, joint: 'nearUpperArm', close: 0.3,
};

const KEYS: Record<string, AttackKind> = { p: 'lightPunch', P: 'heavyPunch', k: 'lightKick', K: 'heavyKick' };
const combo = (name: string, keys: string, ...moves: Move[]): Combo => ({ name, keys: [...keys].map(key => KEYS[key]!), moves });

export const COMBOS: Combo[] = [
  combo('Speed bag', 'ppppp', JAB, CROSS, HOOK, CROSS, OVERHAND),
  combo('Speed bag', 'ppppp', JAB, JAB, BODY_HOOK, SHORT_UPPERCUT, BIG_HOOK),
  combo('Speed bag', 'ppppp', JAB, CROSS, BODY_HOOK, HOOK, UPPERCUT),
  combo('Speed bag', 'ppppp', HOOK, BODY_HOOK, SHORT_UPPERCUT, HOOK, OVERHAND),
  // straight down the middle, one fist rolling over the other
  combo('Speed bag', 'ppppp', CHAIN, CHAIN, BACKFIST, CHAIN, ONE_INCH_PUNCH),
  combo('Lights out', 'ppP', JAB, CROSS, OVERHAND),
  combo('Lights out', 'ppP', JAB, BACKFIST, ONE_INCH_PUNCH),
  combo('Door knocker', 'ppK', JAB, CROSS, HEAD_KICK),
  combo('Door knocker', 'ppK', JAB, BACKFIST, SIDE_KICK),
  combo('Demolition', 'PPP', LIVER, HAYMAKER, UPPERCUT),
  combo('Demolition', 'PPP', HAYMAKER, LIVER, DOUBLE_PALM),
  combo('Wrecking ball', 'PPK', HAYMAKER, LIVER, SPINNING_BACK_KICK),
  combo('Wrecking ball', 'PPK', HORSE, STIRRUP, LEAPING_KICK),
  combo('Sandwich', 'PkP', HAYMAKER, STOMACH, UPPERCUT),
  combo('Knock knock', 'kkk', STOMACH_KICK, STOMACH_KICK, { ...FACE_KICK, seconds: { windUp: 0.15, strike: 0.2, recover: 0.16 } }),
  combo('Knock knock', 'kkk', ...SLAPS, { ...FACE_KICK, seconds: { windUp: 0.18, strike: 0.24, recover: 0.16 }, close: 0.35 }),
  // a little higher every time, until there is nowhere left to go
  combo('Stairway to heaven', 'kkkkk', ...[SHIN_KICK, STOMACH_KICK, CHEST_KICK, FACE_KICK].map(move => chambered(move, 0.08, 0.16)), FLASH_KICK),
  combo('Clinch', 'PKP', ELBOW, KNEE, SPINNING_BACKFIST),
  combo('Clinch', 'PKP', ELBOW, KNEE, UPPERCUT),
  combo('Tornado', 'KKK', ...[ROUNDHOUSE, SPINNING_HEEL_KICK, SPINNING_HOOK_KICK].map(move => chambered(move, 0.14, 0.22))),
  combo('Tornado', 'KKK', ...[SIDE_KICK, SPINNING_BACK_KICK, SPINNING_HEEL_KICK].map(move => chambered(move, 0.14, 0.22))),
  combo('Tornado', 'KKK', ...[CRESCENT_KICK, HOOK_KICK].map(move => chambered(move, 0.16, 0.24)), WHIRLWIND_KICK),
  combo('Tornado', 'KKK', ...[SIDE_THRUST, HIGH_ROUND].map(move => chambered(move, 0.15, 0.22)), hurried(BOSS_SPIN, 0.85)),
  combo('Tornado', 'KKK', ...[CRESCENT_KICK, WHEEL_KICK].map(move => chambered(move, 0.15, 0.3)), QUICK_TORNADO),
  combo('Tornado', 'KKK', ...[WHEEL_KICK, SPINNING_HOOK_KICK].map(move => chambered(move, 0.17, 0.3)), QUICK_CORKSCREW),
  // never stops turning, and every time round it is a little higher
  combo('Merry-go-round', 'kKK', TURNING_HEEL, hurried(WHEEL_KICK, 0.8), QUICK_CORKSCREW),
  combo('Merry-go-round', 'kKK', TURNING_HEEL, SPINNING_HOOK_KICK, QUICK_TORNADO),
  combo('Revolving door', 'KkK', chambered(SIDE_THRUST, 0.15, 0.22), TURNING_HEEL, QUICK_CORKSCREW),
  combo('Drunken master', 'pkk', TIPSY, STUMBLE, REEL),
  combo('Short fuse', 'kpP', STOMACH, BACKFIST, SPINNING_BACKFIST),
  combo('House rules', 'KPP', chambered(SIDE_THRUST, 0.15, 0.22), ELBOW, DOUBLE_PALM),
  combo('Staircase', 'kkK', STOMACH, THRUST, AXE_KICK),
  combo('Staircase', 'kkK', STOMACH, THRUST, HOOK_KICK),
  // two to soften him up, and off the ground with the knee
  combo('Staircase', 'kkK', STOMACH, SNAP, FLYING_KNEE),
  combo('Switchblade', 'pkpK', JAB, STOMACH, HOOK, ROUNDHOUSE),
  combo('Up and down', 'pPkK', JAB, LIVER, SNAP, SPINNING_HEEL_KICK),
  combo('Up and down', 'pPkK', JAB, LIVER, SNAP, SPINNING_HOOK_KICK),
  combo('Glasgow handshake', 'pPP', JAB, LIVER, HEADBUTT),
  combo('Dempsey roll', 'pppP', WEAVE_UP, WEAVE_OVER, WEAVE_UP, BIG_HOOK),
  combo('Eight limbs', 'KKP', QUICK_ROUND, KNEE, RISING_ELBOW),
  combo('Timber', 'PKK', HAYMAKER, LOW_ROUND, QUESTION_MARK),
  combo('Last call', 'kkP', STUMBLE, REEL, IRON_SHOULDER),
  combo('Bait shop', 'KpP', QUICK_ROUND, THUNDERCLAP, BAIT_AND_SWITCH),
  combo('Stop sign', 'kPP', STOP_KICK, LIVER, HEADBUTT),
];

// keeps him where the next one can find him
export const chainedBlow = (kind: AttackKind): Blow => ({ ...ATTACKS[kind].blow, launch: [0.3, 0], rocks: true });
export const finishingBlow = (kind: AttackKind): Blow => ATTACKS[kind].limb === 'leg' ? { damage: 28, launch: [7, 3.6], spin: 5, knockdown: true } : { damage: 26, launch: [5.6, 3.8], spin: 6, knockdown: true };
