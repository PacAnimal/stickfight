import { describe, expect, it } from 'vitest';
import { type Belt, Escalator, ESCALATOR, heightOn } from '../../src/sim/escalator.ts';
import { blank } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';
import { Fighter } from '../../src/sim/fighter.ts';
import { expectIntact } from './helpers.ts';

const STEPS = 20, RISE = STEPS * ESCALATOR.rise, RUN = STEPS * ESCALATOR.run;
const belt = (climbs: boolean, up: 1 | -1 = 1): Belt => ({ from: 3, to: 3 + RUN, low: 0, high: RISE, up, climbs });
// with a floor to get off on
const place = (one: Belt): Playtester => {
  const player = new Playtester({ props: false }), floor = one.up > 0 ? { from: one.to, to: one.to + 6 } : { from: one.from - 6, to: one.from };
  player.sim.build({ ...blank(), belts: [one], platforms: [{ ...floor, y: one.high, thickness: 0.24 }] });
  return player;
};
const feet = (player: Playtester): number => player.sim.stickman.feet().y;
const x = (player: Playtester): number => player.now.centre.x;
const putOn = (player: Playtester, at: number, one: Belt): void => player.sim.stickman.ride(heightOn(one, at)! + ESCALATOR.rise, at - x(player));

describe('an escalator', () => {
  it.each([[true, 1], [true, -1], [false, 1], [false, -1]] as const)('takes him along when he stands still, climbs %s, up %i', (climbs, up) => {
    const one = belt(climbs, up), player = place(one), start = climbs === (up > 0) ? 5 : 8;
    putOn(player, start, one);
    player.wait(0.5);
    const before = { x: x(player), y: feet(player) }, frames = player.wait(3), way = climbs ? up : -up;
    expect((x(player) - before.x) * way).toBeCloseTo(3 * ESCALATOR.speed, 0);
    expect((feet(player) - before.y) * (climbs ? 1 : -1)).toBeCloseTo(3 * ESCALATOR.speed * RISE / RUN, 0);
    for (const { action, headTop, centre } of frames) {
      expect(action).toBe('idle');
      expect(headTop - centre.y).toBeGreaterThan(0.6);
    }
    expectIntact(frames);
  });

  it('is quicker to walk up when it goes the same way, and can be beaten when it does not', () => {
    const takes = (climbs: boolean): number => {
      const player = place(belt(climbs));
      player.goTo(2.8);
      return player.goTo(3 + RUN + 0.6).length;
    };
    const along = takes(true), against = takes(false);
    expect(against).toBeGreaterThan(1.5 * along);
  });

  it('leaves him standing on the floor at the top', () => {
    const one = belt(true), player = place(one);
    putOn(player, 7, one);
    player.wait(12);
    expect(feet(player)).toBeCloseTo(RISE, 1);
    expect(player.now.action).toBe('idle');
    expect(x(player)).toBeLessThan(3 + RUN + 1);
    const before = x(player);
    player.wait(1);
    expect(x(player)).toBeCloseTo(before, 1);
  });

  it('takes along whatever lies on it, and people too', () => {
    const one = belt(true), player = place(one), item = player.sim.lay('sword', 5, heightOn(one, 5)! + 0.3);
    player.wait(0.5);
    const before = item.position().y;
    player.wait(2);
    expect(item.position().y).toBeGreaterThan(before + 0.4);
  });

  it.each([[1, 1], [1, 1.4], [-1, 1], [-1, 1.4]] as const)('is ridden to the top by somebody near it, with him up there over its foot, up %i, %f m from the top', (up, off) => {
    const one = belt(true, up), player = new Playtester({ props: false }), { sim } = player, top = up > 0 ? one.to : one.from;
    // the floor up there goes back over the foot of it, and ends in a ledge
    const edge = up > 0 ? one.from + 0.5 : one.to - 0.5, upstairs = up > 0 ? { from: edge - 20, to: edge } : { from: edge, to: edge + 20 }, landing = up > 0 ? { from: one.to, to: one.to + 6 } : { from: one.from - 6, to: one.from };
    sim.build({ ...blank(), belts: [one], platforms: [upstairs, landing].map(floor => ({ ...floor, y: one.high, thickness: 0.24 })), ledges: [{ x: edge, y: one.high, side: -up as 1 | -1, wall: false }] });
    sim.stickman.ragdoll['shift'](edge - up * 3 - sim.stickman.ragdoll.centre().x, one.high - sim.stickman.ragdoll.floor().height + 0.05);
    const at = top - up * off, foe = sim.sendIn({ x: at, y: heightOn(one, at)! + 1.3 });
    for (let i = 0; i < 3 / STEP && foe.feet().y < one.high - 0.2; i++) player.wait(STEP);
    expect(foe.feet().y).toBeGreaterThan(one.high - 0.2);
  });

  it.each([1, -1] as const)('is not ridden on by somebody as good as level with him already at the top, up %i', up => {
    const one = belt(false, up), top = up > 0 ? one.to : one.from, at = top - up * 0.2, ridingOn = (x: number, mine: number, his: number): number | null => new Fighter(true)['ridingOn'](x, mine, his, top + up * 3, mine + 1, { escalators: [{ belt: one }], floorAt: () => one.high } as never);
    // on the top step, with the floor he is on a step away
    expect(ridingOn(at, heightOn(one, at)!, one.high)).toBeNull();
    // halfway, still on his way to him
    expect(ridingOn((one.from + one.to) / 2, one.high / 2, one.high)).toBeCloseTo(top + up * 0.4, 5);
  });

  it.each([1, -1] as const)('is ridden back down by somebody level with him at the top, with a hole between them, up %i', up => {
    const one = belt(false, up), top = up > 0 ? one.to : one.from, foot = up > 0 ? one.from : one.to, at = top - up * 0.2, him = top - up * 6;
    // the floor up there ends at the top, and goes on only past the foot of it, where he is
    const floorAt = (x: number): number => up * (x - top) > 0 || up * (foot - x) > 1 ? one.high : one.low;
    const ridingOn = new Fighter(true)['ridingOn'](at, heightOn(one, at)!, one.high, him, one.high + 1, { escalators: [{ belt: one }], floorAt } as never);
    expect(ridingOn).toBeCloseTo(foot - up * 0.4, 5);
  });

  it.each([1, -1] as const)('is not prowled up and down by somebody waiting his turn on it, up %i', up => {
    const one = belt(true, up), player = place(one), { sim } = player, top = up > 0 ? one.to : one.from;
    // he is up there, held down, and two of them come up after him, one waiting behind the other
    const r = sim.stickman.ragdoll, him = top + up * 1.2;
    r['shift'](him - r.centre().x, one.high + 0.05 - r.floor().height);
    sim.sendIn({ x: top + up * 0.4, y: one.high + 1.3, fights: false });
    const at = top - up * 1.6, foe = sim.sendIn({ x: at, y: heightOn(one, at)! + 1.3 });
    let walked = 0;
    for (let i = 0; i < 3 * 120; i++) {
      player.wait(1 / 120);
      sim.stickman.health = 100;
      const keys = foe['held'];
      if (heightOn(one, foe.ragdoll.centre().x) !== null && keys.left !== keys.right && (keys.right ? 1 : -1) === -up) walked++;
    }
    // a step's worth at most, as he makes up his mind
    expect(walked).toBeLessThan(5);
  });

  it.each([1, -1] as const)('is not walked down against the way it runs by somebody level with him at the top, with a hole between them, up %i', up => {
    const one = belt(true, up), top = up > 0 ? one.to : one.from, foot = up > 0 ? one.from : one.to, at = top - up * 0.2, him = top - up * 6;
    const floorAt = (x: number): number => up * (x - top) > 0 || up * (foot - x) > 1 ? one.high : one.low;
    // it takes him back up as fast as he walks, so he waits at the top for him to come round
    expect(new Fighter(true)['ridingOn'](at, heightOn(one, at)!, one.high, him, one.high + 1, { escalators: [{ belt: one }], floorAt } as never)).toBeNull();
  });

  it.each([1, -1] as const)('has somebody wait at the top, with a hole between him and who he is after, up %i', up => {
    const one = belt(true, up), player = new Playtester({ props: false }), { sim } = player, top = up > 0 ? one.to : one.from, foot = up > 0 ? one.from : one.to;
    const landing = [top, top + up * 6], across = [foot - up * 1.5, foot - up * 12], from = (ends: number[]) => ({ from: Math.min(...ends), to: Math.max(...ends), y: one.high, thickness: 0.24 });
    sim.build({ ...blank(), belts: [one], platforms: [from(landing), from(across)], ledges: [{ x: across[0]!, y: one.high, side: -up as 1 | -1, wall: false }] });
    sim.stickman.ragdoll['shift'](foot - up * 4 - sim.stickman.ragdoll.centre().x, one.high - sim.stickman.ragdoll.floor().height + 0.05);
    const foe = sim.sendIn({ x: top + up * 1.5, y: one.high + 1.3 });
    player.wait(3);
    let turns = 0, { facing } = foe.ragdoll;
    for (let i = 0; i < 6 / STEP; i++) {
      player.wait(STEP);
      if (foe.ragdoll.facing !== facing) turns++;
      facing = foe.ragdoll.facing;
    }
    expect(turns).toBeLessThan(2);
    expect(foe.feet().y).toBeGreaterThan(one.high - 0.5);
  });

  it('can be run up with a gun in his hand without his arm coming off', () => {
    const player = place(belt(true));
    player.sim.lay('gun', 1);
    player.goTo(0.9);
    player.play('down 0.4, down+interact 0.3, wait 0.4');
    expect(player.now.holding).toBe('gun');
    expectIntact(player.play('run 0.05, right 3.5'));
  });

  it('stops for good when somebody blows it up, and is stairs from then on', () => {
    const one = belt(true), player = place(one), [escalator] = player.sim.escalators;
    escalator!.halt();
    player.wait(1);
    putOn(player, 6, one);
    player.wait(0.5);
    const before = x(player);
    player.wait(1.5);
    expect(x(player)).toBeCloseTo(before, 1);
    player.goTo(3 + RUN + 0.5);
    expect(feet(player)).toBeCloseTo(RISE, 0);
  });

  it('has steps that come out of the floor and go into it, never higher than the ends', () => {
    for (const climbs of [true, false]) for (const up of [1, -1] as const) {
      const player = place(belt(climbs, up)), { escalators: [escalator] } = player.sim;
      for (let i = 0; i < 1.5 / STEP; i++) {
        player.sim.step(NO_INPUT);
        for (const { left, right, high } of (escalator as Escalator).treads()) {
          expect(high).toBeGreaterThanOrEqual(-1e-9);
          expect(high).toBeLessThanOrEqual(RISE + 1e-9);
          expect(left).toBeGreaterThan(3 - ESCALATOR.run - 1e-9);
          expect(right).toBeLessThan(3 + RUN + ESCALATOR.run + 1e-9);
        }
      }
    }
  });
});
