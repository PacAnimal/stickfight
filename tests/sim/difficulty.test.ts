import { describe, expect, it } from 'vitest';
import { Level } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { difficultyOf, hardnessOf, levelOf, mostAwake, temperAt } from '../../src/sim/temper.ts';
import { alone, eventsOf } from './helpers.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

describe('the further he gets', () => {
  it('the harder it is, from 1 to 8', () => {
    for (const seed of SEEDS) {
      const level = new Level(seed);
      for (let x = 0; x < 1100 && !level.complex; x += 10) level.grow(x);
      const { from, y } = level.complex!;
      const way = [0, 50, 100, from - 5].map(x => level.hardness({ x, y: 0 })), down = [0, 10, 20, 45, 200].map(deep => level.hardness({ x: from + 10, y: y - deep }));
      for (const values of [way, down]) expect(values).toEqual(values.toSorted((a, b) => a - b));
      expect(levelOf(way[0]!)).toBe(1);
      expect(way.at(-1)).toBeLessThanOrEqual(down[0]!);
      expect(levelOf(down.at(-1)!)).toBe(8);
      // what the corner says is all there is to it
      for (const hardness of [...way, ...down]) expect(hardnessOf(difficultyOf(hardness))).toBe(hardness);
    }
  });

  it('the higher the number, to one decimal', () => {
    expect([0, 1 / 7, 1.1 / 7, 1.13 / 7, 1].map(difficultyOf)).toEqual([1, 2, 2.1, 2.1, 8]);
  });

  it('the less they hesitate, the more they hear, and the more of them come', () => {
    const [early, late] = [temperAt(0), temperAt(1)] as const;
    for (const key of ['caution', 'aims'] as const) expect(late[key]).toBeLessThan(early[key] / 2);
    for (const key of ['notices', 'fetches', 'raids', 'slides', 'bombs'] as const) expect(late[key]).toBeGreaterThan(early[key]);
    expect(late.hears.loud).toBeGreaterThan(2 * early.hears.loud);
    expect(early.hears.quiet).toBe(0);
    expect(mostAwake(1)).toBeGreaterThan(mostAwake(0));
  });

  it('the further they throw, the less they stare, and the more doors they kick in', () => {
    const [early, late] = [temperAt(0), temperAt(1)] as const;
    expect(early.throws.heavy).toBeLessThan(2.5);
    for (const what of ['heavy', 'grenade'] as const) expect(late.throws[what]).toBeGreaterThan(2 * early.throws[what]);
    expect(early.stares).toBeGreaterThan(1);
    expect(late.stares).toBe(0);
    expect(late.kicksIn).toBeGreaterThan(3 * early.kicksIn);
  });

  it('the more of them run', () => {
    const share = (buildings: number): number => {
      const posts = SEEDS.flatMap(seed => {
        const level = new Level(seed, buildings);
        return level.grow(200, -60)!.posts;
      });
      return posts.filter(({ runs }) => runs).length / posts.length;
    };
    expect(share(0)).toBeGreaterThan(share(9) + 0.15);
  });
});

it('they fire more often late in the game', () => {
  const shots = (hard: number): number => {
    const player = alone(), { sim } = player;
    sim.stickman.health = 1e6;
    sim.sendIn({ x: 3.6, armed: 'rifle', hard }).holding!.rounds = 1000;
    sim.stickman.hurt = () => {};
    player.wait(12);
    return eventsOf(player.frames, 'shot').length;
  };
  expect(shots(1)).toBeGreaterThan(1.7 * shots(0));
});

it('more of them have a grenade on them late in the game', () => {
  const bombers = (hard: number): number => {
    const { sim } = alone();
    return Array.from({ length: 60 }, (_, i) => sim.sendIn({ x: 3 + i, hard })).filter(({ grenades }) => grenades > 0).length;
  };
  expect(bombers(0)).toBe(0);
  expect(bombers(1)).toBeGreaterThan(12);
});

describe('a noise in the next room', () => {
  // him on one side of a wall, one of them on the other
  const heard = (hard: number, kind: 'shot' | 'smash'): boolean => {
    const player = new Playtester({ level: true, seed: 1 }), { sim } = player;
    player.wait(0.2);
    sim.crew.length = 0;
    sim['posts'].length = 0;
    const { x, y } = sim.stickman.ragdoll.centre();
    sim.sendIn({ x: x - 3.4, y: y + 0.5, alert: false, hard }).ragdoll.turn();
    sim.build({ walls: [{ x: x - 1.5, y: y - 2, top: y + 6 }] });
    const step = sim['listen'].bind(sim);
    sim['listen'] = () => {
      sim.emit(kind === 'shot' ? { kind, weapon: 'gun', x, y, to: { x: x + 1, y }, others: [], strength: 1 } : { kind, x, y, size: 0.5, angle: 0, direction: 1, strength: 1 });
      step();
    };
    player.wait(0.1);
    return sim.crew[0]!.mind!.alert;
  };

  it('is of no interest to anybody at first, unless it is a shot', () => {
    expect(heard(0, 'smash')).toBe(false);
    expect(heard(0, 'shot')).toBe(true);
  });

  it('brings them later on', () => {
    expect(heard(1, 'smash')).toBe(true);
  });
});

describe('with several doors in between', () => {
  const corridor = (seed: number, doors: number[], foeX: number): { player: Playtester; foe: Stickman } => {
    const player = new Playtester({ props: false, seed }), { sim } = player;
    // a room on the first floor is what makes it a building
    sim.build({ ledges: [{ x: 30, y: 9, side: 1, wall: false }], things: doors.map(x => ({ kind: 'door', x, y: 0, loose: false })) });
    player.wait(0.1);
    return { player, foe: sim.sendIn({ x: foeX, y: 1.45 }) };
  };
  // in either order, and from either side
  it.each([[[2, 4, 6], 8], [[6, 4, 2], 8], [[-2, -4, -6], -8], [[-4, -6, -2], -8]] as const)('%j he goes through them all, from %i', (doors, from) => {
    for (const seed of SEEDS.slice(0, 4)) {
      const { player, foe } = corridor(seed, [...doors], from);
      let nearest = Infinity;
      for (let i = 0; i < 14 * 120; i++) {
        player.wait(1 / 120);
        nearest = Math.min(nearest, Math.abs(foe.ragdoll.centre().x - player.now.centre.x));
      }
      expect(nearest, `seed ${seed}`).toBeLessThan(1.5);
      expect(player.sim.doors.every(({ open }) => open)).toBe(true);
    }
  });

  it('mostly the last one is kicked in', () => {
    const kicks = Array.from({ length: 16 }, (_, i) => {
      const { player } = corridor(i + 1, [2, 4, 6], 8);
      player.wait(14);
      return eventsOf(player.frames, 'door').filter(({ kicked }) => kicked).map(({ x }) => Math.round(x));
    });
    const at = (door: number): number => kicks.filter(all => all.includes(door)).length;
    expect(at(2)).toBeGreaterThan(8);
    expect(at(4) + at(6)).toBeLessThan(at(2));
  });
});

describe('somebody with a fire extinguisher', () => {
  const thrownFrom = (hard: number, seed: number): { gap: number; after: number } | null => {
    const player = new Playtester({ props: false, seed }), { sim } = player, foe = sim.sendIn({ x: 7, armed: 'extinguisher', hard });
    for (let i = 0; i < 120 * 8; i++) {
      player.wait(1 / 120);
      if (foe.attack?.strikes[0]?.move.hurls) return { gap: foe.ragdoll.centre().x - player.now.centre.x, after: player.now.time };
    }
    return null;
  };

  it('comes nearer before he throws it early in the game, and throws it from afar late', () => {
    const early = SEEDS.flatMap(seed => thrownFrom(hardnessOf(2), seed) ?? []), late = SEEDS.flatMap(seed => thrownFrom(1, seed) ?? []);
    expect(early.length).toBeGreaterThan(0);
    for (const { gap } of early) expect(gap).toBeLessThan(2.6);
    expect(Math.max(...late.map(({ gap }) => gap))).toBeGreaterThan(4);
  });
});

it('whoever comes through a door early in the game gives him a moment to see who it is', () => {
  for (const seed of SEEDS) {
    const player = new Playtester({ props: false, seed }), { sim } = player;
    sim.build({ ledges: [{ x: 30, y: 9, side: 1, wall: false }], things: [{ kind: 'door', x: 2, y: 0, loose: false }] });
    const foe = sim.sendIn({ x: 3.5, armed: 'extinguisher', hard: hardnessOf(2) });
    let opened: number | null = null, struck: number | null = null;
    for (let i = 0; i < 120 * 12 && struck === null; i++) {
      player.wait(1 / 120);
      if (sim.doors[0]!.open) opened ??= player.now.time;
      if (opened !== null && player.now.time > opened + 0.5 && foe.attack) struck = player.now.time;
    }
    expect(opened, `seed ${seed}`).not.toBeNull();
    expect((struck ?? Infinity) - opened!, `seed ${seed}`).toBeGreaterThan(1.1);
  }
});
