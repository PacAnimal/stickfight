import { describe, expect, it } from 'vitest';
import { CORKSCREW_KICK, FLYING_KICKS, HURRICANE_KICK, TORNADO_KICK, WHEEL_KICK } from '../../src/sim/attacks.ts';
import { BLACK_WIDOW } from '../../src/sim/duels.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

const STEP = 1 / 120;
const facingHim = (x: number, seed = 1): Playtester => {
  const player = new Playtester({ props: false, seed });
  player.sim.sendIn({ x, fights: false, health: 1000 });
  return player;
};
const JUMPS = 'right 0.25, right+up 0.1, right 0.06, right+heavyKick 0.05';

// how he is turned towards the viewer when a blow lands, 1 is facing the man
const facingAt = (player: Playtester, seconds: number): number[] => {
  const facing: number[] = [];
  for (let i = 0; i < seconds / STEP; i++) {
    player.wait(STEP);
    if (player.now.events.some(({ kind }) => kind === 'hit')) facing.push(Math.cos(player.sim.stickman.yaw));
  }
  return facing;
};

describe.each(Object.entries({ WHEEL_KICK, CORKSCREW_KICK, TORNADO_KICK }))('%s', (_, move) => {
  it('goes all the way round with the leg out, and lands in front', () => {
    const player = facingHim(0.95), { stickman } = player.sim;
    player.wait(0.3);
    player.hold('heavyKick', STEP);
    Object.assign(stickman.attack!.strikes[0]!, { move, chain: null });
    let around = false;
    const facing: number[] = [];
    for (let i = 0; i < 1.2 / STEP; i++) {
      facing.push(...facingAt(player, STEP));
      // the leg is out while he has his back to the man
      around ||= Math.cos(stickman.yaw) < -0.5 && player.now.pose.nearShin > 50;
    }
    expect(facing).toHaveLength(1);
    expect(facing[0]).toBeGreaterThan(0.5);
    expect(around || !move.turns).toBe(true);
    player.wait(1);
    expect(Math.cos(stickman.yaw)).toBeCloseTo(1);
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

describe('the hurricane kick', () => {
  it('goes round twice in the air, hits both times and throws him the second time', () => {
    const player = facingHim(1.9), { stickman } = player.sim, pick = stickman['pick'].bind(stickman);
    stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => (choices as readonly unknown[]) === FLYING_KICKS ? HURRICANE_KICK as T : pick(choices, suits);
    player.wait(0.3);
    const frames = player.play(`${JUMPS}, wait 1`), hits = eventsOf(frames, 'hit');
    expect(hits.map(({ thrown }) => thrown)).toEqual([false, true]);
    expectIntact(player.frames);
    player.wait(1);
    expectStanding(player.now);
  });
});

describe('black widow', () => {
  const flown = (seed: number): { player: Playtester; latched: boolean; watch: JankWatch } => {
    const player = facingHim(1.9, seed), watch = new JankWatch();
    let latched = false;
    player.play(`wait 0.3, ${JUMPS}`);
    for (let i = 0; i < 2.5 / STEP; i++) {
      player.wait(STEP);
      watch.look(player.sim);
      latched ||= player.sim.stickman.attack?.duel?.plan === BLACK_WIDOW;
    }
    return { player, latched, watch };
  };

  it('is rare, slams his head into the floor, and both can get up again', () => {
    const flights = Array.from({ length: 60 }, (_, i) => flown((i + 1) * 7919)), latched = flights.filter(flight => flight.latched);
    expect(latched.length).toBeGreaterThan(1);
    expect(latched.length).toBeLessThan(20);
    for (const { player, watch } of latched) {
      const foe = player.sim.crew[0]!.figure;
      expect(say(watch.found)).toEqual([]);
      expect(foe.health).toBeLessThan(950);
      expect(foe.dead).toBe(false);
      expectIntact(player.frames);
      player.wait(3);
      expectStanding(player.now);
      expect(foe.floored).toBe(false);
    }
  });
});
