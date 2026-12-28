import { expect, it } from 'vitest';
import { healthBarArt } from '../../src/render/healthBarArt.ts';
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

it('leaves what a blow took for a moment, and then lets it run out', () => {
  const { player, wait } = fight(3);
  wait(1);
  player.sim.crew[0]!.figure.health = 60;
  expect(wait(0.3)[0]).toMatchObject({ health: 60, was: 100 });
  expect(wait(1.5)[0]).toMatchObject({ health: 60, was: 60 });
});

it('marks where painkillers will get him, further up for every bottle', () => {
  const player = new Playtester({ props: false }), shown = new HealthBars(), him = player.sim.stickman;
  const wait = (seconds: number): void => {
    for (let i = 0; i < seconds / STEP; i++) {
      player.hold([], STEP);
      shown.update(player.sim, STEP);
    }
  };
  him.health = 20;
  him.painkillers = 2;
  wait(0.1);
  expect(shown.own.goal).toBe(shown.own.health);
  for (const goal of [45, 70]) {
    player.tap('painkiller');
    wait(1);
    expect(shown.own.goal).toBeCloseTo(goal, 1);
  }
  expect(shown.own.health).toBeLessThan(30);
  wait(14);
  expect(shown.own.health).toBeCloseTo(70, 1);
  expect(shown.own.goal).toBe(shown.own.health);
});

it('draws a bar the same way on either side', () => {
  const xs = (width: number): number[] => healthBarArt({ x: 0, top: 0, width, height: 0.2 }, { health: 0.3, was: 0.5, goal: 0.8 }, 0, 1).flatMap(({ points }) => points.map(({ x }) => x));
  const right = xs(2), left = xs(-2);
  expect(Math.max(...right)).toBeCloseTo(-Math.min(...left), 5);
  expect(Math.min(...right)).toBeCloseTo(-Math.max(...left), 5);
});
