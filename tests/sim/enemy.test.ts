import { describe, expect, it } from 'vitest';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { MAX_HEALTH } from '../../src/sim/stickman.ts';
import { ATTACK_KINDS, type AttackKind } from '../../src/sim/attacks.ts';
import { eventsOf, expectIntact, expectStanding, pickUp, type EventOf } from './helpers.ts';

const facingOff = (): Playtester => new Playtester({ props: false, enemy: { x: 0.95, fights: false } });
const actions = (frames: Frame[]): string[] => frames.map(f => f.enemy!.action).filter((a, i, all) => a !== all[i - 1]);

describe.each(['right', 'left'] as const)('hitting an enemy on the %s', side => {
  const sign = side === 'right' ? 1 : -1;
  const strike = (kind: AttackKind): Playtester => {
    const player = new Playtester({ props: false, enemy: { x: sign * 0.95, fights: false } });
    player.hold(side, 0.05);
    player.wait(0.3);
    player.tap(kind);
    player.wait(0.6);
    return player;
  };

  it.each(ATTACK_KINDS)('a single %s staggers him', kind => {
    const player = strike(kind);
    expect(eventsOf(player.frames, 'hit')).toMatchObject([{ attack: kind, material: 'flesh' }]);
    expect(player.now.enemy!.health).toBeLessThan(MAX_HEALTH);
    expect(actions(player.frames)).toContain('hurt');
    expect(actions(player.frames)).not.toContain('down');
    expectIntact(player.frames);
  });

  it.each(ATTACK_KINDS)('a few of %s send him flying, and he gets up again', kind => {
    const player = new Playtester({ props: false, enemy: { x: sign * 0.95, fights: false } });
    player.hold(side, 0.05);
    player.wait(0.3);
    const hits = (): EventOf<'hit'>[] => eventsOf(player.frames, 'hit');
    for (let i = 0; i < 8 && !hits().some(h => h.thrown); i++) {
      while (sign * (player.now.enemy!.centre.x - player.now.centre.x) > 0.95) player.hold(side, 0.02);
      player.tap(kind);
      player.wait(0.6);
    }
    expect(hits().findIndex(h => h.thrown)).toBeGreaterThan(0);
    const { x } = player.now.centre;
    player.wait(1);
    expect(sign * (player.now.enemy!.centre.x - x)).toBeGreaterThan(2.5);
    player.wait(5);
    expect(actions(player.frames).slice(-3)).toEqual(['down', 'rise', 'idle']);
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

it('kills him with three bullets, and he stays down', () => {
  const player = new Playtester({ enemy: { x: -4, fights: false } });
  player.sim.doors[0]!.kickOpen();
  pickUp(player, 'gun');
  player.play('left 0.3, wait 0.4');
  for (let i = 0; i < 3; i++) player.play('lightPunch, wait 0.8');
  expect(eventsOf(player.frames, 'impact').filter(e => e.material === 'flesh')).toHaveLength(3);
  expect(player.now.enemy).toMatchObject({ health: 0, action: 'down' });
  expectIntact(player.frames);
});

it('sends in another once he is dead, leaving the body where it fell', () => {
  const player = facingOff();
  player.wait(0.3);
  const first = player.sim.enemy!;
  first.hurt({ damage: MAX_HEALTH, launch: [2, 2], spin: 0, knockdown: true }, 1, player.sim);
  player.wait(5);
  expect(player.sim.enemy).not.toBe(first);
  expect(player.sim.fallen).toEqual([first]);
  expect(player.now.enemy!.health).toBe(MAX_HEALTH);
});

it('is solid again when he is hit on his way up', () => {
  const player = facingOff(), figure = player.sim.enemy!, blow = { damage: 5, launch: [0, 0] as [number, number], spin: 0 };
  player.wait(0.3);
  figure.hurt({ ...blow, launch: [2, 2], knockdown: true }, 1, player.sim);
  for (let i = 0; i < 1000 && figure.action !== 'rise'; i++) player.wait(1 / 120);
  player.wait(0.3);
  figure.hurt({ ...blow, knockdown: false }, 1, player.sim);
  expect(figure.action).toBe('hurt');
  player.wait(2);
  expect(figure.ragdoll.lying).toBe(false);
  expectIntact(player.frames);
});

describe('fighting back', () => {
  const brawl = (seconds: number): Playtester => {
    const player = new Playtester({ props: false, enemy: { x: 2, fights: true } });
    player.wait(seconds);
    return player;
  };

  it('walks up and hits', () => {
    const player = brawl(6);
    expect(eventsOf(player.frames, 'hit').length).toBeGreaterThan(1);
    expect(player.now.health).toBeLessThan(MAX_HEALTH);
    expectIntact(player.frames);
  });

  it('beats him down, and he gets back in the ring', () => {
    const player = brawl(40);
    expect(Math.min(...player.frames.map(f => f.health))).toBe(0);
    const died = player.frames.findIndex(f => f.health === 0);
    expect(player.frames.slice(died).some(f => f.health === MAX_HEALTH)).toBe(true);
    expectIntact(player.frames);
  });

  it('leaves him be until he comes close', () => {
    const player = new Playtester({ props: false, enemy: { x: 5, fights: true } });
    player.wait(5);
    expect(player.now.enemy!.centre.x).toBeCloseTo(5, 0);
  });
});

it.each([-0.2, 0, 0.2])('nobody rides on somebody else\'s head, dropping in %f m beside him', offset => {
  const player = new Playtester({ props: false });
  player.wait(0.2);
  const dropped = player.sim.sendIn({ x: player.now.centre.x + offset, y: 4, fights: false });
  player.wait(1.2);
  expect(dropped.grounded).toBe(true);
  expect(dropped.ragdoll.centre().y).toBeLessThan(1.1);
  expectIntact(player.frames);
});

it('somebody hit in mid-air falls instead of reeling up there', () => {
  const player = new Playtester({ props: false });
  player.wait(0.2);
  const { sim } = player, dropped = sim.sendIn({ x: player.now.centre.x, y: 5, fights: false });
  player.wait(0.2);
  dropped.hurt({ damage: 5, launch: [0.3, 0], spin: 0, knockdown: false }, 1, sim);
  expect(dropped.action).toBe('down');
  player.wait(1.5);
  expect(dropped.ragdoll.centre().y).toBeLessThan(1.1);
  expectIntact(player.frames);
});

it('the floor grips somebody knocked down in the middle of a stride', () => {
  const player = new Playtester({ props: false });
  player.wait(0.2);
  player.play('run 0.05, right 1');
  const { sim } = player, friction = (): number => sim.stickman.ragdoll.bodies.nearShin.getFixtureList()!.getFriction();
  expect(friction()).toBe(0);
  sim.stickman.hurt({ damage: 5, launch: [4, 1], spin: 1, knockdown: true }, 1, sim);
  player.wait(0.2);
  expect(sim.stickman.action).toBe('down');
  expect(friction()).toBeGreaterThan(0.2);
});

it.each([0, 0.1, 0.2])('nobody stands on a head, dropped %s m to the side of it', offset => {
  const player = new Playtester({ props: false });
  player.wait(0.2);
  const dropped = player.sim.sendIn({ x: player.now.centre.x + offset, y: 4, fights: false });
  player.wait(0.2);
  expect(dropped.action).toBe('air');
  for (let step = 0; step < 240; step++) {
    player.wait(1 / 120);
    if (dropped.action === 'idle' || dropped.action === 'land') expect(dropped.ragdoll.clearance()).toBeLessThan(0.3);
  }
  expect(dropped.grounded).toBe(true);
  expectIntact(player.frames);
});

describe('a weapon on the floor', () => {
  it.each(['sword', 'gun', 'shotgun', 'rifle'] as const)('is picked up by an enemy who has none: %s', kind => {
    const player = new Playtester({ props: false }), { sim } = player, foe = sim.sendIn({ x: 6 });
    (sim as unknown as { lay(kind: string, x: number): void }).lay(kind, 4.5);
    player.wait(3);
    expect(foe.holding?.kind).toBe(kind);
    expect(eventsOf(player.frames, 'pickup')).toMatchObject([{ item: kind }]);
    expectIntact(player.frames);
  });

  it('is his to use, also when somebody else dropped it', () => {
    const player = new Playtester({ props: false }), { sim } = player, first = sim.sendIn({ x: 5, armed: 'gun', fights: false }), foe = sim.sendIn({ x: 6.5 });
    player.wait(0.5);
    first.health = 0;
    first.hurt({ damage: 1, launch: [0, 0], spin: 0, knockdown: true }, 1, sim);
    const frames = player.wait(6);
    expect(foe.holding?.kind).toBe('gun');
    expect(eventsOf(frames, 'shot').length).toBeGreaterThan(0);
  });

  it('is left alone when the player is in the way', () => {
    const player = new Playtester({ props: false }), { sim } = player, foe = sim.sendIn({ x: 3 });
    (sim as unknown as { lay(kind: string, x: number): void }).lay('sword', -0.6);
    player.wait(1.2);
    expect(foe.stooping).toBe(false);
    expect(foe.holding).toBeNull();
  });

  it('is nothing for somebody who has one, or no arms', () => {
    const player = new Playtester({ props: false }), { sim } = player, foe = sim.sendIn({ x: 6, armed: 'sword' });
    (sim as unknown as { lay(kind: string, x: number): void }).lay('gun', 4.5);
    player.wait(3);
    expect(foe.holding?.kind).toBe('sword');
  });
});
