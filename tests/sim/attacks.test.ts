import { describe, expect, it } from 'vitest';
import { ATTACK_KINDS, type AttackKind } from '../../src/sim/attacks.ts';
import { distance } from '../../src/sim/playtester.ts';
import { alone, eventsOf, expectIntact, expectStanding, highest, pickUp, withProps } from './helpers.ts';

// widest angle the bag swings to after one attack, radians
function swingOf(kind: AttackKind): number {
  const player = withProps();
  const bag = player.sim.props.find(p => p.kind === 'bag')!.body;
  player.goTo(RANGE[kind]);
  player.wait(0.5);
  player.tap(kind);
  let widest = 0;
  for (let i = 0; i < 30; i++) {
    player.wait(0.05);
    widest = Math.max(widest, Math.abs(bag.getAngle()));
  }
  return widest;
}

// close enough to reach the bag, feet still
const RANGE: Record<AttackKind, number> = { punch: 2.05, kick: 1.9, uppercut: 2.2, flyingKick: 1.2 };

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

  it('knocks the bag away', () => {
    const player = withProps();
    player.goTo(RANGE[kind]);
    player.wait(0.5);
    const frames = [...player.tap(kind), ...player.wait(1)];
    expect(eventsOf(frames, 'hit')).toMatchObject([{ attack: kind, weapon: null, material: 'leather' }]);
    expect(swingOf(kind)).toBeGreaterThan(0.2);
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
    const frames = player.play(`wait 0.3, ${kind}, wait 1`);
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
  const one = player.play('punch, wait 0.6'), two = player.play('punch, wait 0.6');
  expect(highest(one, reach('near'))).toBeGreaterThan(highest(one, reach('far')) + 0.1);
  expect(highest(two, reach('far'))).toBeGreaterThan(highest(two, reach('near')) + 0.1);
});

it('remembers a punch pressed during the last one', () => {
  expect(eventsOf(alone().play('punch, wait 0.1, punch, wait 1'), 'swing')).toHaveLength(2);
});

it('kicks chest-high standing, and sweeps low from the crouch', () => {
  const foot = (script: string): number => {
    const player = alone();
    const strike = player.play(script).filter(f => f.attackPhase === 'strike').at(-1)!;
    expect(strike.joints.nearFoot.start.x - strike.centre.x).toBeGreaterThan(0.4);
    return strike.joints.nearFoot.start.y;
  };
  expect(foot('kick, wait 0.6')).toBeGreaterThan(0.6);
  expect(foot('down 0.6, down+kick 0.05, down 0.6')).toBeLessThan(0.4);
});

it('leaps forwards with the flying kick', () => {
  const player = alone();
  const frames = player.play('wait 0.3, flyingKick, wait 1.5');
  expect(player.now.centre.x).toBeGreaterThan(1.2);
  expect(highest(frames, f => f.lowestFoot)).toBeGreaterThan(0.3);
});

it('hits something it is already leaning on', () => {
  const player = withProps();
  player.hold('right', 4);
  expect(eventsOf([...player.hold(['right', 'punch'], 0.05), ...player.hold('right', 0.6)], 'hit')).toHaveLength(1);
});

it('hits harder with a kick than a punch', () => {
  expect(swingOf('kick')).toBeGreaterThan(swingOf('punch'));
});

describe('with the sword', () => {
  it.each([['punch', 'sword'], ['uppercut', 'sword'], ['kick', null], ['flyingKick', null]] as const)('%s uses %s', (kind, weapon) => {
    const player = withProps();
    pickUp(player, 'sword');
    expect(eventsOf(player.play(`${kind}, wait 1.2`), 'swing')).toMatchObject([{ attack: kind, weapon }]);
    expect(player.now.holding).toBe('sword');
  });

  it('cuts from further away than a fist reaches', () => {
    const player = withProps();
    pickUp(player, 'sword');
    // any closer and the carried blade pushes the bag away
    player.goTo(1.2);
    player.wait(0.5);
    expect(eventsOf(player.play('punch, wait 0.8'), 'hit')).toMatchObject([{ weapon: 'sword', material: 'leather' }]);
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
