import type { Keepsake } from '../sim/keepsake.ts';
import { GRENADE, type Grenade } from '../sim/grenade.ts';
import { grenadeArt, OLIVE } from './explosion.ts';
import type { Paint } from './brush.ts';
import { Vec2, type Body } from 'planck';
import { BONE_NAMES, HEAD_RADIUS, LIMB_RADIUS, SKELETON, type BoneName } from '../sim/skeleton.ts';
import { Door, type Item, type ItemKind } from '../sim/items.ts';
import { GRAVITY, type Point } from '../sim/ragdoll.ts';
import type { SimEvent } from '../sim/events.ts';
import { piecesOff } from '../sim/scenery.ts';
import { ARROW } from '../sim/signpost.ts';
import { FIRE } from './lettering.ts';
import { cigaretteLength, type Stickman } from '../sim/stickman.ts';
import { treads, type Level, type Platform } from '../sim/level.ts';
import { holesIn } from '../sim/ladders.ts';
import { CASING, type Prop, type Simulation } from '../sim/simulation.ts';
import { debris } from './furniture.ts';

export interface Capsule { from: Point; to: Point; radius: number }

// The figure as pure geometry in metres, shared by the game and the playtest filmstrips.
// how much nearer the viewer than the middle of him each joint is, metres
const DEPTHS: Partial<Record<BoneName, [from: number, to: number]>> = {
  nearUpperArm: [0, 0.17], nearForearm: [0.17, 0.12], farUpperArm: [0, -0.17], farForearm: [-0.17, -0.2],
  nearThigh: [0.02, 0.09], nearShin: [0.09, 0.11], nearFoot: [0.11, 0.13], farThigh: [-0.02, -0.09], farShin: [-0.09, -0.11], farFoot: [-0.11, -0.13],
};
// on a ladder, seen from behind: a hand and a foot on either side, elbows and knees out
const CLIMBING_DEPTHS: typeof DEPTHS = {
  nearUpperArm: [0.03, 0.25], nearForearm: [0.25, 0.17], farUpperArm: [-0.03, -0.25], farForearm: [-0.25, -0.17],
  nearThigh: [0.03, 0.2], nearShin: [0.2, 0.13], nearFoot: [0.13, 0.17], farThigh: [-0.03, -0.2], farShin: [-0.2, -0.13], farFoot: [-0.13, -0.17],
};
// and going down it, on the outside of the rails
const SLIDING_DEPTHS: typeof DEPTHS = {
  nearUpperArm: [0.05, 0.34], nearForearm: [0.34, 0.25], farUpperArm: [-0.05, -0.34], farForearm: [-0.34, -0.25],
  nearThigh: [0.03, 0.36], nearShin: [0.36, 0.25], nearFoot: [0.25, 0.21], farThigh: [-0.03, -0.36], farShin: [-0.36, -0.25], farFoot: [-0.25, -0.21],
};
const HAND_DEPTH = 0.12;
const LEG = /Thigh|Shin|Foot/;
// both hands on the hilt
const handDepth = ({ twist }: Stickman): number => twist === 0 ? HAND_DEPTH : 0;
const depthOf = (figure: Stickman, name: BoneName): [from: number, to: number] | undefined => {
  const depths = figure.ragdoll.lost.includes(name) ? undefined : (figure.rung ? figure.rung.sliding > 0 ? SLIDING_DEPTHS : CLIMBING_DEPTHS : DEPTHS)[name];
  return depths && figure.twist !== 0 && name.endsWith('Forearm') ? [depths[0], 0] : depths;
};
// seen slightly from above, and what is near is bigger
const TILT = 0.2;
const PERSPECTIVE = 0.16;

export interface Seen extends Point { scale: number; depth: number }
export type Eye = (at: Point, depth?: number) => Seen;

// turns every point of him about the line through his hips, and shows it from the side again
export function eyeOn({ ragdoll, yaw, twist, slungBy, rung }: Stickman, turn = yaw + twist): Eye {
  if (slungBy) return eyeOn(slungBy);
  if (turn === 0) return ({ x, y }) => ({ x, y, scale: 1, depth: 0 });
  const { facing } = ragdoll, axis = ragdoll.end('torso', 'end').x, floor = ragdoll.floor().height, cos = Math.cos(turn), sin = Math.sin(turn), tilt = rung ? 0 : TILT;
  return ({ x, y }, depth = 0) => {
    const ahead = facing * (x - axis), nearer = ahead * sin, scale = 1 + PERSPECTIVE * nearer;
    // the feet stay on the floor
    return { x: axis + facing * (ahead * cos - depth * sin) * scale, y: y - nearer * tilt * Math.max(0, Math.min(1, y - floor)), scale, depth: nearer };
  };
}

const BURIED = { arm: /^near(UpperArm|Forearm)$/, leg: /^near(Thigh|Shin|Foot)$/ };
// what he has through somebody is drawn before them, so it goes in on one side and comes out on the other
export const buriedShape = (figure: Stickman): Capsule[] => figure.buried ? figureShape(figure, name => BURIED[figure.buried!].test(name)) : [];
export const unburiedShape = (figure: Stickman): Capsule[] => figureShape(figure, name => !figure.buried || !BURIED[figure.buried].test(name));

export function figureShape(figure: Stickman, shown: (name: BoneName) => boolean = () => true): Capsule[] {
  const { ragdoll } = figure, [waist, hips] = ragdoll.lower(), upper = eyeOn(figure), lower = eyeOn(figure, figure.yaw);
  const capsule = (from: Point, to: Point, radius: number, [a, b] = [0, 0], eye = upper): Capsule => {
    const start = eye(from, a), end = eye(to, b);
    return { from: start, to: end, radius: radius * (start.scale + end.scale) / 2 };
  };
  const swells = figure.headache, { x, y } = ragdoll.end('head', 'end'), head = { x, y: y + HEAD_RADIUS * 0.8 * (swells - 1) };
  return [...BONE_NAMES.filter(name => shown(name) && (name !== 'head' || !ragdoll.headless)).map(name => name === 'head'
    ? capsule(head, head, HEAD_RADIUS * swells)
    : capsule(ragdoll.end(name, 'start'), name === 'torso' ? ragdoll.waist() : ragdoll.end(name, 'end'), LIMB_RADIUS, depthOf(figure, name), LEG.test(name) ? lower : upper)), ...(shown('torso') ? [capsule(waist, hips, LIMB_RADIUS)] : [])];
}

// what comes out of nowhere while he waits. the smoke is an event
const HAT = { brim: 0.22, crown: 0.1, tall: 0.135 };
type Painted = { shape: Capsule; colour: number };
// from the middle of its brim
function hatShape({ x, y }: Point, up: Point): Painted[] {
  const at = (along: number, over: number): Point => ({ x: x + up.y * along + up.x * over, y: y - up.x * along + up.y * over });
  const bar = (half: number, over: number, radius: number, colour: number): Painted => ({ shape: { from: at(-half, over), to: at(half, over), radius }, colour });
  return [bar(HAT.crown - 0.025, HAT.tall - 0.025, 0.06, 0), bar(HAT.crown, 0.06, 0.04, 0), bar(HAT.crown + 0.027, 0.043, 0.016, 0xd00000), bar(HAT.brim, 0, 0.021, 0)];
}

const BALLS = [0xd00000, 0x2060d0, 0x209040];
const YOYO = { beat: 0.7, string: 0.72 };
const COIN = { tall: 0.75, seconds: 0.8 };
function trinketShape(figure: Stickman): Painted[] {
  const { ragdoll, trinket } = figure;
  if (!trinket) return [];
  const { what, time, seconds } = trinket, near = ragdoll.end('nearForearm', 'end'), far = ragdoll.end('farForearm', 'end');
  const dot = (at: Point, radius: number, colour: number): Painted => ({ shape: { from: at, to: at, radius }, colour });
  if (what === 'yoyo') {
    const end = { x: near.x, y: near.y - 0.05 - YOYO.string * Math.abs(Math.sin(Math.PI * time / YOYO.beat)) }, turn = time * 40;
    return [{ shape: { from: near, to: end, radius: 0.004 }, colour: 0x555555 }, dot(end, 0.055, 0xd00000), { shape: { from: end, to: { x: end.x + Math.cos(turn) * 0.035, y: end.y + Math.sin(turn) * 0.035 }, radius: 0.008 }, colour: 0xffffff }];
  }
  if (what === 'balls') return BALLS.map((colour, i) => {
    // from one hand to the other and back
    const lap = (time / 1.05 + i / BALLS.length * 2) % 2, t = lap % 1, [from, to] = lap < 1 ? [near, far] : [far, near];
    return dot({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + 0.06 + 2.6 * t * (1 - t) }, 0.045, colour);
  });
  if (what === 'coin') {
    const t = Math.min(1, time / COIN.seconds), wide = 0.03 * Math.abs(Math.cos(time * 30)), at = { x: near.x + (far.x - near.x) * 0.5 * t, y: near.y + 0.04 + 4 * COIN.tall * t * (1 - t) };
    return [{ shape: { from: { x: at.x, y: at.y - wide }, to: { x: at.x, y: at.y + wide }, radius: 0.012 }, colour: 0xd8a800 }];
  }
  const head = ragdoll.end('head', 'end');
  return [0, 1, 2].flatMap(i => {
    const age = (time / 1.9 + i / 3) % 1, size = 0.035 + 0.05 * age, x = head.x + ragdoll.facing * (0.12 + 0.28 * age) + Math.sin(age * 9) * 0.03, y = head.y + 0.2 + 0.55 * age;
    if (time < i * 0.6 || seconds - time < 0.3) return [];
    const corners = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]): Point => ({ x: x + a! * size, y: y + b! * size }));
    return corners.slice(1).map((to, j): Painted => ({ shape: { from: corners[j]!, to, radius: 0.009 }, colour: 0x777777 }));
  });
}

// about as big as his fist
const HEART_SIZE = 0.6;
// with what it was attached to, in his fist
function heartShape({ ragdoll, heart }: Stickman): Painted[] {
  if (!heart) return [];
  const { x, y } = ragdoll.end('nearForearm', 'end'), { facing } = ragdoll, at = (across: number, up: number): Point => ({ x: x + facing * (0.09 + across * HEART_SIZE * heart), y: y + 0.02 + up * HEART_SIZE * heart });
  const part = (from: Point, to: Point, radius: number, colour = 0xd00000): Painted => ({ shape: { from, to, radius: radius * HEART_SIZE * heart }, colour });
  return [part(at(-0.02, 0.05), at(-0.05, 0.13), 0.016, 0x900000), part(at(0.02, 0.05), at(0.05, 0.12), 0.013, 0x900000), part(at(-0.035, 0.03), at(0, -0.05), 0.05), part(at(0.035, 0.03), at(0, -0.05), 0.05)];
}

// from the valve, sagging, to the hand with the other end
function hoseShape({ ragdoll, holding, hosing }: Stickman): Painted[] {
  if (!hosing || !holding) return [];
  const from = holding.handle(), to = ragdoll.end('farForearm', 'end'), at = (t: number): Point => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - 0.3 * t * (1 - t) });
  return Array.from({ length: 6 }, (_, i) => ({ shape: { from: at(i / 6), to: at((i + 1) / 6), radius: 0.018 }, colour: 0x222222 }));
}

export function belongings(figure: Stickman): Painted[] {
  const { ragdoll, hat, cigarette } = figure, eye = eyeOn(figure), painted = [...trinketShape(figure), ...heartShape(figure), ...hoseShape(figure)];
  if (cigarette && !ragdoll.headless) {
    const { at, ahead } = figure.mouth(), long = cigaretteLength(cigarette.burnt), to = (along: number): Point => ({ x: at.x + ahead.x * along, y: at.y + ahead.y * along });
    painted.push({ shape: { from: at, to: to(long), radius: 0.017 }, colour: 0 }, { shape: { from: to(0.03), to: to(long), radius: 0.01 }, colour: 0xffffff });
    if (cigarette.lit) painted.push({ shape: { from: to(long), to: to(long), radius: 0.02 }, colour: 0xff5a00 });
  }
  // on his belt, for everybody to see
  const hips = ragdoll.end('torso', 'end'), up = ragdoll.end('torso', 'start'), lean = Math.atan2(up.x - hips.x, up.y - hips.y);
  for (let i = 0; i < figure.grenades; i++) {
    const along = (i - (figure.grenades - 1) / 2) * 0.115, at = { x: hips.x + Math.cos(lean) * along + Math.sin(lean) * 0.07, y: hips.y - Math.sin(lean) * along + Math.cos(lean) * 0.07 };
    painted.push({ shape: { from: at, to: at, radius: GRENADE.radius + 0.012 }, colour: 0 }, { shape: { from: at, to: at, radius: GRENADE.radius }, colour: OLIVE }, { shape: { from: { x: at.x, y: at.y + 0.06 }, to: { x: at.x, y: at.y + 0.08 }, radius: 0.017 }, colour: 0x8d989f });
  }
  if (hat) {
    const neck = ragdoll.end('head', 'start'), head = ragdoll.end('head', 'end'), long = Math.hypot(head.x - neck.x, head.y - neck.y), hand = ragdoll.end('nearForearm', 'end');
    const top = hat === 'head' ? { x: (head.x - neck.x) / long, y: (head.y - neck.y) / long } : { x: 0, y: 1 };
    painted.push(...hatShape(hat === 'head' ? { x: head.x + top.x * HEAD_RADIUS * 0.6, y: head.y + top.y * HEAD_RADIUS * 0.6 } : { x: hand.x, y: hand.y - HAT.tall }, top));
  }
  return painted.map(({ shape: { from, to, radius }, colour }) => ({ shape: { from: eye(from), to: eye(to), radius }, colour }));
}

// what he has lost, where it lies
export function keepsakeShape({ kind, body, burnt }: Keepsake): Painted[] {
  const { x, y } = body.getPosition(), up = body.getWorldVector(new Vec2(0, 1)), at = (along: number): Point => ({ x: x + up.y * along, y: y - up.x * along });
  if (kind === 'hat') return hatShape({ x: x - up.x * HAT.tall / 2, y: y - up.y * HAT.tall / 2 }, { x: up.x, y: up.y });
  const half = cigaretteLength(burnt) / 2;
  return [{ shape: { from: at(-half), to: at(half), radius: 0.017 }, colour: 0 }, { shape: { from: at(-half + 0.03), to: at(half), radius: 0.01 }, colour: 0xffffff }, { shape: { from: at(half), to: at(half), radius: 0.02 }, colour: 0xff5a00 }];
}

// what a blade or a foot leaves in the air behind it on its way round, oldest first
const SWOOSH = { slices: 10, turn: 1.9, fading: 0.08 };
// strength is how clearly it shows
type Edge = [inner: Point, outer: Point, depth: number, strength: number];
const bladeOf = (item: Item): Edge => {
  const { x, y } = item.position(), along = item.direction(), at = (reach: number): Point => ({ x: x + along.x * reach, y: y + along.y * reach });
  return [at(-0.1), at(0.5), HAND_DEPTH, 1];
};
// the leg that is further out, unless it is bent
const kickOf = ({ ragdoll }: Stickman): Edge => {
  const hips = ragdoll.end('torso', 'end').x, out = (foot: BoneName): number => Math.abs(ragdoll.end(foot, 'end').x - hips);
  const side = out('nearFoot') > out('farFoot') ? 'near' : 'far', strength = Math.max(0, Math.min(1, (out(`${side}Foot`) - 0.35) / 0.25));
  return [ragdoll.end(`${side}Shin`, 'start'), ragdoll.end(`${side}Foot`, 'end'), DEPTHS[`${side}Shin`]![0], strength];
};
const ribbon = (edges: (readonly [Point, Point])[], strength: number): { outline: Point[]; opacity: number }[] =>
  edges.slice(1).map(([inner, outer], i) => ({ outline: [edges[i]![0], edges[i]![1], outer, inner], opacity: strength * ((i + 1) / (edges.length - 1)) ** 2 }));

export function swooshes(figure: Stickman): { outline: Point[]; opacity: number }[] {
  const { attack, holding, yaw } = figure, move = attack?.strikes[0]!.move;
  if (figure.swept.length > 1) {
    const seen = figure.swept.map(({ from, to, turn }): [Point, Point] => [eyeOn(figure, turn)(from), eyeOn(figure, turn)(to)]);
    const now = attack?.phase === 'strike' && holding ? bladeOf(holding) : null;
    return ribbon(now ? [...seen, [eyeOn(figure)(now[0]), eyeOn(figure)(now[1])]] : seen, 0.32);
  }
  if (attack?.phase !== 'strike' || attack.duel || !move) return [];
  const edge = move.whirls && holding ? bladeOf(holding) : move.spins && attack.strikes[0]!.kind.endsWith('Kick') ? kickOf(figure) : null;
  if (!edge) return [];
  const [inner, outer, depth, clear] = edge, late = move.spins ? (attack.time + move.seconds.windUp - move.spins[1]) / SWOOSH.fading : 0, strength = 0.32 * clear * Math.max(0, 1 - Math.max(0, late));
  const edges = Array.from({ length: SWOOSH.slices + 1 }, (_, i) => Math.max(0, yaw - SWOOSH.turn * (1 - i / SWOOSH.slices))).map(turn => {
    const eye = eyeOn(figure, turn);
    return [eye(inner, depth), eye(outer, depth)] as const;
  });
  return ribbon(edges, strength);
}

export interface Skeleton {
  bones: { name: BoneName; line: Line }[];
  // where the muscles are trying to put them, hung from the hips he has
  wanted: Line[];
  // degrees from the bone it hangs from, or from upright for the torso
  joints: { name: BoneName; at: Point; degrees: number; strained: boolean }[];
}
// joints give a little before it is worth a warning
const STRAIN_DEGREES = 5;

// what goes on under the skin, for debugging
export function skeletonShape(figure: Stickman): Skeleton {
  const { ragdoll, target } = figure, pose = ragdoll.pose(), eyes = { upper: eyeOn(figure), lower: eyeOn(figure, figure.yaw) };
  const eyeFor = (name: BoneName): Eye => LEG.test(name) ? eyes.lower : eyes.upper;
  const seen = (name: BoneName, [from, to]: Line): Line => [eyeFor(name)(from, depthOf(figure, name)?.[0]), eyeFor(name)(to, depthOf(figure, name)?.[1])];
  const line = (name: BoneName): Line => seen(name, [ragdoll.end(name, 'start'), name === 'torso' ? ragdoll.waist() : ragdoll.end(name, 'end')]);
  const along = (name: BoneName): Point => {
    const angle = ragdoll.facing * target[name] * Math.PI / 180, length = SKELETON[name].length * (name === 'head' ? -1 : 1);
    return { x: Math.sin(angle) * length, y: -Math.cos(angle) * length };
  };
  const hips = ragdoll.end('torso', 'end'), torso = along('torso'), wanted: Partial<Record<BoneName, Line>> = { torso: [{ x: hips.x - torso.x, y: hips.y - torso.y }, hips] };
  const own = BONE_NAMES.filter(name => !ragdoll.lost.includes(name));
  for (const name of own) {
    const { parent, attach } = SKELETON[name];
    if (!parent) continue;
    const from = wanted[parent]![attach === 'start' ? 0 : 1], { x, y } = along(name);
    wanted[name] = [from, { x: from.x + x, y: from.y + y }];
  }
  return {
    bones: [...BONE_NAMES.map(name => ({ name, line: line(name) })), { name: 'torso' as const, line: seen('torso', ragdoll.lower()) }],
    wanted: own.flatMap(name => wanted[name] ? [seen(name, wanted[name])] : []),
    joints: own.map(name => {
      const { parent, limits: [least, most] } = SKELETON[name], turned = pose[name] - (parent ? pose[parent] : 0), degrees = turned - 360 * Math.round(turned / 360);
      return { name, at: eyeFor(name)(ragdoll.end(name, name === 'torso' ? 'end' : 'start'), depthOf(figure, name)?.[0]), degrees, strained: parent !== null && (degrees < least - STRAIN_DEGREES || degrees > most + STRAIN_DEGREES) };
    }),
  };
}

// near side warm, far side cold
export const boneColour = (name: BoneName): number => name.startsWith('near') ? 0xe06000 : name.startsWith('far') ? 0x0070d0 : 0x008040;
export const WANTED_COLOUR = 0xb050d0;
export const STRAINED_COLOUR = 0xff0000;
// lets the skeleton show through
export const faded = (colour: number): number => [16, 8, 0].reduce((sum, shift) => sum + (Math.round(((colour >> shift) & 0xff) * 0.25 + 0xff * 0.75) << shift), 0);
// labels sit beside the joint, clear of the one it shares its place with
export const LABEL_OFFSET: Record<BoneName, Point> = {
  torso: { x: -0.2, y: 0.02 }, head: { x: -0.04, y: 0.1 }, nearThigh: { x: 0.1, y: 0.07 }, farThigh: { x: 0.1, y: -0.05 }, nearShin: { x: 0.1, y: 0.02 }, farShin: { x: -0.12, y: 0.02 },
  nearFoot: { x: 0.02, y: 0.1 }, farFoot: { x: -0.14, y: 0.06 }, nearUpperArm: { x: 0.12, y: -0.03 }, farUpperArm: { x: -0.14, y: -0.03 }, nearForearm: { x: 0.1, y: -0.05 }, farForearm: { x: -0.12, y: -0.05 },
};

// outlines pointing right, origin at the middle of the item
const ITEM_OUTLINES: Record<ItemKind, [x: number, y: number][][]> = {
  // the knob, the taped handle, and the rest
  bat: [
    [[-0.43, -0.026], [-0.405, -0.026], [-0.405, 0.026], [-0.43, 0.026]],
    [[-0.405, -0.015], [-0.18, -0.017], [-0.18, 0.017], [-0.405, 0.015]],
    [[-0.18, -0.017], [0.02, -0.026], [0.18, -0.037], [0.4, -0.037], [0.43, -0.022], [0.43, 0.022], [0.4, 0.037], [0.18, 0.037], [0.02, 0.026], [-0.18, 0.017]],
  ],
  // hose, valve, lever, bottle and label
  extinguisher: [
    [[-0.27, 0.05], [-0.17, 0.17], [0.1, 0.155], [0.1, 0.13], [-0.16, 0.145], [-0.25, 0.04]],
    [[-0.32, -0.055], [-0.2, -0.055], [-0.2, 0.055], [-0.32, 0.055]],
    [[-0.345, -0.05], [-0.33, -0.05], [-0.345, 0.1], [-0.36, 0.1]],
    [[-0.21, -0.08], [-0.17, -0.13], [0.32, -0.13], [0.33, -0.11], [0.33, 0.11], [0.32, 0.13], [-0.17, 0.13], [-0.21, 0.08]],
    [[-0.04, -0.075], [0.13, -0.075], [0.13, 0.075], [-0.04, 0.075]],
  ],
  sword: [
    [[-0.5, -0.018], [-0.34, -0.018], [-0.34, 0.018], [-0.5, 0.018]],
    [[-0.35, -0.07], [-0.32, -0.07], [-0.32, 0.07], [-0.35, 0.07]],
    [[-0.32, -0.02], [0.42, -0.016], [0.5, 0.012], [-0.32, 0.02]],
  ],
  gun: [
    [[-0.16, 0.01], [0.16, 0.01], [0.16, 0.08], [-0.16, 0.08]],
    [[-0.15, 0.02], [-0.17, -0.08], [-0.09, -0.08], [-0.05, 0.02]],
    [[-0.05, 0.02], [-0.05, -0.025], [0.01, -0.025], [0.01, 0.02], [0, 0.02], [0, -0.015], [-0.04, -0.015], [-0.04, 0.02]],
  ],
  // stock, grip, receiver, barrel over the tube and the pump on it
  shotgun: [
    [[-0.43, -0.075], [-0.43, 0.015], [-0.2, 0.035], [-0.14, 0.035], [-0.15, -0.03], [-0.2, -0.03]],
    [[-0.17, 0.045], [0.02, 0.045], [0.02, -0.03], [-0.17, -0.03]],
    [[0.02, 0.04], [0.43, 0.04], [0.43, 0.012], [0.02, 0.012]],
    [[0.02, 0.006], [0.36, 0.006], [0.36, -0.018], [0.02, -0.018]],
    [[0.07, 0.01], [0.24, 0.01], [0.24, -0.04], [0.07, -0.04]],
  ],
  // stock, receiver, short straight magazine, grip, handguard, barrel and front sight
  rifle: [
    [[-0.45, -0.06], [-0.45, 0.03], [-0.2, 0.045], [-0.2, 0.005]],
    [[-0.21, 0.055], [0.05, 0.055], [0.05, -0.01], [-0.21, -0.01]],
    [[-0.035, -0.01], [0.035, -0.01], [0.035, -0.075], [-0.035, -0.075]],
    [[-0.17, -0.01], [-0.11, -0.01], [-0.145, -0.1], [-0.195, -0.09]],
    [[0.05, 0.05], [0.25, 0.045], [0.25, 0.005], [0.05, 0]],
    [[0.25, 0.038], [0.45, 0.038], [0.45, 0.022], [0.25, 0.022]],
    [[0.39, 0.038], [0.41, 0.038], [0.41, 0.075], [0.39, 0.075]],
  ],
  // stock, receiver, a long magazine like a banana, grip, handguard, barrel and front sight
  assault: [
    [[-0.45, -0.06], [-0.45, 0.03], [-0.2, 0.045], [-0.2, 0.005]],
    [[-0.21, 0.055], [0.05, 0.055], [0.05, -0.01], [-0.21, -0.01]],
    [[-0.04, -0.01], [0.03, -0.01], [0.045, -0.08], [-0.025, -0.09]],
    [[-0.026, -0.085], [0.044, -0.075], [0.082, -0.145], [0.016, -0.17]],
    [[0.014, -0.165], [0.08, -0.14], [0.14, -0.2], [0.082, -0.24]],
    [[-0.17, -0.01], [-0.11, -0.01], [-0.145, -0.1], [-0.195, -0.09]],
    [[0.05, 0.05], [0.25, 0.045], [0.25, 0.005], [0.05, 0]],
    [[0.25, 0.038], [0.45, 0.038], [0.45, 0.022], [0.25, 0.022]],
    [[0.39, 0.038], [0.41, 0.038], [0.41, 0.075], [0.39, 0.075]],
  ],
  // stock with a cheek rest, grip, receiver, long barrel, muzzle brake, scope on its mounts, magazine, and a small laser close under the barrel
  sniper: [
    [[-0.569, -0.085], [-0.569, 0.04], [-0.46, 0.056], [-0.296, 0.056], [-0.197, 0.04], [-0.197, 0], [-0.285, -0.011]],
    [[-0.153, 0], [-0.088, 0], [-0.11, -0.113], [-0.17, -0.107]],
    [[-0.208, 0.056], [0.285, 0.051], [0.285, 0.006], [-0.208, -0.006]],
    [[0.285, 0.043], [0.526, 0.043], [0.526, 0.025], [0.285, 0.025]],
    [[0.504, 0.054], [0.569, 0.054], [0.569, 0.014], [0.504, 0.014]],
    [[-0.131, 0.096], [-0.077, 0.088], [0.077, 0.088], [0.131, 0.079], [0.219, 0.079], [0.219, 0.145], [0.131, 0.145], [0.077, 0.131], [-0.077, 0.131], [-0.131, 0.14]],
    [[-0.044, 0.051], [-0.011, 0.051], [-0.011, 0.09], [-0.044, 0.09]],
    [[0.044, 0.051], [0.077, 0.051], [0.077, 0.09], [0.044, 0.09]],
    [[0, 0], [0.088, 0], [0.088, -0.062], [0, -0.062]],
    [[0.33, 0.026], [0.4, 0.026], [0.4, 0], [0.33, 0]],
    [[0.39, 0.019], [0.402, 0.019], [0.402, 0.004], [0.39, 0.004]],
  ],
};

// which parts are round, how long the whole thing is and how thick
const ROUND_ITEMS: Partial<Record<ItemKind, { parts: number[]; length: number; thick: number }>> = { bat: { parts: [0, 1, 2], length: 0.86, thick: 0.074 }, extinguisher: { parts: [1, 3], length: 0.54, thick: 0.26 } };

export function itemShape(item: Item, eye?: Eye, depth = HAND_DEPTH): Point[][] {
  const { x, y } = item.position(), outlines = ITEM_OUTLINES[item.kind], round = ROUND_ITEMS[item.kind];
  const c = Math.cos(item.body.getAngle()), s = Math.sin(item.body.getAngle());
  const at = (px: number, py: number): Point => ({ x: x + c * px * item.facing - s * py, y: y + s * px * item.facing + c * py });
  if (!eye) return outlines.map(outline => outline.map(([px, py]) => at(px, py)));
  if (!round) return outlines.map(outline => outline.map(([px, py]) => eye(at(px, py), depth)));
  // something round gets shorter as it turns towards us, but never thinner, and from the end it is as long as it is thick
  const middle = eye(at(0, 0), depth), tip = eye(at(round.length / 2, 0), depth), butt = eye(at(-round.length / 2, 0), depth);
  const dx = tip.x - butt.x, dy = tip.y - butt.y, seen = Math.hypot(dx, dy), short = Math.min(1, seen / round.length);
  const along = seen > 0 ? { x: dx / seen, y: dy / seen } : { x: 0, y: 1 }, reach = Math.max(seen / round.length, short + round.thick / round.length * Math.sqrt(1 - short * short));
  return outlines.map((outline, part) => outline.map(([px, py]) => {
    const flat = eye(at(0, py), depth), wide = py * middle.scale * item.facing;
    const off = round.parts.includes(part) ? { x: -along.y * wide, y: along.x * wide } : { x: flat.x - middle.x, y: flat.y - middle.y };
    return { x: middle.x + along.x * px * reach + off.x, y: middle.y + along.y * px * reach + off.y };
  }));
}

const ITEM_COLOURS: Partial<Record<ItemKind, number[]>> = { bat: [0xc99a5b, 0x333333, 0xd9ac6c], extinguisher: [0x222222, 0x333333, 0x222222, 0xd02020, 0xffffff], sniper: [...Array<number>(10).fill(0x000000), 0xe02020] };
// black is what is black about it, which is something else in the dark
export const itemColour = ({ kind }: Pick<Item, 'kind'>, part: number, black = 0x000000): number => {
  const colour = ITEM_COLOURS[kind]?.[part] ?? 0x000000;
  return black !== 0x000000 && [0x000000, 0x222222, 0x333333].includes(colour) ? black : colour;
};

export const grenadeShape = (grenade: Grenade): Paint[] => grenadeArt(grenade, grenade.by ? eyeOn(grenade.by)(grenade.body.getPosition(), HAND_DEPTH) : undefined);

// everything lying about, and what they hold as they turn. toward the viewer it is in front of whoever holds it
export function itemShapes(sim: Simulation): { item: Item; parts: Point[][]; inFront: boolean }[] {
  return sim.items.map(item => {
    const holder = sim.figures().find(({ holding }) => holding === item);
    return { item, parts: itemShape(item, holder && eyeOn(holder), holder && (item.arm === 'farForearm' ? -HAND_DEPTH : handDepth(holder))), inFront: holder !== undefined && Math.sin(holder.yaw + holder.twist) * (item.arm === 'farForearm' ? -1 : 1) > 0 };
  });
}

// the panel swings out towards the viewer until it faces him, or goes over in one piece
export function doorShape({ x, y, swing, way, fallen }: Door): Point[] {
  const half = Door.thickness / 2;
  if (fallen) {
    // one that was blasted in turns round on its way, so his side of it shows
    const s = Math.sin(fallen.angle) * way, c = Math.cos(fallen.angle), foot = x + way * (half + fallen.away), back = -way * (half + (fallen.hole === null ? 0 : Math.sin(2 * fallen.angle) * Door.width * 0.6)), front = way * half;
    return [[back, 0], [back, Door.height], [front, Door.height], [front, 0]].map(([across = 0, up = 0]) => ({ x: foot + up * s + across * c, y: y + fallen.up + up * c + Math.abs(s) * half - across * s }));
  }
  // it turns a quarter round towards us, and the free edge is further away until it faces us: seen from above, as he is, its top is higher
  const turn = swing * Math.PI / 2, hinge = x - way * half, free = x + way * (half + Door.width * Math.sin(turn)), away = Door.width * Math.cos(turn);
  return [{ x: hinge, y }, { x: hinge, y: y + Door.height }, { x: free, y: y + Door.height + away * TILT }, { x: free, y }];
}

export interface PropShape { outline: Point[] | null; centre: Point; angle: number; radius: number }

export function propShape(prop: Prop): PropShape {
  const { x, y } = prop.body.getPosition();
  const angle = prop.body.getAngle();
  if (prop.kind === 'ball') return { outline: null, centre: { x, y }, angle, radius: prop.radius };
  const [w, h] = prop.kind === 'crate' ? [prop.size / 2, prop.size / 2] : [prop.width / 2, prop.size / 2];
  return { outline: boxShape(prop.body, w, h), centre: { x, y }, angle, radius: 0 };
}

function boxShape(body: Body, w: number, h: number): Point[] {
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x = 0, y = 0]) => {
    const p = body.getWorldPoint(new Vec2(x, y));
    return { x: p.x, y: p.y };
  });
}

// how a crate was put together, and what somebody put on it
interface CrateDesign {
  // roughly how wide, metres for a big one
  boards: number;
  upright?: true;
  // all the way round, only above and below, or iron corners and no frame
  frame: 'full' | 'rails' | 'corners';
  brace?: 'diagonal' | 'cross' | 'belt';
  mark?: 'label' | 'up' | 'fragile' | 'stripes';
}
export const CRATE_DESIGNS: CrateDesign[] = [
  { boards: 0.17, frame: 'full', brace: 'diagonal', mark: 'label' },
  { boards: 0.34, frame: 'rails' },
  { boards: 0.24, frame: 'full', brace: 'cross' },
  { boards: 0.3, upright: true, frame: 'rails', mark: 'up' },
  { boards: 0.45, frame: 'corners', mark: 'label' },
  { boards: 0.2, upright: true, frame: 'full', brace: 'belt' },
  { boards: 0.28, frame: 'full', mark: 'fragile' },
  { boards: 0.45, upright: true, frame: 'corners' },
  { boards: 0.2, frame: 'rails', brace: 'belt', mark: 'label' },
  { boards: 0.34, upright: true, frame: 'full', brace: 'diagonal' },
  { boards: 0.3, frame: 'corners', mark: 'stripes' },
  { boards: 0.4, frame: 'full', mark: 'up' },
];
// solid is black all over
export interface CrateArt { boards: Line[]; holes: Point[][]; frame: Line[]; solid: Point[][]; paper: Point[] | null; ink: Line[] }
const BARCODE = [0, 0.02, 0.05, 0.06, 0.09, 0.12, 0.13, 0.16];

export function crateArt(prop: Prop): CrateArt | null {
  if (prop.kind !== 'crate') return null;
  const { size, serial, body } = prop, { boards: width, upright, frame, brace, mark } = CRATE_DESIGNS[serial % CRATE_DESIGNS.length]!;
  // everything on a small one is smaller, but not by as much
  const half = size / 2, scale = Math.min(1, 0.35 + size * 0.65), rim = 0.09 * scale, side = frame === 'full' ? half - rim : half, inner = frame === 'corners' ? half : half - rim, mirror = serial % 2 === 0 ? 1 : -1;
  const at = (x: number, y: number): Point => {
    const p = body.getWorldPoint(new Vec2(x, y));
    return { x: p.x, y: p.y };
  };
  const line = (x: number, y: number, toX: number, toY: number): Line => [at(x, y), at(toX, toY)];
  const shape = (...corners: [number, number][]): Point[] => corners.map(([x, y]) => at(x, y));
  const box = (x: number, y: number, w: number, h: number): Point[] => shape([x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]);

  const span = upright ? side : inner, count = Math.max(2, Math.round(2 * span / (width * scale)));
  const boards = Array.from({ length: count - 1 }, (_, i) => -span + (i + 1) * 2 * span / count).map(off => upright ? line(off, -inner, off, inner) : line(-side, off, side, off));
  const slanted = (way: number): Line[] => [line(-way * side, -inner + rim, way * (side - rim), inner), line(-way * (side - rim), -inner, way * side, inner - rim)];
  if (brace === 'diagonal' || brace === 'cross') boards.push(...slanted(mirror));
  if (brace === 'cross') boards.push(...slanted(-mirror));
  const edges: Line[] = [], solid: Point[][] = [];
  if (frame !== 'corners') edges.push(line(-side, inner, side, inner), line(-side, -inner, side, -inner));
  if (frame === 'full') edges.push(line(-side, -half, -side, half), line(side, -half, side, half));
  if (brace === 'belt') edges.push(line(-side, rim / 2, side, rim / 2), line(-side, -rim / 2, side, -rim / 2));
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    if (frame === 'corners') solid.push(shape([x * half, y * half], [x * (half - 1.8 * rim), y * half], [x * half, y * (half - 1.8 * rim)]));
    else for (const off of [0.3, 0.7]) solid.push(box(x * (half - off * rim), y * (half - rim / 2), 0.012, 0.012));
  }

  // boards kicked in, with splintered ends
  const holes = Array.from({ length: piecesOff(1 - prop.strength / prop.full, 2) }, (_, i) => {
    const middle = (i === 0 ? mirror : -mirror) * size * 0.2, wide = size * (0.62 - i * 0.12), half = Math.min(width * scale, size * 0.3) / 2, shift = (i === 0 ? -1 : 1) * size * 0.06;
    const edge = [[-wide / 2, -half], [wide / 2 - 0.05 * size, -half], [wide / 2 + 0.04 * size, -half * 0.2], [wide / 2 - 0.08 * size, half * 0.3], [wide / 2, half], [-wide / 2 + 0.06 * size, half], [-wide / 2 - 0.05 * size, half * 0.4], [-wide / 2 + 0.05 * size, -half * 0.3]] as const;
    return edge.map(([along, across]) => upright ? at(middle + across, shift + along) : at(shift + along, middle + across));
  });
  let paper: Point[] | null = null;
  const ink: Line[] = [];
  if (mark === 'label') {
    const w = 0.4 * scale, h = 0.28 * scale, left = mirror > 0 ? -side + 0.06 * scale : side - 0.06 * scale - w, top = inner - 0.09 * scale;
    const on = (x: number, y: number, toX: number, toY: number): Line => line(left + x * scale, top - y * scale, left + toX * scale, top - toY * scale);
    paper = shape([left, top], [left + w, top], [left + w, top - h], [left, top - h]);
    ink.push(...[0.05, 0.09, 0.13].map((y, i) => on(0.03, y, 0.13 + (serial + i * 3) % 4 * 0.02, y)), ...BARCODE.map((x, i) => on(0.03 + x, 0.18, 0.03 + x, i % 3 === 0 ? 0.255 : 0.24)));
    for (const x of [0.27, 0.34]) ink.push(on(x, 0.2, x, 0.06), on(x, 0.06, x - 0.022, 0.095), on(x, 0.06, x + 0.022, 0.095));
    ink.push(on(0.25, 0.225, 0.36, 0.225));
  } else if (mark === 'up') {
    // painted on, as big as there is room for
    for (const x of [-0.17 * size, 0.17 * size]) solid.push(shape([x - 0.03 * size, -0.16 * size], [x + 0.03 * size, -0.16 * size], [x + 0.03 * size, 0.06 * size], [x + 0.09 * size, 0.06 * size], [x, 0.2 * size], [x - 0.09 * size, 0.06 * size], [x - 0.03 * size, 0.06 * size]));
    solid.push(box(0, -0.22 * size, 0.52 * size, 0.035 * size));
  } else if (mark === 'fragile') {
    // a wine glass
    solid.push(shape([-0.11 * size, 0.22 * size], [0.11 * size, 0.22 * size], [0.09 * size, 0.06 * size], [0.02 * size, 0], [0.02 * size, -0.15 * size], [0.09 * size, -0.19 * size], [-0.09 * size, -0.19 * size], [-0.02 * size, -0.15 * size], [-0.02 * size, 0], [-0.09 * size, 0.06 * size]));
  } else if (mark === 'stripes') {
    for (const i of [-2, -1, 0, 1, 2]) solid.push(shape([(i * 0.17 - 0.08) * size, -0.07 * size], [i * 0.17 * size, -0.07 * size], [(i * 0.17 + 0.08) * size, 0.07 * size], [i * 0.17 * size, 0.07 * size]));
  }
  return { boards, holes, frame: edges, solid, paper, ink };
}

export const casingShapes = ({ casings }: Simulation): Point[][] => casings.map(body => boxShape(body, CASING.length / 2, CASING.height / 2));

// what there is to stand on between two places, and how far down it is drawn
const box = (left: number, right: number, top: number, low: number): Point[] => [{ x: left, y: top }, { x: right, y: top }, { x: right, y: low }, { x: left, y: low }];
export const slabShape = ({ from, to, y, thickness }: Platform): Point[] => box(from, to, y, y - thickness);

export function terrainShapes({ grounds, platforms, ladders, solids, flights }: Level, from: number, to: number, bottom: number): { earth: Point[][]; edges: Line[]; slabs: Point[][]; holes: Point[][] } {
  const near = platforms.filter(slab => slab.to > from && slab.from < to).map(slab => ({ slab, through: holesIn(slab, ladders) }));
  const rock = solids.filter(solid => solid.to > from && solid.from < to && solid.high > bottom);
  // up one side, down the other
  const steps = flights.filter(flight => flight.inside && flight.to > from && flight.from < to).map(flight => {
    const parts = treads(flight).sort((a, b) => a.left - b.left);
    return [{ x: flight.from, y: flight.low }, ...parts.flatMap(({ left, right, high }) => [{ x: left, y: high }, { x: right, y: high }]), { x: flight.to, y: flight.low }];
  });
  const seen = grounds.filter(ground => ground.to > from && ground.from < to);
  return {
    earth: [...seen.map(({ from: left, to: right, y }) => box(left, right, y, Math.min(y, bottom))), ...rock.map(({ from: left, to: right, low, high }) => box(left, right, high, low))],
    edges: [...rock.flatMap(({ edge, low, high }): Line[] => edge === undefined ? [] : [[{ x: edge, y: low }, { x: edge, y: high }]]), ...seen.flatMap(({ from: left, to: right, y }, i): Line[] => {
      const next = seen[i + 1];
      return [[{ x: left, y }, { x: right, y }], ...(next ? [[{ x: right, y }, { x: right, y: next.y }] satisfies Line] : [])];
    })],
    // what is left of them between the ladders
    slabs: [...steps, ...near.flatMap(({ slab, through }) => [...through, { left: slab.to, right: slab.to }].map(({ left }, i) => ({ ...slab, from: through[i - 1]?.right ?? slab.from, to: left })).filter(part => part.to - part.from > 0.01).map(slabShape))],
    holes: near.flatMap(({ slab, through }) => through.map(({ left, right }) => slabShape({ ...slab, from: left, to: right }))),
  };
}

// with its middle there
export function arrowShape({ x, y }: Point, angle = 0): Point[] {
  const c = Math.cos(angle), s = Math.sin(angle), { shaft, head, neck } = ARROW_PARTS, end = ARROW.length / 2;
  return [[-end, shaft], [neck, shaft], [neck, head], [end, 0], [neck, -head], [neck, -shaft], [-end, -shaft]].map(([dx = 0, dy = 0]) => ({ x: x + dx * c - dy * s, y: y + dx * s + dy * c }));
}

// half as high as they are, and where the head begins
const ARROW_PARTS = { shaft: 0.09, head: ARROW.height / 2, neck: 0.1 };
// where it cracks, along it
const CRACKS = [-0.55, -0.44, -0.29, -0.2, -0.05, 0.1, 0.19, 0.3, 0.4, 0.55];
export const SHATTER_SECONDS = 1.6;
const SHARD_FADE_SECONDS = 0.5;
// further down than anybody sees
const DEEPEST = 30;

// what is left of an arrow, a crate, or whatever else was in the way
export function shards(event: SimEvent, time: number, floors: number | readonly number[] = 0, lasts = SHATTER_SECONDS, sinks: readonly Sink[] = []): Shard[] {
  const whole = time > lasts ? null : broken(event);
  return whole?.pieces.map((corners, n) => {
    const { cx, cy, vx, vy, from } = thrown(whole, n), first = typeof floors === 'number' ? floors : floors[n]!, floor = sunkTo(first, from.x + vx * airborne(vy, from.y - first), time, sinks);
    const flown = Math.min(time, airborne(vy, from.y - floor)), angle = flown * ((n * 3 % 7) - 3) * 4, flat = flown < time ? 0.2 : 1;
    const at = { x: from.x + vx * flown, y: from.y + vy * flown - GRAVITY * flown * flown / 2 };
    const outline = corners.map(([x, y]) => ({ x: at.x + (x! - cx) * Math.cos(angle) - (y! - cy) * Math.sin(angle), y: Math.max(floor, at.y + flat * ((x! - cx) * Math.sin(angle) + (y! - cy) * Math.cos(angle))) }));
    return { outline, opacity: Math.min(1, (lasts - time) / SHARD_FADE_SECONDS), colour: whole.colour(n) };
  }) ?? [];
}

// The floor each piece ends up on, further down for those that go over an edge or out of a window, and how long they are there to see
export function landings(event: SimEvent, floor: number, { open, floorAt }: { open: (from: Point, to: Point) => boolean; floorAt: (x: number, y: number) => number }): { floors: number[]; lasts: number } {
  const whole = broken(event);
  let longest = 0;
  const floors = whole?.pieces.map((_, n) => {
    const { vx, vy, from } = thrown(whole, n), y = Math.max(from.y, floor + 0.1);
    let lowest = floor;
    // the further down it goes, the further out it gets
    for (let i = 0; i < 4; i++) {
      const x = from.x + vx * airborne(vy, from.y - lowest), under = open({ x: from.x, y }, { x, y }) ? Math.max(floorAt(x, y), from.y - DEEPEST) : lowest;
      if (under > lowest - 0.01) break;
      lowest = under;
    }
    if (lowest < floor) longest = Math.max(longest, airborne(vy, from.y - lowest));
    return lowest;
  }) ?? [];
  return { floors, lasts: SHATTER_SECONDS + longest };
}

// A big crate that broke under what lay on it: where its top was, what is below that, and when, in the time of whatever lay there
export interface Sink { from: number; to: number; top: number; floor: number; since: number }

// how high the floor is that something at x came down on, which goes down as fast as things fall
export function sunkTo(floor: number, x: number, time: number, sinks: readonly Sink[]): number {
  return sinks.reduce((at, { from, to, top, floor: below, since }) => (time > since && x > from && x < to && Math.abs(at - top) < 0.05 ? Math.max(below, top - GRAVITY * (time - since) * (time - since) / 2) : at), floor);
}

export interface Shard { outline: Point[]; opacity: number; colour: number }

// boards, each broken across somewhere
function planks(size: number, angle: number): number[][][] {
  const boards = Math.max(5, Math.round(size / 0.2));
  return turned(Array.from({ length: boards }, (_, i) => {
    const low = size * (i / boards - 0.5), high = low + size / boards, crack = size * ((i * 2 % 5) - 2) * 0.12;
    return [[[-size / 2, low], [crack - 0.03, low], [crack + 0.03, high], [-size / 2, high]], [[crack - 0.03, low], [size / 2, low], [size / 2, high], [crack + 0.03, high]]];
  }).flat(), angle);
}

function turned(pieces: number[][][], angle: number): number[][][] {
  const c = Math.cos(angle), s = Math.sin(angle);
  return pieces.map(corners => corners.map(([x, y]) => [x! * c - y! * s, x! * s + y! * c]));
}

function arrowPieces(): number[][][] {
  const { shaft, head, neck } = ARROW_PARTS;
  const half = (x: number, from: number): number => from < neck ? shaft : head * (ARROW.length / 2 - x) / (ARROW.length / 2 - neck);
  return CRACKS.slice(1).flatMap((to, i) => {
    const from = CRACKS[i]!, near = half(from, from), far = half(to, from), slanted = i % 2 === 0;
    // two pieces between every two cracks
    return slanted ? [[[from, near], [to, far], [from, -near]], [[to, far], [to, -far], [from, -near]]] : [[[from, near], [to, far], [to, -far]], [[from, near], [to, -far], [from, -near]]];
  });
}

interface Broken { pieces: number[][][]; middle: Point; direction: number; colour: (n: number) => number }

// the letters of the title, from the bottom up
const FIRE_COLOURS = FIRE.map(([, colour]) => Number.parseInt(colour.slice(1), 16)).reverse();

// a sign comes apart in triangles, each in the colour its letters are at that height
function signPieces({ width, height }: { width: number; height: number }): Pick<Broken, 'pieces' | 'colour'> {
  const across = Math.max(2, Math.round(width / 0.35)), up = Math.max(1, Math.round(height / 0.3)), w = width / across, h = height / up, pieces: number[][][] = [], rows: number[] = [];
  for (let row = 0; row < up; row++) for (let column = 0; column < across; column++) {
    const x = -width / 2 + column * w, y = -height / 2 + row * h;
    pieces.push([[x, y], [x + w, y], [x, y + h]], [[x + w, y], [x + w, y + h], [x, y + h]]);
    rows.push(row, row);
  }
  return { pieces, colour: n => FIRE_COLOURS[Math.min(FIRE_COLOURS.length - 1, Math.floor((rows[n]! + 0.5) / up * FIRE_COLOURS.length))]! };
}

function broken(event: SimEvent): Broken | null {
  if (event.kind === 'shatter' && event.sign) return { ...signPieces(event.sign), middle: event.middle, direction: event.direction };
  if (event.kind === 'shatter') return { pieces: turned(arrowPieces(), event.angle ?? 0), middle: event.middle, direction: event.direction, colour: () => 0x000000 };
  const pieces = debris(event);
  if (pieces.length > 0) return { pieces: pieces.map(({ corners }) => corners), middle: event, direction: 'direction' in event ? event.direction ?? 1 : 1, colour: n => pieces[n]!.colour };
  return event.kind === 'smash' ? { pieces: planks(event.size, event.angle), middle: event, direction: event.direction, colour: () => 0xffffff } : null;
}

// the way it was hit, spinning, then lying on the floor until they fade
function thrown({ pieces, middle, direction }: Broken, n: number): { cx: number; cy: number; vx: number; vy: number; from: Point } {
  const corners = pieces[n]!, cx = corners.reduce((sum, [x]) => sum + x!, 0) / corners.length, cy = corners.reduce((sum, [, y]) => sum + y!, 0) / corners.length;
  return { cx, cy, vx: direction * (0.8 + (n * 7 % 11) * 0.32) + cx * 1.5, vy: 0.4 + (n * 5 % 9) * 0.3 + cy * 4, from: { x: middle.x + cx, y: middle.y + cy } };
}
const airborne = (vy: number, drop: number): number => (vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, drop - 0.03))) / GRAVITY;

// pink first, then the gang
const ENEMY_COLOURS = [0xe6005c, 0x7b00ff, 0x0a4a10, 0x0e0a50, 0x5a5a00, 0x7a0a1e];
// the player's own remains are black
export const enemyColour = (number: number): number => ENEMY_COLOURS[(number - 1) % ENEMY_COLOURS.length] ?? 0x000000;

// everybody but the player, those on the floor first
export function enemies({ crew, fallen }: Simulation): { figure: Stickman; colour: number }[] {
  return [...fallen, ...crew.map(({ figure }) => figure)].filter(({ riding }) => !riding).map(figure => ({ figure, colour: enemyColour(figure.number) }));
}

export type Line = [from: Point, to: Point];
export const EFFECT_SECONDS = 0.12;
export const BLOOD_SECONDS = 0.45;

const bleeds = (event: SimEvent): boolean => event.kind === 'sever' || event.kind === 'burst' || event.kind === 'bleed' || event.kind === 'stab' || (event.kind === 'impact' || (event.kind === 'hit' && event.weapon === 'sword')) && event.material === 'flesh';

// short-lived strokes for hits and shots, age running from 0 to 1
export function effectLines(event: SimEvent, age: number): Line[] {
  if (event.kind === 'shot') {
    const head = age * EFFECT_SECONDS * TRACER_SPEED;
    return [event.to, ...event.others].map(to => flight(event, to)).filter(({ length }) => head - TRACER_LENGTH < length)
      .map(({ length, at }) => [at(Math.max(0, head - TRACER_LENGTH)), at(Math.min(length, head))]);
  }
  if (event.kind === 'clash') return burst(event, 13, 0.05 + 0.3 * age, 0.2 + 0.5 * age);
  if (event.kind === 'shatter') return burst(event, 11, 0.08 + 0.35 * age, 0.2 + 0.6 * age);
  if ('material' in event && event.material === 'flesh') return [];
  if (event.kind === 'hit') return burst(event, 8, 0.1 + 0.2 * age, 0.18 + 0.25 * age);
  return event.kind === 'impact' ? burst(event, 6, 0.03 + 0.1 * age, 0.08 + 0.14 * age) : [];
}

const TRACER_SPEED = 130;
const TRACER_LENGTH = 1.4;
const FLASH_AGE = 0.35;

// points along the way a bullet went, and to the side of it
function flight({ x, y }: Point, to: Point): { length: number; at: (along: number, side?: number) => Point } {
  const length = Math.hypot(to.x - x, to.y - y), dx = length && (to.x - x) / length, dy = length && (to.y - y) / length;
  return { length, at: (along, side = 0) => ({ x: x + dx * along - dy * side, y: y + dy * along + dx * side }) };
}

// a tongue of fire out of the barrel, gone in a blink
export function muzzleFlash(event: SimEvent, age: number): Point[][] {
  if (event.kind !== 'shot' || age > FLASH_AGE) return [];
  const { at } = flight(event, event.to), size = (event.weapon === 'gun' ? 1 : 1.6) * (1 - age);
  return [[at(0, 0.02), at(0.1 * size, 0.09 * size), at(0.13 * size, 0.035), at(0.34 * size), at(0.13 * size, -0.035), at(0.1 * size, -0.09 * size), at(0, -0.02)]];
}

function burst({ x, y }: Point, rays: number, inner: number, outer: number): Line[] {
  return Array.from({ length: rays }, (_, i) => {
    const c = Math.cos((i + 0.5) / rays * 2 * Math.PI), s = Math.sin((i + 0.5) / rays * 2 * Math.PI);
    return [{ x: x + c * inner, y: y + s * inner }, { x: x + c * outer, y: y + s * outer }];
  });
}

// the hollow ring of yellow spikes round every blow, uneven as if drawn by hand
export function hitStar(event: SimEvent, age: number): Point[][] {
  if (event.kind !== 'hit' || event.material !== 'flesh' || event.weapon === 'sword') return [];
  const spikes = 8, size = event.weapon === 'bat' && event.thrown ? 1.8 : 1, inner = size * (0.09 + 0.1 * age);
  return Array.from({ length: spikes }, (_, i) => {
    const angle = (i + 0.3 * (i % 3)) / spikes * 2 * Math.PI, length = size * (i % 2 ? 0.13 : 0.24) * (1 - 0.4 * age);
    const at = (r: number, side: number): Point => ({ x: event.x + Math.cos(angle) * r - Math.sin(angle) * side, y: event.y + Math.sin(angle) * r + Math.cos(angle) * side });
    return [at(inner, 0), at(inner + length * 0.3, 0.035), at(inner + length, 0), at(inner + length * 0.3, -0.035)];
  });
}

// dust off the floor, thrown the way he is going
export function dustSpecks(event: SimEvent, time: number, floor = 0): Capsule[] {
  if (event.kind === 'slam') return shockwave(event, time, floor);
  if (event.kind !== 'skid') return [];
  return Array.from({ length: 9 }, (_, i) => {
    const age = time / BLOOD_SECONDS, p = { x: event.x + ((i * 5 % 9) - 4) * 0.09 * (1 + age), y: floor + 0.03 + (i * 7 % 5) * 0.05 * age };
    return { from: p, to: p, radius: (0.02 + (i % 3) * 0.012) * (1 - age) };
  });
}

// out along the floor both ways, and up as it slows down
function shockwave({ x, strength }: SimEvent, time: number, floor: number): Capsule[] {
  const age = Math.min(1, time / BLOOD_SECONDS), gone = 1 - (1 - age) ** 4, force = Math.min(1, 0.4 + strength / 14);
  const scatter = (i: number, by: number): number => Math.abs(Math.sin(i * by) * 43758.5) % 1;
  return Array.from({ length: 46 }, (_, i) => {
    const way = i % 2 ? 1 : -1, far = 0.15 + scatter(i, 12.99) * 1.9 * force, high = scatter(i, 78.23) ** 2 * 0.6 * force * (1.4 - far / 2);
    const p = { x: x + way * (0.15 + far * gone), y: floor + 0.03 + high * gone };
    return { from: p, to: p, radius: (0.02 + scatter(i, 37.72) * 0.08) * (1 - age) };
  });
}

// what a load of shot leaves hanging in the air
function dustCloud({ x, y }: Point, way: number, time: number): { puff: Capsule; opacity: number }[] {
  const age = Math.min(1, time / (SMOKE_SECONDS * 1.4)), gone = 1 - (1 - age) ** 3;
  return Array.from({ length: 16 }, (_, i) => {
    const p = { x: x + way * (0.05 + (i * i * 7 % 17) * 0.085) * gone, y: y + Math.sin(i * 2.4) * (0.25 + (i % 5) * 0.13) * (0.3 + 0.7 * gone) };
    return { puff: { from: p, to: p, radius: 0.04 + (0.1 + (i % 4) * 0.03) * gone }, opacity: 0.4 * (1 - age) };
  });
}

export const SMOKE_SECONDS = 0.7;
// thins out and slows down as it goes
export function smokeWisps(event: SimEvent, time: number): { puff: Capsule; opacity: number }[] {
  if (event.kind === 'door' && event.blasted) return dustCloud(event, event.direction ?? 1, time);
  if (event.kind !== 'smoke') return [];
  const age = Math.min(1, time / SMOKE_SECONDS), gone = 1 - (1 - age) ** 2;
  return Array.from({ length: event.blown ? 14 : 1 }, (_, i) => {
    const far = event.blown ? 0.1 + (i * 5 % 14) * 0.07 : 0.7, sway = event.blown ? ((i * 11 % 14) / 7 - 1) * 0.13 * gone : Math.sin(event.y * 40 + time * 9) * 0.02;
    const p = { x: event.x + event.drift.x * far * gone * SMOKE_SECONDS + (event.blown ? 0 : sway), y: event.y + event.drift.y * gone * SMOKE_SECONDS + (event.blown ? sway : 0) };
    return { puff: { from: p, to: p, radius: event.blown ? 0.025 + (0.05 + (i % 3) * 0.015) * gone : 0.02 + 0.03 * age }, opacity: (event.blown ? 0.4 : 0.55) * (1 - age) };
  });
}

// swells, slows down and hangs in the air
export const FOAM_SECONDS = 1.1;
export function foamPuffs(event: SimEvent, time: number): { puff: Capsule; opacity: number }[] {
  if (event.kind !== 'foam' || time > FOAM_SECONDS) return [];
  const age = time / FOAM_SECONDS, gone = 1 - (1 - age) ** 3;
  return [0, 1].map(i => {
    const p = { x: event.x + event.drift.x * gone * (0.35 + i * 0.3) + Math.sin(event.y * 50 + i * 3) * 0.06 * gone, y: event.y + event.drift.y * gone * (0.35 + i * 0.3) - 0.25 * age * age };
    return { puff: { from: p, to: p, radius: 0.04 + 0.15 * gone }, opacity: 0.6 * (1 - age) };
  });
}

const fallingSpeck = ({ x, y }: Point, v: Point, time: number, i: number, floor: number): Capsule => {
  const p = { x: x + v.x * time, y: Math.max(floor + 0.02, y + v.y * time - 5 * time * time) };
  return { from: p, to: { x: p.x - v.x * 0.02, y: p.y - (v.y - 10 * time) * 0.02 }, radius: 0.012 + (i % 3) * 0.008 };
};

// specks thrown out both ways, or where they are sprayed, falling. time in seconds
export function bloodSpecks(event: SimEvent, time: number, floor = 0): Capsule[] {
  if (!bleeds(event)) return [];
  if (event.kind === 'bleed' && event.spray) {
    const { spray } = event;
    return Array.from({ length: 8 }, (_, i) => fallingSpeck(event, { x: spray.x * (0.5 + (i * 5 % 8) * 0.13) + (i % 3 - 1) * 0.35, y: spray.y * (0.5 + (i * 3 % 8) * 0.13) + (i % 2) * 0.5 }, time, i, floor));
  }
  // everywhere at once, most of it low and wide
  if (event.kind === 'burst') return Array.from({ length: 46 }, (_, i) => fallingSpeck(event, { x: ((i * 17 % 46) / 23 - 1) * (1.5 + (i * 7 % 9) * 0.45), y: 0.3 + (i * 5 % 11) * 0.42 }, time, i, floor));
  const jet = event.kind === 'stab' ? event.direction : 0;
  return Array.from({ length: jet ? 20 : 12 }, (_, i) => {
    const vx = jet ? jet * (0.8 + (i * 7 % 9) * 0.45) : (i % 3 === 0 ? -1 : 1) * (0.6 + (i * 7 % 5) * 0.5), vy = 0.4 + (i * 5 % 7) * 0.35;
    return fallingSpeck(event, { x: vx, y: vy }, time, i, floor);
  });
}
