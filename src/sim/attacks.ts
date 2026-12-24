import { pose, POSES, type Pose } from './poses.ts';

export type AttackKind = 'punch' | 'kick' | 'uppercut' | 'flyingKick';
export type AttackPhase = 'windUp' | 'strike' | 'recover';

interface Attack {
  windUp: Pose;
  strike: Pose;
  seconds: Record<AttackPhase, number>;
  limb: 'arm' | 'leg';
  // speed given to him as he strikes, forwards and up
  leap?: [x: number, y: number];
  // momentum given to whatever it hits, forwards and up
  power: [x: number, y: number];
}

export const ATTACKS: Record<AttackKind, Attack> = {
  punch: { windUp: POSES.windUp, strike: POSES.strike, seconds: { windUp: 0.09, strike: 0.17, recover: 0.14 }, limb: 'arm', power: [14, 0] },
  kick: {
    windUp: pose(6, -10, [100, -5, 70], [-4, -8, 88], [-40, 40], [30, 130]),
    strike: pose(24, -4, [98, 95, 170], [-6, -10, 88], [-50, -10], [20, 100]),
    seconds: { windUp: 0.13, strike: 0.18, recover: 0.2 }, limb: 'leg', power: [28, 4],
  },
  uppercut: {
    windUp: pose(-24, -12, [48, -36, 90], [26, -46, 88], [-30, 40], [30, 140]),
    strike: pose(6, 6, [16, 2, 90], [-16, -22, 78], [150, 178], [-40, 10]),
    seconds: { windUp: 0.13, strike: 0.2, recover: 0.16 }, limb: 'arm', power: [8, 26],
  },
  flyingKick: {
    windUp: POSES.gather,
    strike: pose(22, -8, [92, 90, 165], [70, -70, 10], [-60, -25], [35, 120]),
    seconds: { windUp: 0.1, strike: 0.6, recover: 0.12 }, limb: 'leg', leap: [3.4, 3.5], power: [50, 12],
  },
};

// a kick from the crouch takes the legs out, lifting the foot first so the floor doesn't hold it back
type Leg = Pick<Pose, 'nearThigh' | 'nearShin' | 'nearFoot'>;
export const SWEEP: Record<'windUp' | 'strike', Leg> = {
  windUp: { nearThigh: 118, nearShin: 5, nearFoot: 90 },
  strike: { nearThigh: 84, nearShin: 80, nearFoot: 155 },
};

export const ATTACK_KINDS = Object.keys(ATTACKS) as AttackKind[];
