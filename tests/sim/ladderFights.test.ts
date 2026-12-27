import { describe, expect, it } from 'vitest';
import { Playtester, type Key } from '../../src/sim/playtester.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { ORDINARY } from '../../src/sim/temper.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

const FLOOR = 3.24, X = 1, NECK = 1.45, SEEDS = [1, 2, 3, 4, 5, 6];

function house(seed = 1, weapon?: ItemKind): Playtester {
  const player = new Playtester({ props: false, seed }), { sim } = player;
  sim.build({ platforms: [{ from: -5, to: 7, y: FLOOR, thickness: 0.24 }], ladders: [{ x: X, from: 0, to: FLOOR }], ledges: [{ x: -5, y: FLOOR, side: 1, wall: false }, { x: 7, y: FLOOR, side: -1, wall: false }] });
  if (weapon) sim.stickman.take(sim['lay'](weapon, 0));
  return player;
}
const put = ({ sim }: Playtester, x: number, y: number): void => sim.stickman.ragdoll['shift'](x - sim.stickman.ragdoll.centre().x, y);
const upstairs = (player: Playtester, x = X): Playtester => {
  put(player, x, FLOOR);
  player.wait(0.4);
  return player;
};
const climbed = (player: Playtester, height: number): Playtester => {
  player.goTo(X);
  player.wait(0.3);
  player.tap('interact');
  while (player.now.centre.y < height) player.hold('up', 1 / 120);
  player.wait(0.5);
  return player;
};
const untilDown = (player: Playtester, keys: Key[]): number => {
  for (let i = 0; i < 600; i++) {
    if (player.sim.stickman.ragdoll.centre().y < 1.2) return i / 120;
    player.hold(keys, 1 / 120);
  }
  return Infinity;
};

describe('sliding down a ladder', () => {
  it('takes down and space, and is much faster than climbing', () => {
    const slow = climbed(house(), 3.6), fast = climbed(house(), 3.6), walks = untilDown(slow, ['down']);
    fast.hold(['down', 'interact'], 0.05);
    expect(untilDown(fast, ['down'])).toBeLessThan(walks / 2);
    expect(eventsOf(fast.frames, 'ladderSlide')).toHaveLength(1);
    expect(eventsOf(slow.frames, 'ladderSlide')).toHaveLength(0);
    fast.wait(1);
    expectStanding(fast.now);
    expectIntact(fast.frames);
    expect(fast.now.health).toBe(100);
  });

  it('starts from the floor above, whatever he has in his hands', () => {
    for (const weapon of [undefined, 'gun', 'sword', 'rifle'] as const) {
      const player = upstairs(house(1, weapon));
      player.hold('down', 0.2);
      player.hold(['down', 'interact'], 0.05);
      expect(player.now.action).toBe('ladder');
      expect(untilDown(player, ['down'])).toBeLessThan(1);
      player.wait(1);
      expectStanding(player.now);
      expect(player.now.holding).toBe(weapon ?? null);
    }
  });

  it('waits for him to pick up what lies there', () => {
    const player = upstairs(house());
    player.sim['lay']('gun', X, FLOOR);
    player.wait(0.5);
    player.hold('down', 0.2);
    player.hold(['down', 'interact'], 0.05);
    player.hold('down', 1);
    expect(player.now.holding).toBe('gun');
  });

  it('ends when he lets go of the key', () => {
    const player = climbed(house(), 3.6);
    player.hold(['down', 'interact'], 0.05);
    player.hold('down', 0.1);
    player.wait(0.5);
    expect(player.now.action).toBe('ladder');
    expect(player.sim.stickman.rung!.sliding).toBe(0);
  });

  it('keeps his hands and feet on both sides of it', () => {
    const player = climbed(house(), 3.6), { ragdoll } = player.sim.stickman;
    player.hold(['down', 'interact'], 0.05);
    player.hold('down', 0.15);
    expect(player.sim.stickman.rung!.sliding).toBeGreaterThan(3);
    expect(Math.abs(ragdoll.end('nearForearm', 'end').y - ragdoll.end('farForearm', 'end').y)).toBeLessThan(0.12);
    expect(Math.abs(ragdoll.end('nearShin', 'end').y - ragdoll.end('farShin', 'end').y)).toBeLessThan(0.12);
  });

  it.each([[0, 0], [1, 6]])('is what an enemy does with a chance of %f: %i of six', (slides, times) => {
    const slid = SEEDS.filter(seed => {
      const player = house(seed), { sim } = player;
      put(player, -4, 0);
      sim.sendIn({ x: X + 1.5, y: FLOOR + NECK });
      const { mind } = sim.crew[0]!;
      Object.assign(mind!, { temper: { ...ORDINARY, slides } });
      player.wait(6);
      return eventsOf(player.frames, 'ladderSlide').length > 0;
    });
    expect(slid).toHaveLength(times);
  });
});

describe('a pistol on a ladder', () => {
  const target = (player: Playtester, off: number, y = 0, health = 1000): Stickman => player.sim.sendIn({ x: X + off, y: y + NECK, fights: false, health });

  it.each([-2.5, 2.5])('is fired at somebody %f m away, standing still', off => {
    const player = climbed(house(1, 'gun'), 2), foe = target(player, off);
    player.wait(0.6);
    expect(player.sim.stickman.rung!.aim?.figure).toBe(foe);
    expect(player.now.facing).toBe(Math.sign(off));
    player.tap('lightPunch');
    player.wait(0.4);
    expect(eventsOf(player.frames, 'shot')).toHaveLength(1);
    expect(foe.health).toBeLessThan(1000);
    expect(player.now.action).toBe('ladder');
    expectIntact(player.frames);
  });

  it('has to wait until he stops', () => {
    const player = climbed(house(1, 'gun'), 1.3);
    target(player, 2.5);
    player.wait(0.4);
    player.hold(['up', 'lightPunch'], 0.3);
    expect(player.sim.stickman.rung!.aim).toBe(null);
    player.wait(0.6);
    expect(eventsOf(player.frames, 'shot')).toHaveLength(0);
  });

  it('turns to whoever is nearest, and not back and forth', () => {
    const player = climbed(house(1, 'gun'), 2), left = target(player, -3), right = target(player, 2), { stickman } = player.sim;
    player.wait(0.6);
    expect(stickman.rung!.aim?.figure).toBe(right);
    right.ragdoll['shift'](1.2, 0);
    player.wait(0.3);
    expect(stickman.rung!.aim?.figure).toBe(right);
    right.ragdoll['shift'](1.2, 0);
    player.wait(0.6);
    expect(stickman.rung!.aim?.figure).toBe(left);
    expect(player.now.facing).toBe(-1);
  });

  it('is the only kind of gun he can fire from there', () => {
    for (const weapon of ['rifle', 'shotgun'] as const) {
      const player = climbed(house(1, weapon), 2);
      target(player, 2.5);
      player.wait(0.5);
      player.tap('lightPunch');
      player.wait(0.5);
      expect(eventsOf(player.frames, 'shot')).toHaveLength(0);
    }
  });

  it('is fired by an enemy on his way down', () => {
    const shots = SEEDS.map(seed => {
      const player = house(seed), { sim } = player;
      put(player, -3.5, 0);
      sim.stickman.health = 1e6;
      const foe = sim.sendIn({ x: X + 0.1, y: FLOOR + NECK, armed: 'gun' });
      let fired = 0;
      for (let i = 0; i < 900; i++) {
        const [frame] = player.wait(1 / 120);
        if (foe.rung && frame!.events.some(({ kind }) => kind === 'shot')) fired++;
      }
      return fired;
    });
    expect(shots.filter(fired => fired > 0).length).toBeGreaterThan(3);
  });
});

describe('a grenade past a ladder', () => {
  const boomed = (player: Playtester): { x: number; y: number } => eventsOf(player.frames, 'explosion')[0]!;

  it.each(['up', 'down'] as const)('goes %s with that key', way => {
    for (const off of [-0.7, 0, 0.6]) {
      const player = house(), { stickman } = player.sim;
      if (way === 'down') upstairs(player, X + off);
      else player.goTo(X + off);
      player.wait(0.4);
      stickman.grenades = 1;
      player.hold(way, 0.1);
      player.hold([way, 'grenade'], 0.4);
      player.hold(way, 0.3);
      player.wait(3);
      expect(boomed(player).y > FLOOR, `${off}`).toBe(way === 'up');
      expect(stickman.health, `${off}`).toBe(100);
    }
  });

  it('does not make him jump', () => {
    const player = house(), { stickman } = player.sim;
    player.goTo(X);
    player.wait(0.3);
    stickman.grenades = 1;
    player.hold('grenade', 0.4);
    const frames = player.hold(['grenade', 'up'], 0.3);
    expect(frames.every(({ action }) => action !== 'air')).toBe(true);
  });

  it('hurts whoever is up there', () => {
    const player = house(), foe = player.sim.sendIn({ x: X + 1.2, y: FLOOR + NECK, fights: false });
    player.goTo(X);
    player.wait(0.3);
    player.sim.stickman.grenades = 1;
    player.hold(['grenade', 'up'], 1);
    player.wait(3);
    expect(foe.health).toBeLessThan(100);
  });

  it('is what most of them send up before they come', () => {
    const outcomes = Array.from({ length: 10 }, (_, i) => {
      const player = house(i + 1), { sim } = player;
      upstairs(player, X + 5);
      sim.stickman.health = 1e6;
      const foe = sim.sendIn({ x: X - 2 });
      foe.grenades = 1;
      let climbs = Infinity;
      for (let step = 0; step < 1200; step++) {
        player.wait(1 / 120);
        if (foe.rung) climbs = Math.min(climbs, sim.time);
      }
      const boom = player.frames.find(({ events }) => events.some(({ kind }) => kind === 'explosion'));
      return { first: boom !== undefined && boom.time < climbs, y: boom && boomed(player).y, comes: climbs < Infinity };
    });
    const threw = outcomes.filter(({ first }) => first);
    expect(threw.length).toBeGreaterThan(6);
    for (const { y } of threw) expect(y).toBeGreaterThan(FLOOR);
    expect(outcomes.filter(({ comes }) => comes).length).toBeGreaterThan(8);
  });
});
