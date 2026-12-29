import { describe, expect, it } from 'vitest';
import type { Item } from '../../src/sim/items.ts';
import { Level } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { MAX_HEALTH, type Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact } from './helpers.ts';

const seeds = Array.from({ length: 30 }, (_, i) => (i + 1) ** 3 * 37 + 1);

const alone = (seed: number): Playtester => new Playtester({ props: false, seed });
const armed = (seed = 1): { player: Playtester; him: Stickman; gun: Item } => {
  const player = alone(seed), { sim } = player, gun = sim['lay']('sniper', 0);
  sim.stickman.take(gun);
  player.wait(0.3);
  return { player, him: sim.stickman, gun };
};
// one of them with it, that far off. facing him already
const marksman = (off: number, { seed = 1, hard = 0.5 }: { seed?: number; hard?: number } = {}): { player: Playtester; him: Stickman; foe: Stickman } => {
  const player = alone(seed), { sim } = player, foe = sim.sendIn({ x: player.now.centre.x + off, armed: 'sniper', hard });
  foe.grenades = 0;
  return { player, him: sim.stickman, foe };
};
const untilLit = (player: Playtester, foe: Stickman): void => {
  for (let i = 0; i < 400 && !player.sim.laser(foe); i++) player.wait(1 / 120);
  expect(player.sim.laser(foe)).not.toBe(null);
};

describe('a sniper rifle', () => {
  it('holds four to six rounds', () => {
    const loads = seeds.map(seed => alone(seed).sim['lay']('sniper', 0).rounds);
    expect(Math.min(...loads)).toBe(4);
    expect(Math.max(...loads)).toBe(6);
    expect(new Set(loads).size).toBe(3);
  });

  it.each([1.8, 3, 5])('kills anybody with one shot from %f m, whatever his health', off => {
    const { player, him, gun } = armed(), foe = player.sim.sendIn({ x: player.now.centre.x + off, fights: false, health: 1000 }), { rounds } = gun;
    player.wait(0.5);
    player.tap('lightPunch');
    player.wait(0.6);
    expect(foe.dead).toBe(true);
    expect(gun.rounds).toBe(rounds - 1);
    expect(him.holding).toBe(gun);
    expect(eventsOf(player.frames, 'rack')).toMatchObject([{ bolt: true }]);
    expectIntact(player.frames);
  });

  it('kills with a shot in the leg too', () => {
    const { player } = armed(), foe = player.sim.sendIn({ x: player.now.centre.x + 3, fights: false, health: 1000 });
    Object.defineProperty(player.sim.stickman, 'planShots', { value: () => ['leg'] });
    player.wait(0.5);
    player.tap('lightPunch');
    player.wait(0.5);
    expect(foe.dead).toBe(true);
  });

  it('has to be worked between two shots', () => {
    const { player } = armed();
    for (let i = 0; i < 10; i++) player.play('lightPunch 0.05, wait 0.15');
    expect(eventsOf(player.frames, 'shot').length).toBeLessThanOrEqual(3);
  });

  it('is carried by some of them further on, and never locked up in a cabinet', () => {
    const kinds = (seed: number) => {
      const level = new Level(seed), all = [];
      for (let x = 20; x < 840; x += 20) {
        const stretch = level.grow(x, -60);
        if (stretch) all.push(...stretch.posts.map(({ armed: kind }) => kind));
        expect(stretch?.fittings.some(({ holds }) => holds === 'sniper') ?? false).toBe(false);
      }
      return all.filter(kind => kind === 'sniper').length;
    };
    const found = seeds.map(kinds);
    // three levels in four, over many of them
    expect(found.filter(count => count > 0).length / found.length).toBeGreaterThan(0.6);
  });
});

describe('an enemy with a sniper rifle', () => {
  it('shows a red laser for a good while before he fires, and hits for most of what he has', () => {
    for (const seed of [1, 2, 3]) {
      const { player, him, foe } = marksman(5, { seed });
      let lit = 0;
      for (let i = 0; i < 900 && eventsOf(player.frames, 'shot').length === 0; i++) {
        player.wait(1 / 120);
        if (player.sim.laser(foe)) lit++;
      }
      player.wait(0.1);
      expect(lit / 120, `seed ${seed}`).toBeGreaterThan(0.95);
      expect(him.health, `seed ${seed}`).toBeCloseTo(MAX_HEALTH - 80, 5);
      expect(eventsOf(player.frames, 'laser')).toHaveLength(1);
      expect(player.sim.laser(foe)).toBe(null);
    }
  });

  it('warns him long enough however hard the game has got', () => {
    const { player, foe } = marksman(5, { hard: 1 });
    let lit = 0;
    for (let i = 0; i < 900 && eventsOf(player.frames, 'shot').length === 0; i++) {
      player.wait(1 / 120);
      if (player.sim.laser(foe)) lit++;
    }
    expect(lit / 120).toBeGreaterThan(0.95);
  });

  it('has the laser on him, from under the barrel', () => {
    const { player, him, foe } = marksman(5);
    untilLit(player, foe);
    player.wait(0.5);
    const { from, to } = player.sim.laser(foe)!, chest = him.aimPoint('chest'), gun = foe.holding!;
    expect(Math.hypot(to.x - chest.x, to.y - chest.y)).toBeLessThan(0.35);
    expect(from.y).toBeLessThan(gun.muzzle().y);
    expect(Math.abs(from.x - gun.position().x)).toBeLessThan(0.5);
  });

  it('holds still just before he fires, and misses somebody who ducks then', () => {
    for (const seed of [1, 2, 3]) {
      const { player, him, foe } = marksman(5, { seed });
      untilLit(player, foe);
      let before = -1;
      for (let i = 0; i < 400 && foe.sights!.y !== before; i++) {
        before = foe.sights!.y;
        player.wait(1 / 120);
      }
      for (let i = 0; i < 400 && eventsOf(player.frames, 'shot').length === 0; i++) player.hold('down', 1 / 120);
      player.hold('down', 0.1);
      expect(eventsOf(player.frames, 'shot')).toHaveLength(1);
      expect(him.health, `seed ${seed}`).toBe(MAX_HEALTH);
    }
  });

  it('never fires once somebody has killed him first', () => {
    const { player, foe } = marksman(5);
    untilLit(player, foe);
    foe.hurt({ damage: 1000, launch: [1, 1], spin: 0, knockdown: true }, 1, player.sim);
    player.wait(3);
    expect(player.sim.laser(foe)).toBe(null);
    expect(eventsOf(player.frames, 'shot')).toHaveLength(0);
  });

  it('fires from further off than anybody else', () => {
    const { player, foe } = marksman(7);
    player.wait(5);
    expect(eventsOf(player.frames, 'shot').length).toBeGreaterThan(0);
    expect(Math.abs(foe.ragdoll.centre().x - player.now.centre.x)).toBeGreaterThan(4.5);
  });
});
