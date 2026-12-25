import { Vec2, type Body } from 'planck';
import { BONE_NAMES, HEAD_RADIUS, LIMB_RADIUS, SKELETON, type BoneName } from '../sim/skeleton.ts';
import { Door, type Item, type ItemKind } from '../sim/items.ts';
import type { Point, Ragdoll } from '../sim/ragdoll.ts';
import type { SimEvent } from '../sim/events.ts';
import type { Stickman } from '../sim/stickman.ts';
import { CASING, type Prop, type Simulation } from '../sim/simulation.ts';

export interface Capsule { from: Point; to: Point; radius: number }

// The figure as pure geometry in metres, shared by the game and the playtest filmstrips.
export function figureShape(ragdoll: Ragdoll): Capsule[] {
  const [waist, hips] = ragdoll.lower();
  return [...BONE_NAMES.map(name => name === 'head'
    ? { from: ragdoll.end('head', 'end'), to: ragdoll.end('head', 'end'), radius: HEAD_RADIUS }
    : { from: ragdoll.end(name, 'start'), to: name === 'torso' ? ragdoll.waist() : ragdoll.end(name, 'end'), radius: LIMB_RADIUS }), { from: waist, to: hips, radius: LIMB_RADIUS }];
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
export function skeletonShape({ ragdoll, target }: Stickman): Skeleton {
  const pose = ragdoll.pose(), line = (name: BoneName): Line => [ragdoll.end(name, 'start'), ragdoll.end(name, 'end')];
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
    bones: [...BONE_NAMES.map(name => ({ name, line: name === 'torso' ? [ragdoll.end('torso', 'start'), ragdoll.waist()] as Line : line(name) })), { name: 'torso' as const, line: ragdoll.lower() }],
    wanted: Object.values(wanted),
    joints: own.map(name => {
      const { parent, limits: [least, most] } = SKELETON[name], turned = pose[name] - (parent ? pose[parent] : 0), degrees = turned - 360 * Math.round(turned / 360);
      return { name, at: ragdoll.end(name, name === 'torso' ? 'end' : 'start'), degrees, strained: parent !== null && (degrees < least - STRAIN_DEGREES || degrees > most + STRAIN_DEGREES) };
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
  // stock, receiver, curved magazine, grip, handguard, barrel and front sight
  rifle: [
    [[-0.45, -0.06], [-0.45, 0.03], [-0.2, 0.045], [-0.2, 0.005]],
    [[-0.21, 0.055], [0.05, 0.055], [0.05, -0.01], [-0.21, -0.01]],
    [[-0.04, -0.01], [0.03, -0.01], [0.075, -0.13], [0.01, -0.145]],
    [[-0.17, -0.01], [-0.11, -0.01], [-0.145, -0.1], [-0.195, -0.09]],
    [[0.05, 0.05], [0.25, 0.045], [0.25, 0.005], [0.05, 0]],
    [[0.25, 0.038], [0.45, 0.038], [0.45, 0.022], [0.25, 0.022]],
    [[0.39, 0.038], [0.41, 0.038], [0.41, 0.075], [0.39, 0.075]],
  ],
};

export function itemShape(item: Item): Point[][] {
  const { x, y } = item.position();
  const c = Math.cos(item.body.getAngle()), s = Math.sin(item.body.getAngle());
  return ITEM_OUTLINES[item.kind].map(outline => outline.map(([px, py]) => {
    const mx = px * item.facing;
    return { x: x + c * mx - s * py, y: y + s * mx + c * py };
  }));
}

// the panel foreshortens as it swings out towards the viewer
export function doorShape({ x, swing }: Door): Point[] {
  const half = Door.thickness / 2;
  const free = x + half + Door.width * swing;
  return [{ x: x - half, y: 0 }, { x: x - half, y: Door.height }, { x: free, y: Door.height - 0.1 * swing }, { x: free, y: 0 }];
}

export interface PropShape { outline: Point[] | null; centre: Point; angle: number; radius: number }

export function propShape(prop: Prop): PropShape {
  const { x, y } = prop.body.getPosition();
  const angle = prop.body.getAngle();
  if (prop.kind === 'ball') return { outline: null, centre: { x, y }, angle, radius: prop.radius };
  const [w, h] = prop.kind === 'crate' ? [prop.size / 2, prop.size / 2] : [prop.width / 2, prop.height / 2];
  return { outline: boxShape(prop.body, w, h), centre: { x, y }, angle, radius: 0 };
}

function boxShape(body: Body, w: number, h: number): Point[] {
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x = 0, y = 0]) => {
    const p = body.getWorldPoint(new Vec2(x, y));
    return { x: p.x, y: p.y };
  });
}

export const casingShapes = ({ casings }: Simulation): Point[][] => casings.map(body => boxShape(body, CASING.length / 2, CASING.height / 2));

// pink first, then the gang
const ENEMY_COLOURS = [0xe6005c, 0x7b00ff, 0x0a4a10, 0x0e0a50, 0x5a5a00, 0x7a0a1e];
export const enemyColour = (number: number): number => ENEMY_COLOURS[(number - 1) % ENEMY_COLOURS.length]!;

// everybody but the player, those on the floor first
export function enemies({ crew, fallen }: Simulation): { figure: Stickman; colour: number }[] {
  return [...fallen, ...crew.map(({ figure }) => figure)].map(figure => ({ figure, colour: enemyColour(figure.number) }));
}

export type Line = [from: Point, to: Point];
export const EFFECT_SECONDS = 0.12;
export const BLOOD_SECONDS = 0.45;

const bleeds = (event: SimEvent): boolean => event.kind === 'sever' || event.kind === 'bleed' || event.kind === 'stab' || (event.kind === 'impact' || (event.kind === 'hit' && event.weapon === 'sword')) && event.material === 'flesh';

// short-lived strokes for hits and shots, age running from 0 to 1
export function effectLines(event: SimEvent, age: number): Line[] {
  if (event.kind === 'shot') {
    const head = age * EFFECT_SECONDS * TRACER_SPEED;
    return [event.to, ...event.others].map(to => flight(event, to)).filter(({ length }) => head - TRACER_LENGTH < length)
      .map(({ length, at }) => [at(Math.max(0, head - TRACER_LENGTH)), at(Math.min(length, head))]);
  }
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
  const spikes = 8, inner = 0.09 + 0.1 * age;
  return Array.from({ length: spikes }, (_, i) => {
    const angle = (i + 0.3 * (i % 3)) / spikes * 2 * Math.PI, length = (i % 2 ? 0.13 : 0.24) * (1 - 0.4 * age);
    const at = (r: number, side: number): Point => ({ x: event.x + Math.cos(angle) * r - Math.sin(angle) * side, y: event.y + Math.sin(angle) * r + Math.cos(angle) * side });
    return [at(inner, 0), at(inner + length * 0.3, 0.035), at(inner + length, 0), at(inner + length * 0.3, -0.035)];
  });
}

// dust off the floor, thrown the way he is going
export function dustSpecks(event: SimEvent, time: number): Capsule[] {
  if (event.kind !== 'skid') return [];
  return Array.from({ length: 9 }, (_, i) => {
    const age = time / BLOOD_SECONDS, p = { x: event.x + ((i * 5 % 9) - 4) * 0.09 * (1 + age), y: 0.03 + (i * 7 % 5) * 0.05 * age };
    return { from: p, to: p, radius: (0.02 + (i % 3) * 0.012) * (1 - age) };
  });
}

const fallingSpeck = ({ x, y }: Point, v: Point, time: number, i: number): Capsule => {
  const p = { x: x + v.x * time, y: Math.max(0.02, y + v.y * time - 5 * time * time) };
  return { from: p, to: { x: p.x - v.x * 0.02, y: p.y - (v.y - 10 * time) * 0.02 }, radius: 0.012 + (i % 3) * 0.008 };
};

// specks thrown out both ways, or where they are sprayed, falling. time in seconds
export function bloodSpecks(event: SimEvent, time: number): Capsule[] {
  if (!bleeds(event)) return [];
  if (event.kind === 'bleed' && event.spray) {
    const { spray } = event;
    return Array.from({ length: 8 }, (_, i) => fallingSpeck(event, { x: spray.x * (0.5 + (i * 5 % 8) * 0.13) + (i % 3 - 1) * 0.35, y: spray.y * (0.5 + (i * 3 % 8) * 0.13) + (i % 2) * 0.5 }, time, i));
  }
  const jet = event.kind === 'stab' ? event.direction : 0;
  return Array.from({ length: jet ? 20 : 12 }, (_, i) => {
    const vx = jet ? jet * (0.8 + (i * 7 % 9) * 0.45) : (i % 3 === 0 ? -1 : 1) * (0.6 + (i * 7 % 5) * 0.5), vy = 0.4 + (i * 5 % 7) * 0.35;
    return fallingSpeck(event, { x: vx, y: vy }, time, i);
  });
}
