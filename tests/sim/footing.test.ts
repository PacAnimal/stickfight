import { expect, it } from 'vitest';
import { ATTACK_KINDS } from '../../src/sim/attacks.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { expectIntact, expectStanding, highest } from './helpers.ts';

const pairs = ATTACK_KINDS.flatMap(a => ATTACK_KINDS.map(b => [a, b] as const));

it.each(pairs)('never ends up in a silly pose hammering %s and %s', (a, b) => {
  for (const gap of [0.05, 0.12, 0.22]) {
    const player = new Playtester({ props: false, seed: 3 }), frames: Frame[] = [];
    player.wait(0.6);
    for (let i = 0; i * (gap + 0.05) < 4; i++) frames.push(...player.play(`${i % 2 ? b : a} 0.05, wait ${gap}`));
    const average = (of: (f: Frame) => number): number => frames.reduce((sum, f) => sum + of(f), 0) / frames.length;
    expectIntact(frames);
    // neither sinking into the splits, nor hanging over his toes
    expect(-highest(frames, ({ joints }) => -joints.torso.end.y)).toBeGreaterThan(0.55);
    expect(average(({ pose }) => pose.torso)).toBeGreaterThan(-23);
    expect(average(({ joints }) => joints.farFoot.start.y)).toBeLessThan(0.16);
    player.wait(2);
    expectStanding(player.now);
  }
});

it.each(['lightKick', 'heavyKick'] as const)('keeps his legs under him in a long series of %s on the way forward', key => {
  for (const [held, gap] of [[0.05, 0.05], [0.1, 0.4], [0.6, 0.05]] as const) for (const start of ['', 'run 0.05, right 0.6']) {
    const player = new Playtester({ props: false, seed: 1 }), frames: Frame[] = [];
    player.wait(0.1);
    player.play(start);
    while (player.now.time < 10) frames.push(...player.play(`right+${key} ${held}, right ${gap}`));
    expectIntact(frames);
    expect(-highest(frames, ({ joints }) => -joints.torso.end.y)).toBeGreaterThan(0.55);
    player.wait(2);
    expectStanding(player.now);
  }
});
