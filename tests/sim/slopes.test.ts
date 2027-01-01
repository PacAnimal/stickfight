import { describe, expect, it } from 'vitest';
import { blank } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';

const STEPS = 14, FOOT = 3, HEAD = FOOT + STEPS * 0.3, HIGH = STEPS * 0.18;
const height = (x: number): number => Math.min(HIGH, (x - FOOT) * 0.6 + 0.18);

// on the way up, facing somebody that far from him
function facing(on: 'stairs' | 'an escalator', way: 1 | -1, gap: number, seed: number): Playtester {
  const player = new Playtester({ props: false, seed }), { sim } = player, him = sim.stickman, at = way > 0 ? 4.4 : 5.7;
  const slope = { from: FOOT, to: HEAD, low: 0, high: HIGH, up: 1 as const };
  sim.build({ ...blank(), ...(on === 'stairs' ? { stairs: [{ ...slope, steps: STEPS, inside: true as const }] } : { belts: [{ ...slope, climbs: true }] }), platforms: [{ from: HEAD, to: HEAD + 6, y: HIGH, thickness: 0.24 }] });
  him.ride(height(at), at - him.ragdoll.centre().x);
  if (way < 0) him.ragdoll.turn();
  sim.sendIn({ x: at + way * gap, y: height(at + way * gap) + 1.45, fights: false });
  player.wait(0.7);
  return player;
}

describe.each(['stairs', 'an escalator'] as const)('on %s', on => {
  it.each([['lightKick', 1], ['lightKick', -1], ['heavyKick', 1], ['heavyKick', -1]] as const)('a %s reaches whoever is in front of him, way %i', (key, way) => {
    let hits = 0, tries = 0;
    for (const gap of [0.5, 0.75, 1]) for (const seed of [1, 2, 3, 4, 5]) {
      const player = facing(on, way, gap, seed), foe = player.sim.enemy!, before = foe.health;
      player.hold(key, 0.06);
      player.wait(0.55);
      tries++;
      hits += Number(foe.health < before);
    }
    expect(hits / tries).toBeGreaterThan(0.85);
  });
});
