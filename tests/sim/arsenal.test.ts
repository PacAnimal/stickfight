import { describe, expect, it } from 'vitest';
import { armedShare, arsenal, DEBUTS, isOut } from '../../src/sim/arsenal.ts';
import { ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { Fighter } from '../../src/sim/fighter.ts';
import { Level } from '../../src/sim/level.ts';
import type { Point } from '../../src/sim/ragdoll.ts';
import { hardnessOf, levelOf } from '../../src/sim/temper.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);
interface Found { kind: ItemKind; difficulty: number; hardness: number; how: 'carried' | 'lying' | 'cabinet' | 'wall' }
interface Man extends Point { armed?: ItemKind; difficulty: number }

const levels = SEEDS.map(seed => {
  const level = new Level(seed), found: Found[] = [], men: Man[] = [], lying: (Point & { kind: string })[] = [];
  let depth = -60;
  for (let x = 20; x < 1000 || depth > -130; x += 20) {
    if (level.complex) depth -= 10;
    const stretch = level.grow(x, level.complex ? depth : -60);
    if (!stretch) continue;
    const at = ({ x, y }: Point): { hardness: number; difficulty: number } => ({ hardness: level.hardness({ x, y }), difficulty: levelOf(level.hardness({ x, y })) });
    for (const post of stretch.posts) {
      men.push({ x: post.x, y: post.y, difficulty: at(post).difficulty, ...(post.armed && { armed: post.armed }) });
      if (post.armed) found.push({ kind: post.armed, how: 'carried', ...at(post) });
    }
    for (const thing of stretch.things) if (thing.kind in ITEMS) {
      found.push({ kind: thing.kind as ItemKind, how: 'lying', ...at(thing) });
      lying.push(thing);
    }
    for (const fitting of stretch.fittings) {
      if (fitting.holds) found.push({ kind: fitting.holds, how: 'cabinet', ...at(fitting) });
      if (fitting.kind === 'extinguisher') found.push({ kind: 'extinguisher', how: 'wall', ...at(fitting) });
    }
  }
  return { found, men, lying };
});
const found = levels.flatMap(level => level.found), men = levels.flatMap(level => level.men);
const share = (difficulty: number, which: (man: Man) => boolean): number => {
  const there = men.filter(man => man.difficulty === difficulty);
  return there.filter(which).length / there.length;
};

describe('weapons', () => {
  it('are nowhere to be seen at first', () => {
    expect(men.filter(({ difficulty }) => difficulty === 1).length).toBeGreaterThan(50);
    expect(found.filter(({ difficulty }) => difficulty === 1)).toEqual([]);
  });

  it.each(Object.keys(DEBUTS) as ItemKind[])('turn up when they are meant to, and stay: %s', kind => {
    const these = found.filter(one => one.kind === kind), first = Math.floor(DEBUTS[kind]);
    // a room goes by its middle
    expect(these.filter(({ hardness }) => !isOut(kind, hardness + 0.04))).toEqual([]);
    for (let difficulty = first; difficulty <= 7; difficulty++) expect(these.filter(one => one.difficulty === difficulty).length, `at ${difficulty}`).toBeGreaterThan(0);
  });

  it('are blunt for one house before any of them is sharp', () => {
    for (const seed of SEEDS) {
      const level = new Level(seed);
      for (let x = 20; !level.bunker; x += 20) level.grow(x);
      const out = level.fronts.slice(0, 3).map(front => (Object.keys(DEBUTS) as ItemKind[]).filter(kind => isOut(kind, level.hardness({ x: front + 0.1, y: 0 }))));
      expect(out).toEqual([[], ['extinguisher', 'bat'], ['extinguisher', 'bat', 'sword', 'gun']]);
    }
  });

  it('only ever turn up at a whole difficulty', () => {
    expect(Object.values(DEBUTS).filter(debut => !Number.isInteger(debut))).toEqual([]);
  });

  it('are rare when they are new, and get more common a little at a time', () => {
    const kinds = Object.keys(DEBUTS) as ItemKind[], weight = (kind: ItemKind, difficulty: number): number => arsenal(hardnessOf(difficulty), kinds).find(one => one.kind === kind)?.weight ?? 0;
    for (const kind of ['gun', 'shotgun', 'rifle', 'sniper', 'assault'] as const) {
      const grows = [0, 0.25, 0.5, 0.75, 1].map(later => weight(kind, DEBUTS[kind] + later));
      expect(grows[0]).toBeLessThan(grows.at(-1)! / 2);
      expect(new Set(grows).size).toBe(grows.length);
      expect(grows).toEqual(grows.toSorted((a, b) => a - b));
    }
  });

  it('are in more and more hands', () => {
    const steps = Array.from({ length: 51 }, (_, i) => armedShare(hardnessOf(2 + i / 10)));
    for (const [i, step] of steps.slice(1).entries()) expect(step).toBeGreaterThan(steps[i]!);
    const armed = [2, 3, 4, 5].map(difficulty => share(difficulty, man => man.armed !== undefined));
    const guns = [3, 4, 5].map(difficulty => share(difficulty, ({ armed }) => armed !== undefined && !['extinguisher', 'bat', 'sword'].includes(armed)));
    for (const shares of [armed, guns]) expect(shares).toEqual(shares.toSorted((a, b) => a - b));
    expect(guns[0]).toBeLessThan(0.15);
  });

  it('only come with a sniper if they are a sniper rifle', () => {
    expect(new Set(found.filter(({ kind }) => kind === 'sniper').map(({ how }) => how))).toEqual(new Set(['carried']));
  });
});

describe('those without a gun', () => {
  const melee = ({ armed }: Man): boolean => armed === 'bat' || armed === 'sword' || armed === 'extinguisher';

  it('get fewer, but never disappear', () => {
    expect(share(1, ({ armed }) => !armed)).toBe(1);
    expect(share(7, ({ armed }) => !armed)).toBeLessThan(share(3, ({ armed }) => !armed));
    expect(share(7, ({ armed }) => !armed)).toBeGreaterThan(0.3);
    expect(share(7, melee)).toBeLessThan(share(3, melee));
    expect(share(7, melee)).toBeGreaterThan(0);
  });

  it('now and then fill a whole floor, with an automatic rifle where he comes in', () => {
    const floors = levels.flatMap(level => level.lying.filter(({ kind, y }) => kind === 'assault' && y < 0).map(({ y }) => level.men.filter(man => Math.abs(man.y - y) < 0.01)));
    expect(floors.filter(there => there.length > 5 && there.every(({ armed }) => !armed)).length).toBeGreaterThan(2);
  });
});

describe('an enemy with nothing in his hands', () => {
  it('often takes a fire extinguisher off the wall', () => {
    const took = SEEDS.filter(seed => {
      const player = new Playtester({ props: false, seed, buildings: 0, stage: 'base' }), { sim } = player;
      sim.build({ fittings: [{ kind: 'extinguisher', x: 5, y: 0 }] });
      const foe = sim.sendIn({ x: 6.5 });
      for (let t = 0; t < 40 && foe.holding?.kind !== 'extinguisher'; t++) player.wait(0.1);
      return foe.holding?.kind === 'extinguisher';
    });
    expect(took.length).toBeGreaterThan(4);
    expect(took.length).toBeLessThan(SEEDS.length);
  });

  it('goes on over a crate for one, past a cabinet he leaves alone, while the man is upstairs', () => {
    const runs = [0.9, 1].flatMap(size => [6.5, 7.5].map(x => {
      const player = new Playtester({ props: false, seed: 1, buildings: 0, stage: 'base' }), { sim } = player;
      sim.build({ fittings: [{ kind: 'extinguisher', x: 5.5, y: 0 }, { kind: 'grenadeCabinet', x: 9.4, y: 0, grenades: 1 }], platforms: [{ from: 16, to: 30, y: 3, thickness: 0.3 }] });
      sim['addCargo'](x, 0, size);
      sim.stickman.ragdoll['shift'](20 - sim.stickman.ragdoll.centre().x, 3);
      const foe = sim.sendIn({ x: 10.2 });
      Object.assign(sim.crew[0]!.mind!, { grabs: true, raider: false, raiding: 0.1 });
      let turns = 0, facing = foe.ragdoll.facing;
      for (let t = 0; t < 10 * 120 && foe.holding?.kind !== 'extinguisher'; t++) {
        player.wait(1 / 120);
        if (foe.ragdoll.facing !== facing) turns++;
        facing = foe.ragdoll.facing;
      }
      return { took: foe.holding?.kind === 'extinguisher', turns };
    }));
    expect(runs.every(({ took }) => took)).toBe(true);
    expect(Math.max(...runs.map(({ turns }) => turns))).toBeLessThan(4);
  });

  it('fetches one from down a step, away from him', () => {
    const took = SEEDS.filter(seed => {
      const player = new Playtester({ props: false, seed, buildings: 0, stage: 'base' }), { sim } = player;
      sim.build({ grounds: [{ from: 4.5, to: 7, y: 0.52 }], fittings: [{ kind: 'extinguisher', x: 9, y: 0 }] });
      const foe = sim.sendIn({ x: 6.2, y: 0.52 });
      for (let t = 0; t < 40 && foe.holding?.kind !== 'extinguisher'; t++) player.wait(0.1);
      return foe.holding?.kind === 'extinguisher';
    });
    expect(took.length).toBeGreaterThan(4);
  });
});

it('an enemy up a step goes for a weapon lying at the foot of it', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ grounds: [{ from: 2.5, to: 3.5, y: 0.5 }] });
  sim.stickman.ragdoll['shift'](-6 - sim.stickman.ragdoll.centre().x, 0);
  const foe = sim.sendIn({ x: 3.2, y: 0.5, fights: false });
  player.wait(0.8);
  expect(foe.ragdoll.floor().height).toBeGreaterThan(0.4);
  const bat = sim['lay']('bat', 2.3), mind = new Fighter(true);
  player.wait(0.3);
  // what he has made up his mind to fetch, he still means to fetch from up there
  mind['fetching'] = { item: bat, time: 1, tempted: 0 };
  expect(mind['fetch'](foe, sim.stickman, sim, STEP)).not.toBeNull();
});

it('an enemy at the edge of a hole, with his hips out over it, leaves the weapon down there alone', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ platforms: [{ from: -8, to: 3, y: 4, thickness: 0.4 }, { from: 4.4, to: 9, y: 4, thickness: 0.4 }] });
  sim.stickman.ragdoll['shift'](-6 - sim.stickman.ragdoll.centre().x, 4 - sim.stickman.ragdoll.floor().height);
  const foe = sim.sendIn({ x: 2.7, y: 5.5, fights: false });
  player.wait(0.8);
  // one foot still on the edge
  foe.ragdoll['shift'](3.1 - foe.ragdoll.end('torso', 'end').x, 0);
  sim.step(NO_INPUT);
  expect(foe.ragdoll.floor().height).toBeLessThan(1);
  // what lies at the bottom of the hole is a floor further down, and no business of his
  const bat = sim['lay']('bat', 3.7), mind = new Fighter(true);
  player.wait(0.1);
  expect(bat.position().y).toBeLessThan(1);
  mind['fetching'] = { item: bat, time: 1, tempted: 0 };
  expect(mind['fetch'](foe, sim.stickman, sim, STEP)).toBeNull();
});

describe('a round from a sniper rifle', () => {
  const lineUp = (weapon: 'sniper' | 'rifle', health: number): number[] => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.stickman.take(sim['lay'](weapon, 0));
    const foes = [3, 4.2, 5.4].map(x => sim.sendIn({ x, fights: false, health }));
    player.wait(0.8);
    Object.defineProperty(sim.stickman, 'planShots', { value: () => ['chest'] });
    player.hold('lightPunch', 0.05);
    player.wait(0.4);
    return foes.map(foe => foe.dead ? Infinity : health - foe.health);
  };

  it('kills the first, and does half as much to each one behind him', () => {
    expect(lineUp('sniper', 1000)).toEqual([Infinity, 100, 50]);
    expect(lineUp('sniper', 90)).toEqual([Infinity, Infinity, 50]);
  });

  it('is the only one that does', () => {
    const [first, ...others] = lineUp('rifle', 1000);
    expect(first).toBeGreaterThan(0);
    expect(others).toEqual([0, 0]);
  });
});

describe('a semi-automatic rifle', () => {
  it('fires once, however long he holds the trigger', () => {
    const shots = (weapon: 'rifle' | 'assault'): number => {
      const player = new Playtester({ props: false }), { sim } = player;
      sim.stickman.take(sim['lay'](weapon, 0));
      sim.sendIn({ x: 4, fights: false, health: 1e6 });
      player.wait(0.5);
      player.hold('lightPunch', 1);
      return player.frames.flatMap(({ events }) => events).filter(({ kind }) => kind === 'shot').length;
    };
    expect(shots('rifle')).toBe(1);
    expect(shots('assault')).toBeGreaterThan(5);
  });
});

it('an enemy who has turned back from a weapon does not keep going back and forth for it', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim['lay']('bat', 4);
  const foe = sim.sendIn({ x: 3 }), mind = sim.crew[0]!.mind!;
  player.wait(0.3);
  const ways: number[] = [];
  for (let i = 0; i < 8 / STEP; i++) {
    // him coming close and backing off again
    sim.stickman.ragdoll['shift'](foe.ragdoll.centre().x - (i * STEP % 2.4 < 1.2 ? 1 : 3) - sim.stickman.ragdoll.centre().x, 0);
    const input = mind['fetch'](foe, sim.stickman, sim, STEP);
    ways.push(input ? Number(input.right) - Number(input.left) : 0);
  }
  const starts = ways.filter((way, i) => way !== 0 && ways[i - 1] === 0).length;
  expect(starts).toBeLessThan(3);
});

it('an enemy who has just picked something up by a ladder keeps it when he takes the ladder', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ platforms: [{ from: 2, to: 9, y: 4.2, thickness: 0.24 }], ladders: [{ x: 4, from: 0, to: 4.2 }], ledges: [{ x: 2, y: 4.2, side: 1, wall: false }] });
  const foe = sim.sendIn({ x: 4, y: 0, fights: false });
  player.wait(1.2);
  sim.stickman.ragdoll['shift'](6 - sim.stickman.ragdoll.centre().x, 4.3);
  const mind = new Fighter(true), presses = (sinceDown: number): boolean => {
    mind['alert'] = true;
    mind['pressed'] = false;
    foe['sinceDown'] = sinceDown;
    return mind.think(foe, sim.stickman, sim, STEP).interact;
  };
  foe.take(sim['lay']('bat', 4));
  // space now would only put it down again
  expect(presses(0.05)).toBe(false);
  expect(presses(1)).toBe(true);
});

it('an enemy with his hips out over a hole has no door down there in his way', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ platforms: [{ from: -2, to: 3, y: 4, thickness: 0.24 }, { from: 4.4, to: 9, y: 4, thickness: 0.24 }], ledges: [{ x: 3, y: 4, side: -1, wall: false }, { x: 4.4, y: 4, side: 1, wall: false }], things: [{ kind: 'door', x: 1, y: 0, loose: false }] });
  sim.stickman.ragdoll['shift'](-1 - sim.stickman.ragdoll.centre().x, 0);
  const foe = sim.sendIn({ x: 2.6, y: 5.5, fights: false }), mind = new Fighter(true);
  player.wait(0.8);
  foe.ragdoll['shift'](3.05 - foe.ragdoll.end('torso', 'end').x, 0);
  expect(foe.ragdoll.floor().height).toBeLessThan(1);
  expect(foe.ragdoll.stands()).toBeGreaterThan(3);
  expect(mind['shutDoors'](foe, sim.stickman, sim)).toEqual([]);
});
