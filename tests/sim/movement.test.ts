import { describe, expect, it } from 'vitest';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { RUN_SPEED, WALK_SPEED } from '../../src/sim/stickman.ts';
import { alone, eventsOf, expectIntact, expectStanding, highest, lowest, poseError, withProps } from './helpers.ts';

const SIDES = [['right', 1], ['left', -1]] as const;

describe('standing', () => {
  it('stays put and upright', () => {
    const player = alone();
    const frames = player.wait(5);
    expectIntact(frames);
    expectStanding(player.now);
    expect(Math.abs(player.now.centre.x)).toBeLessThan(0.1);
    expect(highest(frames.slice(60), poseError)).toBeLessThan(15);
  });

  it.each([[300, 60], [-300, 0], [200, 200]])('gets back up after a shove of %d, %d', (x, y) => {
    const player = alone();
    player.wait(0.3);
    const { torso } = player.sim.stickman.ragdoll.bodies;
    torso.applyLinearImpulse({ x, y }, torso.getWorldCenter(), true);
    player.wait(4);
    expectStanding(player.now);
  });
});

describe.each(SIDES)('going %s', (key, sign) => {
  it('walks by default', () => {
    const player = alone();
    const frames = player.hold(key, 4);
    expectIntact(frames);
    expect(player.now.facing).toBe(sign);
    expect(player.now.running).toBe(false);
    expect(sign * player.now.centre.x).toBeGreaterThan(3 * WALK_SPEED);
    expect(sign * player.now.centre.x).toBeLessThan(5 * WALK_SPEED);
    expect(lowest(frames, f => f.headTop)).toBeGreaterThan(1.5);
  });

  describe('walking', () => {
    const frames = alone().hold(key, 6).slice(60);
    const ankle = (f: Frame, side: 'near' | 'far'): number => sign * f.joints[`${side}Foot`].start.x;
    const lead = (f: Frame): number => ankle(f, 'near') - ankle(f, 'far');

    it('puts each foot well in front of the other in turn', () => {
      const strides = frames.map(f => (Math.abs(lead(f)) > 0.6 ? Math.sign(lead(f)) : 0)).filter(side => side !== 0);
      const turns = strides.filter((side, i) => side !== strides[i - 1]);
      expect(turns.length).toBeGreaterThanOrEqual(9);
      expect(turns.length).toBeLessThanOrEqual(12);
    });

    it('swings the back foot through without catching on the floor', () => {
      const window = 6;
      for (let i = window; i < frames.length; i++) {
        const now = frames[i]!, before = frames[i - window]!;
        const swinging = lead(now) - lead(before) > 0 ? 'near' : 'far';
        if (Math.abs(lead(now)) > 0.35) continue;
        const speed = (ankle(now, swinging) - ankle(before, swinging)) / (now.time - before.time);
        expect(speed, `${swinging} foot at ${now.time.toFixed(2)}s`).toBeGreaterThan(0.8);
      }
    });

    it('follows the drawings', () => {
      expect(highest(frames, poseError)).toBeLessThan(15);
    });

    it('moves at an even pace', () => {
      expect(lowest(frames, f => sign * f.velocity.x)).toBeGreaterThan(0.7 * WALK_SPEED);
      expect(highest(frames, f => sign * f.velocity.x)).toBeLessThan(1.3 * WALK_SPEED);
    });
  });

  it('runs without falling over', () => {
    const player = alone();
    player.tap('run');
    const frames = player.hold(key, 3);
    expectIntact(frames);
    expect(highest(frames, f => sign * f.velocity.x)).toBeGreaterThan(0.85 * RUN_SPEED);
    expect(highest(frames, f => sign * f.velocity.x)).toBeLessThan(1.3 * RUN_SPEED);
    expect(lowest(frames, f => f.headTop)).toBeGreaterThan(1.2);
    player.wait(2);
    expectStanding(player.now);
  });

  it('jumps on the run', () => {
    const player = alone();
    player.tap('run');
    player.hold(key, 1.5);
    const frames = [...player.hold([key, 'up'], 0.1), ...player.hold(key, 1)];
    expect(highest(frames, f => f.lowestFoot)).toBeGreaterThan(0.3);
    expect(highest(frames, f => sign * f.velocity.x)).toBeGreaterThan(3);
    player.wait(2);
    expectStanding(player.now);
  });
});

it('is mirrored exactly when going left', () => {
  const script = (key: string): string => `${key} 1, up, wait 1, lightPunch, wait 0.5, heavyKick, wait 1`;
  const right = alone(), left = alone();
  // start both from the same turned figure
  right.play(`left 0.05, wait 2, ${script('right')}`);
  left.play(`right 0.05, wait 2, ${script('left')}`);
  expect(left.now.facing).toBe(-1);
  expect(left.now.centre.x).toBeCloseTo(-right.now.centre.x, 0);
  expect(left.now.centre.y).toBeCloseTo(right.now.centre.y, 1);
});

it('turns on the spot when reversing', () => {
  const player = alone();
  player.play('right 1.5, left 0.1');
  expect(player.now.facing).toBe(-1);
  const { x } = player.now.centre;
  expectIntact(player.hold('left', 2));
  expect(player.now.centre.x).toBeLessThan(x - 1);
});

it('stands still with both arrows held', () => {
  const player = alone();
  player.hold(['left', 'right'], 2);
  expect(player.now.action).toBe('idle');
});

it('toggles running once per press, however long shift is held', () => {
  const player = alone();
  player.hold('run', 1);
  expect(player.now.running).toBe(true);
  player.wait(0.1);
  player.hold('run', 1);
  expect(player.now.running).toBe(false);
});

it('stops at the arena wall', () => {
  const player = alone();
  player.tap('run');
  expectIntact(player.hold('right', 8));
  expect(player.now.centre.x).toBeGreaterThan(19);
  player.wait(2);
  expectStanding(player.now);
});

describe('jumping', () => {
  it('gathers, flies, lands and stands', () => {
    const player = alone();
    const frames = player.play('wait 0.2, up, wait 2');
    expectIntact(frames);
    const actions = frames.map(f => f.action).filter((a, i, all) => a !== all[i - 1]);
    expect(actions).toEqual(['idle', 'gather', 'air', 'land', 'idle']);
    expect(highest(frames, f => f.lowestFoot)).toBeGreaterThan(0.4);
    expectStanding(player.now);
  });

  it('needs a new press for every jump', () => {
    expect(eventsOf(alone().hold('up', 4), 'jump')).toHaveLength(1);
  });

  it('cannot jump in mid-air', () => {
    expect(eventsOf(alone().play('up, wait 0.25, up, wait 0.1'), 'jump')).toHaveLength(1);
  });
});

describe('ducking', () => {
  it('gets low while held, and up again', () => {
    const player = alone();
    const standing = player.now.headTop;
    expectIntact(player.hold('down', 1.5));
    expect(player.now.action).toBe('duck');
    expect(player.now.headTop).toBeLessThan(0.75 * standing);
    expect(player.now.grounded).toBe(true);
    player.wait(1.5);
    expectStanding(player.now);
  });
});

it('shoves crates out of the way', () => {
  const player = withProps();
  const crate = player.sim.props.find(p => p.kind === 'crate')!;
  const before = crate.body.getPosition().x;
  player.play('right 2.8, down 0.4');
  player.hold(['down', 'right'], 3);
  expect(crate.body.getPosition().x).toBeGreaterThan(before + 0.2);
});

describe.each(SIDES)('crouch walking %s', (key, sign) => {
  it('creeps along low, stepping with both feet', () => {
    const player = alone();
    player.hold('down', 0.6);
    const frames = player.hold(['down', key], 3);
    expectIntact(frames);
    expect(player.now.action).toBe('crawl');
    expect(sign * player.now.centre.x).toBeGreaterThan(1.8);
    expect(highest(frames, f => f.headTop)).toBeLessThan(1.45);
    const lead = frames.map(f => Math.sign(sign * (f.joints.nearFoot.start.x - f.joints.farFoot.start.x)));
    expect(lead.filter((side, i) => side !== lead[i - 1]).length).toBeGreaterThanOrEqual(4);
  });

  it('stops where he is and stands up again', () => {
    const player = alone();
    player.hold(['down', key], 2);
    player.hold('down', 0.6);
    expect(player.now.action).toBe('duck');
    player.wait(1.5);
    expectStanding(player.now);
  });
});

it('turns by way of a pose that looks the same from both sides', () => {
  const player = alone();
  player.play('right 0.05, wait 0.5');
  const frames = player.hold('left', 0.5);
  const flip = frames.findIndex(f => f.facing === -1);
  expect(frames[flip]!.time - frames[0]!.time).toBeGreaterThan(0.05);
  const [before, after] = [frames[flip - 1]!, frames[flip]!];
  const jump = (bone: 'head' | 'nearFoot' | 'farFoot' | 'nearForearm'): number => Math.abs(after.joints[bone].end.x - before.joints[bone].end.x);
  expect(jump('head')).toBeLessThan(0.12);
  expect(Math.min(jump('nearFoot'), Math.abs(after.joints.nearFoot.end.x - before.joints.farFoot.end.x))).toBeLessThan(0.3);
});

it('stops dead when he ducks out of a walk', () => {
  for (const seconds of [0.8, 0.9, 1, 1.1]) {
    const player = alone();
    player.hold('right', seconds);
    const { x } = player.now.centre;
    player.hold('down', 0.8);
    expect(player.now.centre.x - x).toBeLessThan(0.3);
  }
});

it.each(['rifle', 'shotgun'] as const)('lifts his knees when he runs with a %s, and the gun goes up and down with him', kind => {
  const player = new Playtester({ props: false }), { stickman } = player.sim;
  stickman.take(player.sim['lay'](kind, 0));
  player.wait(0.3);
  player.tap('run');
  player.hold('right', 1);
  const thighs: number[] = [], barrel: number[] = [];
  for (let i = 0; i < 120; i++) {
    player.hold('right', 1 / 120);
    thighs.push(stickman.ragdoll.pose().nearThigh);
    barrel.push(stickman.holding!.direction().y);
  }
  expect(Math.max(...thighs)).toBeGreaterThan(62);
  expect(Math.max(...barrel) - Math.min(...barrel)).toBeGreaterThan(0.15);
  // never at his own feet
  expect(Math.min(...barrel)).toBeGreaterThan(-0.6);
});
