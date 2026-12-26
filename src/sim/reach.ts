import type { Pose } from './poses.ts';
import type { Point, Ragdoll } from './ragdoll.ts';
import { SKELETON, type BoneName } from './skeleton.ts';

const DEGREES = 180 / Math.PI;
// a little too far away he still points at it
const STRETCH = 1.25;
// degrees past the end of the shoulder that are not worth swinging all the way round for
const NEARLY = 40;

// Bends an arm or leg so that it ends at a point, as straight as the distance allows. Far out of reach it is left alone.
export function reachFor(pose: Pose, ragdoll: Ragdoll, side: 'near' | 'far', limb: 'arm' | 'leg', at: Point): Pose {
  const [upper, lower]: [BoneName, BoneName] = limb === 'leg' ? [`${side}Thigh`, `${side}Shin`] : [`${side}UpperArm`, `${side}Forearm`];
  const a = SKELETON[upper].length, b = SKELETON[lower].length, root = ragdoll.end(upper, 'start');
  const ahead = ragdoll.facing * (at.x - root.x), above = at.y - root.y, distance = Math.hypot(ahead, above);
  if (distance > (a + b) * STRETCH || distance < Math.abs(a - b) + 0.02) return pose;
  const straight = Math.atan2(ahead, -above);
  // the short way from where the limb is now
  const bent = (above: number, below: number): Pose => {
    const root = limb === 'arm' && !beyond(pose, `${side}UpperArm`) ? pose.torso + shouldered(above * DEGREES - pose.torso, ragdoll, `${side}UpperArm`) : nearest(above * DEGREES, pose[upper]);
    return { ...pose, [upper]: root, [lower]: nearest(below * DEGREES, root) };
  };
  if (distance >= a + b) return bent(straight, straight);
  const atRoot = Math.acos((a * a + distance * distance - b * b) / (2 * a * distance));
  const atEnd = Math.acos((b * b + distance * distance - a * a) / (2 * b * distance));
  // knees bend forwards, elbows down
  const bend = limb === 'leg' ? 1 : -1;
  return bent(straight + bend * atRoot, straight - bend * atEnd);
}

// drawn further round than a shoulder goes, and then the drawing says which way it went
function beyond(pose: Pose, upper: 'nearUpperArm' | 'farUpperArm'): boolean {
  const [least, most] = SKELETON[upper].limits, angle = pose[upper] - pose.torso;
  return angle < least || angle > most;
}

// from his chest, and never further round than a shoulder goes, or the arm chases itself round and round
function shouldered(angle: number, ragdoll: Ragdoll, upper: 'nearUpperArm' | 'farUpperArm'): number {
  const { torso, [upper]: arm } = ragdoll.pose(), [least, most] = SKELETON[upper].limits, short = nearest(angle, arm - torso);
  const beyond = (way: number): number => Math.max(least - way, way - most, 0);
  if (beyond(short) < NEARLY) return Math.max(least, Math.min(most, short));
  return [short, short + 360, short - 360].reduce((a, b) => beyond(b) < beyond(a) ? b : a);
}

const nearest = (angle: number, to: number): number => angle + 360 * Math.round((to - angle) / 360);
