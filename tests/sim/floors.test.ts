import { describe, expect, it } from 'vitest';
import type { Item } from '../../src/sim/items.ts';
import type { Playtester } from '../../src/sim/playtester.ts';
import { alone } from './helpers.ts';

const FLOOR = 3.3;
// him on a floor of his own, and somebody right below it
function above(x: number, asleep: boolean): Playtester {
  const player = alone(), { sim } = player, at = sim.stickman.ragdoll.centre();
  sim.build({ platforms: [{ from: -6, to: 12, y: FLOOR, thickness: 0.24 }] });
  (sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void }).shift(-at.x, FLOOR);
  sim.sendIn({ x, y: 1, alert: false, fights: false });
  player.wait(0.4);
  if (asleep) (sim as unknown as { rouse(member: object, awake: boolean): void }).rouse(sim.crew[0]!, false);
  return player;
}

describe('somebody on the floor below', () => {
  it.each([true, false])('is never in the way, asleep: %s', asleep => {
    const player = above(1, asleep);
    player.hold('right', 2.5);
    expect(player.now.centre.x).toBeGreaterThan(2);
    player.hold('left', 4);
    expect(player.now.centre.x).toBeLessThan(0);
  });

  it.each(['rifle', 'shotgun'] as const)('is not too close to fire a %s', kind => {
    const player = above(0.5, true);
    player.sim.stickman.take((player.sim as unknown as { lay(kind: string, x: number, y: number): Item }).lay(kind, 0, FLOOR));
    player.wait(0.5);
    const frames = player.play('lightPunch 0.05, wait 0.4');
    expect(frames.flatMap(({ events }) => events).filter(event => event.kind === 'shot')).toHaveLength(1);
  });

  it('gets no knee meant for somebody up close', () => {
    const player = above(0.3, true);
    player.play('lightKick 0.05');
    const knee = player.sim.stickman.attack!.strikes[0]!.move, other = alone();
    other.play('lightKick 0.05');
    expect(knee.joint).toBeUndefined();
  });
});

// let go of in the air with half of him in a thick floor, as after a jump at an edge from below
it('comes up out of a floor he is caught in, rather than falling through it', () => {
  const player = alone(), { sim } = player, ragdoll = sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void; unhook(away: number): void; buried: boolean; ghost: boolean };
  sim.build({ platforms: [{ from: -6, to: 12, y: 6, thickness: 3 }] });
  player.wait(0.3);
  const at = sim.stickman.ragdoll.centre();
  ragdoll.shift(-at.x, 6.4 - at.y);
  ragdoll.ghost = true;
  sim.stickman.ragdoll.untangle();
  ragdoll.ghost = false;
  ragdoll.unhook(0.5);
  player.wait(2);
  expect(sim.stickman.ragdoll.floor().height).toBeCloseTo(6, 1);
  expect(player.now.centre.y).toBeGreaterThan(6);
});

// let go of with his legs in the slab beside him, as off an edge he was hanging from
it('comes out of a floor he was snagged in, rather than hanging inside it', () => {
  const player = alone(), { sim } = player, ragdoll = sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void; unhook(away: number): void; ghost: boolean };
  sim.build({ platforms: [{ from: 1, to: 12, y: 6, thickness: 6 }] });
  player.wait(0.3);
  const at = sim.stickman.ragdoll.centre();
  ragdoll.shift(0.9 - at.x, 3 - at.y);
  ragdoll.unhook(0);
  player.wait(3);
  expect(sim.stickman.ragdoll.deep()).toEqual([]);
  expect(sim.stickman.action).not.toBe('air');
});
