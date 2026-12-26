import { pose, type Pose } from './poses.ts';
import type { Point } from './ragdoll.ts';
import { LIMB_RADIUS } from './skeleton.ts';

// Hangs flat on the wall behind him, from one floor to another. The floor it leads to is thin there, and whoever is on the ladder goes through it.
export interface Ladder { x: number; from: number; to: number }

export const RUNG = 0.3;
// how far it sticks up through that floor, for his hands
export const RAILS = 0.75;
// he climbs it in front of him, and is drawn with his back to the viewer
const ARMS_AWAY = 0.34;
// one hand or foot takes every other rung
const STRIDE = 2 * RUNG;
const LIFTED = 0.09;
// from his hips. the lower foot is a rung below that, and has to reach
const HANDS = 0.78, FEET = -0.42;

export const LADDER_POSE: Pose = pose(-3, 4, [60, -30, 70], [60, -30, 70], [70, 140], [70, 140]);

export interface Hold { side: 'near' | 'far'; limb: 'arm' | 'leg'; at: Point }

// near foot with the far hand, and then the other two
export function holdsOn({ from, to }: Ladder, hips: Point, facing: number): Hold[] {
  return ([['near', 'leg', 0], ['far', 'arm', 0], ['far', 'leg', 0.5], ['near', 'arm', 0.5]] as const).map(([side, limb, half]) => {
    const up = (hips.y + (limb === 'arm' ? HANDS : FEET) - from) / STRIDE + half, rung = Math.floor(up), t = Math.max(0, (up - rung) * 2 - 1);
    const y = from + (rung - half + t * t * (3 - 2 * t)) * STRIDE + LIMB_RADIUS, most = to + (limb === 'arm' ? RAILS : LIMB_RADIUS);
    return { side, limb, at: { x: hips.x + facing * (ARMS_AWAY - LIFTED * Math.sin(Math.PI * t)), y: Math.max(from + LIMB_RADIUS, Math.min(most, y)) } };
  });
}

// how many times a hand or a foot has come down on the way to this height
export const rungsPassed = ({ from }: Ladder, hips: number): number => Math.floor((hips - from) / RUNG);

// with nothing halfway between two rungs, nearest to where he is
export const restingHips = ({ from }: Ladder, hips: number): number => from - FEET + Math.round((hips + FEET - from) / RUNG) * RUNG;
