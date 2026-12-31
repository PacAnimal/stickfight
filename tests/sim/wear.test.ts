import { describe, expect, it } from 'vitest';
import { decorShape, debris } from '../../src/render/furniture.ts';
import { blaze, flames } from '../../src/render/fire.ts';
import { cutOut, flightOf } from '../../src/render/pieces.ts';
import { crateArt } from '../../src/render/shapes.ts';
import { darkness, inTheDark } from '../../src/render/world.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import type { Interior } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Point } from '../../src/sim/ragdoll.ts';
import { Decor, DECOR, Fire, FIRE, FLAMMABLE, PARTS, PIECES, piecesOff, type DecorKind, type PartName } from '../../src/sim/scenery.ts';
import type { Simulation } from '../../src/sim/simulation.ts';
import { eventsOf } from './helpers.ts';

const WORN = Object.keys(PIECES) as DecorKind[];
const NEVER = (): boolean => false;
const inside = (sim: Simulation): { wreck(): void; damage(body: object, damage: number, direction: number): void } => sim as never;

const beside = (kind: DecorKind): { player: Playtester; sim: Simulation; thing: Decor } => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ fittings: [{ kind, x: 6, y: 0 }] });
  return { player, sim, thing: sim.decor[0]! };
};
const partAt = (car: Decor, name: PartName): Point => {
  const { x, y } = PARTS.car!.find(part => part.name === name)!;
  return { x: car.x + x * car.facing, y: car.y + y };
};
// straight through that point from above, and nothing else on the way
const shoot = (sim: Simulation, { x, y }: Point): void => {
  sim.events.length = 0;
  sim.emit({ kind: 'shot', weapon: 'gun', x, y: y + 0.01, to: { x, y: y - 0.01 }, others: [], strength: 1 });
  inside(sim).wreck();
};
const strike = (sim: Simulation, at: Point, weapon: ItemKind | null = null): void => {
  sim.events.length = 0;
  sim.emit({ kind: 'hit', attack: 'lightPunch', weapon, material: 'flesh', thrown: false, ...at, strength: 3 });
  inside(sim).wreck();
};
const wrecked = (sim: Simulation): string[] => sim.events.flatMap(event => event.kind === 'wreck' ? [event.what] : []);

describe('a parked car', () => {
  it.each(['frontWindow', 'rearWindow', 'quarterWindow'] as const)('loses its %s to a bullet, once', name => {
    const { sim, thing } = beside('car');
    shoot(sim, partAt(thing, name));
    expect(wrecked(sim)).toEqual(['carWindow']);
    expect([...thing.gone]).toEqual([name]);
    shoot(sim, partAt(thing, name));
    expect(wrecked(sim)).toEqual([]);
  });

  it('loses a window to a stray fist too', () => {
    const { sim, thing } = beside('car');
    strike(sim, partAt(thing, 'frontWindow'));
    expect(thing.gone.has('frontWindow')).toBe(true);
  });

  it.each(['frontTyre', 'rearTyre'] as const)('gets a flat %s from a bullet or a blade, never from a fist or a bat', name => {
    const { sim, thing } = beside('car');
    for (const weapon of [null, 'bat'] as const) strike(sim, partAt(thing, name), weapon);
    expect(thing.gone.has(name)).toBe(false);
    shoot(sim, partAt(thing, name));
    expect(wrecked(sim)).toEqual(['tyre']);
    expect(eventsOf([{ events: sim.events }] as never, 'shed').map(({ what }) => what)).toContain('steam');
    const other = beside('car');
    strike(other.sim, partAt(other.thing, name), 'sword');
    expect(other.thing.gone.has(name)).toBe(true);
  });

  it('looks different for every part that is gone', () => {
    const looks = PARTS.car!.map(({ name }) => {
      const car = new Decor('car', 0, 0, 4);
      car.gone.add(name);
      return JSON.stringify(decorShape(car));
    });
    expect(new Set([...looks, JSON.stringify(decorShape(new Decor('car', 0, 0, 4)))]).size).toBe(looks.length + 1);
  });

  it('faces either way', () => {
    expect(new Set([4, 5].map(serial => new Decor('car', 0, 0, serial).facing))).toEqual(new Set([1, -1]));
  });
});

describe('something being worn down', () => {
  it.each(WORN)('a %s loses its pieces one after the other, before it breaks', kind => {
    const thing = new Decor(kind, 0, DECOR[kind].hangs ?? 0, 4), counts = [0];
    while (!thing.broken) {
      thing.take(1, 1, {});
      if (!thing.broken) counts.push(thing.fallen.length);
    }
    for (const [i, count] of counts.slice(1).entries()) expect(count).toBeGreaterThanOrEqual(counts[i]!);
    expect(counts.at(-1)).toBeGreaterThan(0);
    expect(thing.fallen).toHaveLength(PIECES[kind]!.length);
  });

  it.each(WORN)('every piece of a %s has something drawn on it, and ends up on the floor', kind => {
    for (const serial of [4, 5]) {
      const thing = new Decor(kind, 0, DECOR[kind].hangs ?? 0, serial), whole = decorShape(thing);
      for (const piece of PIECES[kind]!) {
        const there = thing.facing > 0 ? piece : { ...piece, left: -piece.right, right: -piece.left };
        const shifted = whole.map(paint => ({ ...paint, points: paint.points.map(({ x, y }) => ({ x: x - thing.x, y: y - thing.y })) }));
        expect(cutOut(shifted, there).piece.length, JSON.stringify(piece)).toBeGreaterThan(0);
      }
      thing.take(99, 1);
      decorShape(thing);
      for (let i = 0; i < 360; i++) thing.step(1 / 120);
      const low = Math.min(...decorShape(thing).flatMap(({ points }) => points.map(({ y }) => y)));
      expect(low).toBeGreaterThan(thing.floor - 0.12);
      expect(low).toBeLessThan(thing.floor + 0.12);
    }
  });

  it('a palm loses all of its fronds and the top of its trunk with them, and leaves nothing in the air', () => {
    const thing = new Decor('palm', 0, 0, 4);
    while (thing.fallen.length < PIECES.palm!.length) thing.take(0.5, 1, {});
    for (let i = 0; i < 360; i++) thing.step(1 / 120);
    // nothing is higher than the lowest piece was, unless it lies on the floor by the pot
    const lowest = Math.min(...PIECES.palm!.map(({ low }) => low)), high = decorShape(thing).flatMap(({ points }) => points).filter(({ y }) => y > lowest + 0.02);
    expect(high).toEqual([]);
  });

  it('a piece falls without jumping, and then lies still', () => {
    const piece = { left: -0.3, low: 1.2, right: 0.3, high: 1.8 }, at = (seconds: number) => flightOf({ piece, direction: 1, seconds }, 0, 3);
    expect(at(0)).toMatchObject({ x: 0, y: 1.5 });
    for (let time = 0; time < 2; time += 1 / 120) expect(Math.hypot(at(time + 1 / 120).x - at(time).x, at(time + 1 / 120).y - at(time).y)).toBeLessThan(0.08);
    expect(at(1.9)).toEqual(at(2));
    expect(at(2).y).toBeCloseTo(0.3, 5);
  });

  it('cuts a drawing in two without losing any of it', () => {
    const square = { points: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }], fill: 0xff0000 };
    const area = (points: Point[]): number => Math.abs(points.reduce((sum, { x, y }, i) => sum + x * points[(i + 1) % points.length]!.y - points[(i + 1) % points.length]!.x * y, 0)) / 2;
    const { rest, piece } = cutOut([square], { left: 0.5, low: 0.5, right: 1.5, high: 3 }), sum = (paints: typeof rest): number => paints.reduce((total, { points, fill }) => total + (fill === undefined ? 0 : area(points)), 0);
    expect(sum(piece)).toBeCloseTo(1.5, 5);
    expect(sum(rest)).toBeCloseTo(2.5, 1);
  });

  it('sheds a few bits at every blow, more when something comes off', () => {
    const { sim, thing } = beside('machine'), chips = Array.from({ length: DECOR.machine.strength - 1 }, () => {
      strike(sim, thing.middle);
      return sim.events.find(event => event.kind === 'chip')!;
    });
    expect(chips.every(Boolean)).toBe(true);
    expect(chips.filter(({ off }) => off).length).toBeGreaterThan(1);
    const bits = (off: boolean): number => debris({ ...chips[0]!, off }).length;
    expect(bits(false)).toBeGreaterThan(2);
    expect(bits(true)).toBeGreaterThan(bits(false));
  });

  it('crates get holes on the way', () => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.build({ things: [{ kind: 'crate', x: 3, y: 0, size: 1 }, { kind: 'crate', x: 6, y: 0, size: 1.2 }] as never });
    for (const prop of sim.props) if (prop.kind === 'crate') {
      const looks = (): string => JSON.stringify(crateArt(prop)), whole = looks();
      inside(sim).damage(prop.body, prop.full * 0.4, 1);
      const worn = looks();
      inside(sim).damage(prop.body, prop.full * 0.4, 1);
      expect(new Set([whole, worn, looks()]).size).toBe(3);
      expect(crateArt(prop)!.holes).toHaveLength(2);
    }
    expect(sim.events.filter(event => event.kind === 'chip' && event.off)).toHaveLength(4);
  });

  it('counts what is off by how worn it is', () => {
    expect([0, 0.3, 0.34, 0.67, 1].map(worn => piecesOff(worn, 2))).toEqual([0, 0, 1, 2, 2]);
  });
});

describe('fire', () => {
  const burning = (kind: DecorKind): ReturnType<typeof beside> => {
    const all = beside(kind);
    all.thing.ignite();
    return all;
  };

  it.each(Object.keys(FLAMMABLE) as DecorKind[])('now and then a blow sets fire to a %s, but not often', kind => {
    let blows = 0, fires = 0;
    for (let i = 0; i < 300; i++) {
      const { sim, thing } = beside(kind), spot = FLAMMABLE[kind]!;
      for (let steps = i % 40; steps > 0; steps--) sim.step({} as never);
      strike(sim, { x: thing.x + spot.x * thing.facing, y: thing.y + spot.y });
      blows++;
      if (thing.fire) {
        fires++;
        expect(sim.events.some(event => event.kind === 'fire' && event.what === 'catch')).toBe(true);
      }
      if (blows === 40) break;
    }
    expect(fires).toBeGreaterThan(0);
    expect(fires / blows).toBeLessThan(0.4);
  });

  it('only starts in a car at the engine', () => {
    const car = new Decor('car', 0, 0, 5), touches = (at: Point) => (middle: Point, w: number, h: number): boolean => Math.abs(at.x - middle.x) < w && Math.abs(at.y - middle.y) < h;
    expect(car.catches(touches({ x: 1.12, y: 0.72 }))).toBe(true);
    expect(car.catches(touches({ x: -1.2, y: 0.7 }))).toBe(false);
  });

  it('never starts in what does not burn', () => {
    for (const kind of ['statue', 'aquarium', 'fridge'] as const) expect(new Decor(kind, 0, 0, 4).catches(() => true)).toBe(false);
    expect(new Decor('car', 0, 0, 4).catches(NEVER)).toBe(false);
  });

  it('burns out, and takes what it was in with it', () => {
    const { player, sim, thing } = burning('rack');
    const frames = player.wait(FIRE.seconds - 1);
    expect(thing.broken).toBe(false);
    expect(thing.charred).toBeGreaterThan(0.8);
    expect(eventsOf(frames, 'fire').length).toBeGreaterThan(4);
    expect(eventsOf(player.wait(2), 'wreck').map(({ what }) => what)).toEqual(['rack']);
    expect(sim.fires).toEqual([]);
    expect(eventsOf(player.wait(4), 'fire')).toEqual([]);
  });

  it('takes a printer with it too', () => {
    const { player, sim } = burning('printer');
    expect(eventsOf(player.wait(FIRE.seconds + 1), 'wreck').map(({ what }) => what)).toEqual(['printer']);
    expect(sim.fires).toEqual([]);
  });

  it('is put out by a loose fire extinguisher', () => {
    const { player, sim, thing } = burning('rack');
    sim.build({ fittings: [{ kind: 'extinguisher', x: 5.4, y: 0.9 }] } as never);
    const tank = sim.decor.find(({ kind }) => kind === 'extinguisher')!;
    shoot(sim, tank.middle);
    player.wait(3);
    expect(thing.fire).toBeNull();
  });

  it('hurts nobody', () => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.build({ fittings: [{ kind: 'rack', x: 0.2, y: 0 }] });
    sim.decor[0]!.ignite();
    const { health } = sim.stickman;
    player.wait(5);
    expect(sim.stickman.health).toBe(health);
  });

  it('grows, dies down, and lights up a dark room', () => {
    const room: Interior = { from: 0, to: 8, y: 0, top: 3, dark: true, style: 0, theme: 'bare' }, fire = new Fire({ x: 4, y: 1 }, 0.7, 1);
    fire.step(5);
    expect(blaze(fire)).toBe(1);
    expect(flames(fire).length).toBeGreaterThan(10);
    expect(inTheDark(room, [], { x: 4.5, y: 1 }, [fire])).toBe(false);
    expect(inTheDark(room, [], { x: 7.5, y: 1 }, [fire])).toBe(true);
    expect(darkness(room, [], [fire]).length).toBeGreaterThan(darkness(room, []).length);
    fire.step(FIRE.seconds);
    expect(blaze(fire)).toBe(0);
  });
});
