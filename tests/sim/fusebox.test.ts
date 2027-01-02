import { expect, it } from 'vitest';
import { Simulation } from '../../src/sim/simulation.ts';
import { POWERS } from '../../src/sim/scenery.ts';
import { Demo, SCENES } from '../../src/sim/demo.ts';
import { Playtester } from '../../src/sim/playtester.ts';

// the level as far as that, built without anybody in it
function builtTo(seed: number, far: number): Simulation {
  const sim = new Simulation({ level: true, seed }), stretch = sim.level!.grow(far);
  if (stretch) sim.build({ ...stretch, posts: [] });
  return sim;
}

// a building with more than one room and its main fuse box among them
function wired(): { sim: Simulation; main: Simulation['decor'][number] } | null {
  for (let seed = 1; seed < 40; seed++) {
    const sim = builtTo(seed, 200);
    const main = sim.decor.find(thing => thing.kind === POWERS && thing.main && sim.level!.interiors.filter(room => room.block === block(sim, thing)).length > 2);
    if (main) return { sim, main };
  }
  return null;
}

// one blow after another until it gives
const smash = (sim: Simulation, thing: Simulation['decor'][number]): void => {
  for (let i = 0; i < 20 && !thing.broken; i++) (sim as unknown as { strike(thing: object, strength: number, way: number, blow: object): boolean }).strike(thing, 1, 1, {});
  expect(thing.broken).toBe(true);
};

const block = (sim: Simulation, { middle }: { middle: { x: number; y: number } }): number | undefined => sim.level!.interiors.find(({ from, to, y, top }) => middle.x > from && middle.x < to && middle.y > y && middle.y < top)?.block;

it('every building with a fuse box has one main one', () => {
  const sim = builtTo(3, 300);
  const boxes = sim.decor.filter(({ kind }) => kind === POWERS), blocks = new Set(boxes.map(thing => block(sim, thing)));
  expect(boxes.length).toBeGreaterThan(0);
  for (const one of blocks) expect(boxes.filter(thing => block(sim, thing) === one && thing.main)).toHaveLength(1);
});

it('taking out the main fuse box puts out every light in the building, and nowhere else', () => {
  const found = wired();
  expect(found).not.toBeNull();
  const { sim, main } = found!, here = block(sim, main), rooms = sim.level!.interiors.filter(room => room.block === here), others = sim.level!.interiors.filter(room => room.block !== here && !room.dark);
  const inside = (lamp: { x: number; y: number }): boolean => rooms.some(({ from, to, y, top }) => lamp.x > from && lamp.x < to && lamp.y - 0.1 > y && lamp.y - 0.1 < top);
  smash(sim, main);
  for (const room of rooms) expect(room.dark).toBe(true);
  expect(sim.lamps.filter(inside).every(({ dead }) => dead)).toBe(true);
  expect(others.every(({ dark }) => !dark)).toBe(true);
});

it('any other fuse box only darkens its own room', () => {
  for (let seed = 1; seed < 60; seed++) {
    const sim = builtTo(seed, 300);
    const spare = sim.decor.find(thing => thing.kind === POWERS && !thing.main);
    if (!spare) continue;
    const room = sim.level!.interiors.find(({ from, to, y, top }) => spare.middle.x > from && spare.middle.x < to && spare.middle.y > y && spare.middle.y < top)!;
    const lit = sim.level!.interiors.filter(other => other !== room && !other.dark);
    smash(sim, spare);
    expect(room.dark).toBe(true);
    expect(lit.every(({ dark }) => !dark)).toBe(true);
    return;
  }
  throw new Error('no building with two fuse boxes');
});

it('a house next door keeps its lights when the main fuse box of this one goes', () => {
  let tried = 0;
  for (let seed = 1; seed < 40 && tried < 3; seed++) {
    const sim = builtTo(seed, 300), rooms = sim.level!.interiors;
    // a room that walls onto a room of another house, with the main fuse box of its own house
    const pair = rooms.flatMap(one => rooms.filter(other => other.block !== one.block && !other.dark && Math.abs(one.to - other.from) < 0.01 && one.y === other.y).map(other => ({ one, other })))
      .map(({ one, other }) => ({ main: sim.decor.find(thing => thing.kind === POWERS && thing.main && block(sim, thing) === one.block), other })).find(({ main }) => main);
    if (!pair) continue;
    smash(sim, pair.main!);
    expect(pair.other.dark, `seed ${seed}`).toBe(false);
    tried++;
  }
  expect(tried).toBeGreaterThan(0);
});

it('the lamps stay on in the demo, whatever happens to the fuse box', () => {
  const boxed = SCENES.map(scene => new Demo(scene, scene.seeds[0]!)).flatMap(({ sim }) => sim.decor.filter(thing => thing.kind === POWERS).map(thing => ({ sim, thing })));
  expect(boxed.length).toBeGreaterThan(0);
  for (const { sim, thing } of boxed) smash(sim, thing);
  expect(boxed.some(({ sim }) => sim.lamps.some(({ dead }) => dead))).toBe(false);
});

it('goes on sparking once it is broken, and not before', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ fittings: [{ kind: POWERS, x: 1, y: 0 }] });
  const sparks = (seconds: number): number => {
    let count = 0;
    for (let i = 0; i < seconds * 120; i++) {
      player.wait(1 / 120);
      count += sim.events.filter(event => event.kind === 'shed' && event.what === 'sparks').length;
    }
    return count;
  };
  expect(sparks(5)).toBe(0);
  smash(sim, sim.decor[0]!);
  player.wait(1);
  // every few seconds, for as long as he is about
  expect(sparks(10)).toBeGreaterThan(2);
  expect(sparks(60)).toBeGreaterThan(10);
});
