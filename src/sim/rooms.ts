import type { DecorKind } from './scenery.ts';

export type Theme = 'bare' | 'office' | 'lounge' | 'kitchen' | 'library' | 'servers' | 'factory' | 'laboratory';
// after and until say how far along the way it turns up, from 0 to 1. rows are the things that stand side by side in it
interface Room { after: number; until?: number; weight: number; stands: DecorKind[]; hangs: DecorKind[]; rows?: DecorKind; dark: number }

export const ROOMS: Record<Theme, Room> = {
  bare: { after: 0, until: 0.26, weight: 3, stands: ['plant', 'stand', 'cooler'], hangs: ['picture', 'clock'], dark: 0 },
  office: { after: 0.13, weight: 3, stands: ['desk', 'desk', 'plant', 'cooler', 'shelf', 'vending'], hangs: ['picture', 'clock', 'screen', 'extinguisher'], dark: 0.3 },
  lounge: { after: 0.16, weight: 3, stands: ['armchair', 'aquarium', 'tallClock', 'statue', 'stand', 'plant', 'globe'], hangs: ['picture', 'clock'], dark: 0.4 },
  kitchen: { after: 0.19, weight: 2, stands: ['stove', 'stove', 'fridge', 'cooler', 'shelf'], hangs: ['cupboard', 'cupboard', 'clock', 'extinguisher'], dark: 0.3 },
  library: { after: 0.22, weight: 3, stands: ['globe', 'armchair', 'tallClock', 'statue'], hangs: ['picture', 'clock'], rows: 'bookcase', dark: 0.4 },
  servers: { after: 0.28, weight: 3, stands: ['console', 'console', 'cooler'], hangs: ['screen', 'fusebox', 'extinguisher'], rows: 'rack', dark: 0.7 },
  factory: { after: 0.33, weight: 3, stands: ['machine', 'machine', 'barrels', 'barrels', 'console'], hangs: ['pipes', 'pipes', 'fusebox', 'extinguisher'], dark: 0.5 },
  laboratory: { after: 0.4, weight: 2, stands: ['bench', 'bench', 'console', 'aquarium', 'rack'], hangs: ['screen', 'cupboard', 'pipes', 'extinguisher'], dark: 0.5 },
};
