import { describe, expect, it } from 'vitest';
import { eventsOf, expectIntact, expectStanding, pickUp, withProps } from './helpers.ts';
import type { Playtester } from '../../src/sim/playtester.ts';

function armed(): Playtester {
  const player = withProps();
  pickUp(player, 'gun');
  return player;
}

describe('gun', () => {
  it('shoots what is in front of him', () => {
    const player = armed();
    const bag = player.sim.props.find(p => p.kind === 'bag')!.body;
    const frames = player.play('punch, wait 0.3');
    const [shot] = eventsOf(frames, 'shot');
    expect(shot!.to.x).toBeCloseTo(2.6, 0);
    expect(eventsOf(frames, 'impact')).toMatchObject([{ material: 'leather' }]);
    expect(Math.abs(bag.getAngle())).toBeGreaterThan(0.01);
    player.wait(1);
    expectStanding(player.now);
  });

  it('shoots level to the left as well', () => {
    const player = armed();
    player.play('left 0.1, wait 0.5');
    const [shot] = eventsOf(player.play('punch, wait 0.4'), 'shot');
    expect(shot!.to.x).toBeLessThan(-3);
    expect(Math.abs(shot!.to.y - shot!.y) / Math.abs(shot!.to.x - shot!.x)).toBeLessThan(0.2);
  });

  it('shoots up at an angle with the uppercut', () => {
    const player = armed();
    const frames = player.play('uppercut, wait 0.4');
    const [shot] = eventsOf(frames, 'shot');
    const slope = (shot!.to.y - shot!.y) / (shot!.to.x - shot!.x);
    expect(slope).toBeGreaterThan(0.5);
    expect(slope).toBeLessThan(3);
    expect(eventsOf(frames, 'impact')).toHaveLength(0);
  });

  it.each(['kick', 'flyingKick'] as const)('does not go off on a %s', kind => {
    expect(eventsOf(armed().play(`${kind}, wait 1`), 'shot')).toHaveLength(0);
  });

  it('fires once per press, also while walking, ducking and jumping', () => {
    const player = armed();
    const frames = player.play('left+punch 0.6, left 0.3, down 0.4, down+punch 0.5, wait 0.4, up, wait 0.2, punch, wait 1.5');
    expect(eventsOf(frames, 'shot')).toHaveLength(3);
    expectIntact(frames);
  });

  it('throws out a casing that bounces on the floor and comes to rest', () => {
    const player = armed();
    const frames = player.play('punch, wait 6');
    const pings = eventsOf(frames, 'thud').filter(e => e.material === 'brass');
    expect(pings.length).toBeGreaterThan(1);
    expect(pings[0]!.strength).toBeGreaterThan(pings.at(-1)!.strength);
    const [casing] = player.sim.casings;
    expect(casing!.getPosition().y).toBeLessThan(0.05);
    expect(casing!.getLinearVelocity().length()).toBeLessThan(0.05);
  });

  it('clears away the oldest casings', () => {
    const player = armed();
    for (let i = 0; i < 30; i++) player.play('punch, wait 0.45');
    expect(eventsOf(player.frames, 'shot')).toHaveLength(30);
    expect(player.sim.casings).toHaveLength(24);
  });
});
