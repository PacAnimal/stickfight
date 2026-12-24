import { BONE_NAMES, type BoneName } from './skeleton.ts';

// world angles in degrees, facing right: 0 hangs straight down, positive swings forward.
// the head is the exception, 0 is straight up and negative leans forward.
export type Pose = Record<BoneName, number>;

type Leg = [thigh: number, shin: number, foot: number];
export type Arm = [upper: number, fore: number];

export function pose(torso: number, head: number, nearLeg: Leg, farLeg: Leg, nearArm: Arm, farArm: Arm): Pose {
  return {
    torso, head,
    nearThigh: nearLeg[0], nearShin: nearLeg[1], nearFoot: nearLeg[2],
    farThigh: farLeg[0], farShin: farLeg[1], farFoot: farLeg[2],
    nearUpperArm: nearArm[0], nearForearm: nearArm[1],
    farUpperArm: farArm[0], farForearm: farArm[1],
  };
}

export function swapSides(p: Pose): Pose {
  return pose(p.torso, p.head, [p.farThigh, p.farShin, p.farFoot], [p.nearThigh, p.nearShin, p.nearFoot],
    [p.farUpperArm, p.farForearm], [p.nearUpperArm, p.nearForearm]);
}

export const withNearArm = (p: Pose, [nearUpperArm, nearForearm]: Arm): Pose => ({ ...p, nearUpperArm, nearForearm });

export function mixPoses(a: Pose, b: Pose, t: number): Pose {
  const out = { ...a };
  for (const name of BONE_NAMES) out[name] += (b[name] - a[name]) * t;
  return out;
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

// the run: contact, passing, push off, flight
const RUN_STEP: Pose[] = [
  pose(-14, -18, [31, 26, 90], [-50, -90, -30], [-64, -22], [20, 96]),
  pose(-12, -18, [4, -6, 88], [-5, -98, -40], [-25, 50], [-20, 50]),
  pose(-15, -18, [-34, -31, 40], [50, -25, 45], [5, 85], [-45, 10]),
  pose(-16, -18, [-33, -65, 0], [59, 30, 95], [40, 108], [-79, -37]),
];
const RUN = [...RUN_STEP, ...RUN_STEP.map(swapSides)];

export const RUN_CYCLE_SECONDS = 0.56;

export const walkPose = (phase: number): Pose => cyclePose(WALK, phase);
export const runPose = (phase: number): Pose => cyclePose(RUN, phase);

// a drawing is a few degrees off here and there, which shows as jerks in between
function smoothCycle(drawings: Pose[]): Pose[] {
  const n = drawings.length;
  return drawings.map((p, i) => mixPoses(p, mixPoses(drawings[(i + n - 1) % n]!, drawings[(i + 1) % n]!, 0.5), 0.5));
}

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

export const POSES = {
  idle: pose(-5, -14, [12, 0, 90], [-12, -14, 88], [-25, -12], [12, 20]),
  // down on one knee behind the crate, fists up
  duck: pose(-27, -12, [88, -29, 90], [2, -112, 5], [2, 135], [28, 157]),
  gather: pose(-22, -18, [50, -38, 90], [38, -46, 90], [-45, -20], [-35, -10]),
  rise: pose(2, -12, [66, -7, 40], [-7, -49, 0], [-43, -15], [17, 139]),
  apex: pose(-2, -14, [70, 5, 50], [17, -75, -5], [-45, -3], [10, 62]),
  fall: pose(-6, -10, [50, -5, 70], [2, -8, 60], [-45, -3], [32, 80]),
  land: pose(-24, -18, [55, -36, 90], [32, -50, 88], [-20, 10], [15, 50]),
  // near arm throws
  windUp: pose(4, -8, [18, 2, 90], [-14, -26, 86], [-65, 55], [35, 140]),
  strike: pose(-14, -16, [40, -4, 90], [-30, -38, 60], [98, 98], [-50, 5]),
} satisfies Record<string, Pose>;
