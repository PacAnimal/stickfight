import { describe, expect, it } from 'vitest';
import type { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { alone, eventsOf, expectIntact, expectStanding } from './helpers.ts';

const EDGE = 2, STOREY = 3.2;
function upstairs(storeys: number): Playtester {
  const player = alone(), { sim } = player;
  sim.build({ platforms: [{ from: -4, to: EDGE, y: storeys * STOREY, thickness: 0.3 }] });
  return player;
}
const put = ({ ragdoll }: Stickman, x: number, floor: number): void => {
  const at = ragdoll.centre();
  (ragdoll as unknown as { shift(dx: number, dy: number): void }).shift(x - at.x, floor + 0.97 - at.y);
};
const shove = { damage: 0, launch: [4, 1.5], spin: 2, knockdown: true } as const;

// somebody kicked off the edge up there, through the window if there is one
function thrownOut(storeys: number, glazed = false): { player: Playtester; health: number } {
  const player = upstairs(storeys), { sim } = player, foe = sim.sendIn({ x: EDGE - 0.9, y: storeys * STOREY + 1.2, fights: false });
  if (glazed) sim['addPane'](EDGE - 0.1, storeys * STOREY);
  player.wait(0.5);
  foe.hurt({ ...shove, launch: [...shove.launch] }, 1, sim);
  player.wait(4);
  expect(foe.ragdoll.centre().y).toBeLessThan(1.5);
  expectIntact(player.frames);
  return { player, health: foe.health };
}

describe('somebody thrown out from upstairs', () => {
  it('is hurt more the higher it is, and does not survive three floors', () => {
    const [one, two, three] = [1, 2, 3].map(storeys => 100 - thrownOut(storeys).health) as [number, number, number];
    expect(one).toBeGreaterThan(15);
    expect(one).toBeLessThan(50);
    expect(two).toBeGreaterThan(one + 20);
    expect(two).toBeLessThan(100);
    expect(three).toBe(100);
  });

  it('goes through the window, and it is the ground that hurts', () => {
    const { player, health } = thrownOut(2, true);
    expect(eventsOf(player.frames, 'wreck').some(({ what }) => what === 'pane')).toBe(true);
    expect(health).toBeLessThan(60);
    expect(Math.max(...eventsOf(player.frames, 'thud').map(({ strength }) => strength))).toBeGreaterThan(5);
  });
});

describe('sent flying', () => {
  const flown = (away: number, wall: boolean): number => {
    const player = alone(), { sim } = player, foe = sim.sendIn({ x: 2, fights: false });
    if (wall) sim.build({ solids: [{ from: 3.5, to: 4.5, low: -1, high: 4 }] });
    player.wait(0.5);
    foe.hurt({ damage: 0, launch: [away, 2], spin: 2, knockdown: true }, 1, sim);
    player.wait(2);
    expectIntact(player.frames);
    return 100 - foe.health;
  };

  it('into a wall hurts, the more the faster', () => {
    expect(flown(8, true)).toBeGreaterThan(20);
    expect(flown(5, true)).toBeGreaterThan(3);
    expect(flown(8, true)).toBeGreaterThan(flown(5, true) + 10);
  });

  it('onto the floor is no worse than the blow that did it', () => {
    expect(flown(3, false)).toBe(0);
    expect(flown(8, false)).toBe(0);
  });
});

describe('him', () => {
  it.each([[2, true], [2, false], [4, true], [4, false]] as const)('rolls out of a fall from floor %i on his own feet, going somewhere: %s', (storeys, moving) => {
    const player = upstairs(storeys), { sim } = player;
    put(sim.stickman, EDGE - 0.6, storeys * STOREY);
    player.wait(0.3);
    player.frames.length = 0;
    player.hold('right', 0.9);
    for (let i = 0; i < 400 && player.now.action !== 'rise'; i++) player.hold(moving ? 'right' : 'run', 1 / 120);
    expect(player.now.action).toBe('rise');
    player.wait(2);
    expect(sim.stickman.health).toBe(100);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it('is hurt by the same fall when he was knocked off', () => {
    const player = upstairs(2), { sim } = player;
    put(sim.stickman, EDGE - 0.6, 2 * STOREY);
    player.wait(0.3);
    sim.stickman.hurt({ ...shove, launch: [...shove.launch] }, 1, sim);
    player.wait(3);
    expect(sim.stickman.health).toBeLessThan(70);
  });
});
