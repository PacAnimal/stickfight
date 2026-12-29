import type { Surface } from './events.ts';
import type { DecorKind } from './scenery.ts';

// the shops of a mall, and what is between them
export const SHOPS = ['concourse', 'supermarket', 'fashion', 'electronics', 'toys', 'arcade', 'foodcourt', 'stockroom'] as const;
export type Theme = (typeof SHOPS)[number] | 'bare' | 'office' | 'lounge' | 'kitchen' | 'library' | 'servers' | 'factory' | 'laboratory' | 'tunnel' | 'sewer' | 'walkway' | 'barracks' | 'bunker' | 'carpark' | 'works' | 'vault' | 'shaft' | 'washroom' | 'showers';
// no ordinary building has one
const ELSEWHERE = { after: Infinity, weight: 0 };
// after and until say how far along the way it turns up, from 0 to 1. rows are the things that stand side by side in it. piped ones have pipes along the ceiling, wherever they are. in one that repeats, the same thing may stand there twice in a row
interface Room { after: number; until?: number; weight: number; stands: DecorKind[]; hangs: DecorKind[]; rows?: DecorKind; dark: number; floor: Surface; piped?: true; repeats?: true }

export const ROOMS: Record<Theme, Room> = {
  bare: { after: 0, until: 0.26, weight: 3, stands: ['plant', 'stand', 'cooler'], hangs: ['picture', 'clock'], dark: 0, floor: 'floor' },
  office: { after: 0.13, weight: 3, stands: ['desk', 'desk', 'plant', 'cooler', 'shelf', 'vending', 'printer', 'printer'], hangs: ['picture', 'clock', 'screen', 'extinguisher', 'fusebox'], dark: 0.3, floor: 'carpet' },
  lounge: { after: 0.16, weight: 3, stands: ['armchair', 'aquarium', 'tallClock', 'statue', 'stand', 'plant', 'globe'], hangs: ['picture', 'clock'], dark: 0.4, floor: 'parquet' },
  kitchen: { after: 0.19, weight: 2, stands: ['stove', 'stove', 'fridge', 'cooler', 'shelf'], hangs: ['cupboard', 'cupboard', 'clock', 'extinguisher', 'fusebox'], dark: 0.3, floor: 'tiles' },
  library: { after: 0.22, weight: 3, stands: ['globe', 'armchair', 'tallClock', 'statue'], hangs: ['picture', 'clock'], rows: 'bookcase', dark: 0.4, floor: 'parquet' },
  servers: { after: 0.28, weight: 3, stands: ['console', 'console', 'cooler', 'printer'], hangs: ['screen', 'fusebox', 'junction', 'extinguisher'], rows: 'rack', dark: 0.7, floor: 'grating' },
  factory: { after: 0.33, weight: 3, stands: ['machine', 'machine', 'barrels', 'barrels', 'console'], hangs: ['pipes', 'pipes', 'fusebox', 'junction', 'extinguisher'], dark: 0.5, floor: 'floor', piped: true },
  laboratory: { after: 0.4, weight: 2, stands: ['bench', 'bench', 'console', 'aquarium', 'rack', 'printer'], hangs: ['screen', 'cupboard', 'pipes', 'extinguisher', 'fusebox', 'junction'], dark: 0.5, floor: 'tiles', piped: true },
  washroom: { after: 0.16, weight: 1.6, stands: ['cubicle', 'cubicle', 'cubicle', 'sink', 'sink', 'urinal'], hangs: ['clock', 'extinguisher'], dark: 0.3, floor: 'tiles', repeats: true },
  showers: { after: 0.3, weight: 1.2, stands: ['shower', 'shower', 'shower', 'shower', 'locker', 'sink'], hangs: ['clock'], dark: 0.3, floor: 'tiles', repeats: true },
  tunnel: { ...ELSEWHERE, stands: ['barrels', 'sandbags', 'pump'], hangs: ['pipes', 'pipes', 'fusebox', 'junction'], dark: 0.5, floor: 'wet', piped: true },
  sewer: { ...ELSEWHERE, stands: ['barrels', 'pump', 'barrels'], hangs: ['pipes', 'pipes', 'junction', 'warning'], dark: 0.5, floor: 'wet', piped: true },
  walkway: { ...ELSEWHERE, stands: ['plant', 'plant', 'armchair', 'statue', 'vending'], hangs: ['extinguisher'], dark: 0, floor: 'carpet' },
  barracks: { ...ELSEWHERE, stands: ['locker', 'locker', 'desk', 'sandbags'], hangs: ['clock', 'warning', 'extinguisher', 'fusebox'], rows: 'bunk', dark: 0.3, floor: 'parquet' },
  bunker: { ...ELSEWHERE, stands: ['sandbags', 'sandbags', 'locker', 'console', 'barrels'], hangs: ['warning', 'fusebox', 'junction', 'pipes', 'screen'], dark: 0.4, floor: 'floor' },
  carpark: { ...ELSEWHERE, stands: ['barrels', 'pump'], hangs: ['warning', 'extinguisher', 'pipes', 'fusebox', 'junction'], rows: 'car', dark: 0.5, floor: 'street' },
  works: { ...ELSEWHERE, stands: ['pump', 'pump', 'transformer', 'transformer', 'machine', 'barrels'], hangs: ['pipes', 'pipes', 'pipes', 'fusebox', 'junction', 'warning'], dark: 0.5, floor: 'grating' },
  concourse: { ...ELSEWHERE, stands: ['seat', 'palm', 'directory', 'gumball', 'photoBooth', 'atm', 'rocket', 'seat', 'vending'], hangs: ['banner', 'banner', 'neon', 'extinguisher', 'clock'], dark: 0, floor: 'tiles' },
  supermarket: { ...ELSEWHERE, stands: ['freezer', 'freezer', 'storeShelf', 'pallet'], hangs: ['banner', 'neon'], rows: 'storeShelf', dark: 0.1, floor: 'tiles', repeats: true },
  fashion: { ...ELSEWHERE, stands: ['clothesRack', 'mannequin', 'shoeWall', 'mannequin', 'perfume', 'clothesRack'], hangs: ['neon', 'banner', 'mirror'], dark: 0.1, floor: 'carpet', repeats: true },
  electronics: { ...ELSEWHERE, stands: ['storeShelf', 'printer', 'rack', 'desk'], hangs: ['tvWall', 'tvWall', 'screen', 'neon'], dark: 0.3, floor: 'carpet' },
  toys: { ...ELSEWHERE, stands: ['toyShelf', 'toyShelf', 'rocket', 'gumball', 'claw', 'globe'], hangs: ['neon', 'banner'], dark: 0.1, floor: 'carpet' },
  arcade: { ...ELSEWHERE, stands: ['claw', 'gumball', 'photoBooth', 'rocket'], hangs: ['neon', 'neon', 'screen'], rows: 'arcade', dark: 0.7, floor: 'carpet' },
  foodcourt: { ...ELSEWHERE, stands: ['cafeTable', 'cafeTable', 'burgerBar', 'cafeTable', 'fridge', 'stove', 'vending'], hangs: ['menu', 'neon', 'extinguisher'], dark: 0, floor: 'tiles', repeats: true },
  stockroom: { ...ELSEWHERE, stands: ['pallet', 'pallet', 'storeShelf', 'barrels', 'pallet'], hangs: ['pipes', 'fusebox', 'extinguisher', 'warning'], dark: 0.6, floor: 'floor', piped: true, repeats: true },
  // what is between two floors
  shaft: { ...ELSEWHERE, stands: [], hangs: [], dark: 0, floor: 'grating' },
  vault: { ...ELSEWHERE, stands: ['console', 'bench', 'rack', 'transformer'], hangs: ['screen', 'warning', 'pipes', 'fusebox', 'junction'], rows: 'tank', dark: 0.5, floor: 'tiles' },
};
