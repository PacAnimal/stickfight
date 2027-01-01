import { describe, expect, it } from 'vitest';
import { Vec2 } from 'planck';
import { Playtester } from '../../src/sim/playtester.ts';
import { BONE_NAMES, type BoneName } from '../../src/sim/skeleton.ts';
import { MAX_HEALTH, type Stickman } from '../../src/sim/stickman.ts';
import { Door, type Item } from '../../src/sim/items.ts';
import { eventsOf, expectIntact } from './helpers.ts';

function swordsman(seed = 1, health = 1000): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false, seed }), { sim } = player;
  player.wait(0.2);
  sim.stickman.take(sim['lay']('sword', 0));
  const foe = sim.sendIn({ x: 1.05, fights: false, health });
  player.play('right 0.02, wait 0.4');
  return { player, foe };
}

// the ways to be cut, without waiting for a sword to find the right limb
function without(bone: Exclude<BoneName, 'torso'>, fights = false): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false }), { sim } = player, foe = sim.sendIn({ x: 0.9, fights });
  player.wait(0.3);
  foe.sever(bone, 1, sim);
  return { player, foe };
}

const worstJoint = ({ ragdoll }: Stickman): number => Math.max(...BONE_NAMES.map(name => ragdoll.gap(name)));

describe('a heavy blow with the sword', () => {
  it('takes off an arm or a leg now and then, never more than one', () => {
    let taken = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { player, foe } = swordsman(seed), severed = eventsOf(player.play('heavyPunch 0.05, wait 0.8'), 'sever');
      expect(severed.length).toBeLessThan(2);
      expect(foe.health).toBeLessThan(1000);
      expect(foe.ragdoll.lost).not.toContain('head');
      expect(foe.ragdoll.lost.length > 0).toBe(severed.length === 1);
      taken += severed.length;
    }
    expect(taken).toBeGreaterThan(6);
    expect(taken).toBeLessThan(24);
  });

  it.each([1, 2, 3])('takes the head off when it kills, seed %i', seed => {
    const { player, foe } = swordsman(seed, 5);
    // as far as the wall, for some
    player.play('heavyPunch 0.05, wait 3');
    expect(foe.dead).toBe(true);
    expect(foe.ragdoll.lost).toEqual(['head']);
    const { head, torso } = foe.ragdoll.bodies;
    expect(head.getPosition().y).toBeLessThan(0.3);
    expect(torso.getPosition().y).toBeLessThan(0.4);
  });

  it('is what it takes: a quick one cuts nothing off', () => {
    const { player, foe } = swordsman();
    player.play('lightPunch 0.05, wait 0.6');
    expect(foe.ragdoll.lost).toEqual([]);
  });
});

it('the player keeps all of his', () => {
  const { player } = swordsman(), { sim } = player;
  sim.stickman.hurt({ damage: 20, launch: [1, 1], spin: 1, knockdown: true }, -1, sim);
  player.wait(1);
  expect(sim.stickman.ragdoll.lost).toEqual([]);
});

describe.each(['nearThigh', 'farThigh', 'nearShin', 'farShin'] as const)('without his %s', bone => {
  it('never stands again', () => {
    const { player, foe } = without(bone, true);
    for (let i = 0; i < 40; i++) {
      player.wait(0.1);
      expect(foe.action).toBe('down');
    }
    expect(foe.ragdoll.standing() && foe.ragdoll.end('torso', 'end').y > 0.5).toBe(false);
    expect(worstJoint(foe)).toBeLessThan(0.1);
  });
});

describe.each(['nearUpperArm', 'nearForearm', 'farUpperArm', 'farForearm'] as const)('without his %s', bone => {
  it('has no more punches in him, only kicks', () => {
    const { player, foe } = without(bone, true), hits = eventsOf(player.wait(4), 'hit');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.filter(({ attack }) => attack.endsWith('Punch'))).toEqual([]);
    expect(worstJoint(foe)).toBeLessThan(0.1);
  });

  it('drops what he held', () => {
    const player = new Playtester({ props: false }), { sim } = player, foe = sim.sendIn({ x: 3, fights: false, armed: 'sword' });
    player.wait(0.2);
    foe.sever(bone, 1, sim);
    expect(foe.holding).toBeNull();
  });
});

describe('a hand with a pistol in it', () => {
  const gunman = (seed = 1): { player: Playtester; foe: Stickman } => {
    const player = new Playtester({ props: false, seed }), { sim } = player;
    player.wait(0.2);
    sim.stickman.take(sim['lay']('sword', 0));
    const foe = sim.sendIn({ x: 1.05, fights: false, armed: 'gun', health: 1000 });
    player.play('right 0.02, wait 0.4');
    return { player, foe };
  };
  const cutOff = (): { player: Playtester; foe: Stickman; gun: Item } => {
    const { player, foe } = gunman(), gun = foe.holding!;
    foe.sever('nearForearm', 1, player.sim);
    return { player, foe, gun };
  };
  const fromHand = ({ ragdoll }: Stickman, gun: Item): number => {
    const { x, y } = ragdoll.end('nearForearm', 'end'), { x: gx, y: gy } = gun.position();
    return Math.hypot(gx - x, gy - y);
  };

  it('is a good deal of what heavy cuts take, but not all', () => {
    const lost = Array.from({ length: 30 }, (_, seed) => {
      const { player, foe } = gunman(seed + 1);
      player.play('heavyPunch 0.05, wait 0.8');
      return foe.ragdoll.lost[0];
    });
    const hands = lost.filter(bone => bone === 'nearForearm').length;
    expect(hands).toBeGreaterThan(9);
    expect(hands).toBeLessThan(27);
  });

  it('flies off with the pistol still in it, and lands so', () => {
    const { player, foe, gun } = cutOff(), from = fromHand(foe, gun);
    expect(foe.holding).toBeNull();
    let top = 0;
    for (let i = 0; i < 240; i++) {
      player.wait(1 / 120);
      top = Math.max(top, gun.position().y);
      expect(Math.abs(fromHand(foe, gun) - from)).toBeLessThan(0.05);
    }
    expect(top).toBeGreaterThan(1.5);
    expect(gun.position().y).toBeLessThan(0.25);
    const { x } = gun.position();
    player.wait(1);
    expect(Math.abs(gun.position().x - x)).toBeLessThan(0.05);
  });

  it('gives it up to whoever picks it up', () => {
    const { player, foe, gun } = cutOff(), { stickman } = player.sim;
    player.wait(2);
    stickman.holding!.release();
    stickman.take(gun);
    player.wait(1);
    expect(gun.held).toBe(true);
    expect(fromHand(foe, gun)).toBeGreaterThan(0.3);
    expectIntact(player.frames.slice(-60));
  });

  it('leaves it behind when the body is taken away', () => {
    const { player, foe, gun } = cutOff();
    player.wait(2);
    gun.leave(foe.ragdoll);
    foe.ragdoll.destroy();
    player.sim['crew'] = [];
    player.wait(1);
    player.sim.stickman.take(gun);
    player.wait(0.5);
    expect(gun.held).toBe(true);
  });
});

describe('bleeding out', () => {
  it.each(['nearThigh', 'farUpperArm'] as const)('takes five seconds from full health, without his %s', bone => {
    const { player, foe } = without(bone);
    expect(foe.health).toBe(MAX_HEALTH);
    player.wait(4.9);
    expect(foe.dead).toBe(false);
    player.wait(0.2);
    expect(foe.dead).toBe(true);
    player.wait(1);
    expect(foe.action).toBe('down');
  });

  it('is no quicker for losing two', () => {
    const { player, foe } = without('nearForearm');
    foe.sever('farForearm', 1, player.sim);
    player.wait(2.5);
    expect(foe.health).toBeCloseTo(MAX_HEALTH / 2, 0);
  });
});

it.each(['farShin', 'nearUpperArm', 'head'] as const)('nothing props him up once he has lost his %s and his strength', bone => {
  for (let seed = 1; seed <= 12; seed++) {
    const player = new Playtester({ props: false, seed }), { sim } = player, foe = sim.sendIn({ x: 1.4 });
    player.wait(0.2 + seed / 9);
    if (bone !== 'farShin') foe.health = 0.1;
    foe.sever(bone, 1, sim);
    player.wait(3);
    expect(foe.ragdoll.end('torso', 'start').y, `seed ${seed}`).toBeLessThan(0.55);
  }
});

it('what is cut off falls to the floor and stays there', () => {
  const { player, foe } = without('nearUpperArm'), arm = foe.ragdoll.bodies.nearForearm;
  player.wait(3);
  expect(arm.getPosition().y).toBeLessThan(0.2);
  const { x } = arm.getPosition();
  player.wait(1);
  expect(Math.abs(arm.getPosition().x - x)).toBeLessThan(0.05);
});

it('lets go of a wall the arm he aims with has caught on', () => {
  const player = new Playtester({ props: false }), { sim } = player, { ragdoll } = sim.stickman;
  player.wait(0.5);
  const arm = ragdoll.bodies.nearForearm, { x, y } = ragdoll.end('nearUpperArm', 'end');
  // caught on the far side of the wall over an open door
  sim['addDoor'](sim['ground'], x + 0.3, y - 0.8 - Door.height, y + 2);
  sim.doors.at(-1)!.kickOpen();
  arm.setPosition(new Vec2(x + 0.6, y));
  // aiming, whatever he is doing
  Object.defineProperty(ragdoll, 'swinging', { get: () => BONE_NAMES, set: () => {} });
  let caught = 0;
  for (let i = 0; i < 40; i++) {
    // on his way up
    for (const body of ragdoll.all()) if (body !== arm) body.setLinearVelocity(new Vec2(0, 3));
    player.wait(1 / 120);
    if (arm.getPosition().x > x + 0.3) caught++;
  }
  // back on his side of it at once, not dragged along after him
  expect(caught / 120).toBeLessThan(0.05);
});
