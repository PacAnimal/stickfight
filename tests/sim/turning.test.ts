import { describe, expect, it } from 'vitest';
import type { Frame, Key, Playtester } from '../../src/sim/playtester.ts';
import { alone, expectIntact, expectStanding } from './helpers.ts';

// how far his neck is ahead of his feet, degrees
function tilt({ joints }: Frame): number {
  const neck = joints.torso.start, feet = (joints.nearFoot.start.x + joints.farFoot.start.x) / 2;
  return Math.abs(Math.atan2(neck.x - feet, neck.y)) * 180 / Math.PI;
}

function longestLean(frames: Frame[]): number {
  let longest = 0, since = frames[0]!.time;
  for (const f of frames) {
    if (tilt(f) < 17) since = f.time;
    longest = Math.max(longest, f.time - since);
  }
  return longest;
}

const SECONDS = [0.08, 0.12, 0.18, 0.25, 0.35, 0.5, 0.7, 1];

function backAndForth(player: Playtester, left: number, right: number, between: Key[]): void {
  for (let i = 0; i < 6; i++) for (const [side, seconds] of [['left', left], ['right', right]] as const) {
    player.hold(side, seconds);
    player.hold(between, 0.05);
  }
}

describe.each([['letting go in between', []], ['with the keys overlapping', ['left', 'right']]] as [string, Key[]][])('back and forth, %s', (_, between) => {
  it.each(SECONDS)('stays over his feet, going left for %fs', left => {
    for (const right of SECONDS) {
      const player = alone();
      player.wait(0.3);
      backAndForth(player, left, right, between);
      // still panting, which sways him a little
      player.wait(2);
      expectIntact(player.frames);
      expect(longestLean(player.frames), `right for ${right}s`).toBeLessThan(0.2);
      expectStanding(player.now);
    }
  });
});

it('spins on the spot before he sets off the other way', () => {
  const player = alone();
  player.hold('right', 1);
  const x = player.now.centre.x, frames = player.hold('left', 0.5);
  const round = frames.findIndex(f => f.facing === -1);
  expect(round / 120).toBeGreaterThan(0.08);
  expect(Math.abs(frames[round]!.centre.x - x)).toBeLessThan(0.15);
  expect(player.now.velocity.x).toBeLessThan(-0.8);
});

it('turns first when he hits out behind him', () => {
  const player = alone();
  player.hold('right', 0.5);
  const frames = [...player.hold(['left', 'lightKick'], 0.1), ...player.hold('left', 0.4)];
  const strike = frames.find(f => f.attackPhase === 'strike')!;
  expect(strike.facing).toBe(-1);
});

it('hits the way he was told to, even in the middle of another blow', () => {
  const player = alone();
  const frames = player.play('wait 0.3, right+lightPunch 0.1, left+lightKick 0.05, wait 1');
  expect(frames.findLast(f => f.attackPhase === 'strike')).toMatchObject({ attack: 'lightKick', facing: -1 });
});

// arms swing wider when he runs
it.each([['from standing', 'wait 2', 'left 0.1, wait 0.5', 0.36], ['walking', 'right 0.8', 'left 0.6', 0.36], ['running', 'run 0.05, right 0.8', 'left 0.3', 0.45]])('keeps his arms in while he turns, %s', (_, before, turn, furthest) => {
  const player = alone();
  player.play(before);
  const reach = ({ joints }: Frame): number => Math.max(...[joints.nearForearm, joints.farForearm].map(({ end }) => Math.abs(end.x - joints.torso.start.x)));
  const frames = player.play(turn), round = frames.findIndex(({ facing }) => facing === -1);
  // the swing of the next stride takes over after that
  for (const frame of frames.slice(round - 6, round + 11)) expect(reach(frame)).toBeLessThan(furthest);
});
