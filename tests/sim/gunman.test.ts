import { describe, expect, it } from 'vitest';
import { GUN_THROW } from '../../src/sim/attacks.ts';
import { ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

function gunman(x: number, seed = 1): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false, seed });
  player.wait(0.2);
  return { player, foe: player.sim.sendIn({ x, armed: 'gun' }) };
}
const untilHeAims = (player: Playtester, foe: Stickman): void => {
  for (let i = 0; i < 1200 && !foe.sights; i++) player.wait(1 / 120);
  expect(foe.sights).not.toBeNull();
};

describe.each([['right', 1], ['left', -1]] as const)('an enemy with a pistol, from the %s', (_, side) => {
  it('levels it where he can be seen to, and only then fires', () => {
    for (const seed of [1, 2, 3]) {
      const { player, foe } = gunman(side * 6, seed);
      untilHeAims(player, foe);
      const from = player.now.time, frames: Frame[] = [];
      while (eventsOf(frames, 'shot').length === 0 && player.now.time - from < 3) {
        frames.push(...player.wait(1 / 120));
        if (player.now.time - from > 0.4 && foe.action === 'idle') expect(Math.abs(foe.holding!.direction().y)).toBeLessThan(0.25);
      }
      expect(player.now.time - from).toBeGreaterThan(0.7);
      expect(eventsOf(frames, 'impact')).toMatchObject([{ material: 'flesh', spot: 'chest' }]);
      expect(player.now.health).toBe(66);
      expectIntact(player.frames);
    }
  });

  it('misses somebody who ducks in time', () => {
    const { player, foe } = gunman(side * 6);
    untilHeAims(player, foe);
    const at = player.now.time;
    while (player.now.time - at < 0.72) player.wait(1 / 120);
    const frames = player.play('down 0.6');
    expect(eventsOf(frames, 'shot')).toHaveLength(1);
    expect(player.now.health).toBe(100);
  });

  it('hits with it up close', () => {
    const { player, foe } = gunman(side * 0.9), frames = player.wait(2.5);
    expect(eventsOf(frames, 'shot')).toHaveLength(0);
    expect(eventsOf(frames, 'hit')[0]).toMatchObject({ weapon: 'gun' });
    expect(foe.holding?.kind).toBe('gun');
  });
});

it('never kills with one bullet, and takes a while about it', () => {
  const { player } = gunman(5);
  player.wait(4);
  expect(player.now.health).toBeGreaterThan(0);
  expect(player.sim.stickman.lame).toBeNull();
});

it('forgets about aiming when he is hit, and leaves the gun behind when he dies', () => {
  const { player, foe } = gunman(4);
  untilHeAims(player, foe);
  foe.hurt({ damage: 5, launch: [0.5, 0], spin: 0, knockdown: false }, 1, player.sim);
  player.wait(0.05);
  expect(foe.sights).toBeNull();
  foe.hurt({ damage: 100, launch: [1, 1], spin: 1, knockdown: true }, 1, player.sim);
  player.wait(1);
  expect(player.sim.items.some(item => item.kind === 'gun' && !item.held)).toBe(true);
});

it('his bullets do not stop in his friends', () => {
  const { player } = gunman(5);
  const friend = player.sim.sendIn({ x: 2, fights: false });
  // too busy to fight, so it is the gunman's turn
  for (let i = 0; i < 30; i++) {
    friend.hurt({ damage: 0, launch: [0, 0], spin: 0, knockdown: false }, 1, player.sim);
    player.wait(0.1);
  }
  expect(friend.health).toBe(100);
  expect(player.now.health).toBeLessThan(100);
});

it('is a rare sight', () => {
  let met = 0, armed = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const player = new Playtester({ props: false, enemy: { x: 5 }, seed });
    expect(player.sim.enemy!.holding).toBeNull();
    for (let i = 0; i < 12; i++) {
      const { enemy } = player.sim;
      player.sim.stickman.revive();
      enemy!.hurt({ damage: 100, launch: [1, 1], spin: 1, knockdown: true }, 1, player.sim);
      for (let step = 0; step < 900 && player.sim.enemy === enemy; step++) player.wait(1 / 120);
      met++;
      if (player.sim.enemy!.holding?.kind === 'gun') armed++;
    }
  }
  expect(armed / met).toBeGreaterThan(0.05);
  expect(armed / met).toBeLessThan(0.3);
}, 120_000);

it('has him standing again after a bullet', () => {
  const { player, foe } = gunman(5);
  while (player.now.health === 100 && player.now.time < 6) player.wait(1 / 120);
  foe.health = 0;
  player.wait(3);
  expectStanding(player.now);
});

describe('his ammunition', () => {
  const seeds = Array.from({ length: 20 }, (_, i) => (i + 1) * 7919);

  it.each(['gun', 'shotgun', 'rifle', 'assault'] as const)('is as much as in a %s off the floor', kind => {
    const [fewest, most] = ITEMS[kind].fires!.load;
    const loads = seeds.map(seed => new Playtester({ props: false, seed }).sim.sendIn({ x: 5, armed: kind }).holding!.rounds);
    expect(Math.min(...loads)).toBeGreaterThanOrEqual(fewest);
    expect(Math.max(...loads)).toBeLessThanOrEqual(most);
    expect(new Set(loads).size).toBeGreaterThan(2);
  });

  it('goes down by one for every shot, all the way to the last, and then he comes over and uses his fists', () => {
    const { player, foe } = gunman(4), gun = foe.holding!, { rounds } = gun;
    for (let i = 0; i < 120 * 90 && !gun.spent; i++) {
      player.sim.stickman.health = 100;
      player.wait(1 / 120);
    }
    expect(gun.spent).toBe(true);
    expect(eventsOf(player.frames, 'shot')).toHaveLength(rounds);
    const frames = player.wait(6);
    expect(foe.holding).toBeNull();
    expect(eventsOf(frames, 'shot')).toHaveLength(0);
    expect(eventsOf(frames, 'hit').length).toBeGreaterThan(0);
  });

  it.each<ItemKind>(['gun', 'shotgun', 'rifle'])('is never followed by the %s itself, however much of a hurry he is in', kind => {
    for (const seed of seeds) {
      const player = new Playtester({ props: false, seed }), foe = player.sim.sendIn({ x: 2.5, armed: kind }), gun = foe.holding!;
      gun.rounds = 1;
      // as if he had just fired another
      Object.defineProperty(foe, 'sinceShot', { get: () => 0.1, set: () => {} });
      for (let i = 0; i < 120 * 8 && foe.holding; i++) {
        player.wait(1 / 120);
        expect(foe.attack?.strikes[0]!.move).not.toBe(GUN_THROW);
      }
      expect(gun.spent).toBe(true);
      expect(foe.holding).toBeNull();
    }
  });
});
