import { describe, expect, it } from 'vitest';
import { GUN_THROW } from '../../src/sim/attacks.ts';
import { ITEMS, type Item, type GunKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact } from './helpers.ts';

type Gun = GunKind;
const GUNS: Gun[] = ['gun', 'shotgun', 'rifle', 'assault'];

function armed(kind: Gun, { seed = 1, rounds, foe }: { seed?: number; rounds?: number; foe?: number } = {}): { player: Playtester; gun: Item; foe: Stickman | null } {
  const player = new Playtester({ hideout: true, seed }), { sim } = player;
  const gun = sim.items.find(item => item.kind === kind) ?? sim['lay'](kind, -3);
  if (rounds !== undefined) gun.rounds = rounds;
  sim.stickman.take(gun);
  const victim = foe === undefined ? null : sim.sendIn({ x: foe, fights: false, health: 1e6 });
  player.wait(0.3);
  return { player, gun, foe: victim };
}
const shots = (player: Playtester): number => eventsOf(player.frames, 'shot').length;
// far apart, since the dice of neighbours fall alike
const seeds = Array.from({ length: 30 }, (_, i) => (i + 1) ** 3 * 37 + 1);

describe('a gun he finds', () => {
  it.each([['gun', 12, 21], ['rifle', 20, 30], ['assault', 30, 60], ['shotgun', 5, 8]] as const)('is a %s with %d to %d rounds, not always the same', (kind, fewest, most) => {
    const loads = seeds.map(seed => armed(kind, { seed }).gun.rounds);
    expect(Math.min(...loads)).toBeGreaterThanOrEqual(fewest);
    expect(Math.max(...loads)).toBeLessThanOrEqual(most);
    expect(new Set(loads).size).toBeGreaterThan(2);
  });
});

describe('the rifle', () => {
  it('does not send anybody flying faster for every round', () => {
    const { player, foe } = armed('assault', { rounds: 20, foe: 2 });
    let fastest = 0;
    for (let i = 0; i < 240; i++) {
      player.hold('lightPunch', 1 / 120);
      fastest = Math.max(fastest, Math.abs(foe!.ragdoll.velocity().x));
    }
    expect(shots(player)).toBeGreaterThan(5);
    expect(fastest).toBeLessThan(4);
  });

  it('fires once for a tap', () => {
    const { player } = armed('assault');
    player.play('lightPunch 0.1, wait 0.6');
    expect(shots(player)).toBe(1);
  });

  it('fires once for each of a few quick taps, two in the chest and one in the head', () => {
    const { player, foe } = armed('assault', { foe: 2.5 });
    Object.defineProperty(player.sim.stickman, 'planShots', { value: () => ['chest', 'chest', 'head'] });
    player.play('lightPunch 0.06, wait 0.3, lightPunch 0.06, wait 0.3, lightPunch 0.06, wait 0.5');
    expect(eventsOf(player.frames, 'impact').flatMap(({ spot }) => spot ?? [])).toEqual(['chest', 'chest', 'head']);
    expect(foe!.dead).toBe(true);
  });

  it('keeps firing for as long as the key is held, and stops when it is let go', () => {
    const { player } = armed('assault');
    player.hold('lightPunch', 1.2);
    expect(shots(player)).toBeGreaterThan(9);
    const fired = shots(player);
    player.wait(0.5);
    expect(shots(player)).toBe(fired);
    expect(player.now.holding).toBe('assault');
    expectIntact(player.frames);
  });

  it('is the only one that does', () => {
    const { player } = armed('gun');
    player.hold('lightPunch', 1.5);
    expect(shots(player)).toBe(1);
  });
});

describe('when it is empty', () => {
  it.each(GUNS)('drops the %s after the last shot, and it is gone soon after', kind => {
    const { player, gun } = armed(kind, { rounds: 2 });
    player.play('lightPunch 0.05, wait 1.2, lightPunch 0.05, wait 0.6');
    expect(shots(player)).toBe(2);
    expect(player.now.holding).toBeNull();
    expect(player.sim.items).toContain(gun);
    // nor is it any use picking it up again
    player.play('down 0.5, down+interact 0.05, down 0.5');
    expect(player.now.holding).toBeNull();
    player.wait(4);
    expect(player.sim.items).not.toContain(gun);
    expectIntact(player.frames);
  });

  const rush = (kind: Gun, seed: number): ReturnType<typeof armed> & { threw: boolean } => {
    const setup = armed(kind, { seed, rounds: 3, foe: 2 }), { player } = setup;
    let threw = false;
    // a dead man is not worth it
    Object.defineProperty(player.sim.stickman, 'planShots', { value: () => ['chest'] });
    for (let i = 0; i < 120; i++) {
      player.hold(kind === 'assault' || i % 12 < 6 ? 'lightPunch' : [], 1 / 120);
      threw ||= player.sim.stickman.attack?.strikes[0]!.move === GUN_THROW;
    }
    player.wait(1);
    return { ...setup, threw };
  };

  it.each(['gun', 'rifle', 'assault'] as const)('sometimes throws the %s in his face if he was in a hurry', kind => {
    const runs = seeds.map(seed => rush(kind, seed)), thrown = runs.filter(({ threw }) => threw);
    expect(thrown.length).toBeGreaterThan(seeds.length * 0.3);
    expect(thrown.length).toBeLessThan(seeds.length * 0.9);
    const hits = thrown.map(({ player }) => eventsOf(player.frames, 'hit').filter(({ weapon }) => weapon === kind));
    expect(hits.filter(({ length }) => length === 1).length).toBeGreaterThan(thrown.length * 0.8);
    for (const { player } of runs) {
      expect(player.now.holding).toBeNull();
      expectIntact(player.frames);
    }
  });

  it('never throws it when he took his time, or has nobody in front of him', () => {
    for (const seed of seeds.slice(0, 12)) {
      const calm = armed('gun', { seed, rounds: 1, foe: 2 });
      calm.player.play('lightPunch 0.05, wait 0.8');
      const alone = armed('assault', { seed, rounds: 5, foe: -2 });
      alone.player.hold('lightPunch', 1.2);
      for (const { player, gun } of [calm, alone]) {
        expect(player.now.holding).toBeNull();
        expect(Math.abs(gun.position().x - player.now.centre.x)).toBeLessThan(1.2);
      }
    }
  });
});

it('has a load for everything that fires', () => {
  for (const kind of GUNS) expect(ITEMS[kind].fires!.load[0]).toBeGreaterThan(0);
});

it('gets rid of an empty gun even if he is hit as he throws it', () => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim;
  player.wait(0.2);
  const gun = sim['lay']('gun', 0);
  stickman.take(gun);
  gun.rounds = 0;
  stickman['emptied'] = { time: 0, throws: true };
  for (let i = 0; i < 120 && !stickman.attack; i++) player.wait(1 / 120);
  expect(stickman.attack).not.toBeNull();
  stickman.hurt({ damage: 5, launch: [0.5, 0], spin: 0, knockdown: false }, -1, sim);
  player.wait(1);
  expect(stickman.holding).toBeNull();
});
