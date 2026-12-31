import { describe, expect, it } from 'vitest';
import { Item, ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';

const KINDS = Object.keys(ITEMS) as ItemKind[];

describe('what an item is', () => {
  it.each(KINDS)('%s weighs what it says, whatever its size', kind => {
    const { sim } = new Playtester({ props: false }), item = new Item(sim.world, kind, 3);
    expect(item.body.getMass()).toBeCloseTo(ITEMS[kind].weight, 3);
  });

  it('weighs next to nothing while both hands are on a wall, and all of it again after', () => {
    const { sim } = new Playtester({ props: false }), item = new Item(sim.world, 'extinguisher', 3);
    item.weigh(0.1);
    expect(item.body.getMass()).toBeCloseTo(ITEMS.extinguisher.weight / 10, 3);
    item.weigh(1);
    expect(item.body.getMass()).toBeCloseTo(ITEMS.extinguisher.weight, 3);
  });

  it.each([['gun', 'extinguisher'], ['sword', 'extinguisher']] as const)('thrown at his head, a %s bounces off further than a %s', (light, heavy) => {
    const off = (kind: ItemKind): number => {
      const player = new Playtester({ props: false, enemy: { x: 3, fights: false } }), { sim } = player, foe = sim.crew[0]!.figure;
      player.wait(0.3);
      const item = new Item(sim.world, kind, 1, 0.5, 1.2);
      sim.items.push(item);
      item.hurl(sim.stickman.ragdoll, foe.ragdoll.bodies.head.getPosition(), 12, ITEMS[kind].thrown.spin);
      player.wait(0.6);
      return 3 - item.position().x;
    };
    expect(off(light)).toBeGreaterThan(off(heavy) + 0.2);
  });
});
