import { Edge, testOverlap, Transform, Vec2, type Shape } from 'planck';
import type { Point } from './ragdoll.ts';
import type { Simulation } from './simulation.ts';

export interface Blow { at: Point; direction: number; strength: number }

// what of his blows or of anybody's rounds goes through a shape in the air, at a place and an angle, in this step
export function glassHit({ stickman, events }: Simulation, outline: Shape, middle: Point, angle = 0): Blow | null {
  const where = new Transform(new Vec2(middle.x, middle.y), angle), touches = (shape: Shape, at: Transform): boolean => testOverlap(outline, 0, shape, 0, where, at);
  if (stickman.attack?.phase === 'strike') for (const body of stickman.strikers().keys()) {
    for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
      if (!touches(fixture.getShape(), body.getTransform())) continue;
      const velocity = body.getLinearVelocity();
      return { at: body.getPosition(), direction: Math.sign(velocity.x) || stickman.ragdoll.facing, strength: velocity.length() };
    }
  }
  for (const event of events) {
    if (event.kind !== 'shot') continue;
    const to = [event.to, ...event.others].find(end => touches(new Edge(new Vec2(event.x, event.y), new Vec2(end.x, end.y)), Transform.identity()));
    if (to) return { at: middle, direction: Math.sign(to.x - event.x) || 1, strength: event.strength };
  }
  return null;
}
