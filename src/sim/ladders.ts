import { pose, type Pose } from './poses.ts';
import type { Point } from './ragdoll.ts';
import { LIMB_RADIUS } from './skeleton.ts';

// Hangs flat on the wall behind him, from one floor to another. The floor it leads to is thin there, and whoever is on the ladder goes through it.
export interface Ladder { x: number; from: number; to: number }

// the floor is open this far either side of one that goes through it
export const HOLE = 0.36;
// where a slab is open for the ladders through it, left to right
export const holesIn = (slab: { from: number; to: number; y: number }, ladders: readonly Ladder[]): { left: number; right: number }[] => ladders
  .filter(({ x, from, to }) => x > slab.from && x < slab.to && slab.y > from && slab.y < to + 0.01).map(({ x }) => ({ left: Math.max(slab.from, x - HOLE), right: Math.min(slab.to, x + HOLE) })).sort((a, b) => a.left - b.left);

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

const SIDE_ON = { hand: 0.17, foot: 0.08 };
const SLIDING = { hands: 0.74, feet: -0.6, away: 0.7 };

export const LADDER_POSE: Pose = pose(-3, 4, [60, -30, 70], [60, -30, 70], [70, 140], [70, 140]);

// What he does from up there to whoever is in the way: down onto him with both boots, up through the floor with a fist, or out to one side
export type LadderBlow = 'stamp' | 'burst' | 'kick';
interface LadderAttack { drawings: Pose[]; seconds: number; hits: { damage: number; launch: [number, number]; spin: number; knockdown: true } }
export const LADDER_BLOWS: Record<LadderBlow, LadderAttack> = {
  stamp: { drawings: [pose(2, -22, [26, 14, 76], [12, 2, 70], [150, 166], [142, 160])], seconds: 0.12, hits: { damage: 22, launch: [3, 1], spin: 3, knockdown: true } },
  burst: { drawings: [pose(-8, -16, [84, -50, 40], [60, -70, 30], [20, 150], [90, 160]), pose(6, 24, [20, -10, 40], [4, -30, 30], [174, 180], [70, 140])], seconds: 0.2, hits: { damage: 22, launch: [2.6, 4.6], spin: 5, knockdown: true } },
  kick: { drawings: [pose(-6, -8, [118, -20, 60], [40, -50, 50], [110, 150], [-60, -20]), pose(36, -2, [108, 104, 170], [50, -40, 50], [130, 150], [-60, -30]), pose(36, -2, [108, 104, 170], [50, -40, 50], [130, 150], [-60, -30])], seconds: 0.34, hits: { damage: 18, launch: [6, 2], spin: 3, knockdown: true } },
};
// how far to the side of the ladder somebody is in the way, or within reach of a kick
export const IN_THE_WAY = 0.75, KICKED_FROM = 1.15;

export interface Hold { side: 'near' | 'far'; limb: 'arm' | 'leg'; at: Point }

// near foot with the far hand, and then the other two
export function holdsOn({ from, to }: Ladder, hips: Point, facing: number): Hold[] {
  return ([['near', 'leg', 0], ['far', 'arm', 0], ['far', 'leg', 0.5], ['near', 'arm', 0.5]] as const).map(([side, limb, half]) => {
    const up = (hips.y + (limb === 'arm' ? HANDS : FEET) - from) / STRIDE + half, rung = Math.floor(up), t = Math.max(0, (up - rung) * 2 - 1);
    const y = from + (rung - half + t * t * (3 - 2 * t)) * STRIDE + LIMB_RADIUS, most = to + (limb === 'arm' ? RAILS : LIMB_RADIUS);
    return { side, limb, at: { x: hips.x + facing * (ARMS_AWAY - LIFTED * Math.sin(Math.PI * t)), y: Math.max(from + LIMB_RADIUS, Math.min(most, y)) } };
  });
}

// sliding down it, both hands and both feet on the outside of the rails
export function slidesOn({ x, y }: Point, facing: number): Hold[] {
  return (['near', 'far'] as const).flatMap(side => ([['arm', SLIDING.hands], ['leg', SLIDING.feet]] as const).map(([limb, off]) => ({ side, limb, at: { x: x + facing * ARMS_AWAY * SLIDING.away, y: y + off } })));
}

// side on, with one hand on the rail and the other free
export function hangsOff(ladder: Ladder, hips: Point, facing: number): Hold[] {
  return holdsOn(ladder, hips, facing).map(hold => ({ ...hold, at: { x: ladder.x + facing * (hold.limb === 'arm' ? SIDE_ON.hand : SIDE_ON.foot), y: hold.at.y } }));
}

// how many times a hand or a foot has come down on the way to this height
export const rungsPassed = ({ from }: Ladder, hips: number): number => Math.floor((hips - from) / RUNG);

// with nothing halfway between two rungs, nearest to where he is
export const restingHips = ({ from }: Ladder, hips: number): number => from - FEET + Math.round((hips + FEET - from) / RUNG) * RUNG;
