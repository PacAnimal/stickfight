import { describe, expect, it, vi } from 'vitest';
import { eventsOf, expectIntact, expectStanding, pickUp, withProps } from './helpers.ts';
import { Vec2 } from 'planck';
import { Playtester } from '../../src/sim/playtester.ts';

function armed(): Playtester {
  const player = withProps();
  pickUp(player, 'gun');
  return player;
}

describe('gun', () => {
  it('shoots what is in front of him', () => {
    const player = armed();
    const bag = player.sim.props.find(p => p.kind === 'bag')!.body;
    const frames = player.play('lightPunch, wait 0.3');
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
    const [shot] = eventsOf(player.play('lightPunch, wait 0.4'), 'shot');
    expect(shot!.to.x).toBeLessThan(-3);
    expect(Math.abs(shot!.to.y - shot!.y) / Math.abs(shot!.to.x - shot!.x)).toBeLessThan(0.2);
  });

  it.each(['lightKick', 'heavyKick'] as const)('does not go off on a %s', kind => {
    expect(eventsOf(armed().play(`${kind}, wait 1`), 'shot')).toHaveLength(0);
  });

  it('fires once per press, also while walking, ducking and jumping', () => {
    const player = armed();
    const frames = player.play('left+lightPunch 0.6, left 0.3, down 0.4, down+lightPunch 0.5, wait 0.4, up, wait 0.2, lightPunch, wait 1.5');
    expect(eventsOf(frames, 'shot')).toHaveLength(3);
    expectIntact(frames);
  });

  it.each(['lightPunch', 'left+lightPunch'])('sends the bullet out of the barrel and straight along it with %s', key => {
    for (const enemy of [{ x: 3, fights: false }, { x: -3, fights: false }]) {
      const player = new Playtester({ props: true, enemy }), { sim } = player;
      pickUp(player, 'gun');
      const fire = sim.fire.bind(sim);
      let shots = 0;
      vi.spyOn(sim, 'fire').mockImplementation((gun, mark) => {
        const hit = fire(gun, mark), shot = sim.events.findLast(e => e.kind === 'shot')!;
        // the top front corner of the gun, as drawn
        const front = gun.body.getWorldPoint(new Vec2(gun.facing * 0.16, 0.045)), { x, y } = gun.direction();
        expect(Math.hypot(shot.x - front.x, shot.y - front.y)).toBeLessThan(0.005);
        const length = Math.hypot(shot.to.x - shot.x, shot.to.y - shot.y);
        if (length > 0.05) expect(((shot.to.x - shot.x) * y - (shot.to.y - shot.y) * x) / length).toBeCloseTo(0, 3);
        shots++;
        return hit;
      });
      for (let i = 0; i < 6; i++) player.play(`${key} 0.05, wait 0.5`);
      expect(shots).toBe(6);
    }
  });

  it('throws out a casing that bounces on the floor and comes to rest', () => {
    const player = armed();
    const frames = player.play('lightPunch, wait 6');
    const pings = eventsOf(frames, 'thud').filter(e => e.material === 'brass');
    expect(pings.length).toBeGreaterThan(1);
    expect(pings[0]!.strength).toBeGreaterThan(pings.at(-1)!.strength);
    const [casing] = player.sim.casings;
    expect(casing!.getPosition().y).toBeLessThan(0.05);
    expect(casing!.getLinearVelocity().length()).toBeLessThan(0.05);
  });

  it('clears away the oldest casings', () => {
    const player = armed();
    player.sim.stickman.holding!.rounds = 40;
    for (let i = 0; i < 30; i++) player.play('lightPunch, wait 0.45');
    expect(eventsOf(player.frames, 'shot')).toHaveLength(30);
    expect(player.sim.casings).toHaveLength(24);
  });

  it('cannot be dropped in the middle of a shot', () => {
    const player = withProps();
    pickUp(player, 'gun');
    player.play('down 0.5, down+lightPunch 0.02, down+interact 0.02, down 0.6');
    expect(eventsOf(player.frames, 'shot')).toHaveLength(1);
    expect(player.now.holding).toBe('gun');
  });
});
