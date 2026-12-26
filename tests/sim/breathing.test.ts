import { describe, expect, it } from 'vitest';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { alone, expectIntact, expectStanding, highest, lowest } from './helpers.ts';

const swing = (frames: Frame[], of: (f: Frame) => number): number => highest(frames, of) - lowest(frames, of);
const arm = (f: Frame): number => f.target.nearForearm;

// seconds between one full breath and the next
function breaths(frames: Frame[]): number[] {
  const tops = frames.filter((f, i) => i > 0 && i < frames.length - 1 && arm(f) > arm(frames[i - 1]!) && arm(f) >= arm(frames[i + 1]!)).map(f => f.time);
  return tops.slice(1).map((time, i) => time - tops[i]!);
}

// never so bored that he does something else
function patient(player: Playtester): Playtester {
  player.sim.stickman['bored'] = -Infinity;
  return player;
}

describe('breathing', () => {
  it('moves all of him at idle, with his feet where they were', () => {
    const player = patient(alone());
    player.wait(1);
    const frames = player.wait(12);
    expectIntact(frames);
    expectStanding(player.now);
    // stirs, but never lifts
    expect(swing(frames, f => f.pose.nearForearm)).toBeGreaterThan(2);
    expect(swing(frames, f => f.pose.nearForearm)).toBeLessThan(9);
    expect(swing(frames, f => f.headTop)).toBeGreaterThan(0.006);
    expect(swing(frames, f => f.headTop)).toBeLessThan(0.05);
    expect(swing(frames, f => f.centre.x)).toBeLessThan(0.06);
  });

  it('never takes the same breath twice', () => {
    const player = patient(alone());
    player.wait(1);
    const lengths = breaths(player.wait(20));
    expect(lengths.length).toBeGreaterThan(3);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(0.15);
  });

  const mean = (frames: Frame[]): number => {
    const lengths = breaths(frames);
    return lengths.reduce((sum, length) => sum + length) / lengths.length;
  };

  it('is quicker after a run', () => {
    const rested = patient(alone()), winded = patient(alone());
    rested.wait(1);
    winded.tap('run');
    winded.hold('right', 3);
    winded.hold('left', 3);
    winded.wait(1);
    expect(mean(winded.wait(10))).toBeLessThan(0.85 * mean(rested.wait(10)));
  });

  it('is quicker in a fight, and takes some 20 seconds to slow down again', () => {
    const player = patient(new Playtester({ props: false, enemy: { x: 2, fights: false } }));
    player.wait(4);
    const fighting = mean(player.wait(8));
    player.sim.crew = [];
    const after = mean(player.wait(8));
    player.wait(12);
    const calm = mean(player.wait(16));
    expect(fighting).toBeLessThan(0.65 * calm);
    expect(after).toBeGreaterThan(fighting);
    expect(after).toBeLessThan(0.8 * calm);
  });

  it('carries on crouched', () => {
    const player = patient(alone());
    player.hold('down', 1);
    expect(swing(player.hold('down', 5), f => f.pose.nearForearm)).toBeGreaterThan(1.5);
  });
});

it('relaxes on his own, and has his fists up with somebody close', () => {
  const calm = alone(), wary = new Playtester({ props: false, enemy: { x: 1.6, fights: false } });
  for (const player of [calm, wary]) player.wait(2);
  expect(calm.now.pose.nearForearm).toBeLessThan(45);
  expect(wary.now.pose.nearForearm).toBeGreaterThan(80);
});
