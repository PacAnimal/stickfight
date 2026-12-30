import { describe, expect, it } from 'vitest';
import { HEALS } from '../../src/sim/healthKit.ts';
import { Level, type Stretch } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { DECOR } from '../../src/sim/scenery.ts';
import { cueFor } from '../../src/render/sounds.ts';
import { eventsOf, expectStanding, hangDummy, pickUp } from './helpers.ts';

function hurt(health = 30, x = 0.2): Playtester {
  const player = new Playtester({ props: false });
  player.sim.build({ fittings: [{ kind: 'healthKit', x, y: 0 }] });
  player.wait(0.3);
  player.sim.stickman.health = health;
  return player;
}
const kitOf = ({ sim }: Playtester) => sim.kits[0]!;

describe('a health kit', () => {
  it('comes off the wall with space, goes on the floor and heals him, which takes a few seconds', () => {
    const player = hurt(), { stickman } = player.sim, frames = player.play('interact 0.05, wait 1');
    expect(kitOf(player).hangs).toBe(false);
    expect(kitOf(player).at.y).toBeCloseTo(0, 1);
    expect(kitOf(player).open).toBe(true);
    // down on his knees
    expect(player.now.headTop).toBeLessThan(1.35);
    expect(stickman.health).toBeLessThan(40);
    frames.push(...player.wait(1.5));
    expect(stickman.health).toBeGreaterThan(40);
    expect(stickman.health).toBeLessThan(80);
    frames.push(...player.wait(4));
    expect(stickman.health).toBeCloseTo(30 + HEALS, 0);
    expect(kitOf(player).left).toBeCloseTo(0, 5);
    expectStanding(player.now);
    expect(eventsOf(frames, 'kit').map(({ does }) => does)).toEqual(expect.arrayContaining(['open', 'rummage', 'done']));
  });

  it.each([['on the wall', true], ['on the floor', false]] as const)('does nothing for him before he has opened it and rustled about in it, %s', (_where, hangs) => {
    const player = hurt(), { sim } = player, does: string[] = [];
    kitOf(player).hangs = hangs;
    player.wait(1);
    player.hold('interact', 1 / 120);
    let rustled = 0;
    for (let i = 0; i < 600 && sim.stickman.health === 30; i++) {
      player.wait(1 / 120);
      does.push(...sim.events.flatMap(event => event.kind === 'kit' ? [event.does] : []));
      if (does.includes('rummage')) rustled++;
    }
    expect(sim.stickman.health).toBeGreaterThan(30);
    expect(does).toEqual(['open', 'rummage']);
    expect(rustled / 120).toBeGreaterThan(0.4);
  });

  it.each(['left', 'right', 'up', 'down', 'lightKick'] as const)('is left alone at once when he presses %s, and picked up again later', key => {
    const player = hurt(), { stickman } = player.sim;
    player.play('interact 0.05, wait 2');
    const { health } = stickman, { left } = kitOf(player);
    expect(health).toBeGreaterThan(31);
    player.hold(key, 0.1);
    player.wait(1.2);
    expect(stickman.mending).toBe(false);
    expect(stickman.health).toBeCloseTo(health, 0);
    expect(kitOf(player).left).toBeCloseTo(left, 0);
    player.play('interact 0.05, wait 6');
    expect(stickman.health).toBeCloseTo(30 + HEALS, 0);
    expectStanding(player.now);
  });

  it('is finished walking over to it with the key still held', () => {
    const player = hurt(30, 1.4);
    player.hold('right', 0.7);
    player.hold(['right', 'interact'], 0.05);
    player.hold('right', 2);
    expect(player.sim.stickman.mending).toBe(true);
    expect(player.sim.stickman.health).toBeGreaterThan(31);
  });

  it.each(['interact 0.05', 'down 0.3, down+interact 0.05', 'down+interact 0.05'])('on the floor is opened with down and space as well as space: %s', keys => {
    const player = hurt(30, 0.5), kit = kitOf(player);
    kit.hangs = false;
    player.wait(1);
    player.play(`${keys}, wait 6`);
    expect(player.sim.stickman.health).toBeGreaterThan(30 + HEALS / 2);
  });

  it('on the wall is not taken down with down and space', () => {
    const player = hurt();
    player.play('down 0.3, down+interact 0.05, wait 1');
    expect(kitOf(player).hangs).toBe(true);
  });

  it('stays on the wall when nothing is wrong with him', () => {
    const player = hurt(100);
    player.play('interact 0.05, wait 1');
    expect(kitOf(player).hangs).toBe(true);
  });

  it('keeps what he had no use for', () => {
    const player = hurt(80);
    player.play('interact 0.05, wait 5');
    expect(player.sim.stickman.health).toBe(100);
    expect(kitOf(player).left).toBeCloseTo(HEALS - 20, 0);
  });

  it('is nothing for the middle of a fight', () => {
    const player = new Playtester({ props: false, enemy: { x: 1.6 } }), { sim } = player, { stickman } = sim;
    sim.build({ fittings: [{ kind: 'healthKit', x: -0.3, y: 0 }] });
    stickman.health = 60;
    player.play('interact 0.05, wait 4');
    expect(stickman.mending).toBe(false);
    expect(stickman.health).toBeLessThan(62);
    expect(sim.kits[0]!.left).toBeGreaterThan(HEALS / 2);
  });

  it('works with something in his hand, and he keeps it', () => {
    const player = new Playtester();
    pickUp(player, 'sword');
    player.sim.build({ fittings: [{ kind: 'healthKit', x: player.now.centre.x + 0.2, y: 0 }] });
    player.sim.stickman.health = 40;
    player.play('interact 0.05, wait 6');
    expect(player.sim.stickman.health).toBeCloseTo(100, 0);
    expect(player.now.holding).toBe('sword');
    expectStanding(player.now);
  });

  it('falls down when somebody hits it, and works just as well', () => {
    const player = hurt(30, 0.75);
    hangDummy(player, 0.95);
    const frames = player.play('heavyPunch 0.05, wait 1.5');
    expect(kitOf(player).hangs).toBe(false);
    expect(kitOf(player).at.y).toBe(0);
    expect(kitOf(player).left).toBe(HEALS);
    expect(eventsOf(frames, 'thud').length).toBeGreaterThan(0);
    player.play('interact 0.05, wait 6');
    expect(player.sim.stickman.health).toBeCloseTo(30 + HEALS, 0);
  });

  it('is heard', () => {
    for (const does of ['open', 'rummage', 'done'] as const) expect(cueFor({ kind: 'kit', does, x: 0, y: 0, strength: 0 })).not.toBeNull();
  });

  it('hangs here and there, on a free piece of wall inside a room', () => {
    let rooms = 0, kits = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const level = new Level(seed), stretches: Stretch[] = [];
      for (let x = 20; !level.complex && x < 2000; x += 20) stretches.push(level.grow(x)!);
      for (let down = 0; down < 40; down += 6) stretches.push(level.grow(0, level.complex!.y - down)!);
      const fittings = stretches.filter(Boolean).flatMap(stretch => stretch.fittings);
      rooms += level.interiors.length;
      for (const { x, y } of fittings.filter(({ kind }) => kind === 'healthKit')) {
        kits++;
        // or on a ledge with an elevator to it
        const loft = level.lifts.find(lift => lift.loft && lift.high === y && Math.abs(lift.x - x) < 6);
        expect(level.interiors.some(room => x > room.from + 0.3 && x < room.to - 0.3 && Math.abs(room.y - (loft?.low ?? y)) < 1e-6)).toBe(true);
        expect(fittings.filter(({ kind, x: at, y: floor }) => kind !== 'lamp' && kind !== 'healthKit' && floor === y && Math.abs(at - x) < DECOR[kind].width / 2 + 0.2 && (DECOR[kind].hangs !== undefined || DECOR[kind].height > 1.2))).toEqual([]);
      }
    }
    expect(kits / rooms).toBeGreaterThan(0.1);
    expect(kits / rooms).toBeLessThan(0.5);
  });
});
