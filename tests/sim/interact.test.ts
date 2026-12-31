import { describe, expect, it } from 'vitest';
import { BONE_NAMES } from '../../src/sim/skeleton.ts';
import { Door } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { alone, eventsOf, expectIntact, expectStanding, pickUp, withProps } from './helpers.ts';

describe('space', () => {
  it('does nothing with nothing around, least of all punch', () => {
    const frames = alone().play('interact, wait 0.5, down 0.5, down+interact 0.05, down 0.5');
    expect(frames.every(f => f.attack === null && f.holding === null)).toBe(true);
    expect(eventsOf(frames, 'swing')).toHaveLength(0);
  });
});

describe.each(['sword', 'gun'] as const)('%s', item => {
  it('is picked up crouching, carried both ways and dropped crouching', () => {
    const player = withProps();
    pickUp(player, item);
    expect(eventsOf(player.frames, 'pickup')).toMatchObject([{ item }]);
    player.play('right 0.5, left 0.5, wait 0.5');
    expect(player.now.holding).toBe(item);
    player.play('down 0.5, down+interact 0.05, down 0.3, wait 2');
    expect(player.now.holding).toBeNull();
    expect(eventsOf(player.frames, 'drop')).toMatchObject([{ item }]);
    const lying = player.sim.items.find(i => i.kind === item)!;
    expect(lying.position().y).toBeGreaterThan(0);
    expect(lying.position().y).toBeLessThan(0.2);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it('is left alone when he is standing', () => {
    const player = withProps();
    player.goTo(item === 'sword' ? -1.1 : 1.1);
    player.play('wait 0.3, interact, wait 0.5');
    expect(player.now.holding).toBeNull();
  });

  it('is heard hitting the floor', () => {
    const player = withProps();
    pickUp(player, item);
    expect(eventsOf(player.play('down 0.5, down+interact 0.05, down 1'), 'thud').some(e => e.material === 'steel')).toBe(true);
  });
});

it('can swap the sword for the gun', () => {
  const player = withProps();
  pickUp(player, 'sword');
  player.play('down 0.5, down+interact 0.05, down 0.3, wait 0.6');
  pickUp(player, 'gun');
});

it.each([2, 3])('goes through %i weapons in the same spot, the nearest first, before it is the first one again', count => {
  const player = new Playtester({ props: false }), { sim } = player, kinds = (['rifle', 'gun', 'sword'] as const).slice(0, count);
  kinds.forEach((kind, i) => (sim as unknown as { lay(kind: string, x: number): void }).lay(kind, 0.3 + i * 0.15));
  player.wait(1);
  const seen = Array.from({ length: count * 2 + 1 }, () => {
    player.play('down+interact 0.05, wait 1');
    const { holding } = player.now;
    player.play('down+interact 0.05, wait 1');
    expect(player.now.holding).toBeNull();
    return holding;
  });
  const round = seen.slice(0, count);
  expect(round[0]).toBe('rifle');
  expect(new Set(round)).toEqual(new Set(kinds));
  expect(seen).toEqual([...round, ...round, round[0]]);
});

describe('a quick tap of down and space', () => {
  const near = (x: number, facing: 1 | -1 = 1): Playtester => {
    const player = alone();
    player.sim['lay']('sword', x);
    player.wait(0.2);
    if (facing === -1) player.play('left 0.05, wait 0.4');
    return player;
  };
  const TAPS = ['down+interact 0.04', 'down 0.04, interact 0.04', 'interact 0.04, down 0.04', 'down 0.06, wait 0.05, interact 0.04'];

  it.each(TAPS)('picks up what lies next to him: %s', tap => {
    for (const x of [-1.2, -0.5, 0, 0.6, 1.3]) for (const facing of [1, -1] as const) {
      const player = near(x, facing);
      player.play(`${tap}, wait 2.6`);
      expect(player.now.holding, `sword at ${x}`).toBe('sword');
      expectIntact(player.frames);
      expectStanding(player.now);
    }
  });

  it.each(TAPS)('drops it again: %s', tap => {
    const player = near(0.4);
    player.play(`down+interact 0.04, wait 1.5, ${tap}, wait 1.2`);
    expect(player.now.holding).toBeNull();
    expect(eventsOf(player.frames, 'drop')).toHaveLength(1);
    expectStanding(player.now);
  });

  it('drops it at a walk, at a run and right after a blow', () => {
    for (const before of ['right 0.6', 'run 0.05, right 0.8', 'lightPunch 0.05, wait 0.15']) {
      const player = near(0.4);
      player.play(`down+interact 0.04, wait 1.5, ${before}, down+interact 0.04, wait 0.5`);
      expect(player.now.holding, before).toBeNull();
      expect(eventsOf(player.frames, 'pickup')).toHaveLength(1);
    }
  });

  it('puts his hand near it before he has it', () => {
    const player = near(0.9), item = player.sim.items[0]!;
    player.tap('down');
    while (!player.now.holding) player.hold(['down', 'interact'], 1 / 120);
    const { end } = player.frames.at(-2)!.joints.nearForearm;
    expect(Math.hypot(end.x - 0.9, end.y)).toBeLessThan(0.4);
    expect(item.held).toBe(true);
  });

  it('leaves alone what is too far away', () => {
    const player = near(2.2);
    player.play('down+interact 0.04, wait 1');
    expect(player.now.holding).toBeNull();
  });
});

it.each([0.85, -0.85])('a long thing lying with its near end close is in his hand soon, %f m from him', off => {
  const player = alone(), { sim } = player, hero = sim.stickman;
  player.wait(0.2);
  const item = sim['lay']('sword', hero.ragdoll.end('torso', 'end').x + off, 0);
  player.wait(0.3);
  player.hold('down', 0.3);
  player.hold(['down', 'interact'], 0.05);
  let stooped = 0;
  for (let i = 0; i < 240 && !item.held; i++) {
    player.hold('down', 1 / 120);
    if (hero.stooping) stooped += 1 / 120;
  }
  expect(item.held).toBe(true);
  expect(stooped).toBeLessThan(0.8);
});

describe('door', () => {
  const atDoor = () => {
    const player = withProps();
    player.goTo(-2.9);
    player.wait(0.5);
    return { player, door: player.sim.doors[0]! };
  };

  it('blocks the way while shut', () => {
    const { player, door } = atDoor();
    expectIntact(player.hold('left', 3));
    expect(player.now.centre.x).toBeGreaterThan(door.x);
  });

  it('opens with space and lets him through', () => {
    const { player, door } = atDoor();
    expect(eventsOf(player.play('interact, wait 0.5'), 'door')).toMatchObject([{ open: true }]);
    expect(door.swing).toBe(1);
    player.goTo(door.x - 0.8);
  });

  it.each(['lightKick', 'heavyKick'] as const)('bursts open from a %s and lets him through', kind => {
    const { player, door } = atDoor();
    const frames = player.play(`${kind}, wait 1`);
    expect(eventsOf(frames, 'door')).toMatchObject([{ open: true, kicked: true }]);
    expect(door.swing).toBe(1);
    expectIntact(frames);
    player.goTo(door.x - 0.8);
  });

  it('stays shut when punched', () => {
    const { player, door } = atDoor();
    player.goTo(door.x + 0.45);
    const frames = player.play('lightPunch, wait 0.6, heavyPunch, wait 0.6');
    expect(eventsOf(frames, 'hit').some(e => e.material === 'wood')).toBe(true);
    expect(door.open).toBe(false);
  });

  it('can be shut again after a kick', () => {
    const { player, door } = atDoor();
    player.play('lightKick, wait 1, interact, wait 0.5');
    expect(door.open).toBe(false);
    expect(door.swing).toBe(0);
  });

  it.each([0, 0.05, 0.1, 0.15, 0.2])('shut on an arm %fs into a punch, leaves the arm on', seconds => {
    for (const x of [-3.1, -3.2, -3.3]) {
      const { player } = atDoor();
      player.tap('interact');
      player.wait(0.5);
      player.goTo(x);
      player.tap('lightPunch');
      player.wait(seconds);
      player.play('interact, wait 1');
      expectIntact(player.frames);
    }
  });

  it('shuts behind him', () => {
    const { player, door } = atDoor();
    player.tap('interact');
    player.goTo(door.x - 0.7);
    player.play('right 0.05, wait 0.3, interact, wait 0.5');
    expect(door.open).toBe(false);
    expect(eventsOf(player.frames, 'door').map(e => e.open)).toEqual([true, false]);
  });

  it('does not shut on him', () => {
    const { player, door } = atDoor();
    player.tap('interact');
    player.goTo(door.x + 0.15);
    player.tap('interact');
    expect(door.open).toBe(true);
  });

  it('ignores him from afar or with his back turned', () => {
    const { player, door } = atDoor();
    player.play('right 0.05, wait 0.3, interact');
    expect(door.open).toBe(false);
    player.goTo(-1);
    player.play('left 0.05, interact');
    expect(door.open).toBe(false);
  });
});

it('a door does not shut on somebody lying in it', () => {
  const player = new Playtester(), [door] = player.sim.doors;
  door!.kickOpen();
  const lying = player.sim.sendIn({ x: door!.x, fights: false });
  lying.hurt({ damage: 5, launch: [0, 0], spin: 0, knockdown: true }, 1, player.sim);
  player.wait(1);
  expect(door!.toggle(player.sim.figures())).toBe(false);
  expect(door!.open).toBe(true);
});

it.each([['lying', 0.8], ['flying', 0.15], ['flying', 0.25], ['flying', 0.35]] as const)('no door shuts on somebody %s across it after %s s, wherever on him it is', (how, seconds) => {
  const player = new Playtester({ props: false }), { sim } = player, thrown = sim.sendIn({ x: 3, fights: false });
  player.wait(0.3);
  thrown.hurt({ damage: 5, launch: how === 'lying' ? [0.3, 0] : [6, 4], spin: 5, knockdown: true }, 1, sim);
  player.wait(seconds);
  expect(thrown.action).toBe('down');
  expect(thrown.ragdoll.lying).toBe(how === 'lying');
  const xs = BONE_NAMES.flatMap(name => [thrown.ragdoll.end(name, 'start').x, thrown.ragdoll.end(name, 'end').x]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.01) {
    const door = new Door(sim.world, x);
    door.kickOpen();
    expect(door.toggle([thrown]), `door at ${x.toFixed(2)}`).toBe(false);
    sim.world.destroyBody(door.body);
  }
});

it('puts a sword down, even in the middle of swinging it', () => {
  for (const later of [0.35, 0.4, 0.45, 0.5, 0.55, 0.6]) {
    const player = withProps();
    pickUp(player, 'sword');
    player.play(`heavyPunch 0.05, wait ${later}, down 0.05, down+interact 0.05`);
    const sword = player.sim.items.find(({ kind }) => kind === 'sword')!, { y } = sword.position();
    if (player.now.holding) continue;
    let highest = y;
    for (let i = 0; i < 60; i++) {
      player.wait(1 / 60);
      highest = Math.max(highest, sword.position().y);
    }
    expect(highest).toBeLessThan(y + 0.25);
  }
});
