import { describe, expect, it } from 'vitest';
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

it('stands up instead of finishing the pick-up if down is let go', () => {
  const player = withProps();
  player.goTo(1.1);
  player.play('wait 0.3, down 0.1, down+interact 0.05, wait 1');
  expect(player.now.holding).toBeNull();
  expectStanding(player.now);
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
