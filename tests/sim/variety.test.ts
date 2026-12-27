import { describe, expect, it } from 'vitest';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { PEDALLING } from '../../src/sim/poses.ts';
import { alone, eventsOf, expectIntact, expectStanding } from './helpers.ts';

const looks = (poses: unknown[]): number => new Set(poses.map(pose => JSON.stringify(pose))).size;

describe('no two alike', () => {
  it.each([['head', Infinity], ['stomach', 1.1]] as const)('blows to the %s', (_, y) => {
    const player = new Playtester({ props: false, enemy: { x: 1, fights: false } }), foe = player.sim.enemy!, seen: unknown[] = [];
    for (let i = 0; i < 9; i++) {
      foe.hurt({ damage: 0, launch: [0.4, 0], spin: 0, knockdown: false }, 1, player.sim, y);
      player.wait(0.06);
      seen.push(foe.target);
      player.wait(1);
      expect(foe.action).toBe('idle');
    }
    expect(looks(seen)).toBeGreaterThan(2);
    expect(looks([seen[0], seen[1]])).toBe(2);
  });

  it('jumps, and how he comes down', () => {
    const player = alone(), tops: unknown[] = [];
    for (let i = 0; i < 8; i++) {
      player.play('up 0.05, wait 0.42');
      tops.push(player.sim.stickman['jumping']);
      player.wait(1.6);
      expectStanding(player.now);
    }
    expect(looks(tops)).toBe(3);
    expectIntact(player.frames);
  });
});

describe('with nobody about', () => {
  const idles = (player: Playtester, seconds: number): Frame[] => {
    const frames: Frame[] = [];
    let was = false;
    for (let i = 0; i < seconds * 20; i++) {
      const frame = player.wait(0.05).at(-1)!, { taunting } = player.sim.stickman;
      if (taunting && !was) frames.push(frame);
      was = taunting;
    }
    return frames;
  };

  it('he gets bored, a different way each time', () => {
    const player = alone(), [first, second] = idles(player, 56);
    expect(first!.time).toBeGreaterThan(14);
    expect(second!.time - first!.time).toBeGreaterThan(18);
    expect(looks([first!.target, second!.target])).toBe(2);
    expectIntact(player.frames);
    player.play('wait 3');
    expectStanding(player.now);
  });

  it('not with an enemy near', () => {
    expect(idles(new Playtester({ props: false, enemy: { x: 4, fights: false } }), 24)).toEqual([]);
  });
});

it('pedals when it is a long way down', () => {
  const player = alone(), foe = player.sim.sendIn({ x: 2, y: 9, fights: false }), arms: number[] = [];
  while (foe.ragdoll.velocity().y > -7.5) player.wait(1 / 120);
  while (foe.action === 'air') {
    player.wait(1 / 120);
    if (foe.ragdoll.velocity().y < -7.5) arms.push(foe.target.nearUpperArm);
  }
  expect(arms.length).toBeGreaterThan(20);
  expect(Math.max(...arms) - Math.min(...arms)).toBeGreaterThan(80);
  expect(PEDALLING).toHaveLength(3);
});

it('some who are shot in the chest take their time', () => {
  const player = new Playtester({ props: false, enemy: { x: 2, fights: false } }), foe = player.sim.enemy!;
  player.wait(0.4);
  foe.health = 5;
  foe['roll'] = () => 0;
  foe.shot('chest', foe.ragdoll.bodies.torso, 1, player.sim);
  expect(foe.dead).toBe(true);
  player.wait(0.8);
  expect(foe.action).toBe('hurt');
  expect(foe.ragdoll.end('nearShin', 'start').y).toBeLessThan(0.3);
  player.wait(1.6);
  expect(foe.action).toBe('down');
  expect(foe.ragdoll.end('head', 'end').y).toBeLessThan(0.45);
  expect(eventsOf(player.frames, 'hit')).toEqual([]);
  expectIntact(player.frames);
});
