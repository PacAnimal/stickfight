import { describe, expect, it } from 'vitest';
import { PAINKILLERS } from '../../src/sim/painkillers.ts';
import type { Playtester } from '../../src/sim/playtester.ts';
import type { Decor } from '../../src/sim/scenery.ts';
import { MAX_HEALTH, type Stickman } from '../../src/sim/stickman.ts';
import { cabinetDoor } from '../../src/render/furniture.ts';
import { Level } from '../../src/sim/level.ts';
import { alone, eventsOf, expectIntact } from './helpers.ts';

const beside = (pills: number, has = 0): { player: Playtester; him: Stickman; cabinet: Decor } => {
  const player = alone(), { sim } = player, him = sim.stickman;
  sim.build({ fittings: [{ kind: 'medicineCabinet', x: player.now.centre.x + 0.2, y: 0, pills }] });
  him.painkillers = has;
  player.wait(0.3);
  return { player, him, cabinet: sim.decor[0]! };
};
const wounded = (health: number, bottles = PAINKILLERS.most): { player: Playtester; him: Stickman } => {
  const player = alone(), him = player.sim.stickman;
  him.health = health;
  him.painkillers = bottles;
  return { player, him };
};
const deeds = ({ frames }: Playtester): string[] => eventsOf(frames, 'pills').map(({ does }) => does);

describe('a medicine cabinet', () => {
  it('is opened with space, and he takes what is in it along', () => {
    const { player, him, cabinet } = beside(2);
    player.tap('interact');
    player.wait(0.8);
    expect(him.painkillers).toBe(2);
    expect(cabinet).toMatchObject({ pills: 0, open: true, broken: false });
    expect(deeds(player)).toEqual(['open', 'take']);
    expectIntact(player.frames);
  });

  it('keeps what he has no room for', () => {
    const { player, him, cabinet } = beside(3, 2);
    player.tap('interact');
    player.wait(0.8);
    expect(him.painkillers).toBe(PAINKILLERS.most);
    expect(cabinet.pills).toBe(2);
    player.tap('interact');
    player.wait(0.8);
    expect(cabinet.pills).toBe(2);
    expect(deeds(player)).toEqual(['open', 'take']);
  });

  it('still has them in it after somebody has smashed it', () => {
    const { player, him, cabinet } = beside(1);
    player.sim.smash(cabinet, 1);
    player.wait(0.1);
    player.sim.smash(cabinet, 1);
    player.wait(0.3);
    expect(cabinet.broken).toBe(true);
    player.tap('interact');
    player.wait(0.8);
    expect(him.painkillers).toBe(1);
  });

  it('shows the bottles only once it is open', () => {
    const { cabinet } = beside(3), shut = cabinetDoor(cabinet).length;
    cabinet.open = true;
    expect(cabinetDoor(cabinet).length).toBeGreaterThan(shut + 20);
  });

  it('hangs in most bathrooms, and in some other rooms', () => {
    const levels = Array.from({ length: 12 }, (_, i) => {
      const level = new Level(i + 1);
      const fittings = [];
      for (let x = 20; x < 700; x += 20) fittings.push(...level.grow(x, -60)?.fittings ?? []);
      return { level, cabinets: fittings.filter(({ kind }) => kind === 'medicineCabinet') };
    });
    const rooms = levels.flatMap(({ level, cabinets }) => level.interiors.map(room => ({ room, has: cabinets.some(({ x, y }) => x > room.from && x < room.to && y === room.y) })));
    const share = (washes: boolean): number => {
      const these = rooms.filter(({ room: { theme } }) => (theme === 'washroom' || theme === 'showers') === washes);
      return these.filter(({ has }) => has).length / these.length;
    };
    expect(share(true)).toBeGreaterThan(0.45);
    expect(share(false)).toBeGreaterThan(0.03);
    expect(share(false)).toBeLessThan(0.4);
  });

  it('holds one bottle, or now and then two', () => {
    const held = Array.from({ length: 40 }, (_, i) => {
      const level = new Level(i + 1), found: number[] = [];
      for (let x = 20; x < 700; x += 20) found.push(...(level.grow(x, -60)?.fittings ?? []).filter(({ kind }) => kind === 'medicineCabinet').map(({ pills }) => pills!));
      return found;
    }).flat();
    expect(new Set(held)).toEqual(new Set([1, 2]));
    expect(held.length).toBeGreaterThan(200);
    const two = held.filter(pills => pills === 2).length / held.length;
    expect(two).toBeGreaterThan(0.13);
    expect(two).toBeLessThan(0.27);
  });
});

describe('painkillers', () => {
  it('work slowly, up to a point', () => {
    const { player, him } = wounded(30);
    player.tap('painkiller');
    expect(him.painkillers).toBe(2);
    expect(him.health).toBeLessThan(31);
    expect(him.health + him.relief).toBeCloseTo(30 + PAINKILLERS.heals, 1);
    player.wait(2);
    expect(him.health).toBeCloseTo(30 + 2 * PAINKILLERS.pace, 0);
    player.wait(12);
    expect(him.health).toBeCloseTo(30 + PAINKILLERS.heals, 1);
    expect(him.relief).toBeCloseTo(0, 5);
    expect(deeds(player)).toEqual(['swallow']);
  });

  it('are worth a quarter of his health each, and work no faster for being more', () => {
    const after = (bottles: number): { health: number; goal: number } => {
      const { player, him } = wounded(10);
      for (let i = 0; i < bottles; i++) {
        player.tap('painkiller');
        player.wait(0.1);
      }
      player.wait(3 - player.sim.time);
      return { health: him.health, goal: him.health + him.relief };
    };
    const one = after(1), three = after(3);
    expect(one.goal).toBeCloseTo(10 + MAX_HEALTH / 4, 5);
    expect(three.goal).toBeCloseTo(10 + 3 * MAX_HEALTH / 4, 5);
    expect(three.health).toBeCloseTo(one.health, 5);
  });

  it('add up, but not to more than all there is', () => {
    const { player, him } = wounded(60);
    player.tap('painkiller');
    player.wait(0.1);
    player.tap('painkiller');
    player.wait(0.1);
    expect(him.health + him.relief).toBeCloseTo(MAX_HEALTH, 5);
    player.tap('painkiller');
    expect(him.painkillers).toBe(1);
  });

  it('are kept when there is nothing wrong with him', () => {
    const { player, him } = wounded(MAX_HEALTH);
    player.tap('painkiller');
    expect(him.painkillers).toBe(3);
  });

  it('get him less far when he is hit', () => {
    const { player, him } = wounded(60);
    player.tap('painkiller');
    const before = { health: him.health, goal: him.health + him.relief };
    him.hurt({ damage: 20, launch: [0, 0], spin: 0, knockdown: false }, 1, player.sim);
    expect(before.health - him.health).toBeCloseTo(20, 5);
    expect(before.goal - him.health - him.relief).toBeCloseTo(20, 5);
  });

  it('do not save him from what kills him', () => {
    const { player, him } = wounded(10);
    player.tap('painkiller');
    him.hurt({ damage: 25, launch: [0, 0], spin: 0, knockdown: true }, 1, player.sim);
    player.wait(3);
    expect(him.dead).toBe(true);
    expect(him.health).toBe(0);
    expect(him.relief).toBe(0);
  });

  it.each([undefined, 'gun', 'rifle', 'sword'] as const)('go to his mouth with %s in his hand', weapon => {
    const { player, him } = wounded(40);
    if (weapon) him.take(player.sim['lay'](weapon, 0));
    player.wait(0.5);
    player.tap('painkiller');
    player.wait(0.45);
    const hand = him.ragdoll.end(`${him.swallowing!}Forearm`, 'end'), { at } = him.mouth();
    expect(Math.hypot(hand.x - at.x, hand.y - at.y)).toBeLessThan(0.2);
    player.wait(1);
    expect(him.swallowing).toBe(null);
    expectIntact(player.frames);
  });

  it('take nothing from somebody with more health than most', () => {
    const { player, him } = wounded(500);
    player.wait(0.5);
    expect(him.health).toBe(500);
    expect(him.relief).toBe(0);
  });

  it('can be taken on the run', () => {
    const { player, him } = wounded(40);
    player.play('run 0.05, right 0.4');
    player.hold(['right', 'painkiller'], 0.3);
    expect(him.relief).toBeGreaterThan(0);
    expect(player.now.action).toBe('walk');
  });
});
