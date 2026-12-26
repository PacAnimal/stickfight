import { describe, expect, it } from 'vitest';
import { RING } from '../../src/sim/basketball.ts';
import { ROOMS } from '../../src/sim/rooms.ts';
import { DECOR } from '../../src/sim/scenery.ts';
import { Level } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';

const court = (seed: number, hoop = 3.2, ball = 0.45): Playtester => {
  const player = new Playtester({ props: false, seed });
  player.sim.build({ fittings: [{ kind: 'hoop', x: hoop, y: 0 }], things: [{ kind: 'ball', x: ball, y: 0 }] });
  return player;
};
const ballOf = ({ sim }: Playtester): { x: number; y: number } => sim.props.find(({ kind }) => kind === 'ball')!.body.getPosition();
const SEEDS = Array.from({ length: 30 }, (_, i) => (i + 1) * 7919);

describe('basketball', () => {
  it.each(['lightKick', 'heavyKick'])('a %s at the ball goes in most of the time, but not always', key => {
    const scored = SEEDS.filter(seed => court(seed).play(`wait 0.3, ${key} 0.05, wait 2.5`).some(({ events }) => events.some(event => event.kind === 'hoop' && event.does === 'basket')));
    expect(scored.length).toBeGreaterThan(SEEDS.length * 0.4);
    expect(scored.length).toBeLessThan(SEEDS.length);
  });

  it('is kicked away when there is no hoop that way', () => {
    const player = court(7919, -3);
    player.play('wait 0.3, heavyKick 0.05, wait 1');
    expect(ballOf(player).x).toBeGreaterThan(2);
  });

  it('is taken along by his feet and never in his way', () => {
    const player = court(7919, -3, 1), alone = new Playtester({ props: false, seed: 7919 });
    for (const one of [player, alone]) one.play('right 1.5');
    expect(player.sim.stickman.ragdoll.centre().x).toBeCloseTo(alone.sim.stickman.ragdoll.centre().x, 1);
    expect(ballOf(player).x).toBeGreaterThan(1.5);
  });

  it('comes to rest', () => {
    const player = court(7919);
    player.play('wait 0.3, heavyKick 0.05, wait 14');
    const before = { ...ballOf(player) };
    player.wait(0.5);
    expect(Math.hypot(ballOf(player).x - before.x, ballOf(player).y - before.y)).toBeLessThan(0.02);
  });

  it('is found in some rooms, with a hoop in the same one', () => {
    let hoops = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const level = new Level(seed), stretch = level.grow(250)!;
      for (const hoop of stretch.fittings.filter(({ kind, x }) => kind === 'hoop' && x < 235)) {
        hoops++;
        const room = level.interiors.find(({ from, to, y }) => hoop.x > from && hoop.x < to && y === hoop.y)!;
        expect(room.top).toBeGreaterThan(hoop.y + DECOR.hoop.hangs! + DECOR.hoop.height);
        expect(room.top - hoop.y - DECOR.hoop.hangs! - RING.y).toBeGreaterThan(0.4);
        expect(ROOMS[room.theme]).toBeDefined();
        expect(stretch.things.some(({ kind, x, y }) => kind === 'ball' && x > room.from && x < room.to && y >= room.y && y < room.top)).toBe(true);
      }
    }
    expect(hoops).toBeGreaterThan(3);
  });
});
