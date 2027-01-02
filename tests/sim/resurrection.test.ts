import { describe, expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';
import { COOLING_SECONDS, glow, lit } from '../../src/render/blessing.ts';
import { KINDLING_SECONDS } from '../../src/sim/simulation.ts';
import { eventsOf, expectStanding } from './helpers.ts';

function killed(): Playtester {
  const player = new Playtester({ props: false });
  player.wait(0.2);
  player.sim.stickman.hurt({ damage: 500, launch: [0.5, 1], spin: 1, knockdown: true }, -1, player.sim);
  return player;
}

describe('coming back', () => {
  it('waits for him to ask, however long that takes', () => {
    const player = killed(), { sim } = player;
    expect(sim.departed).toBe(false);
    player.wait(20);
    expect(sim.stickman.dead).toBe(true);
    expect(sim.departed).toBe(true);
    expect(eventsOf(player.play('lightPunch 0.05, wait 3'), 'revived')).toHaveLength(1);
    expect(sim.stickman.dead).toBe(false);
    expect(sim.departed).toBe(false);
    expectStanding(player.now);
  });

  it.each(['left', 'run', 'interact', 'grenade'] as const)('takes a press of %s after he died, not one from before', key => {
    const player = killed(), { sim } = player;
    player.hold(key, 6);
    expect(sim.stickman.dead).toBe(true);
    player.wait(0.1);
    player.hold(key, 0.7);
    expect(sim.stickman.dead).toBe(false);
  });

  it.each([['lightPunch', true], ['lightPunch', false], ['run', true], ['run', false]] as const)('with %s, keeps running if he was: %s', (key, running) => {
    const player = killed(), { sim } = player;
    sim.stickman.running = running;
    player.wait(6);
    player.hold(key, 0.05);
    player.wait(3);
    expect(sim.stickman.dead).toBe(false);
    expect(sim.stickman.running).toBe(running);
  });

  it.each([true, false])('keeps running if he was: %s, when he drops in anew', running => {
    const player = killed(), { sim } = player;
    sim.stickman.running = running;
    sim.stickman.sever('nearThigh', 1, sim);
    player.wait(6);
    player.hold('lightPunch', 0.05);
    player.wait(3);
    expect(sim.stickman.dead).toBe(false);
    expect(sim.stickman.running).toBe(running);
  });

  it.each([true, false])('keeps running if he was: %s, after being knocked down', running => {
    const player = new Playtester({ props: false }), { sim } = player;
    player.wait(0.2);
    sim.stickman.running = running;
    sim.stickman.hurt({ damage: 5, launch: [4, 3], spin: 2, knockdown: true }, -1, sim);
    player.wait(4);
    expect(sim.stickman.action).not.toBe('down');
    expect(sim.stickman.running).toBe(running);
  });

  it('is not for somebody who has only just died', () => {
    const player = killed(), { sim } = player;
    player.play('heavyKick 0.05, wait 0.2, heavyKick 0.05');
    sim.resurrect();
    player.wait(4);
    expect(sim.stickman.dead).toBe(true);
    sim.resurrect();
    player.wait(0.7);
    expect(sim.stickman.dead).toBe(false);
  });

  it('lights up where he lies before he moves', () => {
    const player = killed(), { sim } = player;
    player.wait(3);
    expect(eventsOf(player.play('taunt 0.05, wait 0.4'), 'revived')).toHaveLength(1);
    expect(sim.stickman.dead).toBe(true);
    player.wait(0.3);
    expect(sim.stickman.dead).toBe(false);
  });

  it('glows until he is up, and then goes black in three seconds', () => {
    expect(glow(-1, null)).toBe(0);
    expect(glow(KINDLING_SECONDS / 2, null)).toBeCloseTo(0.5);
    expect(glow(5, null)).toBe(1);
    expect(COOLING_SECONDS).toBe(3);
    expect(glow(5, 1.5)).toBeCloseTo(0.5);
    expect(glow(9, 3)).toBe(0);
    expect(lit(0x767c88, 0)).toBe(0x767c88);
    expect(lit(0, 1)).toBe(0xffe066);
  });
});
