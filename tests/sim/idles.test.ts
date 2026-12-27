import { describe, expect, it } from 'vitest';
import { belongings } from '../../src/render/shapes.ts';
import { IDLES, type Idle } from '../../src/sim/idles.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

function idling(idle: Idle, weapon: ItemKind | null = null): { player: Playtester; him: Stickman } {
  const player = new Playtester({ props: false }), him = player.sim.stickman;
  if (weapon) him.take(player.sim['lay'](weapon, 0));
  player.wait(0.6);
  if (idle.when === 'hatted') him.hat = 'head';
  if (idle.when === 'smoking') him.cigarette = { lit: true, burnt: 5 };
  him['showing'] = { taunt: idle, time: 0 };
  him['startBlend'](0.18);
  return { player, him };
}
const called = (wanted: string): Idle => Object.values(IDLES).flat().find(({ name }) => name === wanted)!;

const HANDS: [keyof typeof IDLES, ItemKind | null][] = [['fists', null], ['pistol', 'gun'], ['long', 'rifle'], ['long', 'shotgun'], ['blade', 'sword']];
describe('what he gets up to', () => {
  it.each(HANDS.flatMap(([hands, weapon]) => IDLES[hands].map(idle => [idle.name, weapon, idle] as const)))('%s, with %s', (_, weapon, idle) => {
    const { player, him } = idling(idle, weapon), from = player.now.time;
    while (him.taunting) player.wait(1 / 60);
    expect(player.now.time - from).toBeCloseTo(idle.seconds, 1);
    expect(him.hat).toBe(null);
    player.wait(1);
    expectStanding(player.now);
    expectIntact(player.frames);
    expect(him.holding?.kind ?? null).toBe(weapon);
  });

  it.each([undefined, 'sword', 'gun', 'shotgun', 'rifle', 'bat', 'extinguisher'] as const)('keeps finding something to do for minutes on end, with %s', weapon => {
    const player = new Playtester({ props: false }), { sim } = player, him = sim.stickman;
    if (weapon) him.take(sim['lay'](weapon, 0));
    let times = 0;
    for (let i = 0, was = false; i < 120 * 60; i++, was = him.taunting) {
      player.wait(1 / 60);
      if (him.taunting && !was) times++;
    }
    expect(times).toBeGreaterThan(2);
  });

  it('sits on the floor to sleep, not above it', () => {
    const { player, him } = idling(called('Forty winks'));
    player.wait(4);
    expect(him.ragdoll.end('torso', 'end').y).toBeLessThan(0.16);
    expect(him.trinket?.what).toBe('sleep');
    expect(him.action).toBe('idle');
    player.play('right 0.6');
    expect(him.taunting).toBe(false);
    player.wait(1);
    expectStanding(player.now);
  });

  it('spins the gun all the way round, and never back again', () => {
    const { player, him } = idling(called('Gunslinger'), 'gun'), gun = him.holding!;
    let turned = 0, back = 0, was = gun.body.getAngle();
    for (let i = 0; i < 400; i++) {
      player.wait(1 / 120);
      const now = gun.body.getAngle(), turn = Math.atan2(Math.sin(now - was), Math.cos(now - was));
      turned += turn;
      if (i > 180) back += Math.max(0, turn);
      was = now;
    }
    expect(Math.abs(turned)).toBeGreaterThan(3.6 * 2 * Math.PI);
    expect(back).toBeLessThan(Math.PI);
  });
});

describe('a cigarette', () => {
  const smoking = (): { player: Playtester; him: Stickman } => {
    const lit = idling(called('Light'));
    lit.player.wait(1);
    expect(lit.him.cigarette).toEqual({ lit: false, burnt: 0 });
    lit.player.wait(3.4);
    return lit;
  };

  it('stays lit in his mouth whatever he does, until there is nothing left', () => {
    const { player, him } = smoking(), before = belongings(him).length;
    player.play('right+run 1, up 0.3, wait 1, down 0.5, lightPunch 0.05, wait 1, heavyKick 0.05, wait 1');
    expect(him.cigarette!.lit).toBe(true);
    expect(belongings(him)).toHaveLength(before);
    expect(Math.hypot(him.ember.x - him.ragdoll.end('head', 'end').x, him.ember.y - him.ragdoll.end('head', 'end').y)).toBeLessThan(0.34);
    expect(eventsOf(player.frames, 'smoke').length).toBeGreaterThan(15);
    him['bored'] = -Infinity;
    player.wait(90);
    expect(him.cigarette).toBe(null);
  });

  it('goes out when he dies', () => {
    const { player, him } = smoking();
    him.hurt({ damage: 500, launch: [2, 1], spin: 1, knockdown: true }, -1, player.sim);
    player.wait(0.1);
    expect(him.cigarette).toBe(null);
  });

  it('is put away again when he never got to light it', () => {
    const { player, him } = idling(called('Light'));
    player.wait(1);
    player.play('right 0.4');
    expect(him.cigarette).toBe(null);
    expect(eventsOf(player.frames, 'idle')).toEqual([]);
  });
});

describe('a hat', () => {
  it('stays on when he has better things to do, until somebody knocks it off', () => {
    const { player, him } = idling(called('Hat'));
    player.wait(2.4);
    player.play('right 0.6, up 0.2, wait 1.2');
    expect(him.hat).toBe('head');
    him.hurt({ damage: 1, launch: [1, 0], spin: 0, knockdown: false }, -1, player.sim);
    player.wait(0.1);
    expect(him.hat).toBe(null);
    expect(eventsOf(player.frames, 'hat')).toHaveLength(1);
  });

  it('is dropped if he still has it in his hand', () => {
    const { player, him } = idling(called('Hat'));
    player.wait(0.8);
    expect(him.hat).toBe('hand');
    player.play('right 0.2');
    expect(him.hat).toBe(null);
    expect(eventsOf(player.frames, 'hat')).toHaveLength(1);
  });
});
