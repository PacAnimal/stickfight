import type { Move } from './attacks.ts';
import type { GetUp } from './getUps.ts';
import { mixPoses, pose, POSES, turned, type Arm, type Leg, type Pose } from './poses.ts';
import type { Point } from './ragdoll.ts';
import { LIMB_RADIUS, SKELETON, type BoneName } from './skeleton.ts';

// The corner of something he can get up on. Whoever climbs it faces side. A wall is in the way of anybody going there.
export interface Ledge { x: number; y: number; side: 1 | -1; wall: boolean }

// One drawing of a climb, with the ledge at 0, 0 and ahead of him positive. It either hangs or stands on its hands at that point, or has its hips over it.
// A foot in stands is on the floor there, and the rest of him goes over it.
interface Hold { drawing: Pose; hands?: Point; feet?: number; hips?: Point; stands?: Partial<Record<Foot, number>> }
type Foot = 'near' | 'far';
export interface Climb { holds: Hold[]; seconds: number; weight: number; round?: true }

const RAD = Math.PI / 180;
const along = (p: Pose, bone: BoneName): Point => ({ x: Math.sin(p[bone] * RAD) * SKELETON[bone].length, y: -Math.cos(p[bone] * RAD) * SKELETON[bone].length });
const sum = (...points: Point[]): Point => points.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }));

// from his hips to his near hand, facing right
function handOf(p: Pose): Point {
  const back = along(p, 'torso');
  return sum({ x: -back.x, y: -back.y }, along(p, 'nearUpperArm'), along(p, 'nearForearm'));
}

const legOf = (p: Pose, foot: Foot): Point => sum(along(p, `${foot}Thigh`), along(p, `${foot}Shin`));
const FEET: Foot[] = ['far', 'near'];

// with that foot on the floor at x
function hipsOver(p: Pose, foot: Foot, x: number): Point {
  const leg = legOf(p, foot);
  return { x: x - leg.x, y: ANKLE - leg.y };
}

function hipsOf({ drawing, hands, feet, hips, stands }: Hold): Point {
  if (hips) return hips;
  const foot = FEET.find(side => stands?.[side] !== undefined);
  if (foot) return hipsOver(drawing, foot, stands![foot]!);
  if (hands) {
    const { x, y } = handOf(drawing);
    return { x: hands.x - x, y: hands.y - y };
  }
  const heels = FEET.map(side => legOf(drawing, side).y);
  return { x: feet!, y: LIMB_RADIUS - Math.min(...heels) };
}

const ANKLE = LIMB_RADIUS;
// both feet down, as far apart as he stands, the far one at x
const STANCE = legOf(POSES.idle, 'near').x - legOf(POSES.idle, 'far').x;
const standing = (x: number): Record<Foot, number> => ({ far: x, near: x + STANCE });
const GRIP: Point = { x: 0.06, y: LIMB_RADIUS };
const EDGE: Point = { x: 0.16, y: LIMB_RADIUS };
const STRETCHED: [near: Arm, far: Arm] = [[168, 176], [172, 180]];
const HUNG = pose(4, 2, [18, -14, 30], [4, -26, 20], ...STRETCHED);
// where the feet would drag on the floor
const HUNG_LOW = pose(2, 2, [70, -50, 10], [52, -66, 0], ...STRETCHED);
const CHIN_UP = pose(-6, 4, [40, -30, 30], [20, -44, 20], [104, 204], [110, 208]);
const CHEST_OVER = pose(-46, -14, [6, -50, 10], [-6, -58, 0], [-28, 74], [-20, 80]);
const CROUCHED = pose(-34, -20, [96, -34, 88], [58, -72, 60], [20, 60], [-10, 40]);
// as wide as he stands afterwards
const LANDED: Pose = { ...CROUCHED, nearThigh: 100, nearShin: -12 };
// and straightens up without leaving the floor
const upright = (x: number, turns = 0): Hold[] => [0.7, 1, 1].map(t => ({ drawing: turned(mixPoses(LANDED, POSES.idle, t), turns), stands: standing(x) }));
// near foot first, and the other one is lifted over the edge
const STEPPING_UP: Pose = pose(-48, -26, [98, -20, 88], [30, -100, 0], [10, 40], [-6, 30]);
const steppedUp = (x: number): Hold[] => [{ drawing: STEPPING_UP, stands: { near: x + STANCE } }, { drawing: LANDED, stands: standing(x) }, ...upright(x)];

export const PULL_UP: Climb = {
  holds: [
    { drawing: HUNG, hands: GRIP }, { drawing: CHIN_UP, hands: GRIP }, { drawing: CHEST_OVER, hands: EDGE },
    { drawing: pose(-56, -18, [96, -112, 0], [-8, -50, 10], [-12, 44], [-6, 52]), hands: EDGE },
    { drawing: pose(-62, -22, [132, -40, 60], [-10, -40, 10], [-4, 16], [2, 24]), hands: EDGE }, ...steppedUp(0.15),
  ],
  seconds: 1.55, weight: 6,
};
// one leg over sideways first, and the rest of him rolls after it
export const HEEL_HOOK: Climb = {
  holds: [
    { drawing: HUNG, hands: GRIP },
    { drawing: pose(24, 20, [128, 96, 150], [20, -30, 20], [150, 178], [156, 184]), hands: GRIP },
    { drawing: pose(30, 10, [104, 82, 130], [30, -20, 30], [120, 206], [126, 210]), hands: GRIP },
    { drawing: pose(-34, -18, [118, 40, 110], [-20, -60, 0], [-40, 66], [-34, 70]), hands: EDGE },
    ...steppedUp(0.15),
  ],
  seconds: 1.5, weight: 3,
};
// feet against the wall, and from there straight over the top in a ball
export const FLIP_UP: Climb = {
  holds: [
    { drawing: HUNG, hands: GRIP }, { drawing: pose(16, 6, [122, 34, 100], [112, 24, 90], [150, 172], [154, 176]), hands: GRIP },
    { drawing: pose(-10, 0, [20, -10, 40], [6, -20, 30], [60, 120], [70, 126]), hips: { x: -0.24, y: 0.5 } },
    ball(-100, { x: -0.02, y: 1.16 }), ball(-210, { x: 0.28, y: 1.3 }), ball(-310, { x: 0.56, y: 0.96 }), { drawing: turned(LANDED, -345), hips: { x: 0.6, y: 0.62 } },
    { drawing: turned(LANDED, -360), stands: standing(0.58) }, ...upright(0.58, -360),
  ],
  seconds: 1.55, weight: 2, round: true,
};
// Slowly up into a handstand on the edge, and over to his feet like a cartwheel. Everybody who had a PlayStation knows whose it is.
// where his first foot comes down
const LANDING = 1.09;
const straightUp = (torso: number, near: Leg, far: Leg): Hold => ({ drawing: pose(torso, torso + 14, near, far, [0, 4], [-6, -2]), hands: EDGE });
export const HANDSTAND: Climb = {
  holds: [
    { drawing: HUNG, hands: GRIP }, { drawing: CHIN_UP, hands: GRIP }, { drawing: CHEST_OVER, hands: EDGE },
    straightUp(-84, [-14, -78, -20], [-6, -70, -10]), straightUp(-128, [-60, -138, -90], [-52, -130, -80]),
    straightUp(-172, [-158, -186, -116], [-150, -178, -110]), straightUp(-181, [-183, -186, -104], [-179, -182, -100]),
    straightUp(-177, [-184, -186, -104], [-176, -178, -96]), straightUp(-182, [-178, -182, -100], [-184, -186, -108]),
    straightUp(-206, [-186, -190, -110], [-256, -258, -180]),
    // bent over backwards like a bridge, so the far foot is down before his hands let go
    { drawing: { ...pose(-216, -200, [-200, -214, -134], [-300, -306, -236], [-6, -2], [-12, -8]), fold: -30 }, hands: EDGE, hips: { x: 0.64, y: 1.07 } },
    { drawing: { ...pose(-230, -214, [-236, -246, -166], [-332, -352, -272], [-22, -18], [-28, -24]), fold: -46 }, hands: EDGE, stands: { far: LANDING } },
    { drawing: { ...pose(-244, -230, [-262, -280, -200], [-342, -346, -272], [-20, -16], [-26, -22]), fold: -44 }, hands: EDGE, stands: { far: LANDING } },
    // and he swings over it until the other one lands ahead
    { drawing: { ...pose(-286, -272, [-284, -300, -220], [-342, -352, -272], [-90, -80], [-100, -92]), fold: -30 }, stands: { far: LANDING } },
    { drawing: { ...pose(-328, -318, [-298, -338, -256], [-350, -362, -272], [-160, -152], [-170, -164]), fold: -10 }, stands: { far: LANDING } },
    { drawing: pose(-352, -350, [-326, -352, -268], [-364, -372, -272], [-196, -190], [-206, -200]), stands: { far: LANDING } },
    { drawing: turned(POSES.idle, -360), stands: standing(LANDING) },
  ],
  seconds: 3.1, weight: 1, round: true,
};
export const CLIMBS = [PULL_UP, HEEL_HOOK, FLIP_UP, HANDSTAND];

// something no higher than his chest: hands on top, and his feet come through between them
export const MANTLES: Climb[] = [
  {
    holds: [
      { drawing: pose(-34, -18, [40, -30, 80], [-10, -40, 60], [20, 60], [26, 66]), hands: EDGE },
      { drawing: pose(-62, -26, [70, -60, 10], [50, -80, 0], [-10, 4], [-4, 10]), hands: { x: 0.24, y: LIMB_RADIUS } },
      { drawing: pose(-34, -16, [110, -30, 60], [96, -44, 50], [-30, -20], [-24, -14]), hips: { x: 0.34, y: 0.6 } },
      { drawing: CROUCHED, feet: 0.56 }, { drawing: POSES.idle, feet: 0.6 },
    ],
    seconds: 0.66, weight: 3,
  },
  // sideways over one hand, legs in the air
  {
    holds: [
      { drawing: pose(-34, -18, [40, -30, 80], [-10, -40, 60], [20, 60], [26, 66]), hands: EDGE },
      { drawing: pose(-74, -30, [-40, -56, 10], [-60, -78, 0], [-6, 6], [60, 90]), hands: { x: 0.24, y: LIMB_RADIUS } },
      { drawing: pose(18, 0, [98, 92, 150], [84, 76, 130], [-34, -28], [90, 100]), hips: { x: 0.44, y: 0.62 } },
      { drawing: CROUCHED, feet: 0.66 }, { drawing: POSES.idle, feet: 0.7 },
    ],
    seconds: 0.68, weight: 2,
  },
  // over both of them, heels first
  {
    holds: [
      { drawing: pose(-34, -18, [40, -30, 80], [-10, -40, 60], [20, 60], [26, 66]), hands: EDGE },
      { drawing: pose(-128, -114, [-60, -138, -90], [-52, -130, -80], [0, 4], [-6, -2]), hands: EDGE },
      { drawing: pose(-181, -167, [-183, -186, -104], [-179, -182, -100], [0, 4], [-6, -2]), hands: EDGE },
      { drawing: pose(-250, -236, [-262, -300, -220], [-272, -312, -230], [-70, -66], [-80, -76]), hips: { x: 0.4, y: 0.8 } },
      { drawing: turned(LANDED, -360), stands: standing(0.4) }, ...upright(0.4, -360),
    ],
    seconds: 0.95, weight: 1, round: true,
  },
];

function ball(angle: number, hips: Point): Hold {
  return { drawing: turned(pose(0, -16, [118, -10, 60], [108, -20, 50], [60, 100], [66, 106]), angle), hips };
}

// how he hangs, with this much room below the ledge, and what his hips do meanwhile
export function hanging(room: number, seconds: number): { drawing: Pose; hips: Point } {
  const low = room < 2.35 ? HUNG_LOW : HUNG, sway = Math.sin(seconds * 2.3) * Math.exp(-seconds * 0.5) * 10 + Math.sin(seconds * 1.7) * 1.5;
  const drawing = { ...low, torso: low.torso + sway * 0.4, nearThigh: low.nearThigh + sway, nearShin: low.nearShin + sway * 1.3, farThigh: low.farThigh + sway * 0.8, farShin: low.farShin + sway * 1.1 };
  return { drawing, hips: hipsOf({ drawing: low, hands: GRIP }) };
}

// where he is in it, progress from 0 to 1, how far his hands still hold on to the edge, and which feet are on the floor
export function climbingAt({ holds }: Climb, progress: number): { drawing: Pose; hips: Point; hands: Point | null; feet: { foot: Foot; at: Point }[] } {
  const at = Math.min(progress * (holds.length - 1), holds.length - 1.001), i = Math.floor(at), t = at - i, from = holds[i]!, to = holds[i + 1]!;
  const a = hipsOf(from), b = hipsOf(to), mix = (x: number, y: number): number => x + (y - x) * t;
  const drawing = mixPoses(from.drawing, to.drawing, t);
  const feet = FEET.filter(foot => from.stands?.[foot] !== undefined && to.stands?.[foot] !== undefined).map(foot => ({ foot, at: { x: from.stands![foot]!, y: ANKLE } }));
  return {
    drawing, feet, hips: feet[0] ? hipsOver(drawing, feet[0].foot, feet[0].at.x) : { x: mix(a.x, b.x), y: mix(a.y, b.y) },
    hands: from.hands && to.hands ? { x: mix(from.hands.x, to.hands.x), y: mix(from.hands.y, to.hands.y) } : null,
  };
}

// Ways down from somewhere high, for show. They last as long as the fall does.
export interface Leap { move: Move; up: number; away: number; lands: 'roll' | 'hands' | 'kneel' | 'feet' }
const over = (angle: number): Pose => turned(pose(0, -14, [112, -14, 60], [100, -26, 50], [56, 100], [62, 106]), angle);
const flying = (seconds: number, windUp: Pose, strike: Pose[], flips = false): Move => ({ drawings: { windUp: [windUp], strike, recover: [] }, seconds: { windUp: 0.06, strike: seconds, recover: 0.12 }, aloft: 0, whole: true, ...(flips && { flips: true as const }) });
const PUSH_OFF = pose(-14, -10, [40, -20, 60], [-30, -50, 20], [120, 140], [100, 120]);
const OPEN = pose(-4, -14, [48, -24, 80], [20, -44, 70], [96, 110], [-80, -60]);
const DIVE = pose(-96, -62, [-92, -104, -60], [-100, -114, -70], [70, 78], [78, 86]);

export const LEAPS: Leap[] = [
  // head over heels, forwards or backwards
  { move: flying(0.7, PUSH_OFF, [over(-60), over(-150), over(-250), over(-330), turned(OPEN, -360), turned(OPEN, -360)], true), up: 4, away: 2.2, lands: 'feet' },
  { move: flying(0.7, pose(10, 10, [50, -30, 60], [30, -40, 50], [150, 170], [140, 160]), [over(60), over(150), over(250), over(330), turned(OPEN, 360), turned(OPEN, 360)], true), up: 4.4, away: 1.8, lands: 'kneel' },
  // laid out in the air, and into a roll
  { move: flying(0.7, PUSH_OFF, [pose(-60, -30, [-40, -60, -10], [-56, -80, -30], [130, 140], [136, 146]), DIVE, DIVE, pose(-120, -140, [-60, -110, -60], [-70, -120, -70], [30, 60], [36, 66])]), up: 3, away: 3.4, lands: 'hands' },
  // arms out like a bird, one knee up
  { move: flying(0.7, PUSH_OFF, [pose(4, -10, [92, -40, 30], [-16, -40, 10], [112, 120], [-112, -120]), pose(-6, -16, [96, -36, 30], [-10, -50, 0], [100, 104], [-100, -104]), pose(-18, -20, [84, -30, 70], [20, -70, 20], [60, 70], [-120, -130])]), up: 4.2, away: 2, lands: 'kneel' },
  // running on nothing
  { move: flying(0.7, PUSH_OFF, [pose(-6, -12, [80, 0, 70], [-40, -80, -20], [-60, -10], [70, 120]), pose(-6, -12, [-40, -80, -20], [80, 0, 70], [70, 120], [-60, -10]), pose(-6, -12, [80, 0, 70], [-40, -80, -20], [-60, -10], [70, 120]), OPEN]), up: 3.4, away: 3, lands: 'roll' },
];
// off the edge at a run, without a word to anybody
export const TUMBLES = LEAPS.filter(({ lands }) => lands !== 'kneel');

// over one shoulder and up again, straight out of the fall
export const ROLL_OUT: GetUp = {
  drawings: [
    pose(-50, -80, [64, -50, 60], [30, -80, 30], [20, 60], [10, 50]),
    pose(-118, -160, [6, -110, -60], [-10, -120, -70], [-20, 50], [-10, 60]),
    pose(-200, -240, [-90, -210, -150], [-80, -200, -140], [-110, -30], [-100, -20]),
    pose(-272, -300, [-180, -300, -230], [-170, -290, -220], [-190, -110], [-180, -100]),
    pose(-326, -340, [-250, -380, -270], [-280, -400, -280], [-270, -210], [-300, -240]),
    pose(-366, -374, [-318, -374, -272], [-370, -400, -280], [-340, -280], [-380, -300]),
  ],
  seconds: 0.62, travel: 1.7, agile: true,
};

// the same with his hands on the floor already
export const DIVE_ROLL: GetUp = { ...ROLL_OUT, drawings: ROLL_OUT.drawings.slice(1), seconds: 0.52 };

// one knee and one fist on the floor, and nobody in a hurry
export const KNELT: Pose = { ...pose(-48, -30, [98, -20, 90], [6, -92, 0], [4, 10], [-120, -140]) };
