import { describe, expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';

const EDGE = 3;
// a floor that goes up by this much, and him so far from it
const before = (height: number, away: number): Playtester => {
  const player = new Playtester({ props: false }), { sim } = player, { ragdoll } = sim.stickman;
  sim.build({ solids: [{ from: EDGE, to: 12, low: -1, high: height }], platforms: [{ from: EDGE, to: 12, y: height, thickness: height + 0.5 }], ledges: [{ x: EDGE, y: height, side: 1, wall: true }] });
  const x = EDGE - away - ragdoll.centre().x;
  for (const body of ragdoll.all()) body.setPosition({ x: body.getPosition().x + x, y: body.getPosition().y });
  player.wait(0.2);
  return player;
};

describe.each([0.3, 0.5, 0.7, 0.95, 1.1, 1.35, 1.6, 2])('a floor %f m higher', height => {
  it.each([0.6, 1.2, 2, 2.6])('is got up on with up held, from %f m away', away => {
    const player = before(height, away);
    player.hold(['right', 'up'], 3);
    const { x, y } = player.now.centre;
    expect(x).toBeGreaterThan(EDGE);
    expect(y).toBeGreaterThan(height + 0.5);
  });
});
