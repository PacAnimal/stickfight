import { describe, expect, it } from 'vitest';
import { shards, SHATTER_SECONDS } from '../../src/render/shapes.ts';
import { blank, Level, LEVEL_START, STANDING_ROOM, type Ground, type Stretch } from '../../src/sim/level.ts';
import { HEALTH_KIT } from '../../src/sim/healthKit.ts';
import { ROOMS, type Theme } from '../../src/sim/rooms.ts';
import { DECOR } from '../../src/sim/scenery.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { eventsOf } from './helpers.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const FAR = 540;
// as high as he gets by jumping and pulling himself up
const JUMPED = 3;

// goes all the way up there, no further from it than it sticks out
const ladderTo = ({ ladders }: Stretch, from: number, to: number, low: number, high: number): boolean => ladders.some(({ x, from: foot, to: top }) => x > from && x < to && Math.abs(foot - low) < 0.01 && Math.abs(top - high) < 0.01);

// the ordinary buildings, with no gate at the end
function grown(seed: number): Stretch {
  const level = new Level(seed, Infinity), all = blank();
  for (let to = 20; to <= FAR; to += 20) {
    const more = level.grow(to);
    if (!more) continue;
    for (const key of ['walls', 'interiors', 'fittings', 'grounds', 'platforms', 'ledges', 'ladders', 'stairs', 'lifts', 'belts', 'things', 'posts'] as const) (all[key] as unknown[]).push(...more[key]);
  }
  return all;
}

describe('a level', () => {
  it('has no slab so low over another that nobody can stand under the end of it', () => {
    for (const seed of SEEDS) {
      const { platforms } = grown(seed);
      for (const under of platforms) for (const { from, to, y, thickness } of platforms) {
        if (y - thickness > under.y + 0.05 && from < under.to + 0.2 && to > under.from - 0.2) expect(y - thickness - under.y, `seed ${seed}, ${from.toFixed(1)}`).toBeGreaterThanOrEqual(STANDING_ROOM);
      }
    }
  });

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
    // a walkway is reached from the houses at either end of it
    const joined = (slab: { from: number; to: number; y: number }) => floors.filter(({ from, to, y }) => Math.abs(y - slab.y) < 1e-6 && from < slab.to + 0.4 && to > slab.from - 0.4);
    for (const slab of platforms) {
      // a roof is not on the way to anything
      const worthIt = [...things, ...posts].some(({ x, y }) => x > slab.from && x < slab.to && Math.abs(y - slab.y) < 0.01);
      const below = Math.max(...floors.filter(({ from, to, y }) => from < slab.to && to > slab.from && y < slab.y).map(({ y }) => y));
      if (worthIt && slab.y - below >= JUMPED) expect(level.ladders.some(({ x, to }) => joined(slab).some(part => x > part.from - 1.2 && x < part.to + 1.2) && Math.abs(to - slab.y) < 0.01), `slab at ${slab.from}`).toBe(true);
    }
    expect(things.some(thing => thing.kind === 'crate' && thing.size > 0.5)).toBe(true);
    // and he fits between a crate and the wall next to it
    for (const thing of things) {
      // the last floor is still being built
      if (thing.kind !== 'crate' || thing.size <= 0.5 || thing.x > grounds.at(-1)!.to) continue;
      const parts = floors.filter(({ from, to, y }) => thing.x + 1.5 > from && thing.x - 1.5 < to && Math.abs(y - thing.y) < 1e-6), under = { from: Math.min(...parts.map(({ from }) => from)), to: Math.max(...parts.map(({ to }) => to)) };
      expect(parts.length, `crate at ${thing.x}`).toBeGreaterThan(0);
      expect(Math.min(thing.x - thing.size / 2 - under.from, under.to - thing.x - thing.size / 2)).toBeGreaterThan(0.4);
    }
  });

  it.each(SEEDS)('puts nobody and nothing inside a big crate, seed %i', seed => {
    const { things, posts } = grown(seed), cargo = things.filter(thing => thing.kind === 'crate' && thing.size > 0.5) as { x: number; y: number; size: number }[];
    for (const { x, y } of [...posts, ...things.filter(thing => thing.kind !== 'crate')]) {
      expect(cargo.filter(crate => Math.abs(crate.x - x) < crate.size / 2 + 0.2 && y >= crate.y - 0.01 && y < crate.y + crate.size - 0.01)).toEqual([]);
    }
  });

  it('has nothing hanging at the height of his head', () => {
    for (const seed of SEEDS) {
      const { platforms, grounds } = grown(seed);
      for (const { from, to, y, thickness } of platforms) for (const ground of grounds) if (ground.from < to - 0.1 && ground.to > from + 0.1 && ground.y < y) {
        const room = y - thickness - ground.y;
        expect(room < 0.1 || room > 1.85, `seed ${seed}, ${room.toFixed(2)} m under the slab at ${from.toFixed(1)}`).toBe(true);
      }
    }
  });

  it('has things to climb before it has houses', () => {
    for (const seed of SEEDS) {
      const { interiors, ledges } = grown(seed), house = Math.min(...interiors.map(({ from }) => from));
      expect(house, `seed ${seed}`).toBeGreaterThan(50);
      expect(ledges.filter(({ x }) => x < house).length, `seed ${seed}`).toBeGreaterThanOrEqual(3);
    }
  });

  describe('and its rooms', () => {
    const rooms = (from: number, to: number, seeds = SEEDS) => seeds.map(grown).flatMap(({ interiors, fittings, ladders }) => interiors.filter(room => room.from > from && room.to < to).map(room => ({
      ...room, ladders: ladders.filter(({ x, from: foot }) => foot === room.y && x > room.from && x < room.to), things: fittings.filter(({ kind, x, y }) => kind !== 'lamp' && y === room.y && x > room.from && x < room.to),
    })));
    // few houses are that near, so it takes more levels to find some
    const early = rooms(0, 90, Array.from({ length: 80 }, (_, i) => i + 1)).filter(({ theme }) => theme !== 'tunnel' && theme !== 'walkway'), late = rooms(180, 530);

    it('start out simple, with white walls, one floor and the light on', () => {
      expect(early.length).toBeGreaterThan(3);
      for (const { theme, dark } of early) expect({ theme, dark }).toEqual({ theme: 'bare', dark: false });
    });

    it('get fuller, darker and more different', () => {
      const clutter = (some: typeof late): number => some.reduce((sum, { things }) => sum + things.length, 0) / some.reduce((sum, { from, to }) => sum + to - from, 0);
      // what stands in a shop is larger, and escalators need their room
      expect(clutter(late.filter(({ theme }) => ROOMS[theme].after < Infinity))).toBeGreaterThan(1.4 * clutter(rooms(0, 110)));
      expect(late.filter(({ dark }) => dark).length / late.length).toBeGreaterThan(0.25);
      expect(new Set(late.map(({ theme }) => theme).filter(theme => ROOMS[theme].after < Infinity))).toEqual(new Set((Object.keys(ROOMS) as Theme[]).filter(theme => theme !== 'bare' && ROOMS[theme].after < Infinity)));
    });

    it('have a whole row of books in every library', () => {
      const libraries = late.filter(({ theme, from, to }) => theme === 'library' && to - from > 6);
      expect(libraries.filter(({ things }) => things.filter(({ kind }) => kind === 'bookcase').length >= 2).length / libraries.length).toBeGreaterThan(0.8);
    });

    it('never have two clocks', () => {
      for (const { things } of late) expect(things.filter(({ kind }) => kind === 'clock').length).toBeLessThan(2);
    });

    it('have nothing inside anything else, in a wall or behind a ladder', () => {
      for (const { from, to, ladders, things } of [...early, ...late]) {
        const boxes = things.map(({ kind, x }) => { const { width, height, hangs = 0 } = kind === 'healthKit' ? { ...HEALTH_KIT, hangs: HEALTH_KIT.low } : DECOR[kind as keyof typeof DECOR]; return { left: x - width / 2, right: x + width / 2, low: hangs, high: hangs + height }; });
        for (const [i, a] of boxes.entries()) {
          expect(a.left > from && a.right < to).toBe(true);
          for (const b of boxes.slice(i + 1)) expect(a.left < b.right && b.left < a.right && a.low < b.high && b.low < a.high).toBe(false);
          for (const { x } of ladders) expect(a.left < x + 0.24 && a.right > x - 0.24).toBe(false);
        }
      }
    });
  });

  it('gets harder on the way', () => {
    const health = (stage: 'street' | 'base'): number => {
      const posts = SEEDS.flatMap(seed => new Level(seed, undefined, stage).grow(100)!.posts);
      return posts.reduce((sum, post) => sum + post.health, 0) / posts.length;
    };
    expect(health('base')).toBeGreaterThan(health('street') + 15);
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
    const level = new Level(seed, Infinity), grounds: Ground[] = [];
    for (let to = 20; to < 200; to += 10) {
      const stretch = level.grow(to);
      if (!stretch) continue;
      grounds.push(...stretch.grounds);
      for (const { x } of [...stretch.things, ...stretch.posts]) expect(grounds.some(({ from, to: end }) => from <= x && x <= end), `seed ${seed}, at ${x}`).toBe(true);
    }
  }
});

describe('up in the elevator from the bunker', () => {
  it.each([1, 2, 3])('he looks back no further than the wall round the base, seed %i', seed => {
    const level = new Level(seed);
    for (let i = 0; i < 400 && level.base === null; i++) level.grow(level['x'] + 50);
    const lift = level.lifts.find(({ main, high }) => main && Math.abs(high - level.bunker!.y) < 0.1)!, up = level.bunker!.y;
    expect(level.behind({ x: lift.x, y: up })).toBe(level.base);
    // not down in the corridor, nor on his way to the bunker
    expect(level.behind({ x: lift.x, y: level.bunker!.bottom })).toBeNull();
    expect(level.behind({ x: level.bunker!.from + 1, y: up })).toBeNull();
    // and nothing of the bunker shows on this side of it
    expect(level.interiors.filter(({ from, to, y }) => Math.abs(y - up) < 0.1 && from < level.base! && to > level.base!)).toEqual([]);
  });
});

describe('whoever waits for him', () => {
  it.each(['street', 'bunker', 'base'] as const)('is never on a box, in one or squeezed in behind one, in the %s', stage => {
    let met = 0;
    for (const seed of SEEDS.slice(0, 8)) {
      const level = new Level(seed, undefined, stage), all = blank();
      for (let i = 0; i < 40; i++) {
        const more = level.grow(level['x'] + 20, -3 * i);
        if (more) for (const key of ['things', 'posts', 'solids'] as const) (all[key] as unknown[]).push(...more[key]);
      }
      const crates = all.things.filter(thing => thing.kind === 'crate'), doors = all.things.filter(({ kind }) => kind === 'door');
      for (const { x, y } of all.posts) {
        const at = `seed ${seed}, ${x.toFixed(1)}, ${y.toFixed(1)}`, beside = (size: number, middle: number): number => Math.abs(middle - x) - size / 2;
        met++;
        expect(crates.filter(crate => Math.abs(crate.y + crate.size - y) < 0.02 && beside(crate.size, crate.x) < 0.2), `on top, ${at}`).toEqual([]);
        const near = crates.filter(crate => crate.y < y + 1.75 && crate.y + crate.size > y + 0.05);
        expect(near.filter(crate => beside(crate.size, crate.x) < 0.25), `inside, ${at}`).toEqual([]);
        for (const crate of near) {
          const way = Math.sign(x - crate.x), behind = [...level.walls.filter(wall => wall.y < y + 1 && wall.top > y + 0.5), ...doors.filter(door => Math.abs(door.y - y) < 0.5)].map(wall => way * (wall.x - x)).filter(off => off > 0);
          expect(beside(crate.size, crate.x) + Math.min(...behind), `behind one, ${at}`).toBeGreaterThan(1.2);
        }
        for (const slab of level.platforms) if (x > slab.from && x < slab.to && slab.y - slab.thickness > y + 0.1) expect(slab.y - slab.thickness - y, at).toBeGreaterThanOrEqual(STANDING_ROOM - 0.01);
      }
    }
    expect(met).toBeGreaterThan(100);
  });
});

it('puts no big crate in front of anything on the wall that he opens', () => {
  let lockers = 0;
  for (const seed of SEEDS) {
    const { things, fittings } = grown(seed), cargo = things.filter(thing => thing.kind === 'crate' && thing.size > 0.5) as { x: number; y: number; size: number }[];
    for (const { kind, x, y } of fittings.filter(one => ['gunCabinet', 'grenadeCabinet', 'medicineCabinet', 'healthKit'].includes(one.kind))) {
      const width = kind === 'healthKit' ? HEALTH_KIT.width : DECOR[kind as 'gunCabinet'].width;
      lockers++;
      expect(cargo.filter(crate => Math.abs(crate.y - y) < 0.01 && Math.abs(crate.x - x) < (crate.size + width) / 2), `seed ${seed}, ${kind} at ${x.toFixed(1)}`).toEqual([]);
    }
  }
  expect(lockers).toBeGreaterThan(50);
});
