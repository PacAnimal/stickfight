import { expect, it } from 'vitest';
import { HealthBars, type HealthBar } from '../../src/render/healthBars.ts';
import { enemyColour } from '../../src/render/shapes.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';

const fight = (...at: number[]): { player: Playtester; wait: (seconds: number, keys?: 'right' | 'left') => HealthBar[] } => {
  const player = new Playtester({ props: false }), shown = new HealthBars();
  for (const x of at) player.sim.sendIn({ x, fights: false });
  const wait = (seconds: number, keys?: 'right' | 'left'): HealthBar[] => {
    for (let i = 0; i < seconds / STEP; i++) {
      player.hold(keys ?? [], STEP);
      shown.update(player.sim, STEP);
    }
    return shown.bars;
  };
  return { player, wait };
};
// puts him on the other side of everybody, or back
const swap = (player: Playtester, by: number): void => {
  for (const body of player.sim.stickman.ragdoll.all()) body.setPosition({ x: body.getPosition().x + by, y: body.getPosition().y });
};

it('stacks everybody on the side he is on, in his own colour', () => {
  const { player, wait } = fight(-3, 3, 4), bars = wait(1);
  expect(bars.map(({ side }) => side)).toEqual(['left', 'right', 'right']);
  expect(bars.map(({ row }) => Math.round(row))).toEqual([0, 0, 1]);
  expect(bars.map(({ colour }) => colour)).toEqual(player.sim.crew.map(({ figure }) => enemyColour(figure.number)));
});

it('waits before a bar changes sides', () => {
  const { player, wait } = fight(2);
  wait(1);
  swap(player, 4);
  expect(wait(0.6)[0]).toMatchObject({ side: 'right', open: 1 });
  expect(wait(0.8)[0]).toMatchObject({ side: 'left', open: 1 });
});

it('stays put while he goes back and forth', () => {
  const { player, wait } = fight(2);
  wait(1);
  for (let i = 0; i < 6; i++) {
    swap(player, i % 2 === 0 ? 4 : -4);
    expect(wait(0.5)[0]).toMatchObject({ side: 'right', open: 1 });
  }
});

it('takes the bar away a moment after he dies, and the rest move up', () => {
  const { player, wait } = fight(2, 3);
  wait(0.5);
  player.sim.crew[0]!.figure.health = 0;
  expect(wait(0.3)).toHaveLength(2);
  const bars = wait(1);
  expect(bars).toHaveLength(1);
  expect(bars[0]!.row).toBeCloseTo(0, 1);
});

it('is full for somebody who has not been hurt, however little he can take', () => {
  const { player, wait } = fight(3), foe = player.sim.sendIn({ x: 4, fights: false, health: 50 });
  expect(wait(1).map(({ health }) => health)).toEqual([100, 100]);
  foe.health = 25;
  expect(wait(0.1)[1]!.health).toBe(50);
});
