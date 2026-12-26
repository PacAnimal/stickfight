import { describe, expect, it } from 'vitest';
import { RAISED_BLADE } from '../../src/sim/attacks.ts';
import { RAISED_BLADE_KILLS } from '../../src/sim/duels.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

function under(x: number, seed = 1): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false, seed }), { sim } = player;
  sim.stickman.take(sim['lay']('sword', 0));
  player.wait(0.4);
  const foe = sim.sendIn({ x: player.now.centre.x + x, y: 4.4, fights: false });
  player.wait(0.12);
  return { player, foe };
}
const move = ({ sim }: Playtester): unknown => sim.stickman.attack?.strikes[0]!.move;

describe('somebody coming down on him', () => {
  it.each(RAISED_BLADE_KILLS.map(kill => [kill.name, kill] as const))('lands on the blade: %s', (_, kill) => {
    for (const x of [-0.35, 0.1, 0.4]) {
      const { player, foe } = under(x), { stickman } = player.sim, pick = stickman['pick'].bind(stickman);
      stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => (choices as readonly unknown[]) === RAISED_BLADE_KILLS ? kill as T : pick(choices, suits);
      player.hold('heavyPunch', 1 / 120);
      stickman.attack!.strikes[0]!.move = RAISED_BLADE;
      const start = player.now.centre.x, frames = player.wait(2.6);
      expect(eventsOf(frames, 'stab').map(({ out }) => out), `${x} m`).toEqual([false, true]);
      expect(foe.dead, `${x} m`).toBe(true);
      expect(foe.action).toBe('down');
      expect(Math.abs(player.now.centre.x - start)).toBeLessThan(1.5);
      expectIntact(frames);
      expectStanding(player.now);
    }
  });

  it('gets the blade raised at him often, but not always', () => {
    const raised = Array.from({ length: 30 }, (_, seed) => {
      const { player } = under(0.3, seed + 1);
      player.hold('heavyPunch', 1 / 120);
      return move(player) === RAISED_BLADE;
    }).filter(Boolean).length;
    expect(raised).toBeGreaterThan(10);
    expect(raised).toBeLessThan(28);
  });

  it('never when he comes down more than a step away', () => {
    for (let seed = 1; seed <= 20; seed++) for (const x of [-1.2, 1.2]) {
      const { player } = under(x, seed);
      player.hold('heavyPunch', 1 / 120);
      expect(move(player)).not.toBe(RAISED_BLADE);
    }
  });
});
