import type { Contact } from 'planck';
import { describe, expect, it } from 'vitest';
import type { Item } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT, type Stickman } from '../../src/sim/stickman.ts';
import { alone } from './helpers.ts';

const FLOOR = 3.3;
// him on a floor of his own, and somebody right below it
function above(x: number, asleep: boolean): Playtester {
  const player = alone(), { sim } = player, at = sim.stickman.ragdoll.centre();
  sim.build({ platforms: [{ from: -6, to: 12, y: FLOOR, thickness: 0.24 }] });
  (sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void }).shift(-at.x, FLOOR);
  sim.sendIn({ x, y: 1, alert: false, fights: false });
  player.wait(0.4);
  if (asleep) (sim as unknown as { rouse(member: object, awake: boolean): void }).rouse(sim.crew[0]!, false);
  return player;
}

describe('somebody on the floor below', () => {
  it.each([true, false])('is never in the way, asleep: %s', asleep => {
    const player = above(1, asleep);
    player.hold('right', 2.5);
    expect(player.now.centre.x).toBeGreaterThan(2);
    player.hold('left', 4);
    expect(player.now.centre.x).toBeLessThan(0);
  });

  it.each(['rifle', 'shotgun'] as const)('is not too close to fire a %s', kind => {
    const player = above(0.5, true);
    player.sim.stickman.take((player.sim as unknown as { lay(kind: string, x: number, y: number): Item }).lay(kind, 0, FLOOR));
    player.wait(0.5);
    const frames = player.play('lightPunch 0.05, wait 0.4');
    expect(frames.flatMap(({ events }) => events).filter(event => event.kind === 'shot')).toHaveLength(1);
  });

  it('gets no knee meant for somebody up close', () => {
    const player = above(0.3, true);
    player.play('lightKick 0.05');
    const knee = player.sim.stickman.attack!.strikes[0]!.move, other = alone();
    other.play('lightKick 0.05');
    expect(knee.joint).toBeUndefined();
  });
});

// let go of in the air with half of him in a thick floor, as after a jump at an edge from below
it('comes up out of a floor he is caught in, rather than falling through it', () => {
  const player = alone(), { sim } = player, ragdoll = sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void; unhook(away: number): void; buried: boolean; ghost: boolean };
  sim.build({ platforms: [{ from: -6, to: 12, y: 6, thickness: 3 }] });
  player.wait(0.3);
  const at = sim.stickman.ragdoll.centre();
  ragdoll.shift(-at.x, 6.4 - at.y);
  ragdoll.ghost = true;
  sim.stickman.ragdoll.untangle();
  ragdoll.ghost = false;
  ragdoll.unhook(0.5);
  player.wait(2);
  expect(sim.stickman.ragdoll.floor().height).toBeCloseTo(6, 1);
  expect(player.now.centre.y).toBeGreaterThan(6);
});

// let go of with his legs in the slab beside him, as off an edge he was hanging from
it('comes out of a floor he was snagged in, rather than hanging inside it', () => {
  const player = alone(), { sim } = player, ragdoll = sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void; unhook(away: number): void; ghost: boolean };
  sim.build({ platforms: [{ from: 1, to: 12, y: 6, thickness: 6 }] });
  player.wait(0.3);
  const at = sim.stickman.ragdoll.centre();
  ragdoll.shift(0.9 - at.x, 3 - at.y);
  ragdoll.unhook(0);
  player.wait(3);
  expect(sim.stickman.ragdoll.deep()).toEqual([]);
  expect(sim.stickman.action).not.toBe('air');
});

it.each([-1, 1])('has nobody with no way down turn round and round on the floor over him while he is down, %i', side => {
  const player = alone(), { sim } = player, { stickman } = sim;
  // two floors up, and the only ladder goes no further than the first
  sim.build({ platforms: [{ from: -8, to: 12, y: 4.2, thickness: 0.24 }, { from: -8, to: 12, y: 8.4, thickness: 0.24 }], ladders: [{ x: -6, from: 0, to: 4.2 }], ledges: [{ x: -8, y: 8.4, side: 1, wall: true }, { x: 12, y: 8.4, side: -1, wall: true }] });
  const foe = sim.sendIn({ x: side * 1.9, y: 9.8 });
  let turns = 0, facing = foe.ragdoll.facing;
  for (let i = 0; i < 3 * 120; i++) {
    // nobody gets a turn at him while he lies there
    if (stickman.action !== 'down') stickman.hurt({ damage: 0, launch: [0, 0], spin: 0, knockdown: true }, 1, sim);
    stickman['downTime'] = 0;
    player.wait(1 / 120);
    if (foe.ragdoll.facing !== facing && foe.ragdoll.floor().height > 8) turns++;
    facing = foe.ragdoll.facing;
  }
  expect(turns).toBeLessThan(3);
});

it.each([-0.15, 0, 0.15])('a crate that has ended up %f m from the middle of somebody asleep does not knock him about as he wakes up', aside => {
  const player = alone(), { sim } = player, foe = sim.sendIn({ x: 4, fights: false }), member = sim.crew.at(-1)!;
  player.wait(1);
  sim['rouse'](member, false);
  sim['addCrate'](foe.ragdoll.centre().x + aside, 0.25, 0.5);
  player.wait(0.5);
  sim['rouse'](member, true);
  let fastest = 0;
  for (let i = 0; i < 0.3 * 120; i++) {
    player.wait(1 / 120);
    for (const body of foe.ragdoll.all()) fastest = Math.max(fastest, body.getLinearVelocity().length());
  }
  expect(fastest).toBeLessThan(2);
});

it('somebody asleep close to a friend wakes up where he stood, with his gun in his hand', () => {
  const player = alone(), { sim } = player, [one, other] = [4, 4.15].map(x => sim.sendIn({ x, fights: false, armed: 'shotgun' })) as [Stickman, Stickman], members = sim.crew.slice(-2);
  player.wait(1);
  for (const member of members) sim['rouse'](member, false);
  const { x } = one.ragdoll.centre(), beside = other.ragdoll.centre().x;
  for (const member of members) sim['rouse'](member, true);
  expect(one.ragdoll.centre().x).toBe(x);
  expect(other.ragdoll.centre().x).toBe(beside);
});

it('what somebody holds comes along as he wakes up next to a crate', () => {
  const player = alone(), { sim } = player, foe = sim.sendIn({ x: 4, fights: false, armed: 'shotgun' }), member = sim.crew.at(-1)!;
  player.wait(1);
  sim['rouse'](member, false);
  const { x } = foe.ragdoll.centre(), { x: gun } = foe.holding!.position();
  sim['addCrate'](x, 0.25, 0.5);
  sim['rouse'](member, true);
  expect(Math.abs(foe.ragdoll.centre().x - x)).toBeGreaterThan(0.1);
  expect(foe.holding!.position().x - gun).toBeCloseTo(foe.ragdoll.centre().x - x, 5);
});

// the ledge is higher than where he is, but there is no way on from it
it('an enemy takes the ladder up, rather than climb a ledge that leads nowhere', () => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim;
  sim.build({ platforms: [{ from: 1, to: 3, y: 2.4, thickness: 0.24 }, { from: -6, to: 12, y: 6, thickness: 0.24 }], ladders: [{ x: 10, from: 0, to: 6 }], ledges: [{ x: 1, y: 2.4, side: 1, wall: false }, { x: 3, y: 2.4, side: -1, wall: false }] });
  stickman.ragdoll['shift'](0, 6);
  const foe = sim.sendIn({ x: 5 });
  let climbs = 0, before = foe.action;
  for (let i = 0; i < 15 / STEP && foe.feet().y < 5.9; i++) {
    sim.step(NO_INPUT);
    stickman.health = 100;
    if (foe.action === 'climb' && before !== 'climb') climbs++;
    before = foe.action;
  }
  expect(foe.feet().y).toBeGreaterThan(5.8);
  expect(climbs).toBe(0);
});

it('an enemy who jumps while squeezing past another does not throw his arms about', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  const [one, other] = [sim.sendIn({ x: 4, fights: false }), sim.sendIn({ x: 7, fights: false })], arm = other.ragdoll.bodies.nearForearm;
  player.wait(0.5);
  one.ragdoll['shift'](other.ragdoll.centre().x - one.ragdoll.centre().x, -0.35);
  for (const figure of [one, other]) figure['enter']('walk', 0);
  player.wait(STEP);
  one['enter']('air', 0);
  one.ragdoll.addVelocity(0, 4.6 - one.ragdoll.velocity().y);
  let furthest = 0;
  for (let i = 0; i < 0.3 / STEP; i++) {
    const { x, y } = arm.getPosition(), was = { x, y };
    player.wait(STEP);
    furthest = Math.max(furthest, Math.hypot(arm.getPosition().x - was.x, arm.getPosition().y - was.y));
  }
  expect(furthest).toBeLessThan(0.25);
});

// one edge straight above the other, and nowhere to jump for the upper one from
it('an enemy does not go up to a ledge he can only get further up from by stepping off it', () => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim, edges = [2.15, 4.6].flatMap(y => [{ x: 1, y, side: 1 as const, wall: false }, { x: 3, y, side: -1 as const, wall: false }]);
  sim.build({ platforms: [{ from: 1, to: 3, y: 2.15, thickness: 0.24 }, { from: 1, to: 3, y: 4.6, thickness: 0.24 }, { from: -6, to: 12, y: 7.3, thickness: 0.24 }], ladders: [{ x: 10, from: 0, to: 7.3 }], ledges: edges });
  stickman.ragdoll['shift'](0, 7.3);
  const foe = sim.sendIn({ x: 5 });
  let climbs = 0, before = foe.action;
  for (let i = 0; i < 15 / STEP && foe.feet().y < 7.2; i++) {
    sim.step(NO_INPUT);
    stickman.health = 100;
    if (foe.action === 'climb' && before !== 'climb') climbs++;
    before = foe.action;
  }
  expect(foe.feet().y).toBeGreaterThan(7.1);
  expect(climbs).toBe(0);
});

// the step up from a shelf as high as the one beside him, nine metres from where he makes up his mind
it('an enemy does not take one shelf for the way on from another, and change his mind about it at every step', () => {
  for (let far = 7; far < 10; far += 0.5) {
    const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim, shelf = (from: number, to: number, y: number) => [{ x: from, y, side: 1 as const, wall: false }, { x: to, y, side: -1 as const, wall: false }];
    sim.build({
      platforms: [{ from: 1, to: 3, y: 2.15, thickness: 0.24 }, { from: -far - 3, to: -far, y: 2.3, thickness: 0.24 }, { from: -far - 4, to: -far - 1.5, y: 4.7, thickness: 0.24 }, { from: -20, to: 20, y: 7.3, thickness: 0.24 }],
      ladders: [{ x: -3.5, from: 0, to: 7.3 }], ledges: [...shelf(1, 3, 2.15), ...shelf(-far - 3, -far, 2.3), ...shelf(-far - 4, -far - 1.5, 4.7)],
    });
    stickman.ragdoll['shift'](8, 7.3);
    const foe = sim.sendIn({ x: 0.3 });
    let turns = 0, before = foe.ragdoll.facing;
    for (let i = 0; i < 12 / STEP && foe.feet().y < 7.2; i++) {
      sim.step(NO_INPUT);
      stickman.health = 100;
      if (foe.ragdoll.facing !== before) turns++;
      before = foe.ragdoll.facing;
    }
    expect(foe.feet().y, `${far} m`).toBeGreaterThan(7.1);
    expect(turns).toBeLessThan(4);
  }
});

it('an enemy goes all the way over a wall, also when who he is after is lower down behind it', () => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim;
  sim.build({ grounds: [{ from: 2, to: 12, y: 1 }, { from: 2, to: 2.6, y: 3.2 }], ledges: [{ x: 2.6, y: 3.2, side: -1, wall: true }] });
  const foe = sim.sendIn({ x: 7, y: 2 });
  let climbs = 0, before = foe.action;
  for (let i = 0; i < 12 / STEP && foe.ragdoll.centre().x > 1.8; i++) {
    sim.step(NO_INPUT);
    stickman.health = 100;
    if (foe.action === 'climb' && before !== 'climb') climbs++;
    before = foe.action;
  }
  expect(foe.ragdoll.centre().x).toBeLessThan(1.9);
  expect(climbs).toBeLessThanOrEqual(1);
});

it.each([[true, true], [false, false]])('two enemies feel nothing of each other on a ladder if they were squeezing past each other a moment ago: %s', (squeezing, passes) => {
  const player = new Playtester({ props: false }), { sim } = player, two = [sim.sendIn({ x: 4, fights: false }), sim.sendIn({ x: 7, fights: false })] as const;
  player.wait(0.5);
  const [a, b] = two.map(({ ragdoll }) => ragdoll.bodies.torso.getFixtureList()!), contact = { getFixtureA: () => a, getFixtureB: () => b, setFriction: () => {}, getWorldManifold: () => null } as unknown as Contact;
  if (squeezing) two[0].action = 'walk';
  sim['lifts'](contact);
  sim['steps']++;
  two[0].action = 'ladder';
  expect(sim['lifts'](contact)).toBe(passes);
});
