import { describe, expect, it } from 'vitest';
import { CRATE_DESIGNS, crateArt, shards, SHATTER_SECONDS } from '../../src/render/shapes.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';
import type { Key } from '../../src/sim/playtester.ts';
import { eventsOf, expectIntact } from './helpers.ts';

// a stack of two at arm's length, so the top one is within reach of a fist
function atCrates(armed?: 'sword' | 'gun'): Playtester {
  const player = new Playtester({ props: false }), sim = player.sim as unknown as { addCrate(x: number, y: number, size: number): void; lay(kind: string, x: number): never };
  if (armed) player.sim.stickman.take(sim.lay(armed, 0));
  for (const y of [0.25, 0.75, 1.25]) sim.addCrate(0.85, y, 0.5);
  player.wait(0.3);
  return player;
}
// the stack is put back between blows, or he would have to run after it
const blowsUntilOneBreaks = (player: Playtester, key: Key): number => {
  const stack = player.sim.props.map(({ body }) => ({ body, at: body.getPosition().clone() }));
  for (let i = 1; i < 12; i++) {
    if (eventsOf(player.play(`${key} 0.05, wait 0.8`), 'smash').length > 0) return i;
    for (const { body, at } of stack) {
      body.setTransform(at, 0);
      body.setLinearVelocity({ x: 0, y: 0 });
      body.setAngularVelocity(0);
    }
  }
  return Infinity;
};

describe('a crate', () => {
  it.each(['heavyPunch', 'heavyKick'] as const)('breaks from one %s', key => {
    const player = atCrates();
    expect(blowsUntilOneBreaks(player, key)).toBe(1);
    expect(player.sim.props.length).toBeLessThan(3);
    expectIntact(player.frames);
  });

  it.each(['lightPunch', 'lightKick'] as const)('takes a few from a %s', key => {
    const blows = blowsUntilOneBreaks(atCrates(), key);
    expect(blows).toBeGreaterThan(1);
    expect(blows).toBeLessThan(6);
  });

  it.each(['lightPunch', 'heavyPunch'] as const)('breaks from one %s with a sword', key => {
    expect(blowsUntilOneBreaks(atCrates('sword'), key)).toBe(1);
  });

  it('is shot to pieces', () => {
    const shots = blowsUntilOneBreaks(atCrates('gun'), 'lightPunch');
    expect(shots).toBeGreaterThan(1);
    expect(shots).toBeLessThan(9);
  });

  it('survives being walked into', () => {
    const player = atCrates();
    expect(eventsOf(player.hold('right', 2), 'smash')).toEqual([]);
  });

  describe('big enough to climb', () => {
    it.each([[2.3, 0], [3.4, 2]])('is only for climbing with room to stand on it, below something at %s m', (under, edges) => {
      const { sim } = new Playtester({ props: false }), before = sim.ledges.length;
      sim.build({ platforms: [{ from: 1, to: 4, y: under + 0.24, thickness: 0.24 }], things: [{ kind: 'crate', x: 2.5, y: 0, size: 1 }] });
      expect(sim.ledges.length - before).toBe(edges);
    });

    const before = (size: number): Playtester => {
      const player = new Playtester({ props: false });
      (player.sim as unknown as { addCargo(x: number, y: number, size: number): void }).addCargo(1 + size / 2, 0, size);
      player.wait(0.2);
      return player;
    };

    it.each([1, 1.9])('gets him on top, %f m', size => {
      const player = before(size);
      player.play('right 0.4, right+up 0.15, wait 0.8, up 0.1, wait 3.5');
      expect(player.now.lowestFoot).toBeGreaterThan(size - 0.05);
      expect(player.now.action).toBe('idle');
      expectIntact(player.frames);
    });

    it('is neither shoved nor walked through', () => {
      const player = before(1), { x } = player.sim.props[0]!.body.getPosition();
      player.hold('right', 1.5);
      expect(player.now.centre.x).toBeLessThan(1);
      expect(player.sim.props[0]!.body.getPosition().x).toBe(x);
    });

    it('takes more than a small one, and is no longer in the way', () => {
      const player = before(1);
      player.play('right 0.4');
      const blows = blowsUntilOneBreaks(player, 'heavyKick');
      expect(blows).toBeGreaterThan(1);
      expect(blows).toBeLessThan(5);
      expect(player.sim.ledges).toEqual([]);
      player.hold('right', 1.5);
      expect(player.now.centre.x).toBeGreaterThan(1.5);
    });

    it('drops whoever stands on it or hangs from it', () => {
      for (const [script, action] of [['right 0.4, right+up 0.15, wait 4', 'idle'], ['right 0.4, right+up 0.15, wait 1', 'hang']] as const) {
        const player = before(action === 'hang' ? 1.9 : 1), [crate] = player.sim.props;
        player.play(script);
        expect(player.now.action).toBe(action);
        if (crate?.kind === 'crate') crate.strength = 0;
        player.wait(2.5);
        expect(player.now.lowestFoot).toBeLessThan(0.1);
        expect(player.now.action).toBe('idle');
        expectIntact(player.frames);
      }
    });
  });

  it('comes in many designs, some without a label, all of it inside the crate, and keeps its own', () => {
    const player = atCrates(), [crate] = player.sim.props;
    if (crate?.kind !== 'crate') throw new Error('no crate');
    const { x, y } = crate.body.getPosition(), looks = CRATE_DESIGNS.map((_, serial) => {
      const { boards, frame, solid, paper, ink } = crateArt({ ...crate, serial })!;
      for (const p of [...boards, ...frame, ...solid, ...ink, paper ?? []].flat()) expect(Math.max(Math.abs(p.x - x), Math.abs(p.y - y)), `design ${serial}`).toBeLessThan(crate.size / 2 + 0.03);
      return { look: JSON.stringify([boards, frame, solid, ink]), labelled: paper !== null };
    });
    expect(new Set(looks.map(({ look }) => look)).size).toBe(CRATE_DESIGNS.length);
    expect(looks.filter(({ labelled }) => !labelled).length).toBeGreaterThan(5);
    const { serial } = crate;
    player.play('lightKick 0.05, wait 0.5');
    expect(crate.serial).toBe(serial);
  });

  it('leaves boards on the floor that fade', () => {
    const event = { kind: 'smash', x: 0, y: 0.25, strength: 3, direction: 1, size: 0.5, angle: 0.4 } as const;
    expect(shards(event, 0)).toHaveLength(10);
    for (const { outline, opacity } of shards(event, SHATTER_SECONDS - 0.05)) {
      expect(opacity).toBeLessThan(0.2);
      for (const { y } of outline) expect(y).toBeLessThan(0.2);
    }
  });
});

describe('on top of a big crate, with somebody on his way up it', () => {
  // fires so long after the other one's hair gets near the edge
  const firesAt = (weapon: 'shotgun' | 'rifle' | 'gun', seed: number, steps: number): { hit: boolean; showed: boolean } => {
    const { sim } = new Playtester({ props: false, level: true, seed }), { stickman: { ragdoll } } = sim, size = 1.6, top = ragdoll.floor().height + size, edge = 6 + size / 2;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    sim['addCargo'](6, top - size, size);
    ragdoll['shift'](edge - 1.3 - ragdoll.end('torso', 'end').x, top + 0.02);
    sim.stickman.take(sim['lay'](weapon, edge - 1.3, top));
    for (let i = 0; i < 60; i++) sim.step(NO_INPUT);
    const foe = sim.sendIn({ x: edge + 0.5, y: top - size + 1.35 }), over = (bone: 'torso' | 'head', at: 'start' | 'end'): number => foe.ragdoll.end(bone, at).y - top;
    let pressed = -1;
    for (let i = 0; i < 900; i++) {
      if (pressed < 0 && foe.clinging && over('head', 'end') > -0.3) pressed = i + steps;
      const showed = over('torso', 'start') > 0, { health } = foe;
      sim.step({ ...NO_INPUT, lightPunch: pressed >= 0 && i >= pressed && i < pressed + 4 });
      if (sim.events.some(({ kind }) => kind === 'shot')) return { hit: foe.health < health, showed };
    }
    throw new Error('never fired');
  };

  it.each(['shotgun', 'rifle', 'gun'] as const)('hits him with the %s as soon as his head is over the edge', weapon => {
    const shots = [1, 2, 3, 4, 5, 6].flatMap(seed => [6, 12, 18].map(steps => firesAt(weapon, seed, steps))).filter(({ showed }) => showed);
    expect(shots.length).toBeGreaterThan(3);
    for (const { hit } of shots) expect(hit).toBe(true);
  });
});
