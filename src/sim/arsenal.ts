import type { ItemKind } from './items.ts';
import { LEVELS } from './temper.ts';

// The difficulty each weapon first turns up at, halfway through one where it is not whole. Before that everybody has only his hands and feet.
export const DEBUTS: Record<ItemKind, number> = { extinguisher: 2, bat: 2.33, sword: 2.67, gun: 3, shotgun: 4, rifle: 5, sniper: 6, assault: 7 };
const MELEE: ItemKind[] = ['extinguisher', 'bat', 'sword'];
// how much likelier the latest one is than the rest, and how rare melee weapons get in the end
const LATEST = 2.5, OUTDATED = 0.25;
// how many of them have a weapon, once there are any, and where it is as hard as it gets
const ARMED = { least: 0.15, most: 0.62 };

const difficulty = (hardness: number): number => 1 + hardness * LEVELS;

export const isOut = (kind: ItemKind, hardness: number): boolean => difficulty(hardness) >= DEBUTS[kind];

export const armedShare = (hardness: number): number => isOut('extinguisher', hardness) ? ARMED.least + (ARMED.most - ARMED.least) * hardness : 0;

// what there is by then, the latest first of all
export function arsenal(hardness: number, among: readonly ItemKind[]): { kind: ItemKind; weight: number }[] {
  const out = among.filter(kind => isOut(kind, hardness)), latest = Math.max(...out.map(kind => DEBUTS[kind]));
  return out.map(kind => ({ kind, weight: (DEBUTS[kind] === latest ? LATEST : 1) * (MELEE.includes(kind) ? 1 - (1 - OUTDATED) * hardness : 1) }));
}
