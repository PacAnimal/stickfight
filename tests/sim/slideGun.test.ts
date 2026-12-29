import { describe, expect, it } from 'vitest';
import { SWORD_SLIDES } from '../../src/sim/attacks.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

// at a run, a little way short of something on the floor
function slideAt(kind: ItemKind, side: 1 | -1, ahead = 0.9): { player: Playtester; key: 'left' | 'right'; slide: (more?: 'lightPunch', seconds?: number) => Frame[] } {
  const player = new Playtester({ props: false }), key = side > 0 ? 'right' : 'left';
  player.wait(0.2);
  player.play(`run 0.05, ${key} 0.9`);
  player.sim['lay'](kind, player.now.centre.x + side * ahead);
  return { player, key, slide: (more, seconds = 0.1) => player.hold([key, 'down', ...(more ? [more] : [])], seconds) };
}

describe.each([['right', 1], ['left', -1]] as const)('sliding to the %s', (_, side) => {
  it.each(['gun', 'shotgun', 'rifle', 'sniper', 'assault'] as const)('kicks up a %s and catches it', kind => {
    const { player, slide } = slideAt(kind, side), item = player.sim.items[0]!;
    let high = 0;
    for (let i = 0; i < 70 && !player.now.holding; i++) {
      const before = item.position().x;
      slide(undefined, 1 / 120);
      if (!player.now.holding) high = Math.max(high, item.position().y);
      // flies to his hand instead of turning up there
      expect(Math.abs(item.position().x - before)).toBeLessThan(0.3);
    }
    expect(player.now.action).toBe('slide');
    expect(player.now.holding).toBe(kind);
    expect(high).toBeGreaterThan(0.3);
    expect(eventsOf(player.frames, 'pickup')).toHaveLength(1);
    player.wait(1.5);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it('fires it in the same slide, even when he asked before it was in his hand', () => {
    const { player, slide } = slideAt('gun', side), foe = player.sim.sendIn({ x: player.now.centre.x + side * 6, fights: false });
    slide(undefined, 0.12);
    const frames = [...slide('lightPunch', 0.03), ...slide(undefined, 0.6)], shot = frames.find(({ events }) => events.some(({ kind }) => kind === 'shot'));
    expect(shot?.action).toBe('slide');
    expect(foe.health).toBeLessThan(100);
  });
});

it('leaves a sword, an empty gun and whatever is there when his hands are full', () => {
  const sword = slideAt('sword', 1);
  sword.slide(undefined, 0.7);
  expect(sword.player.now.holding).toBeNull();
  const empty = slideAt('gun', 1);
  empty.player.sim.items[0]!.rounds = 0;
  empty.slide(undefined, 0.7);
  expect(empty.player.now.holding).toBeNull();
  const full = slideAt('rifle', 1);
  full.player.sim.stickman.take(full.player.sim['lay']('gun', 0));
  full.slide(undefined, 0.7);
  expect(full.player.now.holding).toBe('gun');
});

it('misses it when he is hit before it gets there', () => {
  const { player, slide } = slideAt('gun', 1), { stickman, items } = player.sim;
  for (let i = 0; i < 70 && items[0]!.position().y < 0.25; i++) slide(undefined, 1 / 120);
  stickman.hurt({ damage: 5, launch: [1, 1], spin: 1, knockdown: true }, -1, player.sim);
  player.wait(1);
  expect(stickman.holding).toBeNull();
  expect(items[0]!.position().y).toBeLessThan(0.3);
});

describe.each(['lightPunch', 'heavyPunch'] as const)('sliding with a sword, a %s', kind => {
  it.each([1, -1] as const)('takes somebody down in the same slide, side %i', side => {
    const { player, key } = slideAt('gun', side, -3), { sim } = player, foe = sim.sendIn({ x: player.now.centre.x + side * 2.4, fights: false });
    sim.stickman.take(sim['lay']('sword', player.now.centre.x));
    player.hold([key, 'down'], 0.12);
    const started = player.hold([key, 'down', kind], 0.05), mows = sim.stickman.attack?.strikes[0]!.move.mows, frames = [...started, ...player.hold([key, 'down'], 0.6)], [hit] = eventsOf(frames, 'hit');
    expect(hit).toMatchObject({ attack: kind, weapon: 'sword', thrown: true });
    expect(frames.find(({ events }) => events.includes(hit!))!.action).toBe('slide');
    if (mows) expect(foe.legless).toBe(true);
    player.wait(1.5);
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

it('gets in more than one stab in a long slide', () => {
  const { player, key } = slideAt('gun', 1, -3), { sim } = player;
  sim.stickman.take(sim['lay']('sword', player.now.centre.x));
  player.hold([key, 'down'], 0.1);
  for (let i = 0; i < 6; i++) {
    player.hold([key, 'down', 'lightPunch'], 0.04);
    player.hold([key, 'down'], 0.06);
  }
  expect(player.frames.filter(({ events, action }) => action === 'slide' && events.some(event => event.kind === 'swing' && event.weapon === 'sword')).length).toBeGreaterThan(1);
});

it.each(SWORD_SLIDES.heavyPunch.map((slash, i) => [i, slash] as const))('slashes from the slide and ends up on his feet, way %i', (_, slash) => {
  for (const away of [1.2, 1.8]) {
    const { player, key } = slideAt('gun', 1, -3), { sim } = player;
    sim.stickman.take(sim['lay']('sword', player.now.centre.x));
    player.hold([key, 'down'], 0.1);
    const foe = sim.sendIn({ x: player.now.centre.x + away, fights: false }), ahead = player.now.facing;
    player.hold([key, 'down', 'heavyPunch'], 1 / 120);
    expect(SWORD_SLIDES.heavyPunch).toContain(sim.stickman.attack!.strikes[0]!.move);
    sim.stickman.attack!.strikes[0]!.move = slash;
    const frames = [...player.hold([key, 'down'], 0.6), ...player.wait(1.5)];
    expect(foe.health, `${away} m`).toBeLessThan(100);
    expect(eventsOf(frames, 'hit')[0], `${away} m`).toMatchObject({ weapon: 'sword', thrown: true });
    expect(player.now.facing).toBe(ahead);
    expectIntact(player.frames);
    expectStanding(player.now);
  }
});

it('leaves it to whoever takes it while it is in the air', () => {
  const { player, slide } = slideAt('gun', 1), { sim } = player, { stickman } = sim, gun = sim.items[0]!, foe = sim.sendIn({ x: player.now.centre.x + 6, fights: false });
  for (let i = 0; i < 70 && !stickman['flipped']; i++) slide(undefined, 1 / 120);
  expect(stickman['flipped']).not.toBeNull();
  foe.take(gun);
  for (let i = 0; i < 60; i++) slide(undefined, 1 / 120);
  expect(stickman.holding).toBeNull();
  expect(foe.holding).toBe(gun);
  expect(gun.held).toBe(true);
});
