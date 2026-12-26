// lengths were measured with the figure 253 px tall
const METRES_PER_PX = 1.75 / 253;

export const LIMB_RADIUS = 8.5 * METRES_PER_PX;
export const HEAD_RADIUS = 28.2 * METRES_PER_PX;

export const BONE_NAMES = [
  'torso', 'head',
  'nearThigh', 'nearShin', 'nearFoot', 'farThigh', 'farShin', 'farFoot',
  'nearUpperArm', 'nearForearm', 'farUpperArm', 'farForearm',
] as const;

export type BoneName = (typeof BONE_NAMES)[number];
// a whole arm or leg, by where it is attached
export type Limb = 'nearUpperArm' | 'farUpperArm' | 'nearThigh' | 'farThigh';

export interface Bone {
  parent: BoneName | null;
  // which end of the parent this bone hangs from
  attach: 'start' | 'end';
  length: number;
  mass: number;
  // allowed angle relative to the parent when facing right, in degrees
  limits: [number, number];
  maxTorque: number;
}

const bone = (parent: BoneName | null, attach: Bone['attach'], px: number, mass: number, limits: [number, number], maxTorque: number): Bone =>
  ({ parent, attach, length: px * METRES_PER_PX, mass, limits, maxTorque });

const thigh = bone('torso', 'end', 52.2, 8, [-70, 145], 500);
const upperArm = bone('torso', 'start', 49.3, 1.8, [-130, 200], 400);

// the torso runs neck to hip, every other bone runs away from the torso
export const SKELETON: Record<BoneName, Bone> = {
  torso: bone(null, 'start', 80.5, 26, [0, 0], 0),
  head: bone('torso', 'start', 30, 6, [-42, 44], 140),
  nearThigh: thigh,
  nearShin: bone('nearThigh', 'end', 58.2, 4.5, [-155, 8], 500),
  nearFoot: bone('nearShin', 'end', 24.8, 1.5, [-5, 140], 200),
  farThigh: thigh,
  farShin: bone('farThigh', 'end', 58.2, 4.5, [-155, 8], 500),
  farFoot: bone('farShin', 'end', 24.8, 1.5, [-5, 140], 200),
  nearUpperArm: upperArm,
  nearForearm: bone('nearUpperArm', 'end', 49.6, 1.4, [-8, 165], 260),
  farUpperArm: upperArm,
  farForearm: bone('farUpperArm', 'end', 49.6, 1.4, [-8, 165], 260),
};
