import { pose, type Pose } from './poses.ts';

// which way he pushes off the floor: up, or along it towards his own feet or head
export type Push = 'up' | 'feet' | 'head';

export interface GetUp {
  drawings: Pose[];
  seconds: number;
  // lands on it wide awake
  agile?: true;
  // starts on his stomach instead of his back
  faceDown?: boolean;
  // off the ground with it, metres in each drawing
  lifts?: number[];
  // both feet hit somebody during this part of it, from 0 to 1
  kicks?: { from: number; to: number };
  // how far it takes him forwards, metres
  travel: number;
}

// drawings that go over the head keep counting past 180 degrees
// the classic: rolled up on his shoulders with his knees in his face and his hands by his ears, and the legs throw the rest of him onto his feet
const [GATHERED, CURLED, COILED, SNAPPED, THROWN, ARCHED, SQUAT, RISING] = [
  pose(102, 72, [186, 62, 140], [178, 54, 130], [170, 250], [162, 242]), pose(136, 98, [262, 138, 220], [254, 130, 210], [214, 318], [206, 310]),
  pose(150, 110, [284, 160, 240], [277, 153, 232], [222, 330], [214, 322]), { ...pose(140, 104, [186, 180, 236], [180, 174, 228], [232, 312], [224, 304]), fold: -16 },
  { ...pose(112, 92, [110, 88, 150], [103, 80, 142], [236, 250], [228, 242]), fold: -32 }, { ...pose(70, 72, [32, -42, 50], [25, -50, 42], [170, 184], [160, 174]), fold: -34 },
  pose(30, 12, [70, -36, 88], [62, -42, 86], [84, 100], [76, 92]), pose(4, 0, [42, -26, 88], [16, -36, 84], [40, 70], [14, 52]),
];
export const KIP_UP: GetUp = {
  drawings: [GATHERED, CURLED, COILED, COILED, SNAPPED, THROWN, ARCHED, SQUAT, RISING], lifts: [0, 0, 0, 0, 0.05, 0.34, 0.24, 0, 0], agile: true,
  seconds: 0.88, travel: 0.4,
};
// the same, with both feet in somebody on the way
export const KIP_KICK: GetUp = {
  drawings: [GATHERED, CURLED, COILED, COILED, SNAPPED, THROWN, THROWN, ARCHED, SQUAT, RISING], lifts: [0, 0, 0, 0, 0.1, 0.44, 0.46, 0.3, 0, 0], agile: true,
  seconds: 0.96, travel: 0.55, kicks: { from: 0.38, to: 0.72 },
};
// for somebody standing by his head: up on his hands, and both heels come over into his face
export const KICK_OVER: GetUp = {
  drawings: [
    pose(96, 84, [104, 20, 90], [100, 14, 84], [150, 250], [144, 244]), { ...pose(130, 110, [104, 10, 80], [98, 4, 74], [280, 340], [274, 334]), fold: -24 },
    pose(160, 140, [150, 98, 160], [142, 88, 150], [322, 384], [316, 378]), pose(184, 166, [214, 188, 262], [206, 178, 252], [340, 384], [334, 378]),
    { ...pose(196, 184, [246, 236, 300], [238, 226, 290], [342, 372], [336, 366]), fold: -20 }, { ...pose(214, 206, [268, 254, 316], [260, 246, 306], [336, 352], [330, 346]), fold: -34 },
    { ...pose(244, 236, [306, 268, 330], [298, 262, 322], [330, 390], [324, 384]), fold: -30 }, pose(282, 272, [342, 318, 404], [330, 310, 396], [330, 340], [324, 334]),
    pose(322, 312, [384, 338, 446], [366, 330, 440], [352, 362], [340, 352]), pose(350, 346, [388, 344, 446], [352, 332, 438], [400, 440], [380, 430]),
  ],
  lifts: [0, 0, 0, 0, 0.04, 0.12, 0.3, 0.2, 0, 0], agile: true,
  seconds: 1, travel: -0.5, kicks: { from: 0.34, to: 0.68 },
};
const TUCK: GetUp = {
  drawings: [
    pose(41, 10, [75, 72, 105], [118, 50, 90], [8, 87], [2, 72]),
    pose(0, -32, [142, -10, 60], [143, -5, 98], [-31, -23], [44, 43]),
    pose(-35, -55, [128, -20, 90], [120, -25, 91], [40, -10], [16, -30]),
    pose(-45, -65, [118, -30, 90], [110, -30, 91], [30, -10], [16, -30]),
    pose(-75, -73, [30, -14, 90], [3, -10, 90], [5, -20], [-5, 10]),
    pose(-28, -20, [30, -8, 90], [-2, -8, 90], [-50, 30], [10, 40]),
  ],
  seconds: 0.8, travel: 0.35,
};
const KNEEL: GetUp = {
  drawings: [
    pose(40, 10, [125, 60, 80], [105, 70, 80], [85, 95], [-15, 50]),
    pose(-12, -30, [7, -97, -80], [20, -92, -60], [6, 10], [-41, 10]),
    pose(-12, -30, [7, -97, -80], [20, -92, -60], [6, 10], [-41, 10]),
    pose(-15, -20, [70, -10, 90], [5, -85, -40], [20, 60], [-20, 30]),
  ],
  seconds: 0.85, travel: 0.4,
};
const PUSH_UP: GetUp = {
  drawings: [
    pose(-88, -88, [-72, -84, -80], [-72, -90, -85], [-16, 100], [10, 98]),
    pose(-84, -100, [-24, -95, -60], [10, -100, -60], [-16, 21], [20, 10]),
    pose(-92, -105, [-21, -105, -60], [22, -40, 60], [0, 4], [4, 0]),
    pose(-44, -56, [60, -20, 80], [12, -22, 84], [-2, 5], [10, 30]),
    pose(-16, -34, [20, -5, 80], [1, -16, 80], [-29, 9], [8, 9]),
  ],
  seconds: 0.7, faceDown: true, travel: 0.2,
};
export const BACK_ROLL: GetUp = {
  drawings: [
    pose(85, 80, [125, 120, 165], [150, 145, 185], [70, 60], [60, 80]),
    pose(135, 100, [205, 200, 240], [212, 205, 235], [200, 215], [190, 205]),
    pose(165, 135, [230, 228, 240], [222, 225, 235], [285, 290], [280, 290]),
    pose(210, 180, [265, 260, 330], [270, 262, 330], [318, 320], [322, 330]),
    pose(275, 262, [360, 345, 440], [350, 338, 440], [362, 360], [355, 358]),
    pose(334, 312, [371, 348, 445], [336, 320, 414], [372, 382], [350, 360]),
  ],
  seconds: 0.7, travel: -0.7,
};

// one hand on the floor, and a leg swept back in under him
const POST: GetUp = {
  drawings: [
    pose(60, 30, [120, 10, 80], [96, 80, 140], [-60, -40], [100, 150]), pose(40, 10, [128, -4, 90], [86, 60, 130], [-50, -30], [90, 150]), pose(20, -8, [124, -14, 90], [10, -60, 20], [-36, -20], [80, 150]),
    pose(-20, -20, [84, -20, 90], [-20, -70, 10], [-10, 20], [60, 150]), pose(-14, -14, [40, -8, 88], [-10, -30, 80], [20, 120], [0, 110]),
  ],
  seconds: 0.7, travel: 0.3,
};
// hands down, and both feet jump in under him
const SQUAT_THRUST: GetUp = {
  drawings: [
    pose(-88, -88, [-80, -90, -30], [-84, -94, -30], [-10, 80], [0, 84]), pose(-72, -60, [-68, -74, -10], [-72, -80, -14], [0, 4], [6, 8]), pose(-72, -60, [60, -70, 60], [50, -80, 50], [-4, 2], [4, 8]),
    pose(-32, -26, [84, -40, 88], [66, -56, 70], [30, 90], [20, 80]), pose(-8, -12, [24, -6, 88], [-10, -24, 80], [26, 130], [4, 120]),
  ],
  seconds: 0.65, faceDown: true, travel: 0.2,
};
export const GET_UPS: Record<Push, GetUp[]> = {
  up: [KIP_UP, TUCK],
  feet: [TUCK, KNEEL, POST],
  head: [BACK_ROLL, PUSH_UP, SQUAT_THRUST],
};
