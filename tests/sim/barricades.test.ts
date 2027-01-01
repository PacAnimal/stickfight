import { describe, expect, it } from 'vitest';
import { Door } from '../../src/sim/items.ts';
import { Level, type Thing } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { Hero } from '../../src/sim/hero.ts';

const DOOR = 1.6, SEEDS = [1, 2, 4, 6, 7, 9];
type DoorThing = Extract<Thing, { kind: 'door' }>;

function shutIn(barred: 1 | -1 = 1, x = DOOR): { player: Playtester; sim: Simulation; door: Door } {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ things: [{ kind: 'door', x, y: 0, loose: true, barred }] });
  return { player, sim, door: sim.doors.at(-1)! };
}

const explode = (sim: Simulation, x: number): void => (sim as unknown as { explode(at: { x: number; y: number }): void }).explode({ x, y: 0.1 });

function barricades(seed: number): { door: DoorThing; by: 'sewer' | 'window' }[] {
  const level = new Level(seed), things: Thing[] = [];
  for (let x = 10; x < 320; x += 10) things.push(...level.grow(x, -20)?.things ?? []);
  return things.filter((thing): thing is DoorThing => thing.kind === 'door' && thing.barred !== undefined).map(door => ({ door, by: level.interiors.some(({ theme, to }) => theme === 'sewer' && Math.abs(to - door.x) < 0.1) ? 'sewer' : 'window' }));
}

describe('a barricaded door', () => {
  it.each([['space', 'right 0.6, wait 0.2, interact 0.1, wait 0.5'], ['kicks', 'right 0.4, heavyKick 0.1, wait 1, heavyKick 0.1, wait 1, heavyKick 0.1, wait 1']])('holds against %s', (_how, keys) => {
    const { player, door } = shutIn();
    player.play(keys);
    expect(door.open).toBe(false);
    expect(player.frames.flatMap(({ events }) => events).filter(({ kind }) => kind === 'thud').length).toBeGreaterThan(0);
  });

  it.each(['shotgun', 'bat'] as const)('holds against a %s', armed => {
    const { player, sim, door } = shutIn();
    sim.stickman.take(sim['lay'](armed, 0));
    player.play(armed === 'bat' ? 'right 0.2, heavyPunch 0.1, wait 1.2, heavyPunch 0.1, wait 1.2, heavyPunch 0.1, wait 1.2, heavyPunch 0.1, wait 1.2' : 'lightPunch 0.1, wait 1, lightPunch 0.1, wait 1');
    expect(door.barred).toBe(1);
    expect(door.open).toBe(false);
  });

  it('is blown away by a grenade, boards and all', () => {
    const { player, sim, door } = shutIn();
    explode(sim, DOOR - 0.6);
    player.wait(STEP);
    expect(door.barred).toBeNull();
    expect(door.open).toBe(true);
  });

  it('can be cleared by hand from the side it is piled up on', () => {
    const { player, door } = shutIn(-1);
    player.play('right 0.6, wait 0.2, interact 0.1, wait 0.5');
    expect(door.barred).toBeNull();
    expect(door.open).toBe(true);
  });
});

describe('two men on either side of a barricade with the glass gone', () => {
  // one with glass in it
  const at = 1.5;
  const hole = (armed?: 'gun') => {
    const { player, sim, door } = shutIn(1, at);
    door.shatter();
    const foe = sim.sendIn({ x: at + 2.5, fights: armed !== undefined, ...(armed && { armed }) });
    player.wait(1);
    return { player, sim, door, foe };
  };

  it('the hero leaves him there, unless he has a gun', () => {
    const { sim, foe } = hole(), hero = new Hero();
    expect(sim.sees(sim.stickman, foe)).toBe(true);
    hero.press(sim);
    expect(hero.why).not.toBe('fights');
    sim.stickman.take(sim['lay']('gun', 0));
    hero.press(sim);
    expect(hero.why).toBe('fights');
  });

  it('he fires through there, if he has one', () => {
    const { player, sim, foe } = hole('gun');
    sim.stickman.health = 1000;
    player.wait(6);
    expect(player.frames.flatMap(({ events }) => events).some(({ kind }) => kind === 'shot')).toBe(true);
    expect(foe.ragdoll.centre().x).toBeGreaterThan(at);
  });
});

describe('the way round a barricade', () => {
  const found = SEEDS.flatMap(seed => barricades(seed).map(one => ({ seed, ...one })));

  it('is a sewer as well as a window', () => {
    expect(new Set(found.map(({ by }) => by))).toEqual(new Set(['sewer', 'window']));
  });

  it.each(found.map(one => [one.by, one.seed, Math.round(one.door.x), one] as const))('gets him in by the %s, seed %i at %i', (by, seed, _at, { door }) => {
    const sim = new Simulation({ seed, level: true }), hero = new Hero(), { ragdoll } = sim.stickman, start = door.x - (by === 'sewer' ? 25 : 13);
    const alone = (): void => {
      (sim as unknown as { posts: unknown[] }).posts = [];
      for (const { figure } of sim.crew) sim['dismiss'](figure);
    };
    for (let x = 10; x <= door.x; x += 8) sim['explore'](x);
    alone();
    const at = ragdoll.centre();
    ragdoll['shift'](start - at.x, sim.level!.pathAt(start) + 1 - at.y);
    let lowest = Infinity;
    for (let i = 0; i < 70 / STEP && ragdoll.centre().x < door.x + 2; i++) {
      sim.step(hero.press(sim));
      alone();
      lowest = Math.min(lowest, ragdoll.centre().y - door.y);
    }
    expect(ragdoll.centre().x).toBeGreaterThan(door.x + 1.9);
    expect(lowest < -1).toBe(by === 'sewer');
    expect(sim.doors.find(({ x, y }) => Math.abs(x - door.x) < 0.1 && Math.abs(y - door.y) < 0.1)!.barred).toBe(1);
  });
});

describe('the sewer', () => {
  it('runs under the street with a ladder at either end', () => {
    let sewers = 0;
    for (const seed of SEEDS) {
      const level = new Level(seed);
      for (let x = 10; x < 400; x += 10) level.grow(x, -20);
      for (const { from, to, y, theme } of level.interiors) if (theme === 'sewer') {
        sewers++;
        expect(to - from).toBeGreaterThan(12);
        // under a barricaded house the other one is in its basement
        expect(level.ladders.filter(ladder => Math.abs(ladder.from - y) < 0.01 && ladder.x > from && ladder.x < to + 5)).toHaveLength(2);
      }
    }
    expect(sewers).toBeGreaterThan(3);
  });
});
