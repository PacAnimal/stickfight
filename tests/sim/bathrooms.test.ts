import { describe, expect, it } from 'vitest';
import { decorShape } from '../../src/render/furniture.ts';
import { Level, type Fitting } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { DECOR, LEAKING_SECONDS, LEAKS, type Decor, type DecorKind } from '../../src/sim/scenery.ts';
import type { Simulation } from '../../src/sim/simulation.ts';
import { expectIntact } from './helpers.ts';

const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);
const LEAKING = Object.keys(LEAKS) as DecorKind[];
const BATHROOMS = ['washroom', 'showers'];

interface Bathroom { theme: string; below: boolean; things: Fitting[] }
function bathroomsIn(seed: number): Bathroom[] {
  const level = new Level(seed), fittings: Bathroom['things'] = [];
  const keep = (stretch: ReturnType<Level['grow']>): void => void (stretch && fittings.push(...stretch.fittings));
  for (let x = 20; !level.complex && x < 2000; x += 20) keep(level.grow(x));
  const { from: gate, y: ground } = level.complex!;
  for (let down = 0; down < 72; down += 6) keep(level.grow(0, ground - down));
  return level.interiors.filter(({ theme }) => BATHROOMS.includes(theme)).map(({ from, to, y, top, theme }) => ({
    theme, below: from > gate && top < ground, things: fittings.filter(thing => thing.x > from && thing.x < to && thing.y >= y && thing.y < top),
  }));
}
const found = SEEDS.map(bathroomsIn), all = found.flat();

const beside = (kind: DecorKind): { player: Playtester; sim: Simulation; thing: Decor } => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ fittings: [{ kind, x: 0.6, y: 0 }] });
  player.wait(0.2);
  return { player, sim, thing: sim.decor[0]! };
};

describe('bathrooms', () => {
  it('turn up every now and then, both in ordinary buildings and underground', () => {
    for (const theme of BATHROOMS) for (const below of [false, true]) expect(all.some(room => room.theme === theme && room.below === below), `${theme} ${below ? 'below' : 'above'}`).toBe(true);
    // not in every other room, but nobody plays for long without one
    expect(found.filter(rooms => rooms.length > 0).length).toBeGreaterThan(SEEDS.length * 0.8);
  });

  it('have several of what belongs there, side by side', () => {
    const count = (kinds: Fitting['kind'][]) => (room: Bathroom): number => room.things.filter(({ kind }) => kinds.includes(kind)).length;
    const [washrooms, showers] = BATHROOMS.map(theme => all.filter(room => room.theme === theme)) as [Bathroom[], Bathroom[]];
    expect(Math.max(...washrooms.map(count(['cubicle'])))).toBeGreaterThan(2);
    expect(Math.max(...showers.map(count(['shower'])))).toBeGreaterThan(2);
    // some are hardly more than a landing
    expect(all.filter(room => count(LEAKING)(room) > 1).length / all.length).toBeGreaterThan(0.75);
  });

  // or a cabinet with one on its door
  it('have a mirror over the sinks', () => {
    const sinks = all.flatMap(({ things }) => things.filter(({ kind }) => kind === 'sink').map(({ x }) => things.some(thing => (thing.kind === 'mirror' || thing.kind === 'medicineCabinet') && Math.abs(thing.x - x) < 0.01)));
    expect(sinks.length).toBeGreaterThan(5);
    expect(sinks.filter(Boolean).length / sinks.length).toBeGreaterThan(0.8);
  });
});

describe.each(LEAKING)('a %s', kind => {
  it('breaks under his fists and feet, and throws something about', () => {
    const { player, sim, thing } = beside(kind);
    let sheds = 0;
    for (let i = 0; i < 40 && !thing.broken; i++) sheds += player.play('heavyPunch 0.05, wait 0.5, heavyKick 0.05, wait 0.7').flatMap(({ events }) => events).filter(({ kind: what }) => what === 'shed').length;
    expect(thing.broken).toBe(true);
    expect(sheds).toBeGreaterThan(0);
    expect(sim.decor).toContain(thing);
    expectIntact(player.frames);
  });

  it('sprays water from the pipe once it is broken, less and less, and then only leaves a puddle', () => {
    const { thing } = beside(kind), painted = (since: number): number => {
      thing.sinceHit = since;
      return decorShape(thing, 3).length;
    };
    const whole = painted(Infinity);
    for (let i = 0; i < DECOR[kind].strength; i++) thing.take(1, 1, {});
    expect(thing.broken).toBe(true);
    const [soon, long] = [painted(0.5), painted(LEAKING_SECONDS + 1)];
    expect(soon).toBeGreaterThan(long + 10);
    expect(whole).not.toBe(soon);
  });
});
