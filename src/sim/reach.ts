import type { Pose } from './poses.ts';
import type { Point, Ragdoll } from './ragdoll.ts';
import { SKELETON, type BoneName } from './skeleton.ts';

const DEGREES = 180 / Math.PI;
// a little too far away he still points at it
const STRETCH = 1.25;

// Bends an arm or leg so that it ends at a point, as straight as the distance allows. Far out of reach it is left alone.
export function reachFor(pose: Pose, ragdoll: Ragdoll, side: 'near' | 'far', limb: 'arm' | 'leg', at: Point): Pose {
  const [upper, lower]: [BoneName, BoneName] = limb === 'leg' ? [`${side}Thigh`, `${side}Shin`] : [`${side}UpperArm`, `${side}Forearm`];
  const a = SKELETON[upper].length, b = SKELETON[lower].length, root = ragdoll.end(upper, 'start');
  const ahead = ragdoll.facing * (at.x - root.x), above = at.y - root.y, distance = Math.hypot(ahead, above);
  if (distance > (a + b) * STRETCH || distance < Math.abs(a - b) + 0.02) return pose;
  const straight = Math.atan2(ahead, -above);
  if (distance >= a + b) return { ...pose, [upper]: straight * DEGREES, [lower]: straight * DEGREES };
  const atRoot = Math.acos((a * a + distance * distance - b * b) / (2 * a * distance));
  const atEnd = Math.acos((b * b + distance * distance - a * a) / (2 * b * distance));
  // knees bend forwards, elbows down
  const bend = limb === 'leg' ? 1 : -1;
  return { ...pose, [upper]: (straight + bend * atRoot) * DEGREES, [lower]: (straight - bend * atEnd) * DEGREES };
}
