import { describe, expect, it } from 'vitest';
import { BACK_KICK, BULLET_LEAN, DIVE_SHOT, FOUND, GUN_KATAS, PUSHED_OFF, type Move } from '../../src/sim/attacks.ts';
import { RISES } from '../../src/sim/rises.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import type { Stretch } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding, expectUpright } from './helpers.ts';

function armed(weapon: ItemKind | null): Playtester {
  const player = new Playtester({ props: false }), { sim } = player;
  if (weapon) sim.stickman.take(sim['lay'](weapon, 0));
  player.wait(0.5);
  return player;
}
const against = (player: Playtester, x: number): Stickman => {
  const foe = player.sim.sendIn({ x, fights: false });
  player.wait(0.4);
  return foe;
};
const moving = ({ sim }: Playtester): Move | undefined => sim.stickman.attack?.strikes[0]?.move;

// a wall to the right of him, and a drop on the far side of it
function walled(height: number): Playtester {
  const player = new Playtester({ props: false }), stretch: Partial<Stretch> = {
    grounds: [{ from: 0.8, to: 7, y: height }], platforms: [], things: [], posts: [],
    ledges: [{ x: 0.8, y: height, side: 1, wall: true }, { x: 7, y: height, side: -1, wall: true }],
  };
  player.sim['build'](stretch);
  player.wait(0.2);
  return player;
}

it('kicks somebody behind him without turning round', () => {
  const player = armed(null), foe = against(player, -0.8);
  player.play('heavyKick 0.02');
  expect(moving(player)).toBe(BACK_KICK);
  player.wait(0.5);
  expect(player.sim.stickman.ragdoll.facing).toBe(1);
  expect(foe.action).toBe('down');
  player.wait(1.5);
  expectStanding(player.now);
  expectIntact(player.frames);
});

it('knows two forms of gun kata, and never has both arms straight out', () => {
  const seen = new Set<Move>();
  for (let i = 0; i < 4; i++) {
    const player = new Playtester({ props: false, seed: i + 1 }), { sim } = player;
    sim.stickman.take(sim['lay']('gun', 0));
    against(player, 2.2);
    against(player, -2.2);
    player.play('heavyPunch 0.02');
    seen.add(moving(player)!);
    player.wait(0.1);
    while (moving(player)?.kata) {
      const { farUpperArm: upper, farForearm: fore } = sim.stickman.target;
      expect(Math.abs(upper + 90) < 25 && Math.abs(fore + 90) < 25).toBe(false);
      player.wait(1 / 60);
    }
  }
  expect(seen).toEqual(new Set(GUN_KATAS));
});

describe('a dive with a pistol', () => {
  it('fires for every press until he lands, and rolls out of it', () => {
    const player = armed('gun');
    against(player, 5.5);
    player.play('right+run 0.6, right+up 0.2, right+lightPunch 0.02');
    expect(moving(player)).toBe(DIVE_SHOT);
    player.play('right 0.25, right+lightPunch 0.02, right 0.2');
    expect(eventsOf(player.frames, 'shot')).toHaveLength(2);
    player.wait(0.45);
    expect(player.frames.some(({ action }) => action === 'rise')).toBe(true);
    player.wait(1);
    expectUpright(player.now);
    expectIntact(player.frames);
  });

  it('takes a run', () => {
    const player = armed('gun');
    against(player, 3);
    player.play('right 0.4, right+up 0.2, right+lightPunch 0.02');
    expect(moving(player)).not.toBe(DIVE_SHOT);
  });
});

describe('throwing the sword', () => {
  it('is for somebody he can see but not reach', () => {
    const player = armed('sword'), foe = against(player, 4);
    player.play('interact 0.02, wait 1');
    expect(player.sim.stickman.holding).toBe(null);
    expect(foe.health).toBe(60);
    expectIntact(player.frames);
  });

  it.each([null, 1])('is not for nobody, or somebody within reach: %s', x => {
    const player = armed('sword');
    if (x) against(player, x);
    player.play('interact 0.02, wait 1');
    expect(player.sim.stickman.holding?.kind).toBe('sword');
  });
});

it('kicks off the wall he hangs from', () => {
  const player = walled(2.5);
  player.play('right 0.3, right+up 0.15, wait 0.8');
  expect(player.now.action).toBe('hang');
  const from = player.now.centre.x;
  player.play('heavyKick 0.02, wait 2');
  expect(player.now.centre.x).toBeLessThan(from - 0.8);
  expectStanding(player.now);
  expectIntact(player.frames);
});

it('goes over a chest-high edge heels first', () => {
  const player = walled(1.05);
  player.sim.stickman['pickRise'] = () => RISES.find(({ name }) => name === 'handspring')!;
  player.play('right 0.3, right+up 0.05, wait 2');
  expect(player.now.centre.y).toBeGreaterThan(1.8);
  expectStanding(player.now);
  expectIntact(player.frames);
});

it('kicks somebody at an edge over it', () => {
  const player = walled(2.5), { sim } = player;
  player.play('right 0.3, right+up 0.15, wait 0.8, up 3, wait 0.4');
  player.goTo(5.6);
  const foe = sim.sendIn({ x: 6.4, y: 3.9, fights: false });
  player.wait(0.6);
  player.play('heavyKick 0.02');
  expect(moving(player)).toBe(PUSHED_OFF);
  player.wait(1.5);
  expect(foe.ragdoll.centre().x).toBeGreaterThan(7);
  expect(foe.ragdoll.centre().y).toBeLessThan(1);
});

it('goes on from one head to the next', () => {
  const player = armed(null), first = against(player, 2.2), second = against(player, 3.9), over = new Set<Stickman | null>();
  player.play('right 0.45, right+up 0.2, interact 0.02');
  for (let i = 0; i < 20; i++) {
    if (moving(player)?.vaults) over.add(player.sim.stickman.attack!.foe);
    player.play('wait 0.03, interact 0.02');
  }
  expect(over).toEqual(new Set([first, second]));
  player.wait(1);
  expectIntact(player.frames);
});

it('leans under a bullet that is on its way', () => {
  const player = armed(null), { sim } = player, gunman = sim.sendIn({ x: 3.6, armed: 'gun' });
  while (!gunman.sights) player.wait(1 / 60);
  player.wait(0.5);
  player.play('taunt 0.02');
  expect(sim.stickman['showing']!.taunt).toBe(BULLET_LEAN);
  player.wait(1);
  expect(eventsOf(player.frames, 'shot')).toHaveLength(1);
  expect(sim.stickman.health).toBe(100);
  expectIntact(player.frames);
});

it('holds up what he found, now and then', () => {
  let held = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const player = new Playtester({ props: false, seed }), { sim } = player;
    sim['lay']('sword', 0.3);
    player.play('wait 0.5, down 0.2, down+interact 0.02, down 0.6, wait 0.5');
    expect(sim.stickman.holding?.kind).toBe('sword');
    if (sim.stickman['showing']?.taunt === FOUND) held++;
  }
  expect(held).toBeGreaterThan(0);
  expect(held).toBeLessThan(10);
});

it('shows off with a sword in front of a gun, once', () => {
  const player = armed('gun'), swordsman = player.sim.sendIn({ x: 5, armed: 'sword' });
  let shows = 0, was = false;
  for (let i = 0; i < 300; i++) {
    player.wait(1 / 60);
    if (swordsman.taunting && !was) shows++;
    was = swordsman.taunting;
  }
  expect(shows).toBe(1);
});

it('sways on his feet when one more would do it', () => {
  const player = armed(null), foe = player.sim.sendIn({ x: 1.5, fights: false, health: 10 }), torso: number[] = [];
  player.wait(0.5);
  for (let i = 0; i < 150; i++) {
    player.wait(1 / 60);
    torso.push(foe.ragdoll.pose().torso);
  }
  expect(Math.max(...torso) - Math.min(...torso)).toBeGreaterThan(15);
  expect(foe.action).toBe('idle');
});
