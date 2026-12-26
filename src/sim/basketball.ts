import { Circle, Vec2, type Body, type World } from 'planck';
import { FIGURE_CATEGORY, GRAVITY, LITTER_CATEGORY, type Point } from './ragdoll.ts';

export const BALL = { radius: 0.12, density: 13, bounce: 0.8 };
// where the ring is on the board, from the board's lower edge, and how wide it is to either side
export const RING = { y: 0.1, half: 0.24 };
// how far away he still aims for it, how high over it the ball goes, and how often he gets it right
const AIMING = { least: 0.7, most: 7, over: 0.45, luck: 0.6, off: 0.14 };
// what a ring and a net take out of it
const RATTLED = 0.55, NETTED = { x: 0.3, y: 0.55 };

export function basketball(world: World, x: number, y: number): Body {
  const body = world.createBody({ type: 'dynamic', position: new Vec2(x, y + BALL.radius), angularDamping: 0.8 });
  body.createFixture(new Circle(BALL.radius), { density: BALL.density, friction: 0.5, restitution: BALL.bounce, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY & ~LITTER_CATEGORY });
  return body;
}

// Over the ring and down through it, or off it if he is out of luck. null when it is too far away or not that way
export function shotAt(from: Point, ring: Point, way: number, ceiling: number, luck: number): Point | null {
  const ahead = (ring.x - from.x) * way, top = Math.min(ring.y + AIMING.over, ceiling - BALL.radius - 0.05);
  if (ahead < AIMING.least || ahead > AIMING.most || top < ring.y + 0.15 || from.y > top) return null;
  const up = Math.sqrt(2 * GRAVITY * (top - from.y)), seconds = up / GRAVITY + Math.sqrt(2 * (top - ring.y) / GRAVITY);
  const off = luck < AIMING.luck ? 0 : (luck - (1 + AIMING.luck) / 2) * 2 * AIMING.off / (1 - AIMING.luck);
  return { x: (ring.x - from.x) / seconds * (1 + off), y: up };
}

// what the ring did to it in one step
export function meetRing(body: Body, before: Point, ring: Point): 'basket' | 'rim' | null {
  const { x, y } = body.getPosition(), v = body.getLinearVelocity();
  if (v.y >= 0) return null;
  for (const side of [-1, 1]) {
    const dx = x - (ring.x + side * RING.half), dy = y - ring.y, off = Math.hypot(dx, dy), into = (v.x * dx + v.y * dy) / off;
    if (off >= BALL.radius || into >= 0) continue;
    body.setLinearVelocity(new Vec2(v.x - (1 + RATTLED) * into * dx / off, v.y - (1 + RATTLED) * into * dy / off));
    return 'rim';
  }
  if (before.y <= ring.y || y > ring.y || Math.abs(x - ring.x) > RING.half) return null;
  body.setLinearVelocity(new Vec2(v.x * NETTED.x, v.y * NETTED.y));
  return 'basket';
}
