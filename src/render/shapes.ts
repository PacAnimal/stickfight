import { Vec2, type Body } from 'planck';
import { BONE_NAMES, HEAD_RADIUS, LIMB_RADIUS } from '../sim/skeleton.ts';
import { Door, type Item, type ItemKind } from '../sim/items.ts';
import type { Point, Ragdoll } from '../sim/ragdoll.ts';
import type { SimEvent } from '../sim/events.ts';
import { CASING, type Prop, type Simulation } from '../sim/simulation.ts';

export interface Capsule { from: Point; to: Point; radius: number }

// The figure as pure geometry in metres, shared by the game and the playtest filmstrips.
export function figureShape(ragdoll: Ragdoll): Capsule[] {
  return BONE_NAMES.map(name => name === 'head'
    ? { from: ragdoll.end('head', 'end'), to: ragdoll.end('head', 'end'), radius: HEAD_RADIUS }
    : { from: ragdoll.end(name, 'start'), to: ragdoll.end(name, 'end'), radius: LIMB_RADIUS });
}

// the grey shadow, leaning away from the viewer
export function castShadow({ from, to, radius }: Capsule): Capsule {
  const lay = ({ x, y }: Point): Point => ({ x: x + y * 0.3, y: y * 0.32 });
  return { from: lay(from), to: lay(to), radius: radius * 0.6 };
}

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

export type Line = [from: Point, to: Point];
export const EFFECT_SECONDS = 0.12;

// short-lived strokes for hits and shots, age running from 0 to 1
export function effectLines(event: SimEvent, age: number): Line[] {
  if (event.kind === 'shot') {
    const flash = burst(event, 5, 0.04, 0.2 * (1 - age));
    return age < 0.4 ? [[event, event.to], ...flash] : flash;
  }
  if (event.kind === 'hit') return burst(event, 8, 0.1 + 0.2 * age, 0.18 + 0.25 * age);
  return event.kind === 'impact' ? burst(event, 6, 0.03 + 0.1 * age, 0.08 + 0.14 * age) : [];
}

function burst({ x, y }: Point, rays: number, inner: number, outer: number): Line[] {
  return Array.from({ length: rays }, (_, i) => {
    const c = Math.cos((i + 0.5) / rays * 2 * Math.PI), s = Math.sin((i + 0.5) / rays * 2 * Math.PI);
    return [{ x: x + c * inner, y: y + s * inner }, { x: x + c * outer, y: y + s * outer }];
  });
}
