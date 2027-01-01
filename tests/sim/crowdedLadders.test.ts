import { describe, expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';

const FLOOR = 3.24, X = 1, BESIDE = [0.4, -0.45, 0.9], SEEDS = [1, 2, 3, 4, 5];

const house = (seed: number, thickness = 0.24): Playtester => {
  const player = new Playtester({ props: false, seed });
  player.sim.build({ platforms: [{ from: -3, to: 5, y: FLOOR, thickness }], ladders: [{ x: X, from: 0, to: FLOOR }], ledges: [{ x: -3, y: FLOOR, side: 1, wall: false }, { x: 5, y: FLOOR, side: -1, wall: false }] });
  return player;
};
const waiting = ({ sim }: Playtester, count: number, y: number) => BESIDE.slice(0, count).map(off => sim.sendIn({ x: X + off, y: y + 1.45 }));

describe.each([1, 2, 3])('a ladder with %i waiting at the other end', count => {
  it.each(SEEDS)('is slid down, boots first, seed %i', seed => {
    const player = house(seed), { stickman } = player.sim;
    player.goTo(X);
    player.wait(0.3);
    player.tap('interact');
    player.hold('up', 2.3);
    player.wait(0.6);
    expect(stickman.ragdoll.centre().y).toBeGreaterThan(FLOOR + 0.6);
    const crew = waiting(player, count, 0);
    player.wait(0.3);
    player.tap('interact');
    // no longer, or whoever went up past him slides down on his head
    const frames = player.hold('down', 1.4);
    for (const { health } of crew) expect(health).toBeLessThan(100);
    expect(frames.some(({ action }) => action === 'down')).toBe(false);
    expect(stickman.ragdoll.centre().y).toBeLessThan(1.4);
  });

  it.each(SEEDS)('is left with a fist first, seed %i', seed => {
    const player = house(seed), { stickman } = player.sim;
    player.goTo(X);
    player.wait(0.3);
    const crew = waiting(player, count, FLOOR);
    player.wait(0.3);
    player.tap('interact');
    let steps = 0;
    while (stickman.action === 'ladder' && steps++ < 600) player.hold('up', 1 / 120);
    for (const { health } of crew) expect(health).toBeLessThan(100);
    player.wait(0.4);
    expect(stickman.ragdoll.centre().y).toBeGreaterThan(FLOOR + 0.6);
    expect(stickman.ragdoll.deep()).toEqual([]);
  });
});

describe('one of them on a ladder', () => {
  // he lives upstairs or downstairs, and the player stands right where the ladder ends
  const after = (seed: number, his: number, mine: number): number => {
    const player = house(seed), { sim } = player, { stickman } = sim;
    stickman.ragdoll['shift'](X + 0.35 - stickman.ragdoll.centre().x, mine);
    player.wait(0.3);
    const foe = sim.sendIn({ x: X + 1.5, y: his + 1.45 });
    let hurt = 0;
    for (let i = 0; i < 1500 && hurt === 0; i++) {
      const before = stickman.health, climbing = foe.action === 'ladder';
      player.wait(1 / 120);
      if (climbing) hurt = before - stickman.health;
    }
    return hurt;
  };

  it.each(SEEDS)('comes down on him boots first, seed %i', seed => {
    expect(after(seed, FLOOR, 0)).toBeGreaterThan(0);
  });

  it.each([0.5, 0.75])('hits him with a boot that is there, %f m from the ladder', off => {
    const player = house(1), { sim } = player, { stickman } = sim;
    stickman.ragdoll['shift'](X + off - stickman.ragdoll.centre().x, 0);
    player.wait(0.3);
    const foe = sim.sendIn({ x: X + 1.5, y: FLOOR + 1.45 });
    for (let i = 0; i < 1500 && stickman.health === 100; i++) player.wait(1 / 120);
    expect(stickman.health).toBeLessThan(100);
    const boot = Math.min(...(['nearFoot', 'farFoot'] as const).map(foot => Math.abs(foe.ragdoll.end(foot, 'end').x - stickman.ragdoll.centre().x)));
    expect(boot).toBeLessThan(0.5);
  });

  it.each([-1, 1])('hurts nobody with a boot that comes down past him, %i', side => {
    const player = house(1), { sim } = player, { stickman } = sim, [ladder] = sim.ladders;
    stickman.ragdoll['shift'](X + 0.35 - stickman.ragdoll.centre().x, 0);
    player.wait(0.3);
    const foe = sim.sendIn({ x: X, y: 1.45, fights: false }), hips = 1.9;
    foe.rung = { ladder: ladder!, hips, off: 0, speed: { x: 0, y: 0 }, steered: null, blow: { kind: 'stamp', time: 0.4, struck: new Set() }, sliding: 0, aim: null };
    foe['enter']('ladder', 0);
    // his boot is level with the head, but to the side of him
    const beside = { x: stickman.ragdoll.centre().x + side * 0.38, y: stickman.ragdoll.end('head', 'end').y };
    const end = foe.ragdoll.end.bind(foe.ragdoll);
    foe.ragdoll.end = (name, at) => (name === 'nearFoot' || name === 'farFoot') && at === 'end' ? beside : end(name, at);
    const hurt = stickman.health;
    foe['fightOn'](foe.rung, 0, false, 0, FLOOR, 0, 1 / 120, sim);
    expect(stickman.health).toBe(hurt);
  });

  it.each(SEEDS)('comes up with a fist first, seed %i', seed => {
    expect(after(seed, 0, FLOOR)).toBeGreaterThan(0);
  });
});

it.each([[1, 'down'], [-1, 'up']] as const)('gets past somebody on the same ladder, %i', (way, key) => {
  const player = house(1), { sim } = player, { stickman } = sim, [ladder] = sim.ladders;
  player.goTo(X);
  player.wait(0.3);
  player.tap('interact');
  player.hold('up', way > 0 ? 1.4 : 0.3);
  const foe = sim.sendIn({ x: X, y: 1.45, fights: false }), hips = stickman.rung!.hips - way * 1.5;
  foe.rung = { ladder: ladder!, hips, off: 0, speed: { x: 0, y: 0 }, steered: null, blow: null, sliding: 0, aim: null };
  foe['enter']('ladder', 0);
  foe.ragdoll['shift'](X - foe.ragdoll.centre().x, hips - foe.ragdoll.end('torso', 'end').y);
  player.hold(key, 1.2);
  expect(foe.health).toBeLessThan(100);
  expect(foe.rung).toBeNull();
  expect(stickman.health).toBe(100);
});

it('lets go at the top without falling back down through the floor', () => {
  const player = house(1), { stickman } = player.sim;
  player.goTo(X);
  player.wait(0.3);
  player.tap('interact');
  while (stickman.action === 'ladder') player.hold('up', 1 / 120);
  player.wait(2);
  expect(stickman.ragdoll.centre().y).toBeGreaterThan(FLOOR + 0.6);
});

it('kicks somebody who stands next to it', () => {
  const player = house(1), { stickman } = player.sim;
  player.goTo(X);
  player.wait(0.3);
  player.tap('interact');
  player.hold('up', 0.3);
  const foe = player.sim.sendIn({ x: X + 0.7, fights: false });
  player.wait(0.2);
  player.tap('heavyKick');
  player.wait(0.4);
  expect(foe.health).toBeLessThan(100);
  expect(stickman.action).toBe('ladder');
});

it('nobody is hit or grabbed through a floor', () => {
  for (const key of ['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick', 'interact'] as const) {
    const player = house(1);
    player.goTo(X);
    const foe = player.sim.sendIn({ x: X + 0.6, y: FLOOR + 1.45, fights: false });
    player.wait(0.5);
    for (let i = 0; i < 4; i++) {
      player.tap(key);
      player.wait(0.3);
    }
    expect(foe.health, key).toBe(100);
    expect(foe.action, key).toBe('idle');
  }
});

// however he got there
describe.each([0.08, 0.24])('somebody halfway through a floor of %f m', thickness => {
  it.each(['him', 'one of them'])('gets out of it: %s', who => {
    for (let deep = -1.7; deep <= 0.9; deep += 0.1) {
      const player = house(3, thickness), { sim } = player, figure = who === 'him' ? sim.stickman : sim.sendIn({ x: 3, fights: false });
      player.wait(0.5);
      const { ragdoll } = figure, { x, y } = ragdoll.end('torso', 'end');
      for (const body of ragdoll.all()) body.setPosition({ x: body.getPosition().x - x + X, y: body.getPosition().y - y + FLOOR + 0.9 + deep });
      ragdoll.ghost = true;
      player.wait(1 / 120);
      ragdoll.ghost = false;
      player.wait(4);
      expect(ragdoll.deep(), deep.toFixed(1)).toEqual([]);
      expect(figure.action, deep.toFixed(1)).toBe('idle');
    }
  });
});
