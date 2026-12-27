import { describe, expect, it } from 'vitest';
import type { ItemKind } from '../../src/sim/items.ts';
import { Level, WINDOW } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Simulation } from '../../src/sim/simulation.ts';

const UPSTAIRS = 3.2, FRONT = 4, NECK_HEIGHT = 1.375;

// an upper floor that starts at FRONT, and across the street from it a ledge just as high
function house(kind: 'window' | 'pane'): { player: Playtester; sim: Simulation } {
  const player = new Playtester({ props: false }), { sim } = player, y = UPSTAIRS, sill = y + WINDOW.sill;
  sim.build({
    platforms: [{ from: FRONT, to: 12, y, thickness: 0.2 }, { from: -6, to: FRONT - 2.6, y, thickness: 0.2 }],
    ledges: [{ x: 12, y, side: -1, wall: false }, { x: FRONT - 2.6, y, side: -1, wall: false }],
    walls: kind === 'window' ? [{ x: FRONT, y, top: sill }, { x: FRONT, y: sill + WINDOW.high, top: y + 3 }] : [],
    things: [{ kind, x: FRONT, y }],
  });
  return { player, sim };
}

const stand = ({ stickman: { ragdoll } }: Simulation, x: number, floor: number): void => {
  const at = ragdoll.centre();
  (ragdoll as unknown as { shift(dx: number, dy: number): void }).shift(x - at.x, floor + 0.97 - at.y);
};

describe('a gunman at a window upstairs', () => {
  for (const kind of ['window', 'pane'] as const) for (const armed of ['gun', 'rifle', 'shotgun'] as const satisfies ItemKind[]) it(`breaks the ${kind} and fires the ${armed} at him down in the street`, () => {
    const { player, sim } = house(kind);
    stand(sim, -1, 0);
    sim.sendIn({ x: FRONT + 1.2, y: UPSTAIRS + NECK_HEIGHT, armed, alert: false });
    let broken = Infinity, fired = Infinity;
    for (let i = 0; i < 6 * 120 && fired === Infinity; i++) {
      player.wait(1 / 120);
      if (sim.events.some(event => event.kind === 'wreck' && event.what === 'pane')) broken = Math.min(broken, sim.time);
      if (sim.events.some(event => event.kind === 'shot')) fired = sim.time;
    }
    expect(broken).toBeLessThan(3);
    expect(fired).toBeLessThan(6);
    // long enough to get out of the way
    expect(fired - broken).toBeGreaterThan(0.7);
    expect(sim.stickman.health).toBeLessThan(100);
  });

  it('leaves the glass alone with nobody in the street', () => {
    const { player, sim } = house('window');
    stand(sim, -5.5, 0);
    sim.sendIn({ x: FRONT + 1.2, y: UPSTAIRS + NECK_HEIGHT, armed: 'gun', alert: false });
    player.wait(4);
    expect(player.frames.flatMap(({ events }) => events).filter(({ kind }) => kind === 'wreck')).toEqual([]);
  });

  it('can be shot from the street once the glass is gone', () => {
    const { player, sim } = house('window');
    stand(sim, -1, 0);
    const foe = sim.sendIn({ x: FRONT + 1.2, y: UPSTAIRS + NECK_HEIGHT, armed: 'gun', alert: false });
    for (let i = 0; i < 3 * 120 && !player.frames.some(({ events }) => events.some(({ kind }) => kind === 'wreck')); i++) player.wait(1 / 120);
    player.wait(0.3);
    expect(sim.sees(sim.stickman, foe)).toBe(true);
  });

  it('is there in every level, with a window that has a sill', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const level = new Level(seed);
      let manned = 0;
      for (let x = 10; !level.complex; x += 10) {
        const stretch = level.grow(x, -20);
        for (const { kind, x: at, y } of stretch?.things ?? []) if (kind === 'window' && stretch!.posts.some(post => (post.armed === 'gun' || post.armed === 'rifle' || post.armed === 'sniper') && post.y === y && Math.abs(post.x - at) < 1)) manned++;
      }
      expect(manned, `seed ${seed}`).toBeGreaterThan(0);
    }
  });
});

describe('an enemy upstairs, with him down in the street', () => {
  // whether he is one of those who jump
  function waits(jumper: boolean, armed?: ItemKind): { dived: boolean; health: number; x: number; y: number } {
    const { player, sim } = house('window');
    stand(sim, -1, 0);
    const foe = sim.sendIn({ x: FRONT + 2.5, y: UPSTAIRS + NECK_HEIGHT, ...(armed && { armed }) });
    Object.assign(sim.crew.at(-1)!.mind!, { jumper });
    let dived = false;
    for (let i = 0; i < 20 * 120 && !(dived && foe.action === 'idle'); i++) {
      player.wait(1 / 120);
      sim.stickman.health = 100;
      const { x, y } = foe.ragdoll.centre();
      dived ||= x < FRONT && x > FRONT - 1.5 && y > UPSTAIRS + WINDOW.sill - 0.5;
    }
    return { dived, health: foe.health, ...foe.ragdoll.centre() };
  }

  it.each([undefined, 'sword', 'gun'] as const)('comes out through the window with %s, and lands on his feet', armed => {
    const { dived, health, x, y } = waits(true, armed);
    expect(dived).toBe(true);
    expect(health).toBe(100);
    expect(x).toBeLessThan(FRONT);
    expect(y).toBeLessThan(1.2);
  });

  it('stays inside if he is not the kind', () => {
    expect(waits(false).dived).toBe(false);
  });
});

describe('diving through a window', () => {
  const dives = [
    { name: 'out from a standstill', x: FRONT + 1.2, keys: 'left+up 0.1, left 0.6, wait 2.5', upstairs: false },
    { name: 'out at a run', x: FRONT + 3, keys: 'run 0.05, left 0.35, left+up 0.1, left 0.6, wait 2.5', upstairs: false },
    { name: 'in from across the street', x: FRONT - 5, keys: 'run 0.05, right 0.55, right+up 0.1, right 0.9, wait 1.5', upstairs: true },
  ];
  for (const { name, x, keys, upstairs } of dives) it(`takes him ${name}, unhurt and on his feet`, () => {
    const { player, sim } = house('window');
    stand(sim, x, UPSTAIRS);
    player.wait(0.3);
    player.play(keys);
    const { x: at, y } = sim.stickman.ragdoll.centre();
    expect(player.frames.some(({ events }) => events.some(({ kind }) => kind === 'wreck'))).toBe(true);
    expect((at - FRONT) * (x - FRONT)).toBeLessThan(0);
    expect(y > UPSTAIRS).toBe(upstairs);
    expect(sim.stickman.health).toBe(100);
    expect(sim.stickman.action).toBe('idle');
    expect(sim.stickman.ragdoll.embedded).toBe(false);
  });

  it('is not what a jump next to a wall does', () => {
    const { player, sim } = house('pane');
    stand(sim, FRONT + 1.2, UPSTAIRS);
    player.play('wait 0.3, up 0.1, wait 1.5');
    expect(sim.stickman.ragdoll.centre().x).toBeGreaterThan(FRONT);
  });
});
