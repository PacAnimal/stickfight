import { describe, expect, it } from 'vitest';
import { climbingAt, CLIMBS, HANDSTAND, LEAPS, MANTLES, PULL_UP, type Climb } from '../../src/sim/climbs.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stretch } from '../../src/sim/level.ts';
import { expectIntact, expectStanding, highest } from './helpers.ts';

const WALL = 0.8;
const HIGH = 2.5;
// for the muscles to catch up with the drawing
const SETTLING_STEPS = 20;

// a wall to the right of him, with room on top
function facing(height: number): Playtester {
  const player = new Playtester({ props: false }), stretch: Stretch = {
    grounds: [{ from: WALL, to: 7, y: height }], platforms: [], things: [], posts: [],
    ledges: [{ x: WALL, y: height, side: 1, wall: true }, { x: 7, y: height, side: -1, wall: true }],
  };
  (player.sim as unknown as { build(stretch: Stretch): void }).build(stretch);
  player.wait(0.2);
  return player;
}

function hung(climb?: Climb): Playtester {
  const player = facing(HIGH);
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

  it.each(MANTLES.map((climb, i) => [i, climb] as const))('is no more than a hop when it is chest high, way %i', (_, climb) => {
    const player = facing(1.1);
    (player.sim.stickman as unknown as { pickClimb(): Climb }).pickClimb = () => climb;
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
