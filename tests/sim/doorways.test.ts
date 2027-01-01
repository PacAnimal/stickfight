import { describe, expect, it } from 'vitest';
import { Door, type ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';
import type { AttackKind } from '../../src/sim/attacks.ts';

const SEEDS = [1, 2, 3, 4, 5, 6], LINTELS = [-0.3, 0, 0.3, 0.6, 0.9];

// somebody a metre away, with the wall over an open door behind, between or beyond them
const lands = (weapon: ItemKind | null, key: AttackKind, lintel: number, seed: number): boolean => {
  const player = new Playtester({ props: false, seed: seed * 7919, enemy: { x: 1, fights: false } }), { sim } = player;
  sim['addDoor'](sim['ground'], lintel, 0, 3);
  sim.doors[0]!.kickOpen();
  if (weapon) {
    sim.build({ things: [{ kind: weapon, x: 0, y: 0 }] });
    sim.stickman.take(sim.items.at(-1)!);
  }
  player.wait(0.4);
  return player.play(`${key} 0.05, wait 0.9`).some(({ events }) => events.some(event => event.kind === 'stab' || (event.kind === 'hit' && event.material === 'flesh')));
};

describe.each<[ItemKind | null, AttackKind, number]>([
  ['sword', 'lightPunch', 0.95], ['sword', 'heavyPunch', 0.95], ['bat', 'lightPunch', 0.95], ['bat', 'heavyPunch', 0.95],
  ['extinguisher', 'lightPunch', 0.8], [null, 'lightPunch', 0.95], [null, 'heavyPunch', 0.95], [null, 'heavyKick', 0.95],
])('in a doorway with %s', (weapon, key, least) => {
  it(`${key} finds somebody under the wall`, () => {
    const tries = SEEDS.flatMap(seed => LINTELS.map(lintel => lands(weapon, key, lintel, seed)));
    expect(tries.filter(Boolean).length / tries.length).toBeGreaterThanOrEqual(least);
  });
});

it('swings all the way round where there is room', () => {
  const player = new Playtester({ props: false, seed: 7919 }), { sim } = player;
  sim.build({ things: [{ kind: 'bat', x: 0, y: 0 }] });
  sim.stickman.take(sim.items.at(-1)!);
  let highest = 0;
  for (const _ of [1, 2, 3, 4]) {
    player.tap('heavyPunch');
    for (let i = 0; i < 100; i++) {
      player.wait(0.01);
      highest = Math.max(highest, sim.items[0]!.body.getWorldCenter().y);
    }
  }
  expect(highest).toBeGreaterThan(1.7);
});

it.each([-0.5, -0.3, -0.1, 0.1, 0.3, 0.5])('knows how low the wall over a door %f m from him is, however thin', aside => {
  const player = new Playtester({ props: false }), { sim } = player;
  player.wait(0.4);
  sim['addDoor'](sim['ground'], sim.stickman.ragdoll.centre().x + aside, 0, 4);
  sim.doors.at(-1)!.kickOpen();
  expect(sim.headroom(sim.stickman)).toBeCloseTo(Door.height, 1);
});

describe('enemies behind shut doors', () => {
  it.each([['sword', 1], ['sword', 2], ['sword', 3], ['bat', 2], [undefined, 1], [undefined, 2]] as const)('get through them with a %s, %i of them', (armed, several) => {
    for (const seed of [2, 5, 8, 11]) {
      const player = new Playtester({ props: false, seed }), { sim } = player;
      sim.build({ ledges: [{ x: 30, y: 9, side: 1, wall: false }], things: [2, 4].map(x => ({ kind: 'door' as const, x, y: 0, loose: false })) });
      player.wait(0.1);
      const foes = Array.from({ length: several }, (_, i) => sim.sendIn({ x: 6 + i * 0.8, armed, hard: 0.3 }));
      sim.stickman.health = 1e6;
      let leans = 0;
      for (let i = 0; i < 8 * 120; i++) {
        player.wait(STEP);
        if (sim.doors.some(({ open }) => !open)) leans += foes.filter(({ ragdoll, action }) => action !== 'down' && action !== 'hurt' && Math.abs(ragdoll.pose().torso) > 30).length;
      }
      expect(sim.doors.filter(({ open }) => !open), `seed ${seed}`).toEqual([]);
      expect(leans, `seed ${seed}`).toBeLessThan(100);
    }
  });
});
