import { describe, expect, it } from 'vitest';
import { CART } from '../../src/sim/cart.ts';
import { ESCALATOR, heightOn, type Belt } from '../../src/sim/escalator.ts';
import { blank } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { eventsOf, expectIntact } from './helpers.ts';

const shop = (x: number, more: Partial<ReturnType<typeof blank>> = {}, options = {}): Playtester => {
  const player = new Playtester({ props: false, ...options });
  player.sim.build({ ...blank(), ...more, things: [...more.things ?? [], { kind: 'cart', x, y: 0 }] });
  return player;
};
const cartX = (player: Playtester): number => player.sim.carts[0]!.body.getPosition().x;

describe('a shopping cart', () => {
  it('stands where it is until somebody comes', () => {
    const player = shop(2);
    player.wait(2);
    expect(cartX(player)).toBeCloseTo(2, 1);
  });

  it('rolls ahead of him when he walks into it, and goes on when he stops', () => {
    const player = shop(2), frames = player.goTo(3);
    expect(cartX(player) - player.now.centre.x).toBeGreaterThan(0.5);
    const left = cartX(player);
    player.wait(1);
    expect(cartX(player)).toBeGreaterThan(left + 0.4);
    expect(eventsOf(frames, 'cart').some(({ does }) => does === 'roll')).toBe(true);
    expectIntact(frames);
  });

  it('is sent further by a heavy kick than a light one', () => {
    const [light, heavy] = (['lightKick', 'heavyKick'] as const).map(key => {
      const player = shop(0.8);
      player.play(`${key} 0.05, wait 1`);
      return cartX(player);
    });
    expect(light).toBeGreaterThan(2);
    expect(heavy).toBeGreaterThan(light! + 1);
  });

  it('knocks over whoever is in its way, but not the one who kicked it', () => {
    const player = shop(0.8, {}, { enemy: { x: 3, fights: false } }), { health } = player.sim.enemy!;
    const frames = player.play('heavyKick 0.05, wait 2');
    expect(eventsOf(frames, 'cart').some(({ does }) => does === 'ram')).toBe(true);
    expect(player.sim.enemy?.health ?? 0).toBeLessThan(health);
    expect(player.now.health).toBe(100);
  });

  it.each([[1.2, 3], [1.6, 4], [1.2, 2.4]])('rolling at him from %f m off at %f m/s, is not fast enough to knock him over', (off, speed) => {
    const player = shop(off), cart = player.sim.carts[0]!;
    player.wait(0.3);
    cart.shove(-speed);
    expect(eventsOf(player.wait(1.2), 'cart').some(({ does }) => does === 'ram')).toBe(false);
  });

  it('rolling at him fast, knocks him over', () => {
    const player = shop(1.2), cart = player.sim.carts[0]!;
    player.wait(0.3);
    cart.shove(-5);
    expect(eventsOf(player.wait(1.2), 'cart').some(({ does }) => does === 'ram')).toBe(true);
  });

  it('behind him, is only ever sent away from him', () => {
    for (const keys of ['lightKick 0.05, wait 2', 'heavyKick 0.05, wait 2', 'down 0.5, down+heavyKick 0.05, down 2']) {
      const player = shop(-0.7);
      player.play(keys);
      expect(player.now.health, keys).toBe(100);
      expect(cartX(player), keys).toBeLessThan(-0.6);
    }
  });

  it('goes through furniture and shop windows', () => {
    const player = shop(0.8, { fittings: [{ kind: 'stand', x: 2.4, y: 0 }], things: [{ kind: 'pane', x: 3.4, y: 0 }] });
    const wrecked = eventsOf(player.play('heavyKick 0.05, wait 1.5'), 'wreck').map(({ what }) => what);
    expect(wrecked).toContain('stand');
    expect(wrecked).toContain('pane');
    expect(cartX(player)).toBeGreaterThan(3.6);
  });

  it('rolls down an escalator faster and faster, whichever way that goes', () => {
    for (const climbs of [true, false]) {
      const steps = 20, belt: Belt = { from: 2, to: 2 + steps * ESCALATOR.run, low: 0, high: steps * ESCALATOR.rise, up: -1, climbs }, player = shop(-3, { belts: [belt] }), [cart] = player.sim.carts;
      cart!.body.setPosition({ x: 3.4, y: heightOn(belt, 3.4)! + CART.height } as never);
      let fastest = 0;
      for (let i = 0; i < 30; i++) {
        player.wait(0.1);
        fastest = Math.max(fastest, cart!.speed);
      }
      expect(fastest).toBeGreaterThan(CART.rams);
      expect(cartX(player)).toBeGreaterThan(belt.to);
      expect(cart!.body.getPosition().y).toBeLessThan(CART.height);
    }
  });

  it('comes apart when it has had enough', () => {
    const player = shop(0.8);
    player.sim.carts[0]!.strength = 1;
    expect(eventsOf(player.play('heavyKick 0.05, wait 0.6'), 'wreck').map(({ what }) => what)).toEqual(['cart']);
    expect(player.sim.carts).toEqual([]);
  });

  it('is no floor to whoever stands over it, who stands on the real one', () => {
    const player = shop(0);
    player.wait(1);
    const { stickman } = player.sim;
    expect(stickman.ragdoll.floor().height).toBeCloseTo(0, 2);
    expect(stickman.ragdoll.end('torso', 'end').y).toBeGreaterThan(0.8);
  });
});
