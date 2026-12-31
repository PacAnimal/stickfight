import { describe, expect, it } from 'vitest';
import { climbingAt, CLIMBS, HANDSTAND, LEAPS, PULL_UP, type Climb } from '../../src/sim/climbs.ts';
import { RISES } from '../../src/sim/rises.ts';
import { Playtester, type Key } from '../../src/sim/playtester.ts';
import type { Stretch } from '../../src/sim/level.ts';
import { expectIntact, expectStanding, highest } from './helpers.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

const WALL = 0.8;
const HIGH = 2.5;
// for the muscles to catch up with the drawing
const SETTLING_STEPS = 20;

// a wall to the right of him, or the edge of a platform, with room on top
function facing(height: number, wall = true): Playtester {
  const player = new Playtester({ props: false }), stretch: Partial<Stretch> = {
    grounds: wall ? [{ from: WALL, to: 7, y: height }] : [], platforms: wall ? [] : [{ from: WALL, to: 7, y: height, thickness: 0.24 }], things: [], posts: [],
    ledges: [{ x: WALL, y: height, side: 1, wall }, { x: 7, y: height, side: -1, wall }],
  };
  (player.sim as unknown as { build(stretch: Partial<Stretch>): void }).build(stretch);
  player.wait(0.2);
  return player;
}

// one of the climbs is for a platform. up a wall he finds his own way, see fullHeights.test.ts
function hung(climb?: Climb): Playtester {
  const player = facing(HIGH, !climb);
  if (climb) (player.sim.stickman as unknown as { pickClimb(): Climb }).pickClimb = () => climb;
  player.play('right 0.3, right+up 0.15, wait 0.8');
  expect(player.now.action).toBe('hang');
  return player;
}

// all the way up, and on to there
function onTop(x: number): Playtester {
  const player = facing(HIGH);
  player.play('right 0.3, right+up 0.15, wait 0.8');
  player.hold('up', PULL_UP.seconds + 2);
  player.wait(0.3);
  player.goTo(x);
  return player;
}

describe('a ledge', () => {
  it('is not bent over something on the floor while he climbs it', () => {
    const player = hung(PULL_UP), { sim } = player, { stickman } = sim;
    player.hold('up', 0.2);
    (stickman as unknown as { reaching: object }).reaching = { item: sim['lay']('sword', 0.2, 0), time: 0, there: 0 };
    player.hold('up', 0.1);
    expect(stickman.stooping).toBe(false);
  });

  it('goes on climbing, not turning, when he was halfway through a turn as he took hold and the other way is held', () => {
    const player = hung(PULL_UP), { stickman } = player.sim;
    player.hold('up', 0.2);
    (stickman as unknown as { turning: object }).turning = { time: 0, round: true };
    const before = stickman.ragdoll.pose().torso;
    player.hold(['up', 'left'], 0.5);
    // he leans over the edge
    expect(stickman.ragdoll.pose().torso).toBeLessThan(before - 10);
  });

  it('is something he hangs from, for as long as he likes', () => {
    const player = hung(), before = player.now.centre.y;
    player.wait(3);
    expect(player.now.action).toBe('hang');
    expect(player.now.centre.y).toBeCloseTo(before, 1);
    expectIntact(player.frames);
  });

  it.each(CLIMBS.map((climb, i) => [i, climb] as const))('takes him up while up is held, way %i', (_, climb) => {
    const player = hung(climb);
    player.hold('up', climb.seconds + 0.6);
    player.wait(1);
    expectStanding({ ...player.now, headTop: player.now.headTop - HIGH });
    expect(player.now.centre.x).toBeGreaterThan(WALL);
    expect(highest(player.frames, ({ jointGap }) => jointGap)).toBeLessThan(0.1);
  });

  it.each(CLIMBS.map((climb, i) => [i, climb] as const))('has his feet stay where they land, way %i', (_, climb) => {
    const player = hung(climb), frames = [...player.hold('up', 0.1), ...player.wait(climb.seconds + 0.6)];
    for (const shin of ['nearShin', 'farShin'] as const) {
      const foot = shin === 'nearShin' ? 'near' : 'far', ankles = frames.map(({ joints }) => joints[shin].end);
      const landed = frames.findIndex((_, i) => i / 120 > climb.seconds || climbingAt(climb, i / 120 / climb.seconds).feet.some(planted => planted.foot === foot));
      const down = ankles.slice(landed + SETTLING_STEPS).map(({ x }) => x);
      expect(Math.max(...down) - Math.min(...down), shin).toBeLessThan(0.08);
      // nor through the floor on the way there
      expect(Math.min(...ankles.slice(ankles.findIndex(({ y }) => y > HIGH)).filter(({ x }) => x > WALL + 0.1).map(({ y }) => y)), shin).toBeGreaterThan(HIGH - 0.02);
    }
  });

  it('only shows off with nobody up there, and enemies never do', () => {
    const picks = (player: Playtester, figure = player.sim.stickman): Climb[] => {
      const { ledges } = player.sim, up = figure as unknown as { unwatched(ledge: unknown, around: unknown): boolean };
      return up.unwatched(ledges[0], player.sim) ? [HANDSTAND] : [];
    };
    expect(picks(hung())).toEqual([HANDSTAND]);
    const watched = hung(), foe = watched.sim.sendIn({ x: 4, y: HIGH + 1.4, fights: false });
    watched.wait(0.5);
    expect(picks(watched)).toEqual([]);
    foe.hurt({ damage: 999, launch: [0, 0], spin: 0, knockdown: true }, 1, watched.sim);
    expect(picks(watched)).toEqual([HANDSTAND]);
    const alone = hung(), climber = alone.sim.sendIn({ x: -3, fights: false });
    expect(picks(alone, climber)).toEqual([]);
  });

  it('has a foot on the ground before his hands leave the edge', () => {
    const player = hung(HANDSTAND), from = player.frames.length;
    player.hold('up', 0.1);
    player.wait(3);
    const down = (y: number): boolean => y < HIGH + 0.14, climbing = player.frames.slice(from).filter(({ action }) => action === 'climb');
    const upended = climbing.slice(climbing.findIndex(({ pose }) => Math.cos(pose.torso * Math.PI / 180) < -0.9));
    const lands = upended.findIndex(({ joints }) => down(joints.farFoot.start.y)), leaves = upended.findIndex(({ joints }) => !down(joints.nearForearm.end.y) && !down(joints.farForearm.end.y));
    expect(lands).toBeGreaterThan(0);
    expect(leaves).toBeGreaterThan(lands);
  });

  it('lets go of him with down', () => {
    const player = hung();
    player.hold('down', 0.1);
    player.wait(1.5);
    expect(player.now.action).toBe('idle');
    expect(player.now.centre.y).toBeLessThan(1.5);
  });

  it('loses him when somebody hits him', () => {
    const player = hung();
    player.sim.stickman.hurt({ damage: 5, launch: [1, 1], spin: 0, knockdown: false }, -1, player.sim);
    player.wait(0.05);
    expect(player.now.action).toBe('down');
  });

  it.each(RISES.filter(({ runs, rises: [least, most] }) => !runs && least < 1.1 && most > 1.1).map(rise => [rise.name, rise] as const))('is no more than a hop when it is chest high, %s', (_, rise) => {
    const player = facing(1.1);
    player.sim.stickman['pickRise'] = () => rise;
    player.play('right 0.3, right+up 0.15, wait 2');
    expect(player.frames.some(({ action }) => action === 'hang')).toBe(false);
    expect(player.now.centre.y).toBeGreaterThan(1.8);
    expect(player.now.action).toBe('idle');
  });
});

it('is a handstand now and then, but not often', () => {
  const share = HANDSTAND.weight / CLIMBS.reduce((sum, { weight }) => sum + weight, 0);
  expect(share).toBeGreaterThan(0.03);
  expect(share).toBeLessThan(0.15);
  expect(PULL_UP.weight).toBe(Math.max(...CLIMBS.map(({ weight }) => weight)));
});

it.each(LEAPS.map((leap, i) => [i, leap] as const))('jumps off a high edge in style and lands on his feet, way %i', (_, leap) => {
  const player = onTop(5.8), hero = player.sim.stickman;
  const picked = hero as unknown as { pick<T>(from: readonly T[]): T }, pick = picked.pick.bind(hero);
  picked.pick = from => (from as readonly unknown[]) === LEAPS ? leap as never : pick(from);
  player.play('right 0.35, right+up 0.1, right 0.4, wait 3');
  expect(player.now.centre.x).toBeGreaterThan(7);
  expectStanding(player.now);
  expect(highest(player.frames, ({ jointGap }) => jointGap)).toBeLessThan(0.1);
});

it('does not keep an enemy away', () => {
  const player = onTop(4), figure = player.sim.sendIn({ x: -2.5, health: 100 });
  let climbed = false;
  for (let i = 0; i < 12 * 120 && !climbed; i++) {
    player.wait(1 / 120);
    climbed = figure.ragdoll.centre().y > HIGH + 0.5 && figure.action !== 'climb';
  }
  expect(climbed).toBe(true);
});

describe('under a platform', () => {
  const SLAB = { y: 2.49, thickness: 0.24, length: 4.5 };
  // jumps for the edge from just outside it, with somebody under it, and throws a blow or vaults him on the way
  const attacked = (seed: number, side: 1 | -1, blow: Key, after: number): Playtester => {
    const player = new Playtester({ props: false, seed: seed * 7919 }), { sim } = player, near = side * 0.45, far = side * (0.45 + SLAB.length), way: Key = side === 1 ? 'right' : 'left';
    (sim as unknown as { build(stretch: Partial<Stretch>): void }).build({
      grounds: [], things: [], posts: [], platforms: [{ from: Math.min(near, far), to: Math.max(near, far), y: SLAB.y, thickness: SLAB.thickness }],
      ledges: [{ x: near, y: SLAB.y, side, wall: false }, { x: far, y: SLAB.y, side: side === 1 ? -1 : 1, wall: false }],
    });
    sim.sendIn({ x: near + side * 0.4, fights: false, health: 1000 });
    player.hold(way, 0.05);
    player.wait(0.4);
    player.hold([way, 'up'], after);
    player.hold([way, blow], 0.1);
    player.hold(way, 0.5);
    return player;
  };

  it.each(['lightKick', 'heavyKick', 'lightPunch', 'heavyPunch', 'interact'] as const)('%s on the way to the edge never takes him up through the middle of it, or leaves him hanging there', blow => {
    for (const side of [1, -1] as const) for (const after of [0.2, 0.3, 0.4]) for (let seed = 1; seed <= 8; seed++) {
      const player = attacked(seed, side, blow, after), { ragdoll } = player.sim.stickman;
      for (let i = 0; i < 120; i++) {
        player.wait(1 / 60);
        const inside = side * (ragdoll.end('torso', 'end').x - side * 0.45) > 0.3;
        if (inside) expect(ragdoll.end('torso', 'start').y).toBeLessThan(SLAB.y);
      }
      expect(player.now.action).not.toBe('air');
      expectIntact(player.frames);
    }
  });
});

it('nobody hangs in the air by his armpit over the edge of a slab', () => {
  const { sim } = new Playtester({ props: false, level: true, seed: 1 }), floor = sim.stickman.ragdoll.floor().height, y = floor + 2.7;
  (sim as unknown as { posts: unknown[] }).posts = [];
  sim.crew.length = 0;
  sim.build({ platforms: [{ from: 6, to: 9, y, thickness: 0.24 }], ledges: [{ x: 6, y, side: 1, wall: false }, { x: 9, y, side: -1, wall: false }] });
  const foe = sim.sendIn({ x: 6.2, y: y + 0.8, fights: false });
  foe['enter']('air', 0.1);
  let still = 0, longest = 0;
  for (let i = 0; i < 4 / STEP; i++) {
    sim.step(NO_INPUT);
    const { x, y: rising } = foe.ragdoll.velocity();
    still = foe.action === 'air' && Math.hypot(x, rising) < 0.35 ? still + STEP : 0;
    longest = Math.max(longest, still);
  }
  expect(longest).toBeLessThan(0.5);
  expect(foe.action).toBe('idle');
});
