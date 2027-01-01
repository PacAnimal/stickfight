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

describe('running in under a door he kicked down himself', () => {
  const run = (seed: number, health: number): { fell: boolean; left: number } => {
    const player = new Playtester({ props: false, seed }), { sim } = player, { stickman } = sim, x = 3 + seed * 0.1;
    sim.build({ ledges: [{ x: 30, y: 9, side: 1, wall: false }], things: [{ kind: 'door', x, y: 0, loose: true }] });
    player.goTo(x - 0.7);
    stickman.health = health;
    player.hold('lightKick', 0.05);
    player.wait(0.2);
    const frames = player.hold(['right', 'run'], 2);
    expect(sim.doors[0]!.fallen).not.toBeNull();
    return { fell: frames.some(({ action }) => action === 'down'), left: stickman.health };
  };
  const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

  it('seldom knocks him over, but it does happen', () => {
    const falls = SEEDS.map(seed => run(seed, 100)).filter(({ fell }) => fell);
    expect(falls.length).toBeGreaterThan(1);
    expect(falls.length).toBeLessThan(SEEDS.length / 4);
    for (const { left } of falls) expect(left).toBeLessThan(100);
  });

  it('hurts less and less from half of his health down, and never takes the last 5%', () => {
    const lost = [100, 50, 35, 20, 10, 5, 1].map(health => {
      const falls = SEEDS.map(seed => run(seed, health)).filter(({ fell }) => fell);
      expect(falls.length).toBeGreaterThan(0);
      for (const { left } of falls) expect(left).toBeGreaterThanOrEqual(Math.min(health, 5));
      return health - Math.min(...falls.map(({ left }) => left));
    });
    for (let i = 1; i < 6; i++) expect(lost[i]!).toBeLessThan(lost[i - 1]!);
    expect(lost[4]).toBeGreaterThan(0);
    expect(lost.slice(5)).toEqual([0, 0]);
  });
});
