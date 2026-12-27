import { IN_LINE, type AttackKind, type Blow, type Move } from './attacks.ts';
import type { ItemKind } from './items.ts';
import { pose, type Pose } from './poses.ts';

// What enemies do to him on their way down from somewhere. A new one is one entry.
export interface Descent {
  name: string;
  // with one of these in his hands, or with nothing
  arms: readonly ItemKind[] | null;
  key: AttackKind;
  move: Move;
}

// a blade counts for more than these say
const CLEFT: Blow = { damage: 20, launch: [0.8, 0.4], spin: 0.5, knockdown: false };
// he drops where he stood
const FELLED: Blow = { damage: 40, launch: [0.3, 0.6], spin: 1, knockdown: true };
const LANDED = pose(-10, -10, [50, -16, 86], [16, -40, 66], [-20, 30], [30, 80]);
const TUCKED = pose(-8, -10, [88, -50, 30], [66, -72, 10], [60, 110], [-50, 10]);
// legs wide, and both hands busy with a gun
const STRADDLED = pose(-6, -10, [62, 6, 70], [-40, -74, -10], [70, 90], [60, 90]);
const KNEELING = pose(-14, -14, [96, -36, 40], [20, -84, 0], [60, 90], [50, 90]);

const falling = (windUp: Pose, strike: Pose[], seconds: [windUp: number, strike: number], more: Partial<Move> = {}): Move =>
  ({ drawings: { windUp: [windUp], strike, recover: [] }, seconds: { windUp: seconds[0], strike: seconds[1], recover: 0.16 }, aloft: 0.1, lands: 0.25, whole: true, ...more });

export const DESCENTS: Descent[] = [
  // the heel all the way up by his ear, and down
  { name: 'Axe', arms: null, key: 'heavyKick', move: falling(
    pose(6, -6, [150, 146, 200], [20, -50, 20], [-40, 10], [50, 100]),
    [pose(8, -8, [158, 156, 214], [16, -56, 10], [-60, -20], [60, 110]), pose(-6, -14, [96, 92, 150], [10, -60, 10], [-70, -30], [50, 100]), pose(-14, -14, [58, 50, 110], [6, -60, 10], [-60, -20], [40, 90])], [0.12, 0.4], { lands: 0.6 }) },
  // both heels, with everything he weighs
  { name: 'Double stomp', arms: null, key: 'heavyKick', move: falling(
    pose(-20, -24, [112, -20, 60], [104, -28, 50], [150, 170], [140, 160]),
    [pose(-22, -26, [116, -16, 66], [108, -24, 56], [160, 176], [150, 166]), pose(2, -20, [26, 14, 92], [18, 6, 84], [110, 130], [100, 120]), pose(6, -16, [20, 10, 90], [12, 2, 82], [90, 110], [-90, -110])], [0.12, 0.4], { lands: 0.05 }) },
  { name: 'Knee drop', arms: null, key: 'heavyKick', move: falling(
    pose(-6, -10, [70, -40, 30], [10, -60, 10], [140, 160], [130, 150]),
    [pose(-4, -14, [100, -44, 20], [-16, -70, 0], [60, 100], [50, 90]), pose(-12, -16, [84, -50, 10], [-24, -80, -10], [-30, 20], [40, 90])], [0.1, 0.42], { joint: 'nearThigh', lands: 0.2 }) },
  // once round, and the heel comes out of it
  { name: 'Corkscrew', arms: null, key: 'heavyKick', move: falling(
    pose(-6, -8, [60, -60, 20], [40, -80, 0], [50, 110], [40, 100]),
    [pose(0, -8, [70, -50, 20], [30, -80, 0], [40, 110], [40, 100]), pose(20, -8, [92, 86, 140], [10, -70, 0], [-50, -10], [60, 110]), pose(14, -10, [80, 76, 130], [6, -66, 0], [-60, -20], [60, 110])], [0.08, 0.46], { spins: [0.02, 0.34], late: 0.24, lands: 0.6 }) },
  // two fists in one, over his head and down
  { name: 'Hammer', arms: null, key: 'heavyPunch', move: falling(
    pose(18, 10, [80, -50, 20], [50, -80, 0], [176, 210], [170, 204]),
    [pose(6, 0, [84, -46, 20], [54, -76, 0], [150, 170], [144, 164]), pose(-30, -24, [60, -30, 50], [24, -70, 10], [70, 64], [64, 58]), pose(-36, -26, [50, -26, 60], [10, -66, 20], [40, 36], [36, 32])], [0.12, 0.4], { lands: 0.45 }) },
  { name: 'Elbow from the rafters', arms: null, key: 'heavyPunch', move: falling(
    pose(14, 0, [70, -40, 30], [30, -70, 10], [170, 320], [50, 100]),
    [pose(-6, -10, [66, -36, 40], [20, -70, 10], [110, 250], [-60, 0]), pose(-36, -30, [40, -46, 30], [-10, -70, 0], [66, 200], [-80, -40])], [0.1, 0.42], { joint: 'nearUpperArm', lands: 0.3 }) },
  // straight down through the top of his head
  { name: 'Lightning rod', arms: ['sword'], key: 'heavyPunch', move: falling(
    pose(4, -10, [100, -40, 30], [80, -64, 10], [140, 190], [130, 180]),
    [pose(0, -18, [98, -44, 30], [78, -66, 10], [120, 120], [110, 112]), pose(-14, -26, [80, -46, 40], [54, -70, 10], [62, 70], [54, 62]), pose(-16, -26, [72, -44, 40], [40, -70, 10], [50, 50], [44, 44])], [0.16, 0.42], { lands: 0.35, blow: CLEFT, finish: FELLED, blade: [20, 4, 2], wrist: IN_LINE }) },
  // in front of him, with the point already there
  { name: 'Lands on point', arms: ['sword'], key: 'heavyPunch', move: { ...falling(
    pose(4, -10, [80, -40, 30], [30, -80, 0], [-50, 70], [60, 110]),
    [pose(-10, -10, [76, -20, 60], [-20, -70, 0], [70, 88], [-80, -60]), pose(-20, -12, [70, -6, 86], [-44, -64, 40], [84, 90], [-100, -90]), pose(-20, -12, [68, -10, 86], [-46, -66, 40], [86, 90], [-100, -90])], [0.1, 0.62], { lands: 1.15, thrusts: true, finish: FELLED, blade: [80, 88, 90], wrist: IN_LINE }), aloft: undefined } },
  // from the crown down. what is left of him falls to either side
  { name: 'Log splitter', arms: ['sword'], key: 'heavyPunch', move: falling(
    pose(20, 12, [96, -50, 20], [70, -78, 0], [180, 244], [172, 230]),
    [pose(10, 4, [98, -46, 20], [72, -76, 0], [170, 210], [160, 200]), pose(-22, -20, [76, -30, 60], [34, -70, 20], [84, 74], [76, 68]), pose(-36, -28, [56, -20, 84], [0, -66, 30], [40, 14], [34, 16])], [0.16, 0.4], { lands: 0.6, halves: true, blow: CLEFT, finish: FELLED }) },
  // once round with the blade level, at the height of his belt
  { name: 'Reaper', arms: ['sword'], key: 'heavyPunch', move: falling(
    pose(8, 0, [80, -50, 20], [40, -80, 0], [-60, -30], [60, 110]),
    [pose(-6, -8, [70, -30, 40], [-10, -74, 0], [60, 80], [-70, -40]), pose(-18, -12, [60, -20, 70], [-36, -76, 0], [72, 80], [-100, -80]), pose(-22, -14, [56, -20, 80], [-40, -70, 10], [66, 70], [-110, -90])], [0.12, 0.44], { spins: [0, 0.3], late: 0.18, lands: 0.75, halves: true, blow: CLEFT, finish: FELLED, blade: [90, 78, 66], wrist: IN_LINE }) },
  { name: 'Pile driver', arms: ['bat', 'extinguisher'], key: 'heavyPunch', move: falling(
    pose(10, 4, [96, -44, 20], [76, -66, 0], [168, 190], [160, 180]),
    [pose(4, -10, [98, -40, 20], [78, -62, 0], [150, 160], [140, 152]), pose(-26, -26, [76, -40, 40], [44, -70, 10], [70, 50], [64, 46]), pose(-30, -28, [66, -36, 50], [24, -70, 10], [50, 34], [44, 30])], [0.16, 0.4], { lands: 0.5, melee: true, throws: true, blade: [160, 66, 40], wrist: 250, blow: { damage: 34, launch: [1.6, 2.2], spin: 2, knockdown: true }, finish: { damage: 40, launch: [2.4, 3], spin: 4, knockdown: true } }) },
  { name: 'Home plate', arms: ['bat', 'extinguisher'], key: 'heavyPunch', move: falling(
    pose(6, 0, [70, -50, 20], [30, -80, 0], [-50, 20], [-40, 30]),
    [pose(0, -6, [66, -40, 30], [10, -76, 0], [30, 60], [30, 60]), pose(-14, -10, [60, -24, 60], [-26, -74, 0], [80, 86], [74, 80]), pose(-8, -8, [56, -22, 76], [-36, -70, 10], [120, 140], [112, 130])], [0.12, 0.42], { spins: [0, 0.28], late: 0.14, lands: 0.7, melee: true, throws: true, blade: [40, 88, 150], wrist: 120, blow: { damage: 32, launch: [4.6, 2.4], spin: 3, knockdown: true }, finish: { damage: 40, launch: [6, 3], spin: 5, knockdown: true } }) },
  // the stock first
  { name: 'Butt plate', arms: ['rifle', 'shotgun', 'sniper', 'assault'], key: 'heavyPunch', move: falling(
    pose(12, 4, [90, -46, 20], [60, -74, 0], [140, 200], [120, 170]),
    [pose(0, -8, [88, -44, 20], [56, -74, 0], [110, 150], [100, 130]), pose(-28, -24, [64, -30, 50], [22, -70, 10], [66, 90], [70, 90])], [0.12, 0.42], { lands: 0.45, melee: true, blow: { damage: 26, launch: [2, 1.6], spin: 2, knockdown: true } }) },
  { name: 'Pistol, knees up', arms: ['gun'], key: 'lightPunch', move: falling(TUCKED, [TUCKED, TUCKED, LANDED], [0.05, 0.5], { lands: undefined }) },
  { name: 'Pistol, on one knee', arms: ['gun'], key: 'lightPunch', move: falling(KNEELING, [KNEELING, KNEELING, LANDED], [0.05, 0.5], { lands: undefined }) },
  { name: 'Hip fire', arms: ['rifle', 'shotgun', 'sniper', 'assault'], key: 'lightPunch', move: falling(STRADDLED, [STRADDLED, STRADDLED, LANDED], [0.05, 0.6], { lands: undefined }) },
  { name: 'From the shoulder, knees up', arms: ['rifle', 'shotgun', 'sniper', 'assault'], key: 'lightPunch', move: falling(TUCKED, [TUCKED, TUCKED, LANDED], [0.05, 0.6], { lands: undefined }) },
];

export const descentsWith = (held: ItemKind | null): Descent[] => DESCENTS.filter(({ arms }) => held ? arms?.includes(held) : !arms);
