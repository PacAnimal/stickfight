import { describe, expect, it } from 'vitest';
import { BULLET_DIVE } from '../../src/sim/attacks.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectUpright } from './helpers.ts';

function runAndShoot(weapon: ItemKind, seed: number, away: number | null = 7): { player: Playtester; foe: Stickman | null; dived: boolean } {
  const player = new Playtester({ props: false, seed }), { sim } = player;
  sim.stickman.take(sim['lay'](weapon, 0));
  player.wait(0.3);
  const foe = away === null ? null : sim.sendIn({ x: player.now.centre.x + away, fights: false });
  player.play('right+run 0.6, right+up 0.12, right+lightPunch 0.02');
  return { player, foe, dived: sim.stickman.attack?.strikes[0]!.move === BULLET_DIVE };
}
const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);

describe.each(['gun', 'rifle', 'shotgun', 'assault'] as const)('shooting a %s from a running jump', weapon => {
  it('now and then slows time down, always ends in a hole in his head, and in a roll', () => {
    let dives = 0;
    for (const seed of SEEDS) {
      const { player, foe, dived } = runAndShoot(weapon, seed, 5 + seed % 4);
      if (!dived) continue;
      dives++;
      expect(player.sim.stickman.slowed).toBe(true);
      player.wait(0.9);
      expect(foe!.dead, `seed ${seed}`).toBe(true);
      expect(eventsOf(player.frames, 'impact').some(({ spot }) => spot === 'head')).toBe(true);
      expect(player.frames.some(({ action }) => action === 'rise')).toBe(true);
      expect(eventsOf(player.frames, 'bulletTime').map(({ does }) => does)).toEqual(['slow', 'fast']);
      player.wait(1);
      expectUpright(player.now);
      expectIntact(player.frames);
    }
    expect(dives).toBeGreaterThan(3);
    expect(dives).toBeLessThan(16);
  });
});

it('is not for an empty room', () => {
  for (const seed of SEEDS) expect(runAndShoot('gun', seed, null).dived).toBe(false);
});

it('is not for somebody behind a wall', () => {
  for (const seed of SEEDS) {
    const player = new Playtester({ props: false, seed }), { sim } = player, { x } = player.now.centre;
    sim.stickman.take(sim['lay']('gun', 0));
    sim.build({ walls: [{ x: x + 6, y: 0, top: 6 }] });
    sim.sendIn({ x: x + 7, fights: false });
    player.play('wait 0.3, right+run 0.6, right+up 0.12, right+lightPunch 0.02, wait 1');
    expect(eventsOf(player.frames, 'bulletTime')).toEqual([]);
  }
});

it('lets go of time again when somebody hits him on the way', () => {
  const { player } = SEEDS.map(seed => runAndShoot('gun', seed)).find(({ dived }) => dived)!, { stickman } = player.sim;
  stickman.hurt({ damage: 20, launch: [2, 1], spin: 1, knockdown: true }, -1, player.sim);
  player.wait(0.05);
  expect(stickman.slowed).toBe(false);
  expect(eventsOf(player.frames, 'bulletTime').at(-1)!.does).toBe('fast');
});
