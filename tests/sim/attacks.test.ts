import { describe, expect, it } from 'vitest';
import { ATTACK_KINDS, ATTACKS, FLYING_KICKS, JUMP_KICKS, type AttackKind, type Move } from '../../src/sim/attacks.ts';
import type { Strike } from '../../src/sim/stickman.ts';
import { distance, Playtester, type Frame } from '../../src/sim/playtester.ts';
import { alone, eventsOf, expectIntact, expectStanding, hangDummy, highest, pickUp, withProps } from './helpers.ts';

// presses the key and has him do this one of its moves
function perform(player: Playtester, kind: AttackKind, move: Move): Frame[] {
  const frames = player.hold(kind, 1 / 120);
  player.sim.stickman.attack!.strikes[0]!.move = move;
  return frames;
}

// close enough to reach the dummy, feet still
const RANGE: Record<AttackKind, number> = { lightPunch: 1.85, lightKick: 1.9, heavyPunch: 1.7, heavyKick: 1.9 };

function hitDummy(kind: AttackKind, move: Move): { frames: Frame[]; swing: number } {
  const player = withProps();
  const dummy = hangDummy(player);
  player.goTo(RANGE[kind]);
  player.wait(0.5);
  const frames = perform(player, kind, move);
  // widest angle it swings to, radians
  let swing = 0;
  for (let i = 0; i < 30; i++) {
    frames.push(...player.wait(0.05));
    swing = Math.max(swing, Math.abs(dummy.getAngle()));
  }
  return { frames, swing };
}

describe.each(ATTACK_KINDS)('%s', kind => {
  it.each(['right', 'left'] as const)('winds up, strikes, recovers and stands again, facing %s', side => {
    const player = alone();
    player.hold(side, 0.05);
    player.wait(0.5);
    const frames = [...player.tap(kind), ...player.wait(2)];
    expectIntact(frames);
    const phases = frames.map(f => f.attackPhase).filter((p, i, all) => p !== all[i - 1]);
    expect(phases).toEqual(['windUp', 'strike', 'recover', null]);
    expect(eventsOf(frames, 'swing')).toMatchObject([{ attack: kind, weapon: null }]);
    expectStanding(player.now);
  });

  it.each(ATTACKS[kind].moves.map((move, i) => [i, move] as const).filter(([, { spot }]) => spot !== 'leg'))('knocks the dummy away with move %i', (_, move) => {
    const { frames, swing } = hitDummy(kind, move);
    expect(eventsOf(frames, 'hit')[0]).toMatchObject({ attack: kind, weapon: null, material: 'leather' });
    expect(eventsOf(frames, 'hit')).toHaveLength(1);
    expect(swing).toBeGreaterThan(0.2);
  });

  it('strikes once per press', () => {
    expect(eventsOf(alone().hold(kind, 2), 'swing')).toHaveLength(1);
  });

  it('works in mid-air and while ducking', () => {
    const player = alone();
    expectIntact(player.play(`up, wait 0.2, ${kind}, wait 1.5, down 0.5, down+${kind} 0.05, down 0.8`));
    expect(eventsOf(player.frames, 'swing')).toHaveLength(2);
    player.wait(1.5);
    expectStanding(player.now);
  });
});

it('gives every attack its own look', () => {
  const strikes = ATTACK_KINDS.map(kind => {
    const player = alone();
    player.wait(0.3);
    const frames = [...perform(player, kind, ATTACKS[kind].moves[0]!), ...player.wait(1)];
    return frames.findLast(f => f.attackPhase === 'strike')!.pose;
  });
  for (const [i, a] of strikes.entries()) for (const b of strikes.slice(i + 1)) {
    const difference = Math.max(...Object.keys(a).map(bone => Math.abs(a[bone as keyof typeof a] - b[bone as keyof typeof b])));
    expect(difference).toBeGreaterThan(40);
  }
});

it('alternates fists', () => {
  const player = alone();
  const reach = (side: 'near' | 'far') => (f: (typeof player.frames)[number]): number => f.joints[`${side}Forearm`].end.x - f.centre.x;
  const one = player.play('lightPunch, wait 0.6'), two = player.play('lightPunch, wait 0.6');
  expect(highest(one, reach('near'))).toBeGreaterThan(highest(one, reach('far')) + 0.1);
  expect(highest(two, reach('far'))).toBeGreaterThan(highest(two, reach('near')) + 0.1);
});

it('remembers a punch pressed during the last one', () => {
  expect(eventsOf(alone().play('lightPunch, wait 0.1, lightPunch, wait 1'), 'swing')).toHaveLength(2);
});

it('kicks chest-high standing, and sweeps low from the crouch', () => {
  const foot = (script: string): number => {
    const player = alone();
    const strike = player.play(script).filter(f => f.attackPhase === 'strike').at(-1)!;
    expect(strike.joints.nearFoot.start.x - strike.centre.x).toBeGreaterThan(0.4);
    return strike.joints.nearFoot.start.y;
  };
  expect(foot('lightKick, wait 0.6')).toBeGreaterThan(0.6);
  expect(foot('down 0.6, down+lightKick 0.05, down 0.6')).toBeLessThan(0.4);
});

describe.each(['lightKick', 'heavyKick'] as const)('%s', kind => {
  const kicked = (script: string): { player: Playtester; frames: Frame[]; move: Move } => {
    const player = alone();
    player.wait(0.3);
    const frames = player.play(script), { move } = player.sim.stickman.attack!.strikes[0]!;
    frames.push(...player.wait(2));
    expectIntact(frames);
    expectStanding(player.now);
    return { player, frames, move };
  };

  it.each([`${kind} 0.2`, `right 1, right+${kind} 0.2`])('never leaves the ground by itself: %s', script => {
    const { frames, move } = kicked(script);
    expect(ATTACKS[kind].moves).toContain(move);
    expect(eventsOf(frames, 'jump')).toHaveLength(0);
    expect(highest(frames, f => f.lowestFoot)).toBeLessThan(0.2);
  });

  it.each([`up+${kind} 0.25`, `up 0.2, up+${kind} 0.1`, `${kind} 0.03, up+${kind} 0.25`])('is a jump kick on the spot with %s', script => {
    const { player, frames, move } = kicked(script);
    expect(JUMP_KICKS).toContain(move);
    expect(Math.abs(player.now.centre.x)).toBeLessThan(0.35);
    expect(highest(frames.filter(f => f.attackPhase === 'strike'), f => f.lowestFoot)).toBeGreaterThan(0.4);
  });

  it.each([`up+right+${kind} 0.25`, `right 1, up+right+${kind} 0.25`])('is a flying kick with %s', script => {
    const { player, frames, move } = kicked(script);
    expect(FLYING_KICKS).toContain(move);
    expect(player.now.centre.x).toBeGreaterThan(1.2);
    expect(highest(frames, f => f.lowestFoot)).toBeGreaterThan(0.3);
  });
});

it('hits something it is already leaning on', () => {
  const player = new Playtester({ props: false });
  player.sim['addCargo'](2, 0, 1.9);
  player.hold('right', 3);
  expect(eventsOf([...player.hold(['right', 'lightPunch'], 0.05), ...player.hold('right', 0.6)], 'hit')).toHaveLength(1);
});

it('hits harder with a kick than a punch', () => {
  const swing = (kind: AttackKind): number => hitDummy(kind, ATTACKS[kind].moves[0]!).swing;
  expect(swing('lightKick')).toBeGreaterThan(swing('lightPunch'));
  expect(swing('heavyKick')).toBeGreaterThan(swing('heavyPunch'));
});

describe('with the sword', () => {
  it.each([['lightPunch', 'sword'], ['heavyPunch', 'sword'], ['lightKick', null], ['heavyKick', null]] as const)('%s uses %s', (kind, weapon) => {
    const player = withProps();
    pickUp(player, 'sword');
    expect(eventsOf(player.play(`${kind}, wait 1.2`), 'swing')).toMatchObject([{ attack: kind, weapon }]);
    expect(player.now.holding).toBe('sword');
  });

  it('cuts from further away than a fist reaches', () => {
    const player = withProps();
    pickUp(player, 'sword');
    hangDummy(player);
    // any closer and the carried blade pushes it away
    player.goTo(1.2);
    player.wait(0.5);
    expect(eventsOf(player.play('lightPunch, wait 0.8'), 'hit')).toMatchObject([{ weapon: 'sword', material: 'leather' }]);
  });

  it('keeps the grip in his hand', () => {
    const player = withProps();
    pickUp(player, 'sword');
    const sword = player.sim.stickman.holding!;
    for (const kind of ATTACK_KINDS) {
      player.tap(kind);
      for (let i = 0; i < 100; i++) {
        const [frame] = player.wait(0.01);
        expect(distance(frame!.joints.nearForearm.end, sword.position())).toBeLessThan(0.6);
      }
    }
  });
});

describe('variety', () => {
  const thrown = (kind: AttackKind, times: number): Strike[] => {
    const player = alone();
    return Array.from({ length: times }, () => {
      player.tap(kind);
      const [strike] = player.sim.stickman.attack!.strikes;
      player.wait(0.8);
      return strike!;
    });
  };

  it.each(ATTACK_KINDS)('%s uses every move it has, never the same twice running', kind => {
    const moves = thrown(kind, 30).map(s => s.move);
    // with nobody there, so not the ones that take somebody
    expect(new Set(moves)).toEqual(new Set(ATTACKS[kind].moves.filter(({ wants }) => !wants)));
    for (const [i, move] of moves.slice(1).entries()) expect(move).not.toBe(moves[i]);
  });

  it('never jabs quite the same way again', () => {
    const jabs = thrown('lightPunch', 20);
    expect(new Set(jabs.map(j => j.aim)).size).toBe(20);
    expect(new Set(jabs.map(j => j.tempo)).size).toBe(20);
  });

  it('is the same for the same keys', () => {
    expect(thrown('heavyKick', 8)).toEqual(thrown('heavyKick', 8));
  });
});

it.each(ATTACK_KINDS.filter(kind => ATTACKS[kind].limb === 'arm'))('keeps both feet down through a %s', kind => {
  const player = alone();
  for (let i = 0; i < 8; i++) {
    const frames = [...player.tap(kind), ...player.wait(0.8)];
    expect(highest(frames, f => Math.max(f.joints.nearFoot.start.y, f.joints.farFoot.start.y))).toBeLessThan(0.35);
  }
});

describe('a punch and a kick together', () => {
  it.each(['lightPunch+lightKick', 'lightKick, lightPunch', 'heavyPunch+heavyKick'])('%s are one attack with both', script => {
    const frames = alone().play(`wait 0.3, ${script}, wait 1.5`);
    expect(eventsOf(frames, 'swing')).toHaveLength(2);
    expect(frames.map(f => f.attackPhase).filter((p, i, all) => p !== all[i - 1])).toEqual([null, 'windUp', 'strike', 'recover', null]);
    expect(highest(frames, f => f.joints.nearFoot.start.y)).toBeGreaterThan(0.5);
    expect(highest(frames, f => Math.max(f.joints.nearForearm.end.x, f.joints.farForearm.end.x) - f.centre.x)).toBeGreaterThan(0.35);
    expectIntact(frames);
  });
});
