import type { Theme } from './rooms.ts';

// What lies under the ground, from the top down. Every number is a range or a chance, the seed does the rest.
export interface Zone { themes: Theme[]; floors: [least: number, most: number]; rooms: [least: number, most: number]; height: [least: number, most: number]; slab: number; dark: number }

export const BUNKER: Zone = { themes: ['bunker', 'bunker', 'bunker', 'barracks', 'barracks', 'servers', 'showers', 'washroom'], floors: [1, 3], rooms: [6, 11], height: [3, 3], slab: 0.6, dark: 0.25 };
const LABS: Zone = { themes: ['laboratory', 'laboratory', 'vault', 'office', 'servers', 'library', 'washroom'], floors: [1, 3], rooms: [6, 12], height: [3, 3.3], slab: 0.24, dark: 0.3 };
const CAR_PARK: Zone = { themes: ['carpark'], floors: [1, 2], rooms: [16, 30], height: [3, 3], slab: 0.4, dark: 0.55 };
const WORKS: Zone = { themes: ['works', 'works', 'factory'], floors: [1, 3], rooms: [9, 18], height: [3.2, 4.6], slab: 0.24, dark: 0.6 };
const TECH: Zone = { themes: ['servers', 'servers', 'works', 'office', 'washroom'], floors: [1, 2], rooms: [7, 13], height: [3, 3.4], slab: 0.24, dark: 0.5 };
const SECRET: Zone = { themes: ['vault', 'vault', 'vault', 'laboratory', 'laboratory', 'servers', 'showers'], floors: [2, 3], rooms: [6, 14], height: [3, 4], slab: 0.4, dark: 0.5 };

// in this order the first time, now and then without one of them
export const ZONES: readonly Zone[] = [LABS, CAR_PARK, WORKS, TECH, SECRET];
// and then these over and over, for as long as he goes on down
export const DEEPER: readonly Zone[] = [SECRET, SECRET, WORKS, TECH, LABS];
export const SKIPPED = 0.15;
