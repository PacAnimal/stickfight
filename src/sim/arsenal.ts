import type { ItemKind } from './items.ts';
import { difficultyOf, hardnessOf } from './temper.ts';

// The difficulty each weapon first turns up at, always a whole one. Blunt ones come before sharp ones. Before that everybody has only his hands and feet.
export const DEBUTS: Record<ItemKind, number> = { extinguisher: 2, bat: 2, sword: 3, gun: 3, shotgun: 4, rifle: 5, sniper: 6, assault: 7 };
const MELEE: ItemKind[] = ['extinguisher', 'bat', 'sword'];
// how rare a weapon is when it is new, for one whole difficulty less and less so, and how rare melee weapons get in the end
const NEW = 0.3, OUTDATED = 0.25;
// how many of them have a weapon, once there are any, and where it is as hard as it gets
const ARMED = { least: 0.05, most: 0.62 };

export const isOut = (kind: ItemKind, hardness: number): boolean => difficultyOf(hardness) >= DEBUTS[kind];

export const armedShare = (hardness: number): number => isOut('extinguisher', hardness) ? ARMED.least + (ARMED.most - ARMED.least) * hardness : 0;

// what there is by then, the latest least of all
export function arsenal(hardness: number, among: readonly ItemKind[]): { kind: ItemKind; weight: number }[] {
  const known = (kind: ItemKind): number => Math.min(1, (hardness - hardnessOf(DEBUTS[kind])) / hardnessOf(2));
  return among.filter(kind => isOut(kind, hardness)).map(kind => ({ kind, weight: (NEW + (1 - NEW) * known(kind)) * (MELEE.includes(kind) ? 1 - (1 - OUTDATED) * hardness : 1) }));
}
