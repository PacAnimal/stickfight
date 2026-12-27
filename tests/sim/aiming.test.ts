import { describe, expect, it } from 'vitest';
import type { ItemKind } from '../../src/sim/items.ts';
import { GUN_SHOVES } from '../../src/sim/attacks.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { JankWatch } from '../../tools/jank.ts';
import { eventsOf, expectIntact } from './helpers.ts';

const GUNS = ['gun', 'shotgun', 'rifle', 'sniper', 'assault'] as const;
const LONG_GUNS = ['shotgun', 'rifle'] as const;

function armed(kind: ItemKind): Playtester {
  const player = new Playtester({ props: false });
  player.sim.stickman.take(player.sim['lay'](kind, 0));
  player.wait(0.4);
  return player;
}
// how far the barrel points past him, metres
function off({ sim }: Playtester, figure: Stickman): number {
  const gun = sim.stickman.holding!, from = gun.position(), along = gun.direction(), at = figure.aimPoint('chest');
  const ahead = (at.x - from.x) * along.x + (at.y - from.y) * along.y;
  return ahead > 0 ? Math.abs((at.x - from.x) * along.y - (at.y - from.y) * along.x) : Infinity;
}

describe.each(GUNS)('with a %s', kind => {
  it('is on the closest one, then on one who is down, and relaxed with nobody there', () => {
    const player = armed(kind), { sim } = player;
    const level = sim.stickman.holding!.direction().y;
    const near = sim.sendIn({ x: 3, fights: false }), far = sim.sendIn({ x: 5, fights: false });
    player.wait(0.8);
    expect(off(player, near)).toBeLessThan(0.25);
    near.hurt({ damage: 1, launch: [0, 1], spin: 2, knockdown: true }, 1, sim);
    player.wait(0.6);
    expect(off(player, far)).toBeLessThan(0.25);
    far.hurt({ damage: 999, launch: [1, 1], spin: 2, knockdown: true }, 1, sim);
    player.wait(0.5);
    expect(near.floored).toBe(true);
    expect(off(player, near)).toBeLessThan(0.3);
    near.hurt({ damage: 999, launch: [1, 1], spin: 2, knockdown: true }, 1, sim);
    player.wait(1);
    expect(sim.stickman.holding!.direction().y).toBeCloseTo(level, 0);
  });

  it('follows somebody who jumps down, and hits him on the way', () => {
    for (const x of [2, 3.5]) {
      const player = armed(kind), { sim } = player, foe = sim.sendIn({ x, y: 4.6, fights: false });
      player.wait(0.25);
      for (let i = 0; i < 20; i++) {
        player.wait(1 / 60);
        expect(off(player, foe), `${x} m, ${i}`).toBeLessThan(0.45);
      }
      const falling = foe.action === 'air', [hit] = eventsOf(player.play('lightPunch 0.05, wait 0.15'), 'impact');
      expect(falling || foe.ragdoll.centre().y > 1).toBe(true);
      expect(hit).toMatchObject({ material: 'flesh' });
      expectIntact(player.frames);
    }
  });
});

it.each(GUNS)('stays on somebody shot out of the air with a %s, and hits him again before he lands', kind => {
  for (const x of [2, 3.5]) {
    const player = armed(kind), { sim } = player, foe = sim.sendIn({ x, y: 4.6, fights: false, health: 1000 });
    player.wait(0.25);
    // in the chest, or a shotgun may kill him at once
    foe.shot('chest', foe.ragdoll.bodies.torso, 1, sim);
    player.wait(STEP);
    expect(foe.action, `${x} m`).toBe('down');
    const { health } = foe, watch = new JankWatch();
    for (let i = 0; i < 120 && !foe.floored && foe.health === health; i++) {
      player.hold(i % 12 ? [] : 'lightPunch', STEP);
      watch.look(sim);
      expect(sim.stickman['watched'], `${x} m, ${i}`).toBe(foe);
    }
    expect(foe.floored, `${x} m`).toBe(false);
    expect(foe.health, `${x} m`).toBeLessThan(health);
    expect(watch.found).toEqual([]);
    expectIntact(player.frames);
  }
});

describe.each(LONG_GUNS)('somebody right up against him, with a %s', kind => {
  it.each(GUN_SHOVES.map((shove, i) => [i, shove] as const))('gets something else first, and a bullet if he is still there, way %i', (_, shove) => {
    for (const side of [1, -1]) for (const away of [0.45, 0.55, 0.65]) {
      const player = armed(kind), { sim } = player, { stickman } = sim, foe = sim.sendIn({ x: side * away, fights: false, health: 1000 }), pick = stickman['pick'].bind(stickman);
      stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => (choices as readonly unknown[]) === GUN_SHOVES ? shove as T : pick(choices, suits);
      if (side < 0) player.play('left 0.03');
      player.wait(0.4);
      const { rounds } = stickman.holding!, x = side * foe.ragdoll.centre().x, first = player.play('lightPunch 0.03, wait 0.45');
      expect(eventsOf(first, 'shot'), `${away} m`).toHaveLength(0);
      expect(eventsOf(first, 'hit'), `${away} m`).toHaveLength(1);
      expect(stickman.holding!.rounds).toBe(rounds);
      expect(side * foe.ragdoll.centre().x - x, `${away} m`).toBeGreaterThan(0.15);
      const second = player.play('lightPunch 0.03, wait 0.4');
      expect(eventsOf(second, 'shot'), `${away} m`).toHaveLength(1);
      expect(eventsOf(second, 'impact')[0], `${away} m`).toMatchObject({ material: 'flesh' });
      expectIntact(player.frames);
    }
  });

  it('is hit even if the barrel is past him', () => {
    const player = armed(kind), { sim } = player, foe = sim.sendIn({ x: 0.45, fights: false, health: 1000 });
    player.wait(0.4);
    sim.stickman['sinceShove'] = 0;
    const frames = player.play('lightPunch 0.03, wait 0.4');
    expect(eventsOf(frames, 'shot')).toHaveLength(1);
    expect(eventsOf(frames, 'impact')[0]).toMatchObject({ material: 'flesh' });
    expect(foe.health).toBeLessThan(1000);
  });
});

it.each([0.45, 0.6, 0.8, 1.1])('keeps the muzzle of a pistol in front of somebody %f m away, and just fires', away => {
  for (const side of [1, -1]) {
    const player = armed('gun'), { sim } = player, foe = sim.sendIn({ x: side * away, fights: false, health: 1000 });
    if (side < 0) player.play('left 0.03');
    player.wait(0.5);
    expect(side * (foe.ragdoll.centre().x - sim.stickman.holding!.muzzle().x), `${side}`).toBeGreaterThan(0);
    const frames = player.play('lightPunch 0.03, wait 0.3');
    expect(eventsOf(frames, 'shot')).toHaveLength(1);
    expect(eventsOf(frames, 'impact')[0]).toMatchObject({ material: 'flesh' });
    expectIntact(player.frames);
  }
});

it.each(LONG_GUNS)('looks down the sights of a %s at a distance, and has it at his hip up close', kind => {
  const held = (x: number): { hand: number; shoulder: number; eyes: number } => {
    const player = armed(kind), { sim } = player;
    sim.sendIn({ x, fights: false });
    player.wait(0.8);
    return { hand: sim.stickman.holding!.position().y, shoulder: player.now.joints.torso.start.y, eyes: player.now.joints.head.end.y };
  };
  const far = held(4), near = held(1.2);
  expect(far.hand).toBeGreaterThan(far.shoulder);
  expect(far.hand).toBeLessThan(far.eyes);
  expect(near.hand).toBeLessThan(near.shoulder - 0.25);
});

it.each(GUNS)('is thrown up a little by every shot of a %s, and comes back down', kind => {
  const player = armed(kind), { stickman } = player.sim;
  player.sim.sendIn({ x: 4, fights: false, health: 1000 });
  // or he blows the smoke off it after a shot that kills
  if (kind === 'sniper') player.sim.sendIn({ x: 5.5, fights: false, health: 1000 });
  player.wait(0.8);
  const up = (): number => Math.asin(stickman.holding!.direction().y) * 180 / Math.PI, level = up();
  let highest = -Infinity;
  player.hold('lightPunch', 1 / 120);
  for (let i = 0; i < 60; i++) {
    player.wait(1 / 120);
    highest = Math.max(highest, up());
  }
  expect(eventsOf(player.frames, 'shot')).toHaveLength(1);
  expect(highest - level).toBeGreaterThan(2);
  expect(highest - level).toBeLessThan(35);
  player.wait(0.5);
  // or further down, after somebody who fell
  expect(up() - level).toBeLessThan(4);
});

describe.each(['gun', 'rifle', 'shotgun', 'assault'] as const)('with a %s and somebody far away', kind => {
  it.each([
    ['a crate', { things: [{ kind: 'crate', x: 0.75, y: 0, size: 0.5 }] }],
    ['a big crate', { things: [{ kind: 'crate', x: 1.1, y: 0, size: 1 }] }],
    ['a door', { things: [{ kind: 'door', x: 0.7, y: 0, loose: false }] }],
    ['a printer', { fittings: [{ kind: 'printer', x: 0.6, y: 0 }] }],
    ['a plant', { fittings: [{ kind: 'plant', x: 0.5, y: 0 }] }],
    ['somebody one floor up', {}],
  ] as const)('he fires with %s right in front of him, rather than hit it', (what, place) => {
    const player = new Playtester({ props: false, enemy: { x: 6, fights: false } }), { sim } = player;
    sim.build(what === 'somebody one floor up' ? { platforms: [{ from: -2, to: 4, y: 2.6, thickness: 0.2 }] } : place as unknown as Parameters<typeof sim.build>[0]);
    if (what === 'somebody one floor up') sim.sendIn({ x: 0.6, y: 2.6 + 1.45, fights: false });
    sim.build({ things: [{ kind, x: 0, y: 0 }] });
    sim.stickman.take(sim.items.at(-1)!);
    player.wait(0.5);
    const events = player.play('lightPunch 0.05, wait 0.6').flatMap(frame => frame.events);
    expect(events.some(event => event.kind === 'shot')).toBe(true);
    expect(sim.stickman['sinceShove']).toBeGreaterThan(0.6);
  });
});
