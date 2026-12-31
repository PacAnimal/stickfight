import { describe, expect, it } from 'vitest';
import { belongings } from '../../src/render/shapes.ts';
import { IDLES, type Idle } from '../../src/sim/idles.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import type { Keepsake } from '../../src/sim/keepsake.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding, expectUpright } from './helpers.ts';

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

const HANDS: [keyof typeof IDLES, ItemKind | null][] = [['fists', null], ['pistol', 'gun'], ['long', 'rifle'], ['long', 'assault'], ['long', 'shotgun'], ['blade', 'sword']];
describe('what he gets up to', () => {
  it.each(HANDS.flatMap(([hands, weapon]) => IDLES[hands].map(idle => [idle.name, weapon, idle] as const)))('%s, with %s', (_, weapon, idle) => {
    const { player, him } = idling(idle, weapon), from = player.now.time;
    while (him.taunting) player.wait(1 / 60);
    expect(player.now.time - from).toBeCloseTo(idle.seconds, 1);
    expect(him.hat).toBe(idle.name === 'Hat' || idle.when === 'hatted' ? 'head' : null);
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

  it('moonwalks backwards with his feet on the floor, then back to about where he was', () => {
    const { player, him } = idling(called('Moonwalk')), from = him.ragdoll.centre().x, facing = him.ragdoll.facing;
    let furthest = 0;
    while (him.taunting) {
      player.wait(1 / 60);
      furthest = Math.max(furthest, -facing * (him.ragdoll.centre().x - from));
      // gliding, never lifted off the floor
      expect(Math.min(him.ragdoll.end('nearFoot', 'end').y, him.ragdoll.end('farFoot', 'end').y)).toBeLessThan(him.ragdoll.floor().height + 0.12);
    }
    expect(furthest).toBeGreaterThan(0.6);
    expect(Math.abs(him.ragdoll.centre().x - from)).toBeLessThan(0.5);
    expect(him.ragdoll.facing).toBe(facing);
    expectStanding(player.now);
  });

  it('only moonwalks where there is room behind him', () => {
    const player = new Playtester({ props: false }), { sim } = player, him = sim.stickman;
    sim.build({ walls: [{ x: him.ragdoll.centre().x - him.ragdoll.facing * 0.8, y: 0, top: 4 }] });
    player.wait(0.6);
    const chosen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      him['bored'] = 99;
      player.wait(1 / 60);
      if (him['showing']) chosen.add(him['showing'].taunt.name ?? '');
      him['showing'] = null;
    }
    expect(chosen.size).toBeGreaterThan(3);
    expect(chosen.has('Moonwalk')).toBe(false);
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

function knockedOff(player: Playtester): void {
  player.sim.stickman.hurt({ damage: 20, launch: [1.5, 1], spin: 1, knockdown: true }, -1, player.sim);
  player.play('wait 1.5, up 0.1, wait 2.5');
}

function reachFor(player: Playtester, { body }: Keepsake): void {
  const { x } = body.getPosition();
  if (Math.abs(x - player.now.centre.x) > 0.25) player.goTo(x);
  player.play('wait 0.4, down 0.4, down+interact 0.1, down 0.6, wait 0.6');
}

describe('exercise', () => {
  it('has him on his hands and toes, chest to the floor and up again', () => {
    const { player, him } = idling(called('Push-ups')), chests: number[] = [];
    player.wait(1.6);
    for (let i = 0; i < 40; i++) {
      player.wait(0.1);
      const { ragdoll } = him, hand = ragdoll.end('nearForearm', 'end').y, toes = ragdoll.end('nearFoot', 'end').y;
      chests.push(ragdoll.end('torso', 'start').y);
      expect(hand).toBeLessThan(0.2);
      expect(toes).toBeLessThan(0.2);
    }
    expect(Math.min(...chests)).toBeLessThan(0.5);
    expect(Math.max(...chests)).toBeGreaterThan(0.7);
  });

  it('has him flat on his back, and up to his knees', () => {
    const { player, him } = idling(called('Sit-ups')), necks: number[] = [];
    player.wait(2);
    for (let i = 0; i < 60; i++) {
      player.wait(0.1);
      necks.push(him.ragdoll.end('torso', 'start').y);
      expect(him.ragdoll.end('torso', 'end').y).toBeLessThan(0.2);
    }
    expect(Math.min(...necks)).toBeLessThan(0.25);
    expect(Math.max(...necks)).toBeGreaterThan(0.5);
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

  it('falls out of his mouth when he dies', () => {
    const { player, him } = smoking();
    him.hurt({ damage: 500, launch: [2, 1], spin: 1, knockdown: true }, -1, player.sim);
    player.wait(0.1);
    expect(him.cigarette).toBe(null);
    expect(player.sim.dropped.map(({ kind }) => kind)).toEqual(['cigarette']);
  });

  it('burns on where it fell, and is worth picking up until it has burnt down', () => {
    const { player, him } = smoking(), { burnt } = him.cigarette!;
    knockedOff(player);
    const [stub] = player.sim.dropped;
    expect(stub!.burnt).toBeGreaterThan(burnt);
    reachFor(player, stub!);
    expect(him.cigarette!.lit).toBe(true);
    expect(him.cigarette!.burnt).toBeGreaterThan(burnt + 2);
    knockedOff(player);
    him['bored'] = -Infinity;
    player.wait(90);
    expect(player.sim.dropped).toEqual([]);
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
    player.wait(0.6);
    expect(him.hat).toBe('head');
    him.hurt({ damage: 20, launch: [1, 0], spin: 0, knockdown: false }, -1, player.sim);
    player.wait(0.1);
    expect(him.hat).toBe(null);
    expect(eventsOf(player.frames, 'hat')).toHaveLength(1);
  });

  it('lies where it fell until he puts it on again', () => {
    const { player, him } = idling(called('Hat'));
    player.wait(4.6);
    expect(him.hat).toBe('head');
    knockedOff(player);
    const [hat] = player.sim.dropped, { x, y } = hat!.body.getPosition();
    expect(him.hat).toBe(null);
    expect(y).toBeLessThan(0.2);
    player.wait(1);
    expect(hat!.body.getPosition().x).toBeCloseTo(x, 1);
    reachFor(player, hat!);
    expect(him.hat).toBe('head');
    expect(player.sim.dropped).toEqual([]);
    expectUpright(player.now);
  });

  it('is put on without letting go of the gun', () => {
    const { player, him } = idling(called('Rack'), 'gun');
    him['showing'] = null;
    him.hat = 'head';
    him.hurt({ damage: 20, launch: [1, 0], spin: 0, knockdown: false }, -1, player.sim);
    player.wait(1);
    reachFor(player, player.sim.dropped[0]!);
    expect(him.hat).toBe('head');
    expect(him.holding?.kind).toBe('gun');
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
