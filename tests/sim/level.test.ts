import { describe, expect, it } from 'vitest';
import { shards, SHATTER_SECONDS } from '../../src/render/shapes.ts';
import { Level, LEVEL_START, type Ground, type Stretch } from '../../src/sim/level.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { eventsOf } from './helpers.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const FAR = 400;
// as high as he gets by jumping and pulling himself up
const JUMPED = 3;

// goes all the way up there, no further from it than it sticks out
const ladderTo = ({ ladders }: Stretch, from: number, to: number, low: number, high: number): boolean => ladders.some(({ x, from: foot, to: top }) => x > from && x < to && Math.abs(foot - low) < 0.01 && Math.abs(top - high) < 0.01);

function grown(seed: number): Stretch {
  const level = new Level(seed), all: Stretch = { walls: [], interiors: [], fittings: [], grounds: [], platforms: [], ledges: [], ladders: [], stairs: [], things: [], posts: [] };
  for (let to = 20; to <= FAR; to += 20) {
    const more = level.grow(to);
    if (!more) continue;
    for (const key of ['walls', 'interiors', 'fittings', 'grounds', 'platforms', 'ledges', 'ladders', 'stairs', 'things', 'posts'] as const) (all[key] as unknown[]).push(...more[key]);
  }
  return all;
}

describe('a level', () => {
  it('is the same every time for the same seed, and another for another', () => {
    expect(grown(3)).toEqual(grown(3));
    expect(grown(3)).not.toEqual(grown(4));
  });

  it.each(SEEDS)('has a floor all the way, seed %i', seed => {
    const { grounds } = grown(seed);
    expect(grounds[0]!.from).toBe(LEVEL_START);
    expect(grounds.at(-1)!.to).toBeGreaterThan(FAR - 40);
    for (let i = 1; i < grounds.length; i++) expect(grounds[i]!.from).toBeCloseTo(grounds[i - 1]!.to, 6);
  });

  it.each(SEEDS)('never has a wall he can not get up, seed %i', seed => {
    const level = grown(seed), { grounds, ledges, platforms } = level;
    for (let i = 1; i < grounds.length; i++) {
      const { from, y } = grounds[i]!, below = grounds[i - 1]!.y, up = y - below;
      // a cellar has a floor over it instead
      if (up < 0.7 || platforms.some(lid => lid.y === y && from > lid.from && from < lid.to)) continue;
      if (up < JUMPED) expect(ledges).toContainEqual({ x: from, y, side: 1, wall: true });
      else expect(ladderTo(level, from - 1.2, from, below, y), `wall at ${from}`).toBe(true);
    }
  });

  // crates can be smashed, so they may be a way up but never the only one
  it.each(SEEDS)('can be crossed and explored without a single crate, seed %i', seed => {
    const level = grown(seed), { grounds, platforms, things, posts } = level, floors = [...grounds, ...platforms];
    for (const slab of platforms) {
      // a roof is not on the way to anything
      const worthIt = [...things, ...posts].some(({ x, y }) => x > slab.from && x < slab.to && Math.abs(y - slab.y) < 0.01);
      const below = Math.max(...floors.filter(({ from, to, y }) => from < slab.to && to > slab.from && y < slab.y).map(({ y }) => y));
      if (worthIt && slab.y - below >= JUMPED) expect(level.ladders.some(({ x, to }) => x > slab.from - 1.2 && x < slab.to + 1.2 && Math.abs(to - slab.y) < 0.01), `slab at ${slab.from}`).toBe(true);
    }
    expect(things.some(thing => thing.kind === 'crate' && thing.size > 0.5)).toBe(true);
    // and he fits between a crate and the wall next to it
    for (const thing of things) {
      // the last floor is still being built
      if (thing.kind !== 'crate' || thing.size <= 0.5 || thing.x > grounds.at(-1)!.to) continue;
      const under = floors.find(({ from, to, y }) => thing.x > from && thing.x < to && Math.abs(y - thing.y) < 1e-6)!;
      expect(under, `crate at ${thing.x}`).toBeDefined();
      expect(Math.min(thing.x - thing.size / 2 - under.from, under.to - thing.x - thing.size / 2)).toBeGreaterThan(0.4);
    }
  });

  it.each(SEEDS)('puts nobody and nothing inside a big crate, seed %i', seed => {
    const { things, posts } = grown(seed), cargo = things.filter(thing => thing.kind === 'crate' && thing.size > 0.5) as { x: number; y: number; size: number }[];
    for (const { x, y } of [...posts, ...things.filter(thing => thing.kind !== 'crate')]) {
      expect(cargo.filter(crate => Math.abs(crate.x - x) < crate.size / 2 + 0.2 && y >= crate.y - 0.01 && y < crate.y + crate.size - 0.01)).toEqual([]);
    }
  });

  it('gets harder on the way', () => {
    const health = (from: number, to: number): number => {
      const posts = SEEDS.flatMap(seed => grown(seed).posts).filter(({ x }) => x > from && x < to);
      return posts.reduce((sum, post) => sum + post.health, 0) / posts.length;
    };
    expect(health(200, 300)).toBeGreaterThan(health(0, 100) + 15);
  });
});

describe('the game in a level', () => {
  it('has a wall at his back and builds itself ahead of him', () => {
    const sim = new Simulation({ level: true, seed: 1 });
    for (let i = 0; i < 3 / STEP; i++) sim.step({ ...NO_INPUT, left: true });
    expect(sim.stickman.ragdoll.centre().x).toBeGreaterThan(LEVEL_START);
    expect(sim.floorAt(20, sim.level!.pathAt(20) + 1)).toBeCloseTo(sim.level!.pathAt(20), 1);
  });

  it('points the way until he has got going, and again when he is lost', () => {
    const sim = new Simulation({ level: true, seed: 1 }), signpost = sim.signpost!, { ragdoll } = sim.stickman;
    let x = 0;
    ragdoll.centre = () => ({ x, y: 1 });
    sim.crew.length = 0;
    signpost.update(sim, 1);
    expect(signpost.opacity).toBe(1);
    x = 8;
    signpost.update(sim, 1);
    expect(signpost.opacity).toBe(0);
    for (let i = 0; i < 10; i++) signpost.update(sim, 1);
    expect(signpost.opacity).toBe(1);
    expect(signpost.at.x).toBeGreaterThan(x + 1);
  });
});

describe('the arrow', () => {
  const upTo = (): Playtester => {
    const player = new Playtester({ level: true, seed: 1 });
    player.sim.crew.length = 0;
    player.goTo(0.75);
    player.wait(0.3);
    return player;
  };

  it('stays where it hangs while he walks up to it', () => {
    const { sim } = upTo();
    expect(sim.signpost!.opacity).toBe(1);
    expect(sim.signpost!.at.x - sim.stickman.ragdoll.centre().x).toBeLessThan(1.1);
  });

  it.each(['lightPunch', 'heavyPunch'] as const)('breaks once from a %s', key => {
    const player = upTo(), frames = player.play(`${key} 0.05, wait 1, ${key} 0.05, wait 1, ${key} 0.05, wait 1`);
    const [broken, ...more] = eventsOf(frames, 'shatter');
    expect(broken).toMatchObject({ direction: 1 });
    expect(more).toEqual([]);
    expect(player.sim.signpost!.opacity).toBe(0);
  });

  it('is not broken by walking through it', () => {
    const player = upTo();
    expect(eventsOf(player.goTo(3), 'shatter')).toEqual([]);
  });

  it('breaks from a bullet', () => {
    const player = upTo(), { sim } = player, { x, y } = sim.signpost!.at;
    sim.step(NO_INPUT);
    sim.emit({ kind: 'shot', weapon: 'gun', x: x - 3, y, to: { x: x + 3, y }, others: [], strength: 1 });
    sim.signpost!.update(sim, STEP);
    expect(sim.events.some(({ kind }) => kind === 'shatter')).toBe(true);
  });

  it('comes back when he is lost again', () => {
    const player = upTo();
    player.play('lightPunch 0.05, wait 1, lightPunch 0.05, wait 1');
    expect(player.sim.signpost!.opacity).toBe(0);
    player.sim.crew.length = 0;
    player.wait(10);
    expect(player.sim.signpost!.opacity).toBe(1);
  });

  it('falls to the floor in pieces that fade', () => {
    const event = { kind: 'shatter', x: 0, y: 1.6, strength: 5, direction: 1, middle: { x: 0, y: 1.6 } } as const;
    const early = shards(event, 0.1), late = shards(event, SHATTER_SECONDS - 0.1);
    expect(early.length).toBeGreaterThan(12);
    for (const { outline } of late) for (const { y } of outline) expect(y).toBeLessThan(0.2);
    expect(late[0]!.opacity).toBeLessThan(0.5);
    expect(shards(event, SHATTER_SECONDS + 0.01)).toEqual([]);
  });
});

it('never puts anything down before the floor it stands on', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const level = new Level(seed), grounds: Ground[] = [];
    for (let to = 20; to < 200; to += 10) {
      const stretch = level.grow(to);
      if (!stretch) continue;
      grounds.push(...stretch.grounds);
      for (const { x } of [...stretch.things, ...stretch.posts]) expect(grounds.some(({ from, to: end }) => from <= x && x <= end), `seed ${seed}, at ${x}`).toBe(true);
    }
  }
});
