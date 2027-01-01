import { describe, expect, it } from 'vitest';
import { FIST_KILLS } from '../../src/sim/duels.ts';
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

describe('told to turn while he is busy', () => {
  const TAPS = 'left 0.03, wait 0.03, right 0.03, wait 0.03, left 0.03', BACK = `${TAPS}, wait 0.03, right 0.03`;
  const busy: [string, (player: Playtester) => void][] = [
    ...(['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick'] as const).map((key): [string, (player: Playtester) => void] => [`with a ${key}`, player => void player.hold(key, 0.03)]),
    ['on the floor', player => {
      player.sim.stickman.hurt({ damage: 1, launch: [1.5, 3], spin: 4, knockdown: true }, -1, player.sim);
      player.wait(0.3);
    }],
    ['killing somebody', player => {
      const { sim } = player, foe = sim.sendIn({ x: 0.9, fights: false, health: 1 });
      player.wait(0.2);
      sim.stickman.duelWith = () => FIST_KILLS[0]!;
      player.hold('heavyPunch', 0.03);
      for (let i = 0; i < 120 && !sim.stickman.attack?.duel; i++) player.wait(1 / 120);
      expect(sim.stickman.attack?.duel, String(foe.health)).toBeTruthy();
    }],
  ];

  it.each(busy)('remembers the last way he was told, %s', (_, begin) => {
    for (const [taps, facing] of [[TAPS, -1], [BACK, 1]] as const) {
      const player = alone();
      player.wait(0.3);
      begin(player);
      player.play(taps);
      player.wait(5);
      expect(player.now.facing).toBe(facing);
      expectStanding(player.now);
    }
  });

  it('turns as soon as the kick is over', () => {
    const player = alone();
    const frames = player.play('wait 0.3, heavyKick 0.03, left 0.03, wait 1'), over = frames.findIndex(f => f.attackPhase === 'recover'), round = frames.findIndex(f => f.facing === -1);
    expect(frames.slice(0, over).every(f => f.facing === 1)).toBe(true);
    expect(round).toBeGreaterThan(over);
    expect((round - over) / 120).toBeLessThan(0.2);
  });

  it('hits that way next, though the key is up again', () => {
    for (const next of ['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick'] as const) {
      const player = alone();
      const frames = player.play(`wait 0.3, heavyKick 0.03, wait 0.03, left 0.03, wait 0.03, ${next} 0.03, wait 1.2`), strikes = frames.filter(f => f.attackPhase === 'strike');
      expect(strikes[0]).toMatchObject({ attack: 'heavyKick', facing: 1 });
      expect(strikes.at(-1)).toMatchObject({ attack: next, facing: -1 });
    }
  });

  it('forgets it once he has turned', () => {
    const player = alone();
    player.play('wait 0.3, heavyKick 0.03, left 0.03, wait 1, right 0.03, wait 0.5, lightKick 0.03, wait 0.8');
    expect(player.now.facing).toBe(1);
  });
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

// half a metre of wall with neither floor nor anything else behind it, however far into a step he turns
it.each([1, -1].flatMap(side => [0.12, 0.2].map(gap => [side, gap] as const)))('never comes out on the other side of a wall he turns round next to, on side %i, %f m off', (side, gap) => {
  const [ahead, back]: Key[] = side > 0 ? ['right', 'left'] : ['left', 'right'], span = (a: number, b: number): { from: number; to: number } => ({ from: Math.min(a, b), to: Math.max(a, b) });
  for (const gait of [[], ['run']] as Key[][]) for (let seconds = 0.3; seconds < 1.5; seconds += 0.025) {
    const player = alone(), { sim } = player, { ragdoll } = sim.stickman;
    player.wait(0.3);
    player.hold([ahead!, ...gait], seconds);
    const near = ragdoll.end('torso', 'end').x + side * gap;
    sim.build({ platforms: [{ ...span(near - side * 12, near + side * 0.05), y: 6, thickness: 0.6 }], solids: [{ ...span(near, near + side * 0.5), low: 5.4, high: 10 }] });
    ragdoll['shift'](0, 5.94);
    player.hold([back!, 'lightPunch'], 0.05);
    player.wait(1);
    expect(side * (near - player.now.centre.x), `${gait.join()} ${seconds.toFixed(3)} s`).toBeGreaterThan(0);
  }
});
