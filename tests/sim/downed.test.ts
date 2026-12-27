import { describe, expect, it } from 'vitest';
import { COUPS_DE_GRACE, SHOTGUN_COUPS } from '../../src/sim/duels.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { HEAD_RADIUS } from '../../src/sim/skeleton.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact } from './helpers.ts';

// somebody flat on his back that far away, who would otherwise be up again in two seconds
function overFallen(weapon: ItemKind, x: number, seed = 1): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false, seed }), { sim } = player;
  player.wait(0.2);
  sim.stickman.take(sim['lay'](weapon, 0));
  player.play(`${x > 0 ? 'right' : 'left'} 0.02, wait 0.3`);
  const foe = sim.sendIn({ x, fights: false });
  player.wait(0.2);
  foe.hurt({ damage: 0, launch: [0.2, 0.5], spin: 2, knockdown: true }, Math.sign(x), sim);
  for (let i = 0; i < 360 && !foe.floored; i++) player.wait(1 / 120);
  expect(foe.floored).toBe(true);
  return { player, foe };
}

describe.each([['right', 1], ['left', -1]] as const)('shooting somebody on the floor to the %s', (_, side) => {
  it.each(['gun', 'shotgun', 'rifle', 'sniper', 'assault'] as const)('hits him with the %s, near and far', weapon => {
    for (const x of [1, 1.8, 3, 5]) {
      const { player, foe } = overFallen(weapon, side * x);
      const frames = player.play('lightPunch, wait 0.4');
      expect(eventsOf(frames, 'shot').length).toBeGreaterThan(0);
      expect(eventsOf(frames, 'impact').some(({ material }) => material === 'flesh'), `${x} m`).toBe(true);
      expect(foe.health).toBeLessThan(100);
      expect(foe.action).toBe('down');
      expectIntact(player.frames);
    }
  });
});

it('finishes him off with a few of them', () => {
  const { player, foe } = overFallen('gun', 2);
  player.play('lightPunch, wait 0.35, lightPunch, wait 0.35, lightPunch, wait 0.35');
  expect(foe.dead).toBe(true);
});

it('takes whoever is on his feet first', () => {
  const { player, foe } = overFallen('gun', 1.6), other = player.sim.sendIn({ x: 3.5, fights: false });
  player.wait(0.1);
  player.play('lightPunch, wait 0.3');
  expect(other.health).toBeLessThan(100);
  expect(foe.health).toBe(100);
});

it('leaves the dead alone', () => {
  const { player, foe } = overFallen('gun', 2);
  foe.health = 0;
  const frames = player.play('lightPunch, wait 0.3');
  expect(eventsOf(frames, 'shot')).toHaveLength(1);
  expect(eventsOf(frames, 'impact').filter(({ material }) => material === 'flesh')).toHaveLength(0);
});

describe('with a sword, from the crouch', () => {
  const crouchedOver = (seed = 1, x = 0.7): ReturnType<typeof overFallen> => {
    const over = overFallen('sword', x, seed);
    over.player.hold('down', 0.4);
    return over;
  };
  const press = (player: Playtester, key: 'lightPunch' | 'heavyPunch', seconds = 2): Frame[] => [...player.hold(['down', key], 0.03), ...player.hold('down', seconds)];

  it.each([0.7, -0.7])('a quick one goes straight down into him, and hurts, %s m away', x => {
    for (const seed of [1, 2, 3, 4]) {
      const { player, foe } = crouchedOver(seed, x), { sim } = player;
      let upright = Infinity;
      player.hold(['down', 'lightPunch'], 0.03);
      for (let i = 0; i < 120; i++) {
        const frames = player.hold('down', 1 / 120);
        if (eventsOf(frames, 'stab').some(({ out }) => !out)) upright = Math.min(upright, Math.abs(sim.stickman.holding!.direction().x));
      }
      expect(upright).toBeLessThan(0.45);
      expect(foe.health).toBeLessThanOrEqual(45);
      expect(foe.dead).toBe(false);
      expect(foe.action).not.toBe('held');
      expectIntact(player.frames);
    }
  });

  it('two of them are enough, and he may get up in between', () => {
    const { player, foe } = crouchedOver();
    press(player, 'lightPunch', 0.7);
    press(player, 'lightPunch', 0.7);
    expect(foe.dead).toBe(true);
  });

  it('a slow one is the end of him, in more ways than one', () => {
    const ways = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const { player, foe } = crouchedOver(seed), { stickman } = player.sim;
      player.hold(['down', 'heavyPunch'], 0.03);
      ways.add(stickman.attack!.duel!.plan.name);
      player.hold('down', 2);
      expect(foe.dead).toBe(true);
      expect(stickman.attack).toBeNull();
      expect(stickman.action).toBe('duck');
      expectIntact(player.frames);
    }
    expect([...ways].sort()).toEqual(COUPS_DE_GRACE.map(({ name }) => name).sort());
  });

  it('takes the head off, and it rolls away', () => {
    const { player, foe } = crouchedOver(), { stickman } = player.sim, pick = stickman['pick'].bind(stickman);
    stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => (choices as readonly unknown[]) === COUPS_DE_GRACE ? COUPS_DE_GRACE.find(({ beheads }) => beheads) as T : pick(choices, suits);
    player.hold(['down', 'heavyPunch'], 0.03);
    for (let i = 0; i < 240 && foe.ragdoll.lost.length === 0; i++) player.hold('down', 1 / 120);
    expect(foe.ragdoll.lost).toEqual(['head']);
    const { head } = foe.ragdoll.bodies, from = head.getPosition().x, turned = head.getAngle();
    player.wait(1.5);
    const far = head.getPosition().x - from;
    expect(far).toBeGreaterThan(1.5);
    // round and round, rather than sliding on its ear
    expect(turned - head.getAngle()).toBeGreaterThan(0.7 * far / HEAD_RADIUS);
  });

  it('does not get up from under the blade', () => {
    const { player, foe } = crouchedOver();
    player.wait(0.9);
    player.hold('down', 0.4);
    player.hold(['down', 'heavyPunch'], 0.03);
    const over = player.sim.stickman.attack!.duel!;
    for (let i = 0; i < 120 && player.sim.stickman.attack?.duel === over && !foe.dead; i++) {
      player.hold('down', 1 / 120);
      expect(foe.action).toBe('down');
    }
    expect(foe.dead).toBe(true);
  });

  it('sees to somebody standing over him first', () => {
    const { player, foe } = crouchedOver();
    player.sim.sendIn({ x: 1.1, fights: false });
    player.hold('down', 0.1);
    press(player, 'heavyPunch', 0.5);
    expect(foe.health).toBe(100);
  });
});

describe.each(SHOTGUN_COUPS.map(duel => [duel.name, duel] as const))('with a shotgun from the crouch: %s', (_, duel) => {
  it.each([1, -1])('one round, and he is dead, side %i', side => {
    const { player, foe } = overFallen('shotgun', side * 0.7), { stickman } = player.sim, pick = stickman['pick'].bind(stickman);
    stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => (choices as readonly unknown[]) === SHOTGUN_COUPS ? duel as T : pick(choices, suits);
    const { rounds } = stickman.holding!;
    player.hold('down', 0.4);
    const frames = player.hold(['down', 'heavyPunch'], 0.03);
    for (let i = 0; i < 240 && !foe.dead; i++) frames.push(...player.hold('down', 1 / 120));
    frames.push(...player.hold('down', 1));
    expect(eventsOf(frames, 'shot')).toHaveLength(1);
    expect(eventsOf(frames, 'impact').some(({ material }) => material === 'flesh')).toBe(true);
    expect(stickman.holding!.rounds).toBe(rounds - 1);
    expect(foe.dead).toBe(true);
    expect(foe.ragdoll.headless).toBe(duel.obliterates === true);
    expect(eventsOf(frames, 'burst')).toHaveLength(duel.obliterates ? 1 : 0);
    expect(stickman.attack).toBeNull();
    expectIntact(player.frames);
  });
});
