import { describe, expect, it } from 'vitest';
import type { Surface } from '../../src/sim/events.ts';
import { Level } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { ROOMS, type Theme } from '../../src/sim/rooms.ts';
import { cueFor, layersOf } from '../../src/render/sounds.ts';
import { alone, eventsOf } from './helpers.ts';

const SURFACES: Surface[] = ['floor', 'carpet', 'parquet', 'tiles', 'grating', 'street', 'wet', 'stairs', 'rung', 'crate'];
const heard = (surface: Surface, kind: 'step' | 'land' = 'step') => layersOf(cueFor({ kind, x: 0, y: 0, strength: 3, material: 'concrete', surface })!).flatMap(({ sounds }) => sounds);

describe('footsteps', () => {
  it('sound different on every surface, and never the same twice in a row by necessity', () => {
    const all = SURFACES.map(surface => heard(surface).join());
    expect(new Set(all).size).toBe(SURFACES.length);
    for (const surface of SURFACES.filter(one => one !== 'crate')) expect(heard(surface).length, surface).toBeGreaterThan(1);
    expect(new Set(SURFACES.map(surface => heard(surface, 'land').join())).size).toBe(SURFACES.length);
  });

  it('are on whatever the room has for a floor', () => {
    const { sim } = new Playtester({ props: false, seed: 1, level: true }), level = sim.level!;
    for (const theme of Object.keys(ROOMS) as Theme[]) {
      level.interiors.unshift({ from: -1000, to: -900, y: 0, top: 3, dark: false, style: 0, theme });
      expect(sim.surfaceAt({ x: -950, y: 0.05 }, 'concrete'), theme).toBe(ROOMS[theme].floor);
      level.interiors.shift();
    }
    expect(sim.surfaceAt({ x: -950, y: 0.05 }, 'concrete')).toBe('street');
    expect(sim.surfaceAt({ x: -950, y: 0.05 }, 'wood')).toBe('crate');
    expect(sim.surfaceAt({ x: -950, y: 0.05 }, 'steel')).toBe('rung');
  });

  it('are plain in the old room', () => {
    const steps = eventsOf(alone().hold('right', 1), 'step');
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.every(({ surface }) => surface === 'floor')).toBe(true);
  });

  it('are those of the stairs on the stairs, and of the street before them', () => {
    const seed = Array.from({ length: 30 }, (_, i) => i + 1).find(one => {
      const level = new Level(one);
      level.grow(120);
      return level.flights.some(({ from, up }) => from < 100 && up > 0);
    })!;
    const player = new Playtester({ props: false, seed, level: true }), { sim } = player;
    for (let x = 0; x < 120; x += 20) sim.level!.grow(x);
    const { from, low, to, high } = sim.level!.flights.find(({ up }) => up > 0)!;
    expect(sim.surfaceAt({ x: (from + to) / 2, y: (low + high) / 2 }, 'concrete')).toBe('stairs');
    expect(sim.surfaceAt({ x: from - 0.5, y: low }, 'concrete')).not.toBe('stairs');
  });
});
