import { describe, expect, it } from 'vitest';
import { FLOOR_KICK, STOMP } from '../../src/sim/attacks.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { MAX_HEALTH, type Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

const flooring = { damage: 5, launch: [0.2, 0] as [number, number], spin: 2, knockdown: true };

// somebody on the floor, and him next to the middle of him
function over(seed = 1): { player: Playtester; fallen: Stickman } {
  const player = new Playtester({ props: false, enemy: { x: 0.8, fights: false }, seed }), { sim } = player, fallen = sim.enemy!;
  player.wait(0.3);
  fallen.hurt(flooring, 1, sim);
  player.wait(0.7);
  while (fallen.ragdoll.centre().x - player.now.centre.x > 0.45) player.hold('right', 1 / 120);
  player.wait(0.15);
  expect(fallen.action).toBe('down');
  return { player, fallen };
}

describe.each([['heavyKick', STOMP], ['lightKick', FLOOR_KICK]] as const)('%s at somebody on the floor', (kind, move) => {
  it.each([1, 2, 3, 4])('lands on him, seed %i', seed => {
    const { player, fallen } = over(seed), { health } = fallen;
    player.play(`${kind} 0.05`);
    expect(player.sim.stickman.attack!.strikes[0]!.move).toBe(move);
    const hits = eventsOf(player.wait(0.6), 'hit');
    expect(hits).toMatchObject([{ attack: kind, material: 'flesh' }]);
    expect(hits[0]!.y).toBeLessThan(0.45);
    expect(fallen.health).toBeLessThan(health);
    player.wait(4);
    expectStanding(player.now);
    expect(fallen.action).toBe('idle');
    expectIntact(player.frames);
  });

  it('is for whoever is still standing, if there is one in range', () => {
    const { player, fallen } = over(), { health } = fallen;
    player.sim.sendIn({ x: player.now.centre.x + 0.9, fights: false });
    player.play(`${kind} 0.05`);
    expect(player.sim.stickman.attack!.strikes[0]!.move).not.toBe(move);
    player.wait(0.6);
    expect(fallen.health).toBe(health);
  });
});

it('hurts more to be stomped on than kicked', () => {
  const lost = (['heavyKick', 'lightKick'] as const).map(kind => {
    const { player, fallen } = over(), { health } = fallen;
    player.play(`${kind} 0.05, wait 0.6`);
    return health - fallen.health;
  });
  expect(lost[0]).toBeGreaterThan(lost[1]!);
});

it('can finish somebody off', () => {
  const { player, fallen } = over();
  fallen.health = 1;
  player.play('heavyKick 0.05, wait 2');
  expect(fallen.dead).toBe(true);
  expect(fallen.action).toBe('down');
});

describe('an enemy with him on the floor', () => {
  const floored = (): Playtester => {
    const player = new Playtester({ props: false, enemy: { x: 1.1 } }), { sim } = player;
    player.wait(0.2);
    sim.stickman.hurt(flooring, -1, sim);
    return player;
  };

  it('stomps on him once, and no more until he has been up', () => {
    const player = floored(), hits = eventsOf(player.wait(2), 'hit');
    expect(hits.filter(({ y }) => y < 0.45)).toHaveLength(1);
    expect(player.sim.stickman.health).toBeLessThan(MAX_HEALTH - flooring.damage);
    expectIntact(player.frames);
  });

  it('is too late if he gets up right away', () => {
    const player = floored(), frames = player.play('left 1');
    expect(frames.some(({ action }) => action === 'rise')).toBe(true);
    expect(eventsOf(frames, 'hit').filter(({ y }) => y < 0.45)).toHaveLength(0);
  });
});
