import { POSES, pose, swapSides, type Arm, type Leg, type Pose } from './poses.ts';
import type { Point } from './ragdoll.ts';
import { BONE_NAMES, LIMB_RADIUS, SKELETON, type BoneName } from './skeleton.ts';

// Ways up a wall that he makes up as he goes: from wherever he is and however fast, first to the edge and then over it.
// Everything is measured from the edge, with ahead of him positive.

type Side = 'near' | 'far';
export type Limb = `${Side}Arm` | `${Side}Leg`;
// Where a limb holds on. Toes on the wall and the floor, heels and hands on top, or the whole forearm on top from the elbow.
type Foothold = { wall: number } | { top: number } | { floor: number };
type Hold = Foothold | { elbow: number };
type Holds = Partial<Record<`${Side}Leg`, Foothold> & Record<`${Side}Arm`, Hold>>;
type LegAt = Leg | (Foothold & { sole?: number });
type ArmAt = Arm | Hold;
interface Moment { at: number; hips: Point; drawing: Pose; holds: Holds }

export interface Ascent { moments: Moment[]; seconds: number; room: number; from: Point; to: Point; ends: 'edge' | 'running' | 'standing'; round?: true; whirl?: [from: number, to: number] }
// what he is doing as it begins, with the floor that far below the edge. on is whether he keeps going once he is up
export interface Start { hips: Point; speed: Point; drawing: Pose; holds: Holds; room: number; on: boolean; fast: boolean }

const RAD = Math.PI / 180;
const SKIN = LIMB_RADIUS;
const vector = (bone: BoneName, angle: number, length = SKELETON[bone].length): Point => ({ x: Math.sin(angle * RAD) * length, y: -Math.cos(angle * RAD) * length });
const within = (angle: number, [least, most]: [number, number]): number => angle - 360 * Math.round((angle - (least + most) / 2) / 360);
const LIMBS: Limb[] = ['nearLeg', 'farLeg', 'nearArm', 'farArm'];
const isArm = (limb: Limb): boolean => limb.endsWith('Arm');
const bonesOf = (limb: Limb): [upper: BoneName, lower: BoneName] => {
  const side = limb.startsWith('near') ? 'near' : 'far';
  return isArm(limb) ? [`${side}UpperArm`, `${side}Forearm`] : [`${side}Thigh`, `${side}Shin`];
};

// the end of the limb, or its elbow, for a foot turned this way. on a wall and the floor he stands on his toes, and the heel moves
export function holdAt(hold: Hold, room: number, sole: number): Point {
  if ('elbow' in hold) return { x: hold.elbow, y: SKIN };
  if ('top' in hold) return { x: hold.top, y: SKIN };
  const toes = vector('nearFoot', sole);
  if ('floor' in hold) return { x: hold.floor - toes.x, y: SKIN - room - toes.y };
  return { x: -SKIN - toes.x, y: hold.wall - toes.y };
}

function bend(drawing: Pose, limb: Limb, from: Point, to: Point): Pose {
  const [upper, lower] = bonesOf(limb), a = SKELETON[upper].length, b = SKELETON[lower].length;
  const away = Math.min(a + b - 0.002, Math.max(Math.abs(a - b) + 0.03, Math.hypot(to.x - from.x, to.y - from.y))), straight = Math.atan2(to.x - from.x, from.y - to.y) / RAD;
  const corner = (one: number, other: number, across: number): number => Math.acos((one * one + away * away - other * other) / (2 * one * away)) / RAD * across, way = isArm(limb) ? -1 : 1;
  const root = drawing.torso + within(straight + way * corner(a, b, 1) - drawing.torso, SKELETON[upper].limits);
  return { ...drawing, [upper]: root, [lower]: root + within(straight - way * corner(b, a, 1) - root, SKELETON[lower].limits) };
}

const neckOf = (hips: Point, torso: number): Point => {
  const back = vector('torso', torso);
  return { x: hips.x - back.x, y: hips.y - back.y };
};

// A hand or foot on its way that would go into the wall stays in front of it, or goes over the edge if that is nearer. Nor does it go into the floor.
function clear(drawing: Pose, limb: Limb, hips: Point, room: number): Pose {
  const [upper, lower] = bonesOf(limb), from = isArm(limb) ? neckOf(hips, drawing.torso) : hips, a = vector(upper, drawing[upper]), b = vector(lower, drawing[lower]), end = { x: from.x + a.x + b.x, y: from.y + a.y + b.y };
  const toes = isArm(limb) ? { x: 0, y: 0 } : vector('nearFoot', drawing[limb === 'nearLeg' ? 'nearFoot' : 'farFoot']);
  const deep = Math.max(end.x, end.x + toes.x) + SKIN, under = SKIN - Math.min(end.y, end.y + toes.y);
  if (under > room) return bend(drawing, limb, from, { x: end.x - Math.max(0, deep), y: end.y + under - room });
  if (deep <= 0 || under <= 0) return drawing;
  return bend(drawing, limb, from, under < deep ? { x: end.x, y: end.y + under } : { x: end.x - deep, y: end.y });
}

// draws a limb to where it holds on
function holding(drawing: Pose, limb: Limb, hold: Hold, hips: Point, room: number): Pose {
  const foot = limb === 'nearLeg' ? 'nearFoot' : 'farFoot', from = isArm(limb) ? neckOf(hips, drawing.torso) : hips, to = holdAt(hold, room, drawing[foot]);
  if (!('elbow' in hold)) return bend(drawing, limb, from, to);
  const [upper, lower] = bonesOf(limb);
  return { ...drawing, [upper]: drawing.torso + within(Math.atan2(to.x - from.x, from.y - to.y) / RAD - drawing.torso, SKELETON[upper].limits), [lower]: 90 };
}

// a little short of it he still stretches
const STRETCH = 0.03;
function reaches(drawing: Pose, limb: Limb, hold: Hold, hips: Point, room: number): boolean {
  const from = isArm(limb) ? neckOf(hips, drawing.torso) : hips, to = holdAt(hold, room, drawing[limb === 'nearLeg' ? 'nearFoot' : 'farFoot']), [upper, lower] = bonesOf(limb);
  return Math.hypot(to.x - from.x, to.y - from.y) < SKELETON[upper].length + ('elbow' in hold ? 0 : SKELETON[lower].length) + STRETCH;
}

const SOLE = { wall: 158, top: 90, floor: 90 };
const same = (a: Hold | undefined, b: Hold | undefined): boolean => Boolean(a && b) && Object.entries(a!).every(([on, at]) => (b as Record<string, number>)[on] === at);

// puts one together, moment by moment
class Sequence {
  readonly moments: Moment[];
  private readonly start: Start;

  constructor(start: Start) {
    this.start = start;
    this.moments = [{ at: 0, hips: start.hips, drawing: start.drawing, holds: start.holds }];
  }

  get last(): Moment {
    return this.moments.at(-1)!;
  }

  // that many seconds later
  to(seconds: number, hips: [x: number, y: number], [torso, head]: [torso: number, head: number], legs: Record<Side, LegAt>, arms: Record<Side, ArmAt>, fold = 0): this {
    const at = { x: hips[0], y: hips[1] }, holds: Holds = {}, limbs = [['nearLeg', legs.near], ['farLeg', legs.far], ['nearArm', arms.near], ['farArm', arms.far]] as const;
    const drawn = (leg: LegAt): Leg => Array.isArray(leg) ? leg : [0, 0, leg.sole ?? ('wall' in leg ? SOLE.wall : SOLE.top)], free = (arm: ArmAt): Arm => Array.isArray(arm) ? arm : [0, 0];
    let drawing: Pose = { ...pose(torso, head, drawn(legs.near), drawn(legs.far), free(arms.near), free(arms.far)), ...(fold !== 0 && { fold }) };
    for (const [limb, spec] of limbs) {
      if (Array.isArray(spec)) continue;
      const [on, spot] = Object.entries(spec).find(([key]) => key !== 'sole')!, hold = { [on]: spot } as Hold;
      drawing = holding(drawing, limb, hold, at, this.start.room);
      // out of reach it only points there
      if (reaches(drawing, limb, hold, at, this.start.room)) Object.assign(holds, { [limb]: hold });
    }
    this.moments.push({ at: this.last.at + seconds, hips: at, drawing, holds });
    return this;
  }

  done(ends: Ascent['ends'], to: Point, extra: Pick<Ascent, 'round' | 'whirl'> = {}): Ascent {
    return { moments: this.moments, seconds: this.last.at, room: this.start.room, from: this.start.speed, to, ends, ...extra };
  }
}

// evenly from one to the next and on, without going past any of them
function through(moments: Moment[], i: number, t: number, value: (moment: Moment) => number, ends: { from?: number; to?: number } = {}): number {
  const slope = (j: number): number => (value(moments[j + 1]!) - value(moments[j]!)) / (moments[j + 1]!.at - moments[j]!.at);
  const tangent = (j: number): number => {
    if (j === 0) return ends.from ?? slope(0);
    if (j === moments.length - 1) return ends.to ?? slope(j - 1);
    const before = slope(j - 1), after = slope(j);
    return before * after <= 0 ? 0 : 2 * before * after / (before + after);
  };
  const [a, b] = [moments[i]!, moments[i + 1]!], seconds = b.at - a.at, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * value(a) + (t3 - 2 * t2 + t) * seconds * tangent(i) + (3 * t2 - 2 * t3) * value(b) + (t3 - t2) * seconds * tangent(i + 1);
}

export interface Climbing { drawing: Pose; hips: Point; speed: Point; holds: Holds; whirled: number }

// where he is in it after so long, and what he holds on to
export function ascending({ moments, room, from, to, whirl }: Ascent, seconds: number): Climbing {
  const time = Math.max(0, Math.min(moments.at(-1)!.at, seconds)), i = Math.max(0, Math.min(moments.length - 2, moments.findIndex(({ at }) => at > time) - 1 + (time >= moments.at(-1)!.at ? moments.length : 0)));
  const hipsAt = (seconds: number): Point => {
    const t = clamp01((seconds - moments[i]!.at) / (moments[i + 1]!.at - moments[i]!.at));
    return { x: through(moments, i, t, ({ hips }) => hips.x, { from: from.x, to: to.x }), y: through(moments, i, t, ({ hips }) => hips.y, { from: from.y, to: to.y }) };
  };
  const [a, b] = [moments[i]!, moments[i + 1]!], t = clamp01((time - a.at) / (b.at - a.at)), drawing = { ...b.drawing }, hips = hipsAt(time);
  for (const name of BONE_NAMES) drawing[name] = through(moments, i, t, moment => moment.drawing[name]);
  if (a.drawing.fold || b.drawing.fold) drawing.fold = (a.drawing.fold ?? 0) + ((b.drawing.fold ?? 0) - (a.drawing.fold ?? 0)) * t;
  const holds: Holds = t === 1 ? b.holds : Object.fromEntries(Object.entries(a.holds).filter(([limb, hold]) => same(hold, b.holds[limb as Limb]))), cleared = LIMBS.filter(limb => !holds[limb]).reduce((p, limb) => clear(p, limb, hips, room), drawing);
  const [sooner, later] = [hipsAt(Math.max(a.at, time - GLANCE)), hipsAt(Math.min(b.at, time + GLANCE))], over = Math.min(b.at, time + GLANCE) - Math.max(a.at, time - GLANCE);
  return {
    drawing: cleared, hips, holds, speed: { x: (later.x - sooner.x) / over, y: (later.y - sooner.y) / over },
    whirled: whirl ? clamp01((time - whirl[0]) / (whirl[1] - whirl[0])) : 0,
  };
}

const GLANCE = 0.004;
const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

const other = (side: Side): Side => side === 'near' ? 'far' : 'near';
const legs = (one: Side, its: LegAt, others: LegAt): Record<Side, LegAt> => one === 'near' ? { near: its, far: others } : { near: others, far: its };
const arms = <T extends ArmAt>(one: Side, its: T, others: T): Record<Side, T> => one === 'near' ? { near: its, far: others } : { near: others, far: its };
const GRIP_AT = { near: 0.06, far: 0.13 };
const ABOVE_EDGE = 0.16;
const GRIP: Record<Side, Hold> = { near: { top: GRIP_AT.near }, far: { top: GRIP_AT.far } };
const HANGS_BY: Holds = { nearArm: GRIP.near, farArm: GRIP.far };
// where his hips are with his arms nearly straight, and with a foot at the wall
const REACHED = -0.92;
const FROM_WALL = { lands: -0.56, climbs: -0.45 };
// how fast he goes up it, m/s
const RISING = { fast: 4, still: 3 };
const onWall = ({ holds }: Moment): Side => holds.nearLeg && 'wall' in holds.nearLeg ? 'near' : 'far';

// hanging there with his feet against the wall, and what he does meanwhile
export function bracing(seconds: number): Climbing {
  const sway = Math.sin(seconds * 2.1) * (0.012 + 0.05 * Math.exp(-seconds * 3)), hips = { x: -0.45 - Math.abs(sway), y: -0.9 + sway };
  const holds: Holds = { ...HANGS_BY, nearLeg: { wall: -1.22 }, farLeg: { wall: -1.36 } }, drawing = pose(1 + 60 * sway, 6 + 80 * sway, [0, 0, 150], [0, 0, 146], [0, 0], [0, 0]);
  return { drawing: (Object.keys(holds) as Limb[]).reduce((p, limb) => holding(p, limb, holds[limb]!, hips, 0), drawing), hips, speed: { x: 0, y: 0 }, holds, whirled: 0 };
}

// both arms up, or no higher than just over the edge if that is within reach
function reachingFor(hips: Point, torso: number, high: Record<Side, Arm>): Record<Side, Arm> {
  const neck = neckOf(hips, torso), arm = (side: Side): Arm => {
    const to = { x: GRIP_AT[side], y: ABOVE_EDGE };
    if (Math.hypot(to.x - neck.x, to.y - neck.y) > SKELETON.nearUpperArm.length + SKELETON.nearForearm.length) return high[side];
    const { [`${side}UpperArm` as const]: upper, [`${side}Forearm` as const]: lower } = bend({ ...POSES.idle, torso }, `${side}Arm`, neck, to);
    return [upper, lower];
  };
  return { near: arm('near'), far: arm('far') };
}

// one foot after the other up the wall until both hands are on the edge. null if he is that high already
export function reachUp(start: Start): Ascent {
  const { hips, speed, holds, room, fast } = start, way = new Sequence(start), { nearLeg, farLeg } = holds, floor = -room, rising = fast ? RISING.fast : RISING.still;
  let foot: Side = 'near';
  if (nearLeg && farLeg && !fast) {
    // down, and off the floor with both arms
    const x = Math.max(-0.62, Math.min(-0.42, hips.x));
    way.to(0.12, [x, floor + 0.6], [-30, -26], { near: nearLeg, far: farLeg }, { near: [-66, -30], far: [-46, -6] });
    way.to(0.11, [x - 0.02, floor + 0.9], [-4, 4], { near: [66, -34, 56], far: { ...farLeg, sole: 46 } }, room < 2 ? { near: [40, 120], far: [30, 110] } : { near: [66, 178], far: [50, 168] });
    way.to(0.1, [-0.5, floor + 1.12], [2, 8], { near: { wall: floor + 0.98 }, far: [-14, -40, 10] }, reachingFor({ x: -0.5, y: floor + 1.12 }, 2, { near: [146, 176], far: [134, 170] }));
  } else {
    const pushes = nearLeg ? 'near' : farLeg ? 'far' : null, seconds = Math.max(0.07, Math.min(0.3, (FROM_WALL.lands - hips.x) / Math.max(1, speed.x)));
    foot = pushes ? other(pushes) : 'near';
    const lands = pushes ? floor + 1.04 : hips.y + speed.y * seconds - 6 * seconds * seconds, x = Math.max(FROM_WALL.lands, hips.x);
    // the last step on the floor, and the knee goes up
    if (pushes && seconds > 0.15) way.to(seconds * 0.55, [hips.x + (x - hips.x) * 0.55, floor + 0.8], [-12, -10], legs(foot, [84, -24, 70], { ...holds[`${pushes}Leg`]!, sole: 66 }), arms(foot, [-60, -20], [50, 120]));
    const at = way.last.at;
    way.to(seconds - at, [x, lands], [4, 6], legs(foot, { wall: Math.min(-0.12, lands + 0.04), sole: 164 }, [-26, -58, -20]), reachingFor({ x, y: lands }, 4, arms(foot, [40, 110], [104, 150])));
  }
  const from = way.last.hips.y, rise = Math.max(0.16, REACHED - from), steps = rise > 0.95 ? 3 : rise > 0.5 ? 2 : 1;
  for (let step = 1; step <= steps; step++) {
    const y = from + rise * step / steps, held = way.last.holds[`${foot}Leg`] as { wall: number }, last = step === steps, sole = { ...held, sole: 136 };
    const x = FROM_WALL.climbs + 0.03 * step / steps;
    if (last) way.to(Math.max(0.11, rise / steps / rising), [x, y], [2, 8], legs(foot, sole, fast ? [44, -48, 24] : { wall: y - 0.42 }), GRIP);
    else {
      way.to(rise / steps / rising, [x, y], [-4, 4], legs(foot, sole, { wall: y + 0.02, sole: 164 }), reachingFor({ x, y }, -4, arms(foot, [150, 168], [70, 120])));
      foot = other(foot);
    }
  }
  return way.done('edge', { x: 0.3, y: fast ? 2.8 : 1.6 });
}

const IDLE = { stance: legOf('near') - legOf('far'), far: legOf('far'), hips: SKIN + SKELETON.nearThigh.length * Math.cos(POSES.idle.nearThigh * RAD) + SKELETON.nearShin.length * Math.cos(POSES.idle.nearShin * RAD) };
function legOf(side: Side): number {
  return vector(`${side}Thigh`, POSES.idle[`${side}Thigh`]).x + vector(`${side}Shin`, POSES.idle[`${side}Shin`]).x;
}
const RUNNING_ON = 4.4;

// off the foot that is up there already: straight on at a run, or to a stand
function onwards(way: Sequence, foot: Side, at: number, on: boolean, turns = 0, extra: Pick<Ascent, 'whirl'> = {}): Ascent {
  const round = turns !== 0 && { round: true as const }, back = (angle: number): number => angle + turns, leg = ([a, b, c]: Leg): Leg => [a + turns, b + turns, c + turns], arm = ([a, b]: Arm): Arm => [a + turns, b + turns];
  if (on) {
    way.to(0.11, [at + 0.08, 0.76], [back(-20), back(-18)], legs(foot, { top: at, sole: back(80) }, leg([58, -72, 30])), arms(foot, arm([40, 110]), arm([-50, -16])));
    way.to(0.13, [at + 0.6, 0.86], [back(-14), back(-20)], legs(foot, leg([-26, -52, -20]), leg([40, 16, 66])), arms(foot, arm([-70, -30]), arm([44, 108])));
    return way.done('running', { x: RUNNING_ON, y: 0 }, { ...round, ...extra });
  }
  // the other one goes down ahead of it
  const stance = foot === 'far' ? POSES.idle : { ...swapSides(POSES.idle), ...armsOf(POSES.idle) }, stands = legs(foot, { top: at, sole: back(88) }, { top: at + IDLE.stance, sole: back(88) }), hips = at - IDLE.far;
  const { nearUpperArm, nearForearm, farUpperArm, farForearm, torso, head } = stance, hang = { near: arm([nearUpperArm, nearForearm]), far: arm([farUpperArm, farForearm]) };
  // over the edge with the last one, knee first
  if (heelOf(way.last, other(foot)).x < 0.05) way.to(0.13, [Math.min(hips, way.last.hips.x + 0.12), 0.54], [back(-40), back(-22)], legs(foot, { top: at, sole: back(88) }, leg([44, -92, -10])), { near: arm([10, 40]), far: arm([-10, 30]) });
  way.to(0.18, [hips + 0.02, 0.62], [back(-26), back(-16)], stands, { near: arm([10, 50]), far: arm([-24, 20]) });
  way.to(0.2, [hips, IDLE.hips - 0.01], [back(torso), back(head)], stands, hang);
  way.to(0.12, [hips, IDLE.hips], [back(torso), back(head)], stands, hang);
  return way.done('standing', { x: 0, y: 0 }, { ...round, ...extra });
}

const heelOf = ({ hips, drawing }: Moment, side: Side): Point => {
  const thigh = vector('nearThigh', drawing[`${side}Thigh`]), shin = vector('nearShin', drawing[`${side}Shin`]);
  return { x: hips.x + thigh.x + shin.x, y: hips.y + thigh.y + shin.y };
};

const armsOf = ({ nearUpperArm, nearForearm, farUpperArm, farForearm }: Pose): Partial<Pose> => ({ nearUpperArm, nearForearm, farUpperArm, farForearm });

export interface Top {
  name: string; weight: number; build: (start: Start) => Ascent;
  // at a run, or from hanging there
  fast?: true; still?: true;
  // how high the wall has to be, how much room it takes above it, and how far in he ends up at a run
  least?: number; over?: number; lands?: number;
  // only from hanging by his hands
  hangs?: true;
  // enemies do these too, and only these
  plain?: true;
  // only with nobody up there
  showy?: true;
}

const pace = ({ last }: Sequence, x: number, y: number, speed: number, least = 0.08): number => Math.max(least, Math.hypot(x - last.hips.x, y - last.hips.y) / speed);

const onWallAt = ({ holds }: Moment, foot: Side): { wall: number } | null => {
  const hold = holds[`${foot}Leg`];
  return hold && 'wall' in hold ? hold : null;
};
// the foot he pushes off with, until it is straight
const pushing = (moment: Moment, foot: Side): LegAt => {
  const wall = onWallAt(moment, foot);
  return wall ? { ...wall, sole: 124 } : [10, -20, 50];
};

// one push off the wall, and the other foot is on top already
function overTheTop(way: Sequence, { fast, on }: Start): Ascent {
  const foot = onWall(way.last), speed = fast ? 3.8 : 2.6;
  if (way.last.hips.y < -0.45) way.to(pace(way, -0.36, -0.36, speed), [-0.36, -0.36], [-16, -4], legs(foot, pushing(way.last, foot), [98, -20, 80]), GRIP);
  way.to(pace(way, -0.2, 0.08, speed), [-0.2, 0.08], [-42, -20], legs(foot, [-8, -34, 0], [126, 10, 96]), GRIP);
  way.to(pace(way, 0.02, 0.42, speed, 0.1), [0.02, 0.42], [-44, -24], legs(foot, [-20, -64, -10], { top: 0.3 }), GRIP);
  return onwards(way, other(foot), 0.3, on);
}

// both knees through between his hands
function tuckOver(start: Start): Ascent {
  const way = new Sequence(start), foot = onWall(way.last), speed = start.fast ? 4 : 2.8;
  if (way.last.hips.y < -0.3) way.to(pace(way, -0.36, -0.2, speed), [-0.36, -0.2], [-32, -14], legs(foot, pushing(way.last, foot), [28, -62, 0]), GRIP);
  way.to(pace(way, -0.08, 0.46, speed), [-0.08, 0.46], [-76, -48], { near: [48, -76, -10], far: [36, -90, -20] }, GRIP);
  way.to(0.1, [0.26, 0.66], [-50, -30], { near: [108, -16, 66], far: [94, -34, 50] }, { near: [-26, -8], far: [-34, -14] });
  way.to(0.1, [0.56, 0.64], [-24, -14], legs(foot, [86, -20, 70], { top: 0.72 }), { near: [-60, -30], far: [30, 90] });
  return onwards(way, other(foot), 0.72, start.on);
}

// off his hands and over
function handspring(start: Start): Ascent {
  const way = new Sequence(start), foot = onWall(way.last), speed = start.fast ? 4.2 : 3.2;
  if (way.last.hips.y < -0.3) way.to(pace(way, -0.36, -0.16, speed), [-0.36, -0.16], [-40, -26], legs(foot, pushing(way.last, foot), [24, -66, -6]), GRIP);
  way.to(pace(way, -0.12, 0.6, speed), [-0.12, 0.6], [-108, -94], legs(foot, [-30, -84, -30], [-62, -120, -60]), GRIP);
  way.to(0.13, [0.1, 1.14], [-176, -164], legs(foot, [-158, -170, -96], [-196, -210, -130]), GRIP);
  way.to(0.12, [0.46, 1.08], [-234, -224], legs(foot, [-238, -262, -184], [-266, -292, -212]), { near: [-46, -40], far: [-58, -50] });
  way.to(0.13, [0.72, 0.74], [-306, -300], legs(foot, [-276, -340, -260], { top: 0.88, sole: -270 }), { near: [-190, -176], far: [-210, -196] });
  return onwards(way, other(foot), 0.88, start.on, -360);
}

// once round in the air, with a touch of the edge on his way past
function spinOver(start: Start): Ascent {
  const way = new Sequence(start), foot = onWall(way.last), speed = 4;
  if (way.last.hips.y < -0.3) way.to(pace(way, -0.36, -0.12, speed), [-0.36, -0.12], [-6, 0], legs(foot, pushing(way.last, foot), [96, -10, 70]), GRIP);
  const leaves = way.last.at;
  way.to(pace(way, -0.18, 0.5, speed), [-0.18, 0.5], [2, 0], legs(foot, [8, -30, 20], [92, -40, 40]), { near: [60, 150], far: [70, 160] });
  way.to(0.15, [0.16, 0.92], [-2, -4], { near: [74, -50, 20], far: [58, -66, 10] }, { near: [40, 150], far: [50, 160] });
  way.to(0.17, [0.52, 0.7], [-10, -10], legs(foot, [70, -30, 50], { top: 0.6 }), { near: [84, 100], far: [-80, -60] });
  return onwards(way, other(foot), 0.6, start.on, 0, { whirl: [leaves, way.last.at + 0.04] });
}

// one hand comes off and he swings out from the wall, feet all over it, until he gets it back up there
function nearlyFalls(start: Start): Ascent {
  const way = new Sequence(start), foot = onWall(way.last), next = other(foot);
  way.to(0.13, [-0.52, -0.97], [-20, -2], legs(foot, [-26, -52, -10], [0, -50, 0]), { near: [40, 130], far: GRIP.far });
  way.to(0.17, [-0.5, -0.98], [-12, 10], legs(foot, [10, -46, 10], [48, -30, 50]), { near: [-70, -30], far: GRIP.far });
  way.to(0.13, [-0.42, -0.98], [-6, 10], legs(foot, { wall: -1.34 }, [40, -50, 20]), { near: [-96, -60], far: GRIP.far });
  way.to(0.09, [-0.42, -0.97], [-4, 8], legs(foot, [20, -40, 30], { wall: -1.2 }), { near: [-50, -10], far: GRIP.far });
  way.to(0.12, [-0.44, -0.95], [-2, 8], legs(foot, { wall: -1.1 }, { wall: -1.2, sole: 140 }), { near: [120, 160], far: GRIP.far });
  way.to(0.13, [-0.43, -0.9], [0, 6], legs(foot, { wall: -1.1, sole: 150 }, [50, -30, 60]), GRIP);
  way.to(0.14, [-0.44, -0.9], [2, 6], legs(foot, { wall: -1.1, sole: 148 }, { wall: -0.9 }), GRIP);
  way.to(0.13, [-0.42, -0.7], [-2, 4], legs(next, { wall: -0.9, sole: 140 }, [30, -20, 50]), GRIP);
  return overTheTop(way, { ...start, fast: false });
}

// elbows first, then a knee, and whatever else he can get up there
function scramble(start: Start): Ascent {
  const way = new Sequence(start), foot = onWall(way.last);
  if (way.last.hips.y < -0.6) way.to(pace(way, -0.4, -0.52, 2.6), [-0.4, -0.52], [-8, 4], legs(foot, pushing(way.last, foot), { wall: -0.6 }), GRIP);
  way.to(0.16, [-0.37, -0.18], [-26, 2], legs(foot, [-6, -40, 0], { wall: -0.6, sole: 126 }), { near: { elbow: 0.04 }, far: { elbow: 0.1 } });
  way.to(0.12, [-0.35, -0.16], [-30, -4], legs(foot, { wall: -0.5 }, [-14, -50, 0]), { near: { elbow: 0.04 }, far: { elbow: 0.1 } });
  way.to(0.13, [-0.29, 0.04], [-44, -10], legs(foot, { wall: -0.5, sole: 126 }, [66, -76, 10]), { near: { top: 0.3 }, far: { top: 0.36 } });
  // a knee on the edge
  way.to(0.15, [-0.14, 0.28], [-58, -24], legs(foot, [-24, -60, -10], [54, -88, -20]), { near: { top: 0.3 }, far: { top: 0.36 } });
  way.to(0.13, [-0.06, 0.38], [-56, -22], legs(foot, [70, -98, -10], [34, -90, -30]), { near: { top: 0.3 }, far: { top: 0.36 } });
  way.to(0.12, [0.02, 0.4], [-52, -20], legs(foot, { top: 0.4 }, [22, -90, -30]), { near: { top: 0.3 }, far: [30, 50] });
  return onwards(way, foot, 0.4, start.on);
}

// one heel over the edge first, and he rolls up after it
function hookHeel(start: Start): Ascent {
  const way = new Sequence(start), foot = onWall(way.last);
  const low = Math.max(-0.8, way.last.hips.y - 0.1);
  if (foot === 'near') way.to(0.14, [-0.44, low], [2, 6], { near: [30, -30, 50], far: { wall: low - 0.2 } }, GRIP);
  way.to(0.18, [-0.42, -0.42], [2, 8], { near: [128, -70, 0], far: pushing(way.last, 'far') }, GRIP);
  way.to(0.15, [-0.42, -0.32], [10, 12], { near: { top: 0.12, sole: 150 }, far: [6, -10, 40] }, GRIP);
  way.to(0.2, [-0.3, -0.08], [-10, 2], { near: { top: 0.12, sole: 130 }, far: [-20, -30, 10] }, GRIP);
  way.to(0.18, [-0.1, 0.24], [-44, -20], { near: { top: 0.12, sole: 96 }, far: [-34, -60, 0] }, GRIP);
  way.to(0.14, [0.04, 0.5], [-46, -24], { near: { top: 0.12 }, far: [-10, -80, -20] }, { near: [10, 40], far: [0, 30] });
  return onwards(way, 'near', 0.12, start.on);
}

// a swing, and up onto straight arms in one go. his legs come through under him, and he sits down for a moment
function muscleUp(start: Start): Ascent {
  const way = new Sequence(start), foot = onWall(way.last);
  const low = Math.max(-0.86, way.last.hips.y - 0.14), feet = Math.max(low - 0.24, 0.24 - start.room), walls = { near: { wall: feet }, far: { wall: feet - 0.08 } };
  way.to(0.16, [-0.56, low], [-14, 4], legs(foot, [4, -62, 10], [-10, -76, 0]), GRIP);
  way.to(0.2, [-0.54, low + 0.02], [6, 12], walls, GRIP);
  way.to(0.2, [-0.36, -0.2], [-18, -4], { near: { ...walls.near, sole: 116 }, far: { ...walls.far, sole: 116 } }, GRIP);
  way.to(0.13, [-0.2, 0.1], [-22, -6], { near: [-2, -20, 20], far: [-10, -30, 10] }, GRIP);
  way.to(0.17, [-0.18, 0.25], [-14, -10], { near: [138, -50, 40], far: [130, -58, 30] }, GRIP);
  way.to(0.1, [-0.08, 0.23], [-2, -6], { near: [126, 24, 90], far: [118, 12, 80] }, GRIP);
  way.to(0.17, [0, 0.13], [10, -2], { near: [98, 74, 130], far: [90, 62, 120] }, GRIP);
  way.to(0.16, [0.12, 0.14], [-12, -8], { near: [128, 0, 80], far: [104, -28, 70] }, { near: { top: -0.02 }, far: [30, 60] });
  way.to(0.15, [0.3, 0.34], [-40, -22], legs(foot, { top: 0.36 }, [106, -30, 70]), { near: [40, 60], far: [30, 60] });
  return onwards(way, foot, 0.36, start.on);
}

export const TOPS: Top[] = [
  { name: 'step over', weight: 5, build: start => overTheTop(new Sequence(start), start), fast: true, still: true, plain: true },
  { name: 'tuck over', weight: 5, build: tuckOver, fast: true, lands: 1.4 },
  { name: 'spin over', weight: 2, build: spinOver, fast: true, showy: true, over: 2.1, lands: 1.3 },
  { name: 'handspring', weight: 2, build: handspring, fast: true, showy: true, over: 2.2, lands: 1.6 },
  { name: 'nearly falls', weight: 2, build: nearlyFalls, fast: true, still: true, showy: true, least: 2.2, hangs: true },
  { name: 'scramble', weight: 5, build: scramble, still: true, plain: true },
  { name: 'heel hook', weight: 4, build: hookHeel, still: true, hangs: true },
  { name: 'muscle up', weight: 3, build: muscleUp, still: true, hangs: true },
];
