import { mixPoses, pose, POSES, turned, type Leg, type Pose } from './poses.ts';
import type { Point } from './ragdoll.ts';
import { LIMB_RADIUS, SKELETON, type BoneName } from './skeleton.ts';

export type Side = 'near' | 'far';
type Spots<T> = Partial<Record<Side, T>>;

// One drawing on the way up, with the corner at 0, 0 and ahead of him positive. at is where his hips are. Feet and hands stay where they are put for as long as
// the next drawing has them in the same place. Without seconds he keeps up the speed he had. With loads he is still on the lower floor, his hips that high over it and no nearer to the wall than off.
interface Mark { drawing: Pose; at?: Point; loads?: number; off?: number; seconds?: number; feet?: Spots<number | Point>; hands?: Spots<number> }

// A way up something no higher than his chest. rises is how much higher it may be, at a run or from standing.
// Heavy or not, a weapon stays in the near hand, so those that need both hands are only for empty ones. Shy ones are for when nobody sees it.
export interface Rise { name: string; marks: Mark[]; rises: readonly [least: number, most: number]; weight: number; runs?: true; bare?: true; shy?: true; round?: true; room?: number }

const RAD = Math.PI / 180;
const at = (x: number, y: number): Point => ({ x, y });
const both = (x: number): Record<Side, number> => ({ near: x, far: x + 0.07 });
// from his hips to an ankle, or from his neck to a hand
const reach = (p: Pose, side: Side, [upper, lower] = ['Thigh', 'Shin']): Point => {
  const bones = [`${side}${upper}`, `${side}${lower}`] as BoneName[];
  return bones.reduce((sum, bone) => ({ x: sum.x + Math.sin(p[bone] * RAD) * SKELETON[bone].length, y: sum.y - Math.cos(p[bone] * RAD) * SKELETON[bone].length }), at(0, 0));
};
const LEG = SKELETON.nearThigh.length + SKELETON.nearShin.length;

// as he stands afterwards, with the foot behind him at x
const STANCE = reach(POSES.idle, 'near').x - reach(POSES.idle, 'far').x;
const standing = (x: number): Record<Side, number> => ({ far: x, near: x + STANCE });
const stood = (x: number): Point => at(x - reach(POSES.idle, 'far').x, LIMB_RADIUS - reach(POSES.idle, 'far').y);
// of somebody rolled up, from his hips
const MIDDLE = at(0.1, 0.18);
const TUCK: [near: Leg, far: Leg] = [[116, -14, 64], [106, -24, 54]];
// turns about his middle, which is at x and y
const ball = (angle: number, x: number, y: number, seconds?: number): Mark => {
  const { x: ahead, y: above } = MIDDLE, turn = angle * RAD;
  return { drawing: turned(pose(-8, -30, ...TUCK, [60, 100], [66, 106]), angle), at: at(x - ahead * Math.cos(turn) + above * Math.sin(turn), y - ahead * Math.sin(turn) - above * Math.cos(turn)), ...(seconds && { seconds }) };
};
const LANDED = pose(-36, -22, [98, -14, 88], [58, -62, 70], [30, 60], [-20, 30]);
// down on both feet, and up out of it
const landed = (x: number, turns = 0): Mark[] => [
  { drawing: turned(LANDED, turns), at: at(x + 0.18, 0.44), seconds: 0.12, feet: standing(x) }, { drawing: turned(mixPoses(LANDED, POSES.idle, 0.5), turns), at: at(x + 0.18, 0.6), seconds: 0.14, feet: standing(x) },
  { drawing: turned(POSES.idle, turns), at: stood(x), seconds: 0.2, feet: standing(x) },
];
// off one foot at a run, and back into the stride
const TAKE_OFF: Mark = { drawing: pose(-10, -14, [84, -24, 50], [-6, -14, 70], [-50, 0], [40, 120]), loads: 0.83 };
const strideOff = (x: number, foot: number, turns = 0): Mark[] => [
  { drawing: turned(pose(-20, -24, [38, 8, 84], [-6, -84, -40], [-40, 10], [40, 110]), turns), at: at(x - 0.3, 0.72), feet: { near: foot } }, { drawing: turned(pose(-16, -22, [2, -8, 82], [14, -40, 30], [-10, 40], [0, 50]), turns), at: at(x, 0.8), feet: { near: foot } },
  { drawing: turned(pose(-13, -24, [-26, -70, -40], [30, 14, 74], [24, 100], [-64, -28]), turns), at: at(x + 0.48, 0.84) },
];
const CROUCHED: Mark = { drawing: pose(-34, -20, [84, -30, 88], [66, -48, 88], [-70, -46], [-62, -36]), loads: 0.55, off: 0.42, seconds: 0.15 };
// a hand on the edge already
const BRACED: Mark = { drawing: pose(-14, 0, [58, -28, 88], [34, -40, 88], [60, 100], [66, 106]), loads: 0.68, off: 0.42, seconds: 0.16, hands: both(0.1) };

export const RISES: Rise[] = [
  // one foot on top, and on he goes
  { name: 'stride', runs: true, rises: [0.1, 0.8], weight: 3, marks: [
    TAKE_OFF,
    { drawing: pose(-24, -20, [106, -8, 88], [-26, -62, -20], [-56, -14], [60, 124]), at: at(-0.08, 0.46), feet: { near: 0.2 } },
    { drawing: pose(-18, -20, [40, 0, 86], [6, -84, -20], [-20, 30], [10, 70]), at: at(0.18, 0.7), feet: { near: 0.2 } },
    { drawing: pose(-13, -24, [-26, -70, -40], [30, 14, 74], [24, 100], [-64, -28]), at: at(0.68, 0.84) },
  ] },
  // a leap with his legs apart, and down well past the edge
  { name: 'leap', runs: true, rises: [0.1, 0.8], weight: 1, room: 2, marks: [
    TAKE_OFF,
    { drawing: pose(-6, -10, [88, 40, 100], [-50, -80, -40], [-80, -70], [100, 112]), at: at(-0.2, 0.66) }, { drawing: pose(-4, -12, [78, 58, 110], [-60, -92, -50], [-96, -90], [94, 100]), at: at(0.36, 0.9) },
    ...strideOff(1.16, 1.08),
  ] },
  // over one hand, his legs swung out behind him
  { name: 'speed vault', runs: true, rises: [0.55, 1.5], weight: 3, marks: [
    TAKE_OFF,
    { drawing: pose(-44, -14, [58, -30, 40], [-34, -56, -10], [-60, -20], [40, 60]), at: at(-0.34, 0.34), hands: { far: 0.14 } }, { drawing: pose(-66, -30, [72, -44, 20], [-56, -72, -20], [-70, -30], [0, 10]), at: at(0.0, 0.6), hands: { far: 0.14 } },
    { drawing: pose(-46, -24, [98, 10, 80], [-10, -80, -30], [-50, 0], [-40, -30]), at: at(0.4, 0.68), hands: { far: 0.14 } }, ...strideOff(0.94, 0.86),
  ] },
  // both hands first, and his feet through between them
  { name: 'kong', runs: true, bare: true, rises: [0.75, 1.5], weight: 3, marks: [
    TAKE_OFF,
    { drawing: pose(-64, -26, [-30, -50, -10], [-44, -66, -20], [84, 100], [90, 106]), at: at(-0.48, 0.3), hands: both(0.16) }, { drawing: pose(-78, -40, [66, -70, 10], [54, -84, 0], [6, 14], [12, 20]), at: at(-0.06, 0.66), hands: both(0.16) },
    { drawing: pose(-44, -18, [116, 0, 80], [104, -20, 70], [-40, -26], [-34, -20]), at: at(0.36, 0.66), hands: both(0.16) }, ...strideOff(0.98, 0.9),
  ] },
  // feet first, off his hands behind him
  { name: 'dash vault', runs: true, bare: true, rises: [0.55, 1.5], weight: 2, marks: [
    TAKE_OFF,
    { drawing: pose(8, -8, [100, 50, 120], [60, 10, 90], [20, 50], [30, 60]), at: at(-0.32, 0.26) }, { drawing: pose(40, 6, [98, 90, 160], [88, 78, 150], [-6, 4], [0, 10]), at: at(0.1, 0.28), hands: both(0.02) },
    { drawing: pose(16, -4, [88, 50, 120], [66, 20, 100], [-50, -40], [-44, -34]), at: at(0.46, 0.48), hands: both(0.02) }, ...strideOff(1.02, 0.96),
  ] },
  // one foot against the side of it, and the other knee over
  { name: 'wall step', runs: true, rises: [0.95, 1.5], weight: 2, marks: [
    TAKE_OFF,
    { drawing: pose(-16, -4, [84, 10, 120], [-10, -40, 10], [100, 130], [106, 136]), at: at(-0.52, -0.06), feet: { near: at(-0.08, -0.5) }, hands: { near: 0.1, far: 0.16 } },
    { drawing: pose(-44, -14, [20, -10, 60], [70, -60, 20], [40, 70], [46, 76]), at: at(-0.26, 0.4), feet: { near: at(-0.08, -0.5) }, hands: { near: 0.1, far: 0.16 } },
    { drawing: pose(-50, -24, [-24, -60, -10], [116, -10, 86], [-6, 10], [0, 16]), at: at(0.12, 0.56), feet: { far: 0.4 }, hands: { near: 0.1, far: 0.16 } },
    { drawing: pose(-26, -22, [40, -70, 10], [20, -4, 86], [-30, 20], [10, 60]), at: at(0.48, 0.74), feet: { far: 0.4 } }, { drawing: pose(-13, -24, [30, 14, 74], [-26, -70, -40], [-64, -28], [24, 100]), at: at(0.96, 0.84) },
  ] },
  // headlong onto it, over one shoulder and up running
  { name: 'dive roll', runs: true, bare: true, shy: true, round: true, rises: [0.1, 1.5], weight: 1, room: 3, marks: [
    TAKE_OFF,
    { drawing: pose(-74, -40, [-50, -66, -20], [-64, -84, -30], [96, 104], [102, 110]), at: at(-0.3, 0.6) }, { drawing: pose(-112, -118, [-60, -90, -40], [-70, -106, -50], [30, 60], [36, 66]), at: at(0.2, 0.74), hands: both(0.74) },
    { drawing: pose(-168, -204, [-110, -190, -130], [-100, -180, -120], [-40, 10], [-34, 16]), at: at(0.56, 0.94), hands: both(0.74) }, { drawing: pose(-212, -248, [-130, -240, -170], [-120, -228, -160], [-110, -40], [-100, -30]), at: at(0.94, 0.84), seconds: 0.09 },
    { drawing: pose(-252, -288, [-150, -280, -210], [-140, -268, -200], [-160, -80], [-150, -70]), at: at(1.36, 0.46), seconds: 0.09 }, { drawing: pose(-296, -330, [-206, -340, -250], [-226, -364, -270], [-226, -160], [-236, -170]), at: at(1.7, 0.24), seconds: 0.09 },
    { drawing: pose(-330, -346, [-262, -390, -272], [-300, -420, -290], [-280, -220], [-300, -240]), at: at(1.94, 0.42), seconds: 0.08, feet: { near: 2.2 } }, ...strideOff(2.42, 2.2, -360),
  ] },
  // head over heels without a hand to it
  { name: 'front flip', runs: true, shy: true, round: true, rises: [0.1, 0.9], weight: 0.7, room: 2.6, marks: [
    TAKE_OFF,
    { drawing: pose(-34, -44, [60, -40, 20], [-10, -60, -10], [120, 140], [126, 146]), at: at(-0.4, 0.62) }, ball(-100, 0.06, 1.02), ball(-190, 0.4, 1.14), ball(-280, 0.74, 1.06), ...strideOff(1.4, 1.28, -360),
  ] },

  // the far foot up, and the other one after it
  { name: 'step up', rises: [0.25, 0.85], weight: 3, marks: [
    { drawing: pose(-14, -8, [2, -6, 86], [100, -6, 84], [40, 70], [-30, 0]), loads: 0.8, off: 0.3, seconds: 0.2 }, { drawing: pose(-34, -16, [-14, -30, 60], [112, 0, 88], [70, 90], [-50, -20]), at: at(-0.12, 0.42), seconds: 0.14, feet: { far: 0.12 } },
    { drawing: pose(-30, -18, [10, -84, -10], [70, -10, 88], [0, 30], [10, 40]), at: at(0.1, 0.62), seconds: 0.16, feet: { far: 0.12 } }, { drawing: pose(-14, -12, [52, -34, 60], [6, -4, 88], [-20, 10], [20, 50]), at: at(0.2, 0.76), seconds: 0.15, feet: { far: 0.12 } },
    { drawing: POSES.idle, at: stood(0.12), seconds: 0.18, feet: standing(0.12) },
  ] },
  // both feet at once
  { name: 'hop', rises: [0.1, 0.95], weight: 2, marks: [
    CROUCHED, { drawing: pose(-10, -8, [20, -20, 50], [8, -30, 40], [120, 140], [112, 132]), at: at(-0.2, 0.5), seconds: 0.15 }, { drawing: pose(-20, -20, ...TUCK, [96, 110], [88, 102]), at: at(0.06, 0.68), seconds: 0.13 }, ...landed(0.14),
  ] },
  // up on one knee, and from there to his feet
  { name: 'knee up', rises: [0.6, 1.5], weight: 3, marks: [
    BRACED, { drawing: pose(-36, -10, [30, -40, 30], [4, -30, 30], [30, 70], [36, 76]), at: at(-0.26, 0.2), seconds: 0.18, hands: both(0.14) },
    { drawing: pose(-56, -24, [48, -94, -50], [-14, -40, 0], [0, 20], [6, 26]), at: at(0, 0.31), seconds: 0.16, hands: both(0.14) },
    { drawing: pose(-60, -26, [40, -94, -50], [36, -112, -60], [-6, 10], [0, 16]), at: at(0.04, 0.37), seconds: 0.07, hands: both(0.14) }, { drawing: pose(-60, -26, [36, -92, -50], [112, -70, 10], [-8, 8], [-2, 14]), at: at(0.06, 0.38), seconds: 0.07, hands: both(0.14) },
    { drawing: pose(-54, -22, [34, -92, -50], [112, -16, 84], [-10, 6], [-4, 12]), at: at(0.08, 0.37), seconds: 0.1, hands: both(0.14), feet: { far: 0.14 + STANCE } },
    { drawing: pose(-32, -18, [20, -80, 10], [70, -10, 88], [0, 40], [70, 80]), at: at(0.24, 0.6), seconds: 0.18, feet: { far: 0.14 + STANCE } }, { drawing: { ...POSES.idle, nearThigh: POSES.idle.farThigh, nearShin: POSES.idle.farShin, farThigh: POSES.idle.nearThigh, farShin: POSES.idle.nearShin }, at: stood(0.14), seconds: 0.2, feet: { near: 0.14, far: 0.14 + STANCE } },
  ] },
  // straight arms, and both feet through between them
  { name: 'press up', bare: true, rises: [0.8, 1.5], weight: 2, marks: [
    BRACED, { drawing: pose(-34, -8, [20, -30, 20], [6, -40, 10], [20, 60], [26, 66]), at: at(-0.28, 0.24), seconds: 0.18, hands: both(0.14) }, { drawing: pose(-60, -26, [16, -40, 10], [0, -54, 0], [-6, 4], [0, 10]), at: at(-0.16, 0.5), seconds: 0.16, hands: both(0.14) },
    { drawing: pose(-62, -30, [112, -40, 60], [102, -52, 50], [-14, -4], [-8, 2]), at: at(0.06, 0.62), seconds: 0.16, hands: both(0.14) }, ...landed(0.2),
  ] },
  // on one hand, legs over sideways, nothing to it
  { name: 'hip swing', rises: [0.55, 1.5], weight: 2, marks: [
    { ...BRACED, hands: { far: 0.1 } }, { drawing: pose(-6, -4, [96, -56, 40], [54, -44, 40], [-40, -10], [0, 40]), at: at(-0.22, 0.42), seconds: 0.2, hands: { far: 0.1 } }, { drawing: pose(16, 0, [102, 86, 150], [92, 50, 130], [-50, -20], [-20, 0]), at: at(0.06, 0.46), seconds: 0.17, hands: { far: 0.1 } },
    { drawing: pose(-6, -10, [84, 16, 96], [66, -20, 84], [-30, 10], [-40, -20]), at: at(0.28, 0.5), seconds: 0.13, hands: { far: 0.1 } }, ...landed(0.26),
  ] },
  // over both hands, heels first
  { name: 'handspring', bare: true, shy: true, round: true, rises: [0.75, 1.3], weight: 0.6, room: 1.6, marks: [
    BRACED, { drawing: pose(-96, -70, [-30, -80, -20], [-10, -90, -30], [10, 24], [16, 30]), at: at(-0.26, 0.64), seconds: 0.2, hands: both(0.16) }, { drawing: pose(-168, -150, [-120, -190, -120], [-140, -170, -100], [0, 6], [-4, 2]), at: at(0.04, 1.2), seconds: 0.2, hands: both(0.16) },
    { drawing: { ...pose(-214, -196, [-196, -220, -140], [-216, -236, -156], [-22, -16], [-28, -22]), fold: -24 }, at: at(0.46, 1.14), seconds: 0.14, hands: both(0.16) }, { drawing: pose(-290, -300, [-262, -330, -250], [-274, -346, -260], [-180, -160], [-186, -166]), at: at(0.74, 0.76), seconds: 0.15 }, ...landed(0.62, -360),
  ] },
  // a somersault from standing
  { name: 'somersault', shy: true, round: true, rises: [0.1, 0.9], weight: 0.6, room: 1.4, marks: [
    CROUCHED, { drawing: pose(-16, -26, [20, -30, 40], [6, -40, 30], [140, 160], [134, 154]), at: at(-0.24, 0.66), seconds: 0.15 }, ball(-100, 0, 1.06, 0.14), ball(-200, 0.14, 1.16, 0.12), ball(-290, 0.28, 0.94, 0.12), ...landed(0.22, -360),
  ] },
];

// where he is when he starts, seen from the corner. floor is null in the air
export interface Start { hips: Point; velocity: Point; floor: number | null; feet: Record<Side, Point>; drawing: Pose }
interface Key { time: number; at: Point; speed: Point; drawing: Pose; feet: Spots<Point>; hands: Spots<number> }
export interface Course { rise: Rise; keys: Key[]; seconds: number; speed: number; floor: number }

const SIDES: Side[] = ['near', 'far'];
// m/s, off the ground and onto the edge
const SPRINGING = 5;
const HASTE = 3.4;
// how far ahead of him the last foot comes down in front of the wall, and how near to it that may be
const LAST_STEP = { ahead: 0.42, nearest: -0.26 };
const FOOT_DOWN = 0.2;
// how much of a leg he stands on until it leaves the ground
const STRETCHED = 0.98;
// and where it no longer trails behind him
const LIFTED = 1.4;
const CLEARANCE = 0.03;
const TOES = 0.12;
const LANDS_FROM = 0.1;
const SINKING = 0.2;
const STEEP = 1.5;
const FLAT = 88;
// a foot this far under the edge goes back and not up
const UNDER = 0.3;

const swapLegs = (p: Pose): Pose => ({ ...p, nearThigh: p.farThigh, nearShin: p.farShin, nearFoot: p.farFoot, farThigh: p.nearThigh, farShin: p.nearShin, farFoot: p.nearFoot });
const swapped = (mark: Mark): Mark => ({ ...mark, drawing: swapLegs(mark.drawing), ...(mark.feet && { feet: Object.fromEntries(Object.entries(mark.feet).map(([side, spot]) => [side === 'near' ? 'far' : 'near', spot])) }) });
const spotsOf = (feet: Mark['feet'] = {}): Spots<Point> => Object.fromEntries(Object.entries(feet).map(([side, spot]) => [side, typeof spot === 'number' ? at(spot, LIMB_RADIUS) : spot]));
const smooth = (t: number): number => t * t * (3 - 2 * t);
const portion = (t: number, from: number, to: number): number => smooth(Math.max(0, Math.min(1, (t - from) / (to - from))));
const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

// From wherever he is and however fast he goes, through all of the drawings that are still ahead of him. At a run he pushes off with whichever foot comes down next.
export function courseOf(rise: Rise, { hips, velocity, floor, feet, drawing }: Start, pace: number): Course {
  const speed = rise.runs ? pace : 0, turned = rise.runs && reach(drawing, 'near').x > reach(drawing, 'far').x;
  const [first, ...rest] = turned ? rise.marks.map(swapped) : rise.marks, keys: Key[] = [{ time: 0, at: hips, speed: velocity, drawing, feet: {}, hands: {} }];
  const add = (mark: Mark, to: Point, planted: Spots<Point>, least: number): void => {
    const last = keys.at(-1)!, far = at(to.x - last.at.x, to.y - last.at.y);
    const seconds = rise.runs && !mark.seconds ? Math.max(far.x / speed, Math.abs(far.y) / SPRINGING) : Math.max(mark.seconds!, rise.runs ? 0 : Math.hypot(far.x, far.y) / HASTE);
    keys.push({ time: last.time + Math.max(least, seconds), at: to, speed: at(0, 0), drawing: mark.drawing, feet: planted, hands: mark.hands ?? {} });
  };
  if (floor !== null) {
    const down = SIDES.filter(side => reach(first!.drawing, side).y + first!.loads! < FOOT_DOWN), step = Math.max(-Infinity, Math.min(LAST_STEP.nearest, hips.x + LAST_STEP.ahead));
    const x = rise.runs ? Math.max(hips.x + 0.1, step - 0.06) : Math.min(-first!.off!, hips.x + 0.08);
    add(first!, at(x, floor + first!.loads!), Object.fromEntries(down.map(side => [side, rise.runs ? at(step, floor + LIMB_RADIUS) : feet[side]])), 0.04);
  }
  // nor does he come down first to one that is lower, or stop to get up to one he only flies through
  const { at: from } = keys.at(-1)!, passed = ({ at: to, feet, hands }: Mark): boolean => to!.x <= from.x + 0.05 || (floor === null ? from.y > to!.y + SINKING : !feet && !hands && (to!.y - from.y) / SPRINGING > STEEP * (to!.x - from.x) / speed);
  const ahead = rest.findIndex(mark => !passed(mark));
  for (const mark of floor !== null && !rise.runs ? rest : rest.slice(Math.max(0, ahead))) add(mark, mark.at!, spotsOf(mark.feet), 0.05);
  for (const [i, key] of keys.entries()) {
    const before = keys[i - 1], after = keys[i + 1];
    if (before && after) key.speed = at((after.at.x - before.at.x) / (after.time - before.time), (after.at.y - before.at.y) / (after.time - before.time));
    else if (!after) key.speed = at(speed, 0);
  }
  return { rise, keys, seconds: keys.at(-1)!.time, speed, floor: floor ?? -Infinity };
}

// the drawing he is at, where his hips belong and how fast they go there, and what has to be where whatever is drawn
export interface Rising { drawing: Pose; hips: Point; speed: Point; feet: Spots<Point>; hands: Spots<Point>; planted: Side[]; firm: Record<Side, number> }

export function risingAt({ keys, floor, speed: onwards }: Course, time: number): Rising {
  const i = Math.min(keys.length - 2, Math.max(0, keys.findIndex(key => key.time > time) - 1)), from = keys[time >= keys.at(-1)!.time ? keys.length - 2 : i]!, to = keys[keys.indexOf(from) + 1]!;
  const lasts = to.time - from.time, t = Math.min(1, (time - from.time) / lasts), drawing = mixPoses(from.drawing, to.drawing, t);
  // through both of them without a corner in between
  const along = (axis: 'x' | 'y'): [at: number, speed: number] => {
    const a = from.at[axis], b = to.at[axis], u = from.speed[axis] * lasts, v = to.speed[axis] * lasts, c = 3 * (b - a) - 2 * u - v, d = 2 * (a - b) + u + v;
    return [a + t * (u + t * (c + t * d)), (u + t * (2 * c + 3 * t * d)) / lasts];
  };
  // past the end he goes on as he was
  const [there, vx] = along('x'), [y, vy] = along('y'), x = there + onwards * Math.max(0, time - to.time), hips = at(x, y), feet: Spots<Point> = {}, hands: Spots<Point> = {}, planted: Side[] = [], firm = { near: 0, far: 0 };
  const flat = (side: Side, share: number): void => {
    const wanted = FLAT + 360 * Math.round(drawing.torso / 360);
    drawing[`${side}Foot`] += (wanted - drawing[`${side}Foot`]) * share;
  };
  for (const side of SIDES) {
    const leg = reach(drawing, side), drawn = at(x + leg.x, y + leg.y), stands = from.feet[side], lands = to.feet[side], stretched = stands ? Math.hypot(stands.x - x, stands.y - y) / LEG : 0;
    if (stands && (lands || stretched < STRETCHED)) {
      feet[side] = stands;
      if (stands.y === LIMB_RADIUS || stands.y === floor + LIMB_RADIUS) flat(side, 1);
      planted.push(side);
      firm[side] = 1;
    } else {
      const aimed = lands ? between(drawn, lands, portion(t, 0.3, 1)) : stands ? between(stands, drawn, portion(stretched, STRETCHED, LIFTED)) : drawn, onToes = floor + LIMB_RADIUS + Math.max(0, Math.cos(drawing[`${side}Foot`] * RAD)) * SKELETON.nearFoot.length, swung = aimed.y < onToes ? at(aimed.x, onToes) : aimed;
      const over = LIMB_RADIUS + CLEARANCE * (lands ? 1 - t : 1), front = -LIMB_RADIUS - TOES, risen = portion(swung.y, -UNDER, over);
      // up in front of the edge, and only then in over it
      const clear = swung.x < front || swung.y >= LIMB_RADIUS + CLEARANCE ? swung : between(at(front, Math.min(swung.y, -UNDER) + (over + UNDER) * Math.min(1, risen * 2)), at(swung.x, over), Math.max(0, risen * 2 - 1));
      if (lands || stands || clear !== drawn) feet[side] = clear;
      // down on it from above, and all of the sole at once
      if (lands) {
        firm[side] = portion(t, from === keys[0] ? 0 : 0.2, 1);
        feet[side] = at(clear.x, clear.y + LANDS_FROM * (1 - firm[side]));
        if (lands.y === LIMB_RADIUS) flat(side, firm[side]);
      }
    }
    const grips = to.hands[side] ?? (from.hands[side] !== undefined && t < 0.2 ? from.hands[side] : undefined);
    if (grips !== undefined && (from.hands[side] !== undefined || t > (from === keys[0] ? 0 : 0.35))) hands[side] = at(grips, LIMB_RADIUS);
    else {
      // up in front of the wall and not through it
      const arm = reach(drawing, side, ['UpperArm', 'Forearm']), neck = at(x - Math.sin(drawing.torso * RAD) * SKELETON.torso.length, y + Math.cos(drawing.torso * RAD) * SKELETON.torso.length), hand = at(neck.x + arm.x, neck.y + arm.y);
      if (hand.x > -TOES && hand.y < 0 && neck.x < -TOES) hands[side] = at(-TOES, hand.y);
    }
  }
  return { drawing, hips, speed: at(vx, vy), feet, hands, planted, firm };
}
