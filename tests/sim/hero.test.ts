import { describe, expect, it } from 'vitest';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { Hero } from '../../tools/hero.ts';

// Plays for that long with the real keys, against everybody, with only the health he has
function played(seed: number, seconds: number, buildings?: number, enough: (sim: Simulation, hero: Hero) => boolean = () => false): { sim: Simulation; hero: Hero; gate: number; furthest: number; kills: number } {
  const sim = new Simulation({ level: true, seed, ...(buildings !== undefined && { buildings }) }), hero = new Hero(), dead = new Set<object>();
  let gate = Infinity, furthest = 0;
  for (let i = 0; i < seconds / STEP && !enough(sim, hero); i++) {
    sim.step(hero.press(sim));
    const { x } = sim.stickman.ragdoll.centre();
    furthest = Math.max(furthest, x);
    if (gate === Infinity && sim.level!.complex && x > sim.level!.complex.from) gate = hero.deaths;
    for (const { figure } of sim.crew) if (figure.dead) dead.add(figure);
  }
  return { sim, hero, gate, furthest, kills: dead.size };
}

describe('somebody who only knows the keys', () => {
  // one fight more or less decides whether he gets there in time, so the levels count together
  it('fights his way through the gate and down into the complex', () => {
    const under = (sim: Simulation, hero: Hero): boolean => hero.used.length > 0 && sim.stickman.ragdoll.centre().y < sim.level!.complex!.y;
    const levels = [2, 4, 6, 10].map(seed => played(seed, 180, 0, under));
    for (const { hero, gate, kills } of levels) {
      expect(gate).toBeLessThanOrEqual(1);
      expect(hero.deaths).toBeLessThan(5);
      expect(kills).toBeGreaterThan(5 * hero.deaths);
    }
    // hard, but not hopeless
    expect(levels.reduce((sum, { hero }) => sum + hero.deaths, 0)).toBeGreaterThan(0);
    expect(levels.filter(({ sim, hero }) => under(sim, hero)).length).toBeGreaterThanOrEqual(3);
  }, 120_000);

  it('gets well into the first buildings without dying much', () => {
    const levels = [1, 2, 3, 4, 5, 6].map(seed => played(seed, 120));
    for (const { furthest } of levels) expect(furthest).toBeGreaterThan(55);
    expect(levels.reduce((sum, { hero }) => sum + hero.deaths, 0) / levels.length).toBeLessThan(1.5);
  }, 120_000);

  it('walks over to a health kit when he is hurt and nobody is about, and uses it', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero();
    sim.build({ fittings: [{ kind: 'healthKit', x: 2.5, y: 0 }] });
    sim.stickman.health = 30;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    for (let i = 0; i < 8 / STEP; i++) sim.step(hero.press(sim));
    expect(hero.kits).toBeGreaterThan(0);
    expect(sim.stickman.health).toBeGreaterThan(60);
  });

  it('plays the same level the same way every time', () => {
    const end = (): unknown => played(3, 15, 0).sim.stickman.ragdoll.centre();
    expect(end()).toEqual(end());
  }, 60_000);
});

it('blows and bullets do less to him in a level, but not in the arena', () => {
  expect(new Simulation({ level: true, seed: 1 }).stickman.feels).toBeLessThan(1);
  expect(new Simulation({}).stickman.feels).toBe(1);
});
