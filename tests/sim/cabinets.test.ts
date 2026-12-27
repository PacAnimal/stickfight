import { describe, expect, it } from 'vitest';
import { cabinetDoor } from '../../src/render/furniture.ts';
import { ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { expectStanding, pickUp } from './helpers.ts';

const GUNS: ItemKind[] = ['gun', 'shotgun', 'rifle'];

function before(gun: ItemKind = 'rifle', x = 0.3, props = false): Playtester {
  const player = new Playtester({ props });
  player.sim.build({ fittings: [{ kind: 'gunCabinet', x, y: 0, holds: gun }] });
  player.wait(0.3);
  return player;
}
const cabinetOf = ({ sim }: Playtester) => sim.decor.find(({ kind }) => kind === 'gunCabinet')!;

describe('a cabinet with a gun in it', () => {
  it.each(GUNS)('hangs still with a %s inside it', gun => {
    const player = before(gun), { holds } = cabinetOf(player), { middle } = cabinetOf(player);
    player.wait(2);
    expect(holds!.position().x).toBeCloseTo(middle.x, 3);
    expect(holds!.position().y).toBeCloseTo(middle.y, 3);
    expect(ITEMS[gun].length).toBeLessThan(1.06);
  });

  it.each(GUNS)('is smashed with space, and he takes the %s', gun => {
    const player = before(gun), { stickman } = player.sim, { rounds } = cabinetOf(player).holds!;
    const frames = player.play('interact 0.05, wait 1.6');
    expect(stickman.holding?.kind).toBe(gun);
    expect(stickman.holding?.rounds).toBe(rounds);
    expect(cabinetOf(player)).toMatchObject({ holds: null, broken: true });
    expect(frames.flatMap(({ events }) => events).filter(({ kind }) => kind === 'wreck')).toHaveLength(1);
    expectStanding(player.now);
  });

  it('is swapped for what he has in his hands', () => {
    const player = new Playtester();
    pickUp(player, 'sword');
    player.sim.build({ fittings: [{ kind: 'gunCabinet', x: player.now.centre.x + 0.2, y: 0, holds: 'shotgun' }] });
    player.play('interact 0.05, wait 0.1');
    expect(player.sim.stickman.holding).toBe(null);
    player.wait(1.6);
    expect(player.sim.stickman.holding?.kind).toBe('shotgun');
    expect(player.sim.items.find(({ kind }) => kind === 'sword')).toMatchObject({ held: false });
  });

  it('gets his elbow most of the time, now and then his fist, and once in a while his boot', () => {
    const times = { elbow: 0, fist: 0, boot: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const player = new Playtester({ props: false, seed });
      player.sim.build({ fittings: [{ kind: 'gunCabinet', x: seed % 2 ? 0.4 : -0.4, y: 0, holds: 'gun' }] });
      player.play('wait 0.3, interact 0.05');
      times[player.sim.stickman['smashing']!.how]++;
      player.wait(2);
      expect(player.sim.stickman.holding?.kind, `seed ${seed}`).toBe('gun');
    }
    expect(times.elbow).toBeGreaterThan(times.fist);
    expect(times.fist).toBeGreaterThan(times.boot);
    expect(times.boot).toBeGreaterThan(0);
  });

  it('drops the gun if somebody hits him before he has it', () => {
    const player = before('gun'), { sim } = player, gun = cabinetOf(player).holds!;
    player.play('interact 0.05');
    while (!cabinetOf(player).broken) player.wait(1 / 120);
    sim.stickman.hurt({ damage: 5, launch: [1, 0], spin: 0, knockdown: false }, -1, sim);
    player.wait(1.5);
    expect(sim.stickman.holding).toBe(null);
    expect(gun.position().y).toBeLessThan(0.2);
  });

  it('breaks when he hits it, and the gun is on the floor for him to take', () => {
    const player = before('gun', 0.6), { sim } = player, gun = cabinetOf(player).holds!;
    player.play('lightPunch 0.05, wait 1.5');
    expect(cabinetOf(player)).toMatchObject({ broken: true, holds: null });
    expect(gun.position().y).toBeLessThan(0.2);
    expect(cabinetDoor(cabinetOf(player))).toEqual([]);
    player.goTo(gun.position().x - 0.2);
    player.play('down 0.4, down+interact 0.1, down 0.8, wait 0.5');
    expect(sim.stickman.holding).toBe(gun);
  });

  // rolls the dice of ever so many enemies
  const raids = (gap: number, armed?: ItemKind): number => Array.from({ length: 40 }, (_, i) => {
    const player = new Playtester({ props: false, seed: i + 1 }), { sim } = player, { x } = sim.stickman.ragdoll.centre(), y = 0;
    sim.build({ fittings: [{ kind: 'gunCabinet', x: x + gap, y, holds: 'rifle' }] });
    const cabinet = cabinetOf(player), foe = sim.sendIn({ x: x + gap + 1, y: y + 1, alert: true, ...(armed && { armed }) });
    for (let t = 0; t < 60 && !cabinet.broken; t++) player.wait(0.1);
    if (!cabinet.broken) return false;
    for (let t = 0; t < 40 && foe.holding?.kind !== 'rifle'; t++) {
      sim.stickman.health = 100;
      player.wait(0.1);
    }
    return foe.holding?.kind === 'rifle';
  }).filter(Boolean).length;

  it('is broken into by about one enemy in four, if there is time', () => {
    const times = raids(6);
    expect(times).toBeGreaterThan(4);
    expect(times).toBeLessThan(18);
  });

  it('is left alone by whoever is armed, or has him right there', () => {
    expect(raids(6, 'sword')).toBe(0);
    expect(raids(1)).toBe(0);
  });
});
