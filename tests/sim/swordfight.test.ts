import { describe, expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { JankWatch, describe as inWords } from '../../tools/jank.ts';
import { alone, eventsOf } from './helpers.ts';

const STEPS = 15, STAIRS = { from: 1, to: 1 + STEPS * 0.3, low: 0, high: STEPS * 0.18, up: 1 as const, steps: STEPS };
const SEEDS = Array.from({ length: 10 }, (_, i) => (i + 1) * 7919);
const EXCHANGE = Array(5).fill('wait 0.4, lightPunch, wait 0.45, heavyPunch').join(', ');

// both of them with a sword, halfway up some stairs. uphill is whether the other one stands higher
function onStairs(seed: number, uphill: boolean, fights = true): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false, seed }), { sim } = player;
  sim.build({ stairs: [STAIRS], grounds: [{ from: STAIRS.to, to: 15, y: STAIRS.high }] });
  player.play('right 2.2, wait 0.4');
  const { x, y } = player.now.centre, way = uphill ? 1 : -1;
  sim.build({ things: [{ kind: 'sword', x, y }] });
  sim.stickman.take(sim.items.at(-1)!);
  const foe = sim.sendIn({ x: x + way * 1.3, y: y + (uphill ? 1.2 : -0.3), fights, health: 900, armed: 'sword' });
  player.play(uphill ? 'wait 0.6' : 'left 0.1, wait 0.6');
  return { player, foe };
}

describe('on the stairs', () => {
  it.each([true, false])('he knows who has the high ground, uphill %s', uphill => {
    const { player, foe } = onStairs(7919, uphill, false);
    expect(Math.sign(player.sim.stickman.higher)).toBe(uphill ? -1 : 1);
    expect(Math.sign(foe.higher)).toBe(uphill ? 1 : -1);
  });

  it('nobody is higher on a level floor', () => {
    const player = new Playtester({ props: false, enemy: { x: 1.2, fights: false } });
    player.play('wait 0.5');
    expect(Math.abs(player.sim.stickman.higher)).toBeLessThan(0.05);
  });

  it('blades meet, blood flows, and nothing breaks', () => {
    let clashes = 0, cuts = 0;
    for (const seed of SEEDS) {
      const { player } = onStairs(seed, seed % 2 === 0), watch = new JankWatch(), { sim } = player, step = sim.step.bind(sim);
      sim.step = input => {
        step(input);
        watch.look(sim);
        sim.stickman.health = 100;
      };
      const frames = player.play(EXCHANGE);
      clashes += eventsOf(frames, 'clash').length;
      cuts += eventsOf(frames, 'hit').filter(({ weapon, material }) => weapon === 'sword' && material === 'flesh').length;
      expect(inWords(watch.found)).toEqual([]);
    }
    expect(clashes).toBeGreaterThan(SEEDS.length);
    expect(cuts).toBeGreaterThan(SEEDS.length);
  });
});

describe('a clash', () => {
  it('stops both blows and hurts neither of them', () => {
    const player = new Playtester({ props: false, enemy: { x: 1.1, fights: false } }), { sim } = player, hero = sim.stickman, foe = sim.crew[0]!.figure;
    for (const figure of [hero, foe]) {
      sim.build({ things: [{ kind: 'sword', x: 0, y: 1 }] });
      figure.take(sim.items.at(-1)!);
    }
    foe.fends = () => true;
    player.play('wait 0.3');
    const before = foe.health, frames = player.play('heavyPunch, wait 0.6');
    expect(eventsOf(frames, 'clash')).toHaveLength(1);
    expect(eventsOf(frames, 'hit')).toHaveLength(0);
    expect(foe.health).toBe(before);
    expect(hero.attack).toBeNull();
  });

  it('is only for somebody with a sword of his own', () => {
    const player = alone(), { sim } = player, foe = sim.sendIn({ x: 1.1, fights: false });
    expect(Array.from({ length: 50 }, () => foe.fends(sim.stickman)).some(Boolean)).toBe(false);
  });
});
