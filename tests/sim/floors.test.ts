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
