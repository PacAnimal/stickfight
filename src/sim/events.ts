import type { Body } from 'planck';
import type { AttackKind, Spot } from './attacks.ts';
import type { ItemKind } from './items.ts';
import type { Point } from './ragdoll.ts';
import type { BoneName } from './skeleton.ts';

export type Material = 'concrete' | 'wood' | 'leather' | 'rubber' | 'steel' | 'brass' | 'flesh';

// What just happened, for sounds and effects. Strength is the speed of the impact in m/s.
export type SimEvent = Point & { strength: number } & (
  | { kind: 'step' | 'land' | 'impact' | 'thud'; material: Material; spot?: Spot }
  | { kind: 'jump' | 'skid' | 'cry' | 'rack' }
  // bleed is a spurt, from a stump or, when it sprays that way in m/s, a nose
  | { kind: 'sever'; bone: BoneName }
  // nothing left of a head
  | { kind: 'burst' }
  | { kind: 'bleed'; spray?: Point }
  // a blade through somebody, and which way the blood goes
  | { kind: 'stab'; direction: number; out: boolean }
  | { kind: 'swing'; attack: AttackKind; weapon: ItemKind | null; round: boolean }
  | { kind: 'hit'; attack: AttackKind; weapon: ItemKind | null; material: Material; thrown: boolean; combo?: string; spot?: Spot }
  // others are the rest of a load of shot
  | { kind: 'shot'; weapon: ItemKind; to: Point; others: Point[] }
  | { kind: 'door'; open: boolean; kicked: boolean }
  | { kind: 'pickup' | 'drop'; item: ItemKind }
  // a crate to pieces, from its middle
  | { kind: 'smash'; direction: number; size: number; angle: number }
  // off a hot barrel, and how fast it drifts
  | { kind: 'smoke'; drift: Point; blown: boolean }
  // what he gets up to with nobody about
  | { kind: 'idle'; does: 'light' | 'spin' | 'snore' | 'strum' | 'knock' | 'found' }
  // off his head, at this speed
  | { kind: 'hat'; drift: Point }
  // the arrow, and which way the pieces go
  | { kind: 'shatter'; direction: number; middle: Point }
);

export const madeOf = (body: Body, material: Material): void => body.setUserData({ material });
export const materialOf = (body: Body): Material | null => (body.getUserData() as { material: Material } | null)?.material ?? null;
