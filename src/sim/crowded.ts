import type { AttackKind, Blow, Move, Touch } from './attacks.ts';
import type { ItemKind } from './items.ts';
import { pose, type Arm, type Leg, type Pose } from './poses.ts';

// What he does with somebody close on either side: every one of these hits them both.
// apart is how far off they may be, half of what is between the two of them. without arms he has nothing in his hands, and any is whatever he has
export interface CrowdedMove { name: string; key: AttackKind; apart: [least: number, most: number]; arms?: ItemKind[] | 'any'; low?: true; move: Move }

const touch = (side: Touch['side']) => (at: number, using: Touch['with'], more: Partial<Touch> = {}): Touch => ({ at, side, with: using, ...more });
const front = touch('front'), back = touch('back');
const move = (windUp: Pose[], strike: Pose[], [first, second, last]: [number, number, number], touches: Touch[], more: Partial<Move> = {}): Move =>
  ({ drawings: { windUp, strike, recover: [] }, seconds: { windUp: first, strike: second, recover: last }, touches, whole: true, ...more });

const DOUBLES: Blow = { damage: 10, launch: [0.1, 0.4], spin: 0, knockdown: false, doubles: true };
const GRIP: Blow = { damage: 2, launch: [0, 0], spin: 0, knockdown: false, rocks: true };
const CLASH: Blow = { damage: 26, launch: [0, 0], spin: 0, knockdown: false, rocks: true, clonks: true };
const JOLT: Blow = { damage: 9, launch: [0.3, 0], spin: 0, knockdown: false, rocks: true };
const SHOVED: Blow = { damage: 15, launch: [5.5, 2], spin: 2, knockdown: true };
const SWEPT: Blow = { damage: 16, launch: [1.2, 2.6], spin: -7, knockdown: true };
const LANDING = pose(-4, -8, [36, -10, 86], [6, -30, 70], [-30, 10], [30, 70]);
// weight over the middle, a foot towards each of them
const BETWEEN: [Leg, Leg] = [[34, -8, 88], [-34, -28, 68]], DEEPER: [Leg, Leg] = [[52, -18, 88], [-44, -50, 54]];
const both = (torso: number, head: number, near: Arm, far: Arm, legs = BETWEEN): Pose => pose(torso, head, ...legs, near, far);

export const CROWDED_MOVES: CrowdedMove[] = [
  { name: 'Ping-pong', key: 'lightPunch', apart: [0.24, 0.65], move: move([both(2, -8, [-20, 120], [10, 140])], [
    both(-14, -14, [88, 92], [-40, 70]), both(8, 6, [20, 150], [-88, -84]), both(-14, -14, [88, 92], [-20, 100]), both(8, 6, [20, 150], [-88, -84]), both(-4, -8, [30, 160], [-20, 120]), both(0, 0, [90, 92], [-90, -86], DEEPER), both(0, 0, [90, 92], [-90, -86], DEEPER)],
    [0.07, 0.68, 0.12], [front(0.05, 'nearForearm', { spot: 'head' }), back(0.2, 'farForearm', { spot: 'head' }), front(0.34, 'nearForearm', { spot: 'chest' }), back(0.48, 'farForearm', { spot: 'chest' }), front(0.78, 'nearForearm', { spot: 'head' }), back(0.78, 'farForearm', { spot: 'head' })]) },
  { name: 'Post and parcel', key: 'lightPunch', apart: [0.24, 0.8], move: move([both(4, -6, [-30, 110], [60, 130])], [
    both(-16, -14, [90, 92], [40, 110]), both(-12, -10, [84, 100], [30, 90]), both(14, 2, [50, 140], [-44, -40]), both(18, 4, [40, 150], [-50, -44]), both(4, 0, [30, 150], [-20, 90])],
    [0.07, 0.46, 0.12], [front(0.06, 'nearForearm', { spot: 'head' }), back(0.5, 'farForearm', { spot: 'groin', blow: DOUBLES })]) },
  // takes them by the head, pulls them apart, and claps them together in front of him
  { name: 'Heads together', key: 'heavyPunch', apart: [0.3, 0.9], move: move([both(0, -6, [60, 110], [-60, 20])], [
    both(0, 0, [96, 100], [-96, -90]), both(0, 4, [94, 96], [-94, -90], DEEPER), both(0, 4, [94, 96], [-94, -90], DEEPER), both(-6, -22, [60, 130], [-60, 30], DEEPER), both(-6, -22, [60, 130], [-60, 30], DEEPER), both(0, 0, [92, 94], [-92, -88], DEEPER), both(0, 0, [92, 94], [-92, -88], DEEPER)],
    [0.1, 0.84, 0.16], [front(0.06, 'nearForearm', { spot: 'head', holds: true, blow: GRIP }), back(0.06, 'farForearm', { spot: 'head', holds: true, blow: GRIP }), front(0.5, 'nearForearm', { spot: 'head', holds: true, blow: CLASH }), back(0.5, 'farForearm', { spot: 'head', holds: true, blow: CLASH }), front(0.8, 'nearForearm', { spot: 'chest' }), back(0.8, 'farForearm', { spot: 'chest' })],
    { heads: { apart: [0.5, 0.66, 0.66, 0.1, 0.1, 0.3, 0.5], up: [1.45, 1.45, 1.4, 1.08, 1.08, 1.2, 1.3] } }) },
  { name: 'Spinning top', key: 'heavyPunch', apart: [0.24, 0.65], move: move([both(2, -6, [-40, 40], [60, 120])], [
    both(0, 0, [90, 92], [-90, -88]), pose(0, 0, [16, -18, 86], [-10, -22, 82], [90, 92], [-90, -88]), pose(0, 0, [16, -18, 86], [-10, -22, 82], [90, 92], [-90, -88]), pose(0, 0, [16, -18, 86], [-10, -22, 82], [90, 92], [-90, -88]), both(0, 0, [90, 92], [-90, -88], DEEPER), both(0, 0, [90, 92], [-90, -88], DEEPER)],
    [0.11, 0.62, 0.16], [front(0.08, 'nearForearm', { spot: 'head' }), back(0.08, 'farForearm', { spot: 'head' }), front(0.36, 'farForearm'), back(0.36, 'nearForearm'), front(0.72, 'nearForearm'), back(0.72, 'farForearm')], { yaws: [0, 90, 180, 270, 360, 360] }) },
  { name: 'Elbow room', key: 'heavyPunch', apart: [0.24, 0.7], move: move([both(-12, -14, [70, 100], [60, 90]), both(4, 0, [50, 140], [-70, 60])], [
    both(14, 6, [40, 150], [-94, 50]), both(-16, -10, [84, 196], [-30, 110]), both(6, 14, [140, 260], [-40, 110]), both(-2, -8, [20, 130], [-30, 60]), both(-4, -4, [88, 92], [-88, -84], DEEPER), both(-4, -4, [88, 92], [-88, -84], DEEPER)],
    [0.13, 0.66, 0.14], [back(0.1, 'farForearm', { spot: 'head', blow: DOUBLES }), front(0.27, 'nearForearm', { spot: 'head' }), front(0.76, 'nearForearm', { spot: 'chest' }), back(0.76, 'farForearm', { spot: 'chest' })]) },
  { name: 'Pendulum', key: 'lightKick', arms: 'any', apart: [0.24, 0.85], move: move([pose(-4, -8, [70, -40, 40], [2, -8, 88], [40, 120], [-20, 60])], [
    pose(16, -4, [92, 88, 150], [-4, -10, 88], [-30, 20], [60, 100]), pose(4, -6, [70, 10, 80], [0, -10, 88], [10, 60], [30, 80]), pose(-40, -20, [-20, -80, -10], [6, -10, 88], [50, 80], [-20, 20]), pose(-58, -30, [-96, -92, -30], [8, -10, 88], [70, 84], [-40, -10]), pose(-58, -30, [-96, -92, -30], [8, -10, 88], [70, 84], [-40, -10]), pose(-26, -16, [10, -70, 20], [6, -10, 88], [40, 90], [-20, 30])],
    [0.1, 0.56, 0.12], [front(0.08, 'nearFoot', { spot: 'chest' }), back(0.56, 'nearFoot', { spot: 'chest' })]) },
  { name: 'Knee and heel', key: 'lightKick', arms: 'any', apart: [0.24, 0.52], move: move([pose(-10, -14, [-10, -60, 40], [6, -10, 88], [70, 110], [60, 100])], [
    pose(8, -10, [104, -6, 54], [-8, -18, 84], [44, 60], [40, 56]), pose(6, -8, [90, -20, 40], [-4, -14, 86], [40, 90], [30, 90]), pose(-26, -16, [-30, -120, -20], [6, -12, 88], [50, 100], [30, 90]), pose(-32, -18, [-44, -122, -20], [8, -12, 88], [60, 100], [30, 90]), pose(-14, -10, [10, -60, 30], [4, -12, 88], [40, 120], [20, 120])],
    [0.11, 0.6, 0.12], [front(0.14, 'nearThigh', { blow: DOUBLES }), back(0.66, 'nearFoot', { spot: 'groin', blow: { ...DOUBLES, damage: 14, launch: [0.3, 1.6], topples: true, doubles: false } })]) },
  { name: 'Split decision', key: 'heavyKick', apart: [0.24, 0.95], move: move([pose(-20, -14, [66, -44, 90], [30, -66, 70], [-50, 20], [-60, 10])], [
    pose(-14, -8, [84, -50, 20], [10, -110, -20], [40, 110], [-30, 60]), pose(-22, 2, [92, 90, 140], [-90, -92, -40], [66, 62], [-60, -40]), pose(-22, 2, [92, 90, 140], [-90, -92, -40], [90, 96], [-90, -80]), pose(-22, 2, [92, 90, 140], [-90, -92, -40], [90, 96], [-90, -80]), pose(-10, -8, [70, -30, 50], [-10, -80, 20], [40, 80], [-30, 10]), LANDING, LANDING],
    [0.13, 0.62, 0.16], [front(0.3, 'nearFoot', { spot: 'chest' }), back(0.3, 'farFoot', { spot: 'chest' })], { leaps: 3.2, aloft: 0 }) },
  { name: 'Lighthouse', key: 'heavyKick', apart: [0.24, 0.9], move: move([pose(-6, -4, [70, -50, 40], [-4, -12, 88], [60, 110], [-40, 10]), pose(16, 2, [96, 60, 120], [-4, -12, 88], [70, 100], [-60, -30])], [
    ...[0, 1, 2, 3].map(i => pose(20 + i * 2, 4, [98 + i * 4, 94 + i * 4, 146 + i * 4], [-4, -10, 88], [80, 90], [-80, -60])), ...[4, 5, 6, 7, 8].map(i => pose(26 + i, 6, [100 + i * 3, 98 + i * 3, 150 + i * 3], [-6, -12, 88], [70, 80], [-84, -60])), pose(14, 0, [84, 10, 70], [-4, -12, 86], [20, 70], [-10, 40])],
    [0.17, 0.95, 0.16], [front(0.06, 'nearFoot', { spot: 'chest' }), back(0.22, 'nearFoot'), front(0.42, 'nearFoot', { spot: 'head' }), back(0.62, 'nearFoot')], { yaws: [0, 45, 180, 270, 360, 450, 540, 630, 720, 720] }) },
  { name: 'Springboard', key: 'heavyKick', apart: [0.24, 0.9], move: move([pose(-14, -12, [70, -40, 80], [10, -40, 80], [-40, 30], [40, 110])], [
    pose(10, -4, [104, 60, 120], [10, -40, 40], [-60, -20], [50, 90]), pose(6, -6, [96, 84, 160], [-10, -80, 0], [-70, -30], [60, 90]), pose(-40, -20, [70, -20, 60], [-90, -110, -40], [40, 60], [-20, 20]), pose(-62, -30, [40, -50, 40], [-98, -96, -40], [80, 90], [-60, -30]), pose(-62, -30, [40, -50, 40], [-98, -96, -40], [80, 90], [-60, -30]), pose(-24, -14, [50, -40, 60], [-10, -80, 20], [40, 80], [-20, 30]), LANDING],
    [0.12, 0.66, 0.16], [front(0.12, 'nearFoot', { spot: 'chest', hops: [1.6, 2.6], blow: SHOVED }), back(0.47, 'farFoot', { spot: 'chest' })], { leaps: 2.4, aloft: 0 }) },
  { name: 'Threshing', key: 'heavyKick', apart: [0.24, 0.8], low: true, move: move([pose(20, 0, [128, 8, 78], [84, -62, 76], [36, 128], [-20, 10])], [0, 1, 2, 3, 4, 5].map(i => pose(i === 1 || i === 3 ? 34 : 48, 12, [86, 84, 160], [70, -60, 78], [26, 112], [-16, -10])),
    [0.12, 0.6, 0.18], [front(0.06, 'nearFoot', { blow: SWEPT }), back(0.4, 'nearFoot', { blow: SWEPT })], { yaws: [0, 90, 180, 270, 360, 360], low: true }) },
  { name: 'Pommel and point', key: 'lightPunch', apart: [0.24, 0.62], arms: ['sword'], move: move([both(-8, -10, [40, 80], [50, 110])], [
    both(16, -2, [-88, -80], [50, 100]), both(16, -2, [-88, -80], [60, 100]), both(-8, -10, [-20, 80], [20, 80]), both(-20, -12, [86, 90], [-90, -80], DEEPER), both(-20, -12, [88, 90], [-94, -84], DEEPER)],
    [0.08, 0.48, 0.12], [back(0.14, 'butt', { blow: { ...DOUBLES, launch: [0.8, 0.3], doubles: false } }), front(0.62, 'tip')], { wrist: -90, blade: [90, 90, 90, 90, 90] }) },
  { name: 'Both shoulders', key: 'heavyPunch', apart: [0.24, 0.95], arms: ['sword'], move: move([both(10, 0, [160, 214], [146, 196])], [
    both(-8, -10, [110, 112], [90, 96]), both(-26, -18, [54, 48], [46, 40], DEEPER), both(4, 0, [150, 190], [130, 170]), both(10, 0, [160, 214], [146, 196]), both(-8, -10, [110, 112], [90, 96]), both(-26, -18, [54, 48], [46, 40], DEEPER), both(-26, -18, [54, 48], [46, 40], DEEPER), both(-10, -10, [30, 60], [20, 40])],
    [0.14, 0.86, 0.16], [front(0.09, 'tip'), back(0.58, 'tip')], { wrist: -90, blade: [110, 50, 130, 214, 110, 50, 44, 70], yaws: [0, 0, 60, 180, 180, 180, 180, 180] }) },
  { name: 'Boot and blade', key: 'heavyKick', apart: [0.24, 0.95], arms: ['sword'], move: move([pose(6, -8, [118, 10, 70], [0, -10, 88], [20, 90], [50, 120])], [
    pose(30, 6, [100, 92, 150], [-10, -18, 84], [-70, -60], [70, 90]), pose(34, 10, [98, 96, 156], [-12, -20, 84], [-88, -88], [70, 80]), pose(34, 10, [98, 96, 156], [-12, -20, 84], [-88, -88], [70, 80]), pose(14, -4, [80, 0, 70], [-4, -14, 86], [-40, -10], [50, 100])],
    [0.13, 0.46, 0.16], [front(0.26, 'nearFoot', { spot: 'chest' }), back(0.26, 'tip')], { wrist: -90, blade: [-60, -90, -90, -40] }) },
  { name: 'Grand slam', key: 'heavyPunch', apart: [0.24, 0.95], arms: ['bat'], move: move([both(12, 0, [40, 158], [54, 166])], [
    both(-2, -6, [70, 104], [64, 108]), both(-10, -8, [84, 88], [78, 90], DEEPER), pose(-4, -4, [16, -18, 86], [-10, -22, 82], [86, 88], [80, 90]), pose(-4, -4, [16, -18, 86], [-10, -22, 82], [86, 88], [80, 90]), both(-10, -8, [84, 88], [78, 90], DEEPER), both(-6, -8, [96, 128], [90, 132], DEEPER)],
    [0.18, 0.62, 0.2], [front(0.16, 'tip'), back(0.5, 'tip')], { wrist: -90, blade: [130, 90, 90, 90, 90, 110], yaws: [0, 0, 90, 180, 340, 360], melee: true }) },
  { name: 'Over the shoulder', key: 'lightPunch', apart: [0.24, 0.95], arms: ['extinguisher', 'bat'], move: move([both(4, -8, [10, 120], [30, 130])], [
    both(-14, -10, [88, 92], [74, 84], DEEPER), both(-10, -8, [86, 92], [72, 84], DEEPER), both(10, 4, [150, 170], [60, 100]), both(28, 14, [206, 230], [40, 90]), both(28, 14, [214, 256], [30, 80]), both(10, 0, [150, 190], [30, 90])],
    [0.12, 0.62, 0.18], [front(0.05, 'tip', { blow: { damage: 16, launch: [1.4, 0.4], spin: 0, knockdown: true } }), back(0.62, 'tip')], { wrist: -90, blade: [92, 92, 170, 236, 276, 190], melee: true }) },
  { name: 'Over his hip', key: 'lightPunch', apart: [0.36, 0.9], arms: ['gun'], move: move([both(0, -6, [-20, 95], [30, 130])], [
    both(-4, -6, [-34, 90], [40, 140]), both(-4, -6, [-34, 90], [40, 140]), both(-4, -10, [-40, 30], [50, 140]), both(-6, -14, [-46, 4], [60, 150]), both(-6, -14, [-46, 4], [60, 150]), both(-2, -8, [-30, 60], [40, 130])],
    [0.07, 0.56, 0.14], [front(0.12, 'shot'), back(0.66, 'shot')], { wrist: -90, blade: [90, 90, 0, -90, -90, 40] }) },
  { name: 'Close quarters', key: 'heavyPunch', apart: [0.36, 0.85], arms: ['gun'], move: move([both(0, -6, [-20, 95], [-50, 60]), both(4, 0, [-34, 90], [-90, -60])], [
    both(4, 0, [-34, 90], [-90, -84]), both(-4, -8, [-34, 90], [10, 150]), both(0, -4, [-20, 110], [30, 150], [[14, -12, 88], [-10, -18, 84]]), both(-4, -8, [-34, 90], [-30, 116]), both(-10, -10, [-34, 90], [4, 152], DEEPER), both(0, -4, [-20, 110], [30, 150], [[14, -12, 88], [-10, -18, 84]]), both(-6, -8, [-34, 90], [20, 150], DEEPER), both(-6, -8, [-34, 90], [20, 150], DEEPER)],
    [0.13, 1.05, 0.14], [back(0.08, 'farForearm', { spot: 'head', blow: JOLT }), front(0.17, 'shot'), back(0.42, 'shot'), front(0.82, 'shot', { spot: 'head' })], { wrist: -90, blade: [90], halfTurns: [0.25, 0.67] }) },
  { name: 'Boot, bang', key: 'heavyKick', apart: [0.36, 0.95], arms: ['gun'], move: move([pose(4, -8, [118, 10, 70], [0, -10, 88], [-20, 90], [50, 120])], [
    pose(12, -2, [100, 80, 150], [-10, -18, 84], [-30, 20], [70, 90]), pose(16, -4, [98, 90, 156], [-12, -20, 84], [-30, 10], [70, 80]), pose(16, -4, [98, 90, 156], [-12, -20, 84], [-30, 10], [70, 80]), pose(8, -6, [80, 0, 70], [-4, -14, 86], [-20, 50], [50, 100])],
    [0.13, 0.46, 0.16], [front(0.22, 'nearFoot', { spot: 'chest' }), back(0.52, 'shot', { spot: 'head' })], { wrist: -90, blade: [-60, -110, -110, 0] }) },
  { name: 'Stock and barrel', key: 'heavyPunch', apart: [0.36, 0.7], arms: ['shotgun', 'rifle', 'sniper', 'assault'], move: move([both(-12, -10, [20, 70], [50, 80])], [
    both(8, 0, [-76, 10], [-10, 60]), both(8, 0, [-80, 10], [-10, 60]), both(8, 0, [-70, 60], [0, 80]), both(10, 2, [-70, 60], [0, 80]), both(10, 2, [-70, 64], [0, 80])],
    [0.09, 0.5, 0.2], [back(0.1, 'butt', { blow: SHOVED }), front(0.55, 'shot')], { wrist: -90, blade: [90] }) },
  // one fist each
  { name: 'Room to breathe', key: 'heavyPunch', apart: [0.24, 0.95], move: move([both(0, -10, [30, 150], [20, 140])], [both(0, 0, [90, 92], [-88, -84], DEEPER), both(0, 0, [90, 92], [-88, -84], DEEPER)],
    [0.12, 0.26, 0.14], [front(0.35, 'nearForearm', { spot: 'head' }), back(0.35, 'farForearm', { spot: 'head' })]) },
];
