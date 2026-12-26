import { describe, expect, it } from 'vitest';
import { GRAPPLES, WALL_GRAPPLES, type Duel } from '../../src/sim/duels.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

const STEP = 1 / 120;
// more than anybody can roll, or less
const [NEVER, ALWAYS] = [1, 0];

function grabbing(side: number, seed: number, { wall = false, roll = ALWAYS, plan }: { wall?: boolean; roll?: number; plan?: Duel } = {}): Playtester {
  const player = new Playtester({ props: false, seed }), { sim } = player, { stickman } = sim;
  if (wall) sim.build({ solids: [{ from: side > 0 ? 1.35 : -2, to: side > 0 ? 2 : -1.35, low: 0, high: 3 }] });
  player.wait(0.2);
  sim.sendIn({ x: side * 0.9, fights: false });
  player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.35`);
  const pick = stickman['pick'].bind(stickman), dice = stickman['roll'].bind(stickman);
  let first = true;
  stickman['roll'] = () => {
    const rolled = first ? roll : dice();
    first = false;
    return rolled;
  };
  if (plan) stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => (choices as readonly unknown[]).includes(plan) ? plan as T : pick(choices, suits);
  player.hold('interact', STEP);
  return player;
}

describe.each([...GRAPPLES.map(plan => [plan.name, false, plan] as const), ...WALL_GRAPPLES.map(plan => [plan.name, true, plan] as const)])('%s', (_, wall, plan) => {
  it.each([1, 2, 3])('goes all the way, hurts, and leaves both alive, seed %i', seed => {
    for (const side of [1, -1]) {
      const player = grabbing(side, seed, { wall, plan }), { sim } = player, foe = sim.crew[0]!.figure, watch = new JankWatch();
      expect(sim.stickman.attack?.duel?.plan).toBe(plan);
      let last = 0;
      for (let i = 0; i < 3 / STEP; i++) {
        last = sim.stickman.attack?.duel?.beat ?? last;
        player.wait(STEP);
        watch.look(sim);
      }
      expect(last).toBe(plan.beats.length - 1);
      expect(foe.dead).toBe(false);
      expect(foe.health).toBeLessThanOrEqual(100 - plan.damage!);
      expect(player.frames.some(({ enemy }) => enemy?.action === 'down')).toBe(true);
      expect(say(watch.found)).toEqual([]);
      player.wait(4);
      expectIntact(player.frames);
      expectStanding(player.now);
    }
  });
});

it('throws him the ordinary way when the dice say so', () => {
  const player = grabbing(1, 1, { roll: NEVER });
  expect(player.sim.stickman.attack!.duel).toBeFalsy();
  player.wait(1.5);
  expect(eventsOf(player.frames, 'hit')).toMatchObject([{ thrown: true }]);
});

it('only bangs his head against a wall that is there', () => {
  expect(WALL_GRAPPLES).toContain(grabbing(1, 1, { wall: true }).sim.stickman.attack!.duel!.plan);
  expect(GRAPPLES).toContain(grabbing(1, 1).sim.stickman.attack!.duel!.plan);
});
