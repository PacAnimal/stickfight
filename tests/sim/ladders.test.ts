import { expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';
import { eyeOn, figureShape } from '../../src/render/shapes.ts';
import { RUNG } from '../../src/sim/ladders.ts';
import { LIMB_RADIUS } from '../../src/sim/skeleton.ts';
import { expectIntact, expectStanding } from './helpers.ts';

const FLOOR = 3.24, X = 1;

function below(): Playtester {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ platforms: [{ from: -3, to: 5, y: FLOOR, thickness: 0.24 }], ladders: [{ x: X, from: 0, to: FLOOR }] });
  player.goTo(X);
  player.wait(0.4);
  player.tap('interact');
  expect(player.now.action).toBe('ladder');
  return player;
}

const climbTo = (player: Playtester, height: number): void => {
  for (let i = 0; i < 1200 && player.now.action === 'ladder' && player.now.centre.y < height; i++) player.hold('up', 1 / 120);
};

it('goes up through the floor, and stands on it', () => {
  const player = below();
  player.hold('up', 5);
  player.wait(1);
  expectIntact(player.frames);
  expectStanding(player.now);
  expect(player.now.centre.y).toBeGreaterThan(FLOOR + 0.6);
});

it.each([0.6, 1.4, 2, 2.4, 2.8, 3.1, 3.3, 3.5, 3.8])('can let go anywhere on it, at %f m', height => {
  const player = below();
  player.wait(0.1);
  climbTo(player, height);
  player.tap('interact');
  player.wait(4);
  expectIntact(player.frames);
  expectStanding(player.now);
});

it.each([0.5, 0.63, 0.77, 0.9, 1.1])('has both feet on a step once he stops, %f s up', seconds => {
  const player = below();
  player.hold('up', seconds);
  player.wait(0.6);
  for (const foot of ['nearFoot', 'farFoot'] as const) {
    const sole = player.sim.stickman.ragdoll.end(foot, 'start').y - LIMB_RADIUS;
    expect(Math.abs(sole - Math.round(sole / RUNG) * RUNG)).toBeLessThan(0.03);
  }
});

it('is seen from behind, with a hand and a foot on either side', () => {
  const player = below();
  player.hold('up', 0.9);
  player.wait(0.4);
  const { stickman } = player.sim, across = figureShape(stickman).map(({ to }) => to.x - X);
  expect(Math.max(...across)).toBeGreaterThan(0.12);
  expect(Math.min(...across)).toBeLessThan(-0.12);
  expect(eyeOn(stickman)({ x: X + 0.5, y: 1 }).x).toBeCloseTo(X, 1);
});
