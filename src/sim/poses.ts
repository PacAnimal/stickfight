import { BONE_NAMES, type BoneName } from './skeleton.ts';

// world angles in degrees, facing right: 0 hangs straight down, positive swings forward.
// the head is the exception, 0 is straight up and negative leans forward.
// fold is how far his lower half swings forward from the waist, 0 is a straight back.
export type Pose = Record<BoneName, number> & { fold?: number };

export type Leg = [thigh: number, shin: number, foot: number];
export type Arm = [upper: number, fore: number];

// a straight arm may be drawn this far past straight, degrees
const ELBOW_GIVE = 25;

// An elbow drawn on the wrong side goes to the other one. Both halves are as long, so the fist stays where it is.
const elbowed = ([upper, fore]: Arm): Arm => fore - upper < -ELBOW_GIVE && fore - upper > -180 ? [fore, upper] : [upper, fore];

export function pose(torso: number, head: number, nearLeg: Leg, farLeg: Leg, nearArm: Arm, farArm: Arm): Pose {
  const near = elbowed(nearArm), far = elbowed(farArm);
  return {
    torso, head,
    nearThigh: nearLeg[0], nearShin: nearLeg[1], nearFoot: nearLeg[2],
    farThigh: farLeg[0], farShin: farLeg[1], farFoot: farLeg[2],
    nearUpperArm: near[0], nearForearm: near[1],
    farUpperArm: far[0], farForearm: far[1],
  };
}

export function swapSides(p: Pose): Pose {
  const swapped = pose(p.torso, p.head, [p.farThigh, p.farShin, p.farFoot], [p.nearThigh, p.nearShin, p.nearFoot],
    [p.farUpperArm, p.farForearm], [p.nearUpperArm, p.nearForearm]);
  return p.fold ? { ...swapped, fold: p.fold } : swapped;
}

export const withArms = (p: Pose, { nearUpperArm, nearForearm, farUpperArm, farForearm }: Pose): Pose => ({ ...p, nearUpperArm, nearForearm, farUpperArm, farForearm });
export const swapArms = (p: Pose): Pose => withArms(p, swapSides(p));
export const withNearArm = (p: Pose, [nearUpperArm, nearForearm]: Arm): Pose => ({ ...p, nearUpperArm, nearForearm });

// head over heels, all of him by as much
export function turned(p: Pose, by: number): Pose {
  const out = { ...p };
  for (const name of Object.keys(p) as (keyof Pose)[]) if (name !== 'fold') out[name] = p[name]! + by;
  return out;
}

export function mixPoses(a: Pose, b: Pose, t: number): Pose {
  const out = { ...a };
  for (const name of BONE_NAMES) out[name] += (b[name] - a[name]) * t;
  if (a.fold || b.fold) out.fold = (a.fold ?? 0) + ((b.fold ?? 0) - (a.fold ?? 0)) * t;
  return out;
}

// evenly through a list of drawings, progress from 0 to 1, resting on the last
export function playDrawings(drawings: readonly Pose[], progress: number): Pose | null {
  const at = Math.min(progress * drawings.length, drawings.length - 1), i = Math.floor(at);
  const from = drawings[i], to = drawings[i + 1];
  return from && to ? mixPoses(from, to, at - i) : from ?? null;
}

// one step at 12 drawings per second.
// the toes of the swinging foot are raised, or they would scrape the floor
const STEP: Pose[] = [
  pose(-7, -14, [26, 22, 90], [-20, -48, 33], [-33, -20], [14, 41]),
  pose(-6, -16, [23, 16, 87], [-17, -54, 17], [-31, -20], [13, 42]),
  pose(-6, -15, [17, 4, 90], [4, -56, 15], [-24, -22], [2, 36]),
  pose(-6, -18, [12, 2, 85], [16, -56, 36], [-23, -20], [0, 27]),
  pose(-9, -16, [5, -1, 72], [32, -38, 62], [-21, -7], [-15, 0]),
  pose(-8, -17, [0, -2, 82], [35, -32, 74], [-20, 6], [-15, 8]),
  pose(-5, -17, [-11, -9, 73], [31, -11, 88], [-13, 9], [-16, -8]),
  pose(-7, -12, [-16, -13, 69], [25, 7, 92], [-5, 15], [-20, -10]),
  pose(-7, -16, [-22, -24, 65], [29, 24, 106], [0, 34], [-22, -21]),
  pose(-7, -15, [-27, -31, 61], [34, 28, 107], [4, 41], [-23, -24]),
];
const WALK = smoothCycle([...STEP, ...STEP.map(swapSides)]);

export const WALK_CYCLE_SECONDS = WALK.length / 12;

// the run, five drawings a step.
// near lands and carries, far swings through
const RUN_STEP: { drawing: Pose; hips: number }[] = [
  // contact, back foot folded up behind
  { hips: 0.82, drawing: pose(-12, -25, [22, 20, 75], [-27, -88, -70], [-66, -27], [24, 102]) },
  { hips: 0.83, drawing: pose(-12, -26, [14, 1, 84], [-5, -92, -65], [-50, 30], [5, 65]) },
  // passing
  { hips: 0.86, drawing: pose(-15, -22, [0, -10, 80], [17, -24, 41], [-22, 40], [-12, 25]) },
  // push off from the toes
  { hips: 0.89, drawing: pose(-12, -22, [-18, -35, 20], [45, -22, 35], [32, 97], [-60, -27]) },
  // flight
  { hips: 0.84, drawing: pose(-18, -22, [-24, -61, -56], [37, 35, 62], [42, 109], [-85, -48]) },
];
const RUN = [...RUN_STEP.map(s => s.drawing), ...RUN_STEP.map(s => swapSides(s.drawing))];

// Ours: with both hands on a gun his arms can't do any of it, so the leg that swings folds up under him and the knee goes high
const HIGH_KNEES: { near: Leg; far: Leg }[] = [
  { near: [30, 14, 84], far: [-24, -96, -60] }, { near: [15, 0, 84], far: [14, -104, -40] }, { near: [0, -10, 80], far: [48, -72, 14] },
  { near: [-18, -35, 20], far: [74, -18, 58] }, { near: [-26, -66, -56], far: [58, 30, 76] },
];
const ARMED_STEP = RUN_STEP.map(({ drawing }, i) => pose(drawing.torso - 4, drawing.head, HIGH_KNEES[i]!.near, HIGH_KNEES[i]!.far, [drawing.nearUpperArm, drawing.nearForearm], [drawing.farUpperArm, drawing.farForearm]));
const ARMED_RUN = [...ARMED_STEP, ...ARMED_STEP.map(swapSides)];

export const RUN_CYCLE_SECONDS = 0.56;

export const walkPose = (phase: number): Pose => cyclePose(WALK, phase);
export const crouchWalkPose = (phase: number): Pose => cyclePose(CROUCH_WALK, phase);
export const runPose = (phase: number, armed = false): Pose => cyclePose(armed ? ARMED_RUN : RUN, phase);

// how high the hips are above the floor, metres. in flight that is higher than the legs reach
export function runHipHeight(phase: number): number {
  const at = (((phase * 2) % 1) + 1) % 1 * RUN_STEP.length;
  const i = Math.floor(at), t = at - i;
  const { hips: from } = RUN_STEP[i]!, { hips: to } = RUN_STEP[(i + 1) % RUN_STEP.length]!;
  return from + (to - from) * t * t * (3 - 2 * t);
}

// a drawing is a few degrees off here and there, which shows as jerks in between
function smoothCycle(drawings: Pose[]): Pose[] {
  const n = drawings.length;
  return drawings.map((p, i) => mixPoses(p, mixPoses(drawings[(i + n - 1) % n]!, drawings[(i + 1) % n]!, 0.5), 0.5));
}

// a crouched walk, at the height of the duck
const CROUCH_STEP: Pose[] = [
  pose(-28, -12, [72, 0, 90], [40, -80, -10], [4, 128], [26, 152]),
  pose(-30, -13, [60, -32, 90], [85, -60, 20], [10, 136], [18, 146]),
  pose(-29, -12, [50, -62, 60], [88, -12, 80], [18, 146], [10, 136]),
];
const CROUCH_WALK = [...CROUCH_STEP, ...CROUCH_STEP.map(swapSides)];

// catmull-rom through the drawings, phase in cycles
function cyclePose(drawings: Pose[], phase: number): Pose {
  const n = drawings.length;
  const at = (((phase % 1) + 1) % 1) * n;
  const i = Math.floor(at);
  const t = at - i;
  const [p0, p1, p2, p3] = [drawings[(i + n - 1) % n]!, drawings[i % n]!, drawings[(i + 1) % n]!, drawings[(i + 2) % n]!];
  const out = { ...p1 };
  for (const b of BONE_NAMES) {
    out[b] = 0.5 * (2 * p1[b] + (p2[b] - p0[b]) * t + (2 * p0[b] - 5 * p1[b] + 4 * p2[b] - p3[b]) * t * t
      + (3 * p1[b] - p0[b] - 3 * p2[b] + p3[b]) * t * t * t);
  }
  return out;
}

// what a full breath adds. the knees give a little, which leaves the feet where they are
const BREATH = pose(0.6, 3, [-3.5, 3, 0], [-3.5, 3.2, 0], [1.2, 2.2], [-1.5, 2]);
// never quite still above the hips either
const SWAY = pose(0.8, -2, [0, 0, 0], [0, 0, 0], [-0.8, -1.2], [-1, -1.5]);

// a leg shot through. it trails behind him, or he hurries off it stiff and dips over it
const DRAGGED: Leg = [-20, -26, 48];
export function limp(p: Pose, side: 'near' | 'far', drags: boolean): Pose {
  const [thigh, shin, foot] = [`${side}Thigh`, `${side}Shin`, `${side}Foot`] as const;
  if (drags) return { ...p, torso: p.torso - 7, [thigh]: DRAGGED[0], [shin]: DRAGGED[1], [foot]: DRAGGED[2] };
  const step = p[thigh] * 0.45;
  return { ...p, torso: p.torso - Math.max(0, 9 - Math.abs(step)), [thigh]: step, [shin]: step - 5, [foot]: 82 };
}

// about to go over
export const TOTTERING: [Pose, Pose] = [pose(12, 30, [24, -10, 88], [-12, -32, 76], [20, 40], [-20, 6]), pose(-12, -34, [34, -18, 88], [-6, -32, 80], [24, 34], [6, 20])];

export function breathe(p: Pose, breath: number, sway: number): Pose {
  const out = { ...p };
  for (const name of BONE_NAMES) out[name] += BREATH[name] * breath + SWAY[name] * sway;
  return out;
}

export const POSES = {
  // at ease, arms hanging
  idle: pose(-3, -6, [20, 6, 88], [-14, -16, 88], [20, 32], [-28, -12]),
  // somebody is close: same feet, loose fists
  ready: pose(-6, -10, [20, 6, 88], [-14, -16, 88], [14, 148], [-30, 122]),
  // fists up
  guard: pose(-5, -14, [18, 2, 88], [-12, -16, 88], [30, 168], [-15, 114]),
  // down on one knee behind the crate, fists up
  // heels dug in, still going the old way
  skid: pose(26, -14, [56, 44, 128], [20, -52, 40], [62, 96], [-70, -34]),
  // on the hip, one leg out in front and the other folded under him
  slide: pose(48, -26, [84, 88, 150], [66, -58, 10], [-34, 20], [-78, -40]),
  // down to something on the floor
  stoop: pose(-64, -44, [104, -22, 90], [18, -104, 0], [30, 30], [-40, 30]),
  duck: pose(-27, -12, [88, -29, 90], [2, -112, 5], [2, 135], [28, 157]),
  gather: pose(-32, -28, [76, -38, 90], [64, -44, 90], [-95, -70], [-35, -5]),
  rise: pose(2, -12, [66, -7, 40], [-7, -49, 0], [-43, -15], [17, 139]),
  apex: pose(-2, -14, [70, 5, 50], [17, -75, -5], [-45, -3], [10, 62]),
  fall: pose(-6, -10, [50, -5, 70], [2, -8, 60], [-45, -3], [32, 80]),
  land: pose(-24, -18, [55, -36, 90], [32, -50, 88], [-20, 10], [15, 50]),
  // with the arms closer in: seen from the front halfway through a turn, the same either way round
  turn: pose(0, 0, [9, 6, 88], [-9, -6, 88], [15, 11], [-15, -11]),
  // and on his haunches
  lowTurn: pose(0, 0, [66, -26, 88], [-66, 26, 88], [18, 60], [-18, 60]),
  // held up against a wall, feet off the floor
  pinned: pose(4, -28, [26, -14, 40], [6, -30, 20], [62, 20], [-38, -12]),
  // the arms stay close all the way round
  turnIn: pose(-6, -14, [16, -8, 88], [-4, -26, 72], [4, 24], [-4, 14]),
  turnOut: pose(-8, -4, [22, -2, 88], [-20, -24, 74], [14, 30], [-20, -4]),
  // rocked by a blow to the head, or folded over one to the body
  snapped: pose(24, 52, [22, -8, 88], [-10, -24, 80], [46, 84], [-52, 10]),
  folded: { ...pose(-34, -44, [30, -18, 88], [-6, -34, 80], [34, 78], [4, 70]), fold: 34 },
  // a heavy one in the stomach: his middle goes back, and the rest of him comes after
  buckled: { ...pose(-46, -58, [42, -14, 88], [16, -36, 80], [44, 62], [30, 50]), fold: 58 },
  // up on his toes, not breathing
  lifted: pose(4, 26, [6, -8, 40], [2, -14, 36], [6, 34], [-2, 30]),
  // knees together, both hands where it hurts
  doubled: { ...pose(-48, -34, [34, -30, 88], [22, -38, 84], [2, 34], [-8, 26]), fold: 30 },
  hurt: pose(13, 40, [12, 2, 90], [-4, -8, 90], [41, 20], [-10, 120]),
} satisfies Record<string, Pose>;

// what a blow does to him, high or low, so that no two look alike
export const HEAD_REELS: Pose[] = [
  POSES.snapped, POSES.hurt,
  // turned away, arms like a windmill, one knee gone, both hands to his face
  pose(10, -28, [26, -6, 88], [-16, -34, 76], [70, 120], [-60, -20]), pose(24, 58, [34, -8, 88], [-14, -40, 70], [120, 150], [-80, -50]),
  pose(-14, 20, [60, -34, 88], [10, -72, 30], [20, 40], [-30, 0]), pose(6, -22, [22, -8, 88], [-14, -26, 80], [52, 172], [40, 160]),
];
export const BODY_REELS: Pose[] = [
  POSES.folded,
  // hugs his stomach, or is blown back from under his own head
  pose(-26, -46, [34, -22, 88], [4, -40, 78], [10, 104], [-4, 98]), pose(-14, -40, [48, 10, 88], [-10, -34, 70], [74, 92], [56, 84]),
];

export interface Jump { rise: Pose; apex: Pose; fall: Pose }
const PLAIN_JUMP: Jump = { rise: POSES.rise, apex: POSES.apex, fall: POSES.fall };
export const JUMPS: Jump[] = [
  PLAIN_JUMP, PLAIN_JUMP,
  // one knee and one fist first
  {
    rise: pose(-4, -10, [96, -30, 20], [-14, -30, -5], [110, 130], [-40, -10]), apex: pose(-4, -12, [104, -20, 40], [4, -60, 0], [120, 140], [-60, -30]),
    fall: pose(-10, -14, [60, -14, 70], [10, -30, 60], [80, 110], [-70, -40]),
  },
  // knees up to his chest
  {
    rise: pose(4, -6, [40, -40, 10], [26, -56, 0], [-60, -20], [-70, -30]), apex: pose(-12, -14, [112, -20, 40], [100, -34, 30], [50, 90], [60, 100]),
    fall: pose(-4, -8, [60, -20, 70], [24, -30, 60], [100, 110], [-80, -70]),
  },
];
// so far down that he has time to think about it
export const PEDALLING: Pose[] = [
  pose(-8, -20, [60, -30, 40], [-10, -60, 0], [150, 170], [-60, -20]), pose(4, -10, [20, -60, 0], [70, -10, 60], [70, 100], [160, 190]), pose(-8, -20, [60, -30, 40], [-10, -60, 0], [-50, -10], [80, 110]),
];
export const LANDINGS: Pose[] = [POSES.land, pose(-30, -10, [70, -30, 90], [40, -60, 80], [-60, -40], [96, 104]), pose(-16, -14, [60, -44, 88], [10, -62, 70], [90, 100], [-80, -70])];
// shot, and he takes his time over it: a step back, down on his knees, and over
export const LAST_WALTZ: Pose[] = [pose(12, 24, [24, -8, 88], [-10, -30, 78], [40, 90], [10, 60]), pose(6, 20, [40, -50, 20], [16, -70, 0], [30, 110], [-10, 20]), pose(-2, -20, [24, -84, -70], [6, -88, -76], [14, 60], [-6, 16])];
