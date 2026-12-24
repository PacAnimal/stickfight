import type { Body } from 'planck';
import type { AttackKind } from './attacks.ts';
import type { ItemKind } from './items.ts';
import type { Point } from './ragdoll.ts';

export type Material = 'concrete' | 'wood' | 'leather' | 'rubber' | 'steel' | 'brass';

// What just happened, for sounds and effects. Strength is the speed of the impact in m/s.
export type SimEvent = Point & { strength: number } & (
  | { kind: 'step' | 'land' | 'impact' | 'thud'; material: Material }
  | { kind: 'jump' }
  | { kind: 'swing'; attack: AttackKind; weapon: ItemKind | null }
  | { kind: 'hit'; attack: AttackKind; weapon: ItemKind | null; material: Material }
  | { kind: 'shot'; to: Point }
  | { kind: 'door'; open: boolean }
  | { kind: 'pickup' | 'drop'; item: ItemKind }
);

export const madeOf = (body: Body, material: Material): void => body.setUserData({ material });
export const materialOf = (body: Body): Material | null => (body.getUserData() as { material: Material } | null)?.material ?? null;
