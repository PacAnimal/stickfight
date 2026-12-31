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

  it.each([[1.4, 10], [1.8, 10], [1.4, 11], [1.8, 11], [1.6, 12]] as const)('makes up his mind between the window and the way down, %f m in with him %f m off down in the street', (inside, off) => {
    const player = new Playtester({ props: false }), { sim } = player, sill = UPSTAIRS + WINDOW.sill;
    // with no glass in it, and a ladder down further in
    sim.build({
      platforms: [{ from: FRONT, to: 12, y: UPSTAIRS, thickness: 0.2 }], ledges: [{ x: 12, y: UPSTAIRS, side: -1, wall: false }], ladders: [{ x: FRONT + 7, from: 0, to: UPSTAIRS }],
      walls: [{ x: FRONT, y: UPSTAIRS, top: sill }, { x: FRONT, y: sill + WINDOW.high, top: UPSTAIRS + 3 }], things: [{ kind: 'window', x: FRONT, y: UPSTAIRS }],
    });
    sim['remove'](sim.props.find(({ kind }) => kind === 'pane')!);
    stand(sim, FRONT + inside - off, 0);
    const foe = sim.sendIn({ x: FRONT + inside, y: UPSTAIRS + NECK_HEIGHT, armed: 'gun' });
    Object.assign(sim.crew.at(-1)!.mind!, { jumper: false });
    let turns = 0, facing = foe.ragdoll.facing;
    for (let i = 0; i < 4 * 120; i++) {
      player.wait(1 / 120);
      sim.stickman.health = 100;
      if (foe.ragdoll.facing !== facing) turns++;
      facing = foe.ragdoll.facing;
    }
    expect(turns).toBeLessThan(3);
  });

  it('keeps on to the window while the man in the street moves about', () => {
    const { player, sim } = house('window');
    // and a way down behind him, which is where he goes without it
    sim.build({ ladders: [{ x: 10, from: 0, to: UPSTAIRS }] });
    stand(sim, -1, 0);
    const foe = sim.sendIn({ x: FRONT + 2.5, y: UPSTAIRS + NECK_HEIGHT, armed: 'gun', alert: false }), mind = sim.crew[0]!.mind!, decide = mind['decide'].bind(mind);
    // one who would never jump out of it
    mind['jumper'] = false;
    let turns = 0, last = 0, broken = false;
    mind['decide'] = (...args: Parameters<typeof decide>) => {
      // now in view through it and now not
      args[2] = Object.create(args[2], { lookout: { value: (...on: Parameters<Simulation['lookout']>) => Math.floor(sim.time * 4) % 2 ? null : sim.lookout(...on) } });
      const input = decide(...args), way = Number(input.right) - Number(input.left);
      if (way !== 0 && way !== last) turns++;
      if (way !== 0) last = way;
      return input;
    };
    for (let i = 0; i < 3 * 120 && !broken; i++) {
      player.wait(1 / 120);
      broken = sim.events.some(event => event.kind === 'wreck' && event.what === 'pane');
    }
    expect(broken).toBe(true);
    expect(turns).toBeLessThan(3);
    expect(foe.dead).toBe(false);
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
    // and a way down behind him, which is where he goes without it
    sim.build({ ladders: [{ x: 10, from: 0, to: UPSTAIRS }] });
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

  it.each([0.5, 0.6, 0.7])('lands from a dive in from %f m off with his sword out of the floor', off => {
    const { player, sim } = house('window'), hero = sim.stickman;
    stand(sim, FRONT - 2.6 - off, UPSTAIRS);
    player.wait(0.1);
    hero.take(sim['lay']('sword', hero.ragdoll.centre().x, UPSTAIRS + 1.4));
    player.wait(0.4);
    player.hold('run', 0.05);
    let deepest = 0;
    for (const [keys, seconds] of [['right', 0.3], [['right', 'up'], 0.1], ['right', 0.9], [[], 1.5]] as const) for (let t = 0; t < seconds; t += 1 / 120) {
      player.hold(keys as never, 1 / 120);
      const at = hero.holding!.position(), along = hero.holding!.direction();
      if (hero.grounded) deepest = Math.max(deepest, hero.ragdoll.floor().height - Math.min(at.y + along.y / 2, at.y - along.y / 2));
    }
    expect(hero.ragdoll.centre().x).toBeGreaterThan(FRONT);
    expect(deepest).toBeLessThan(0.12);
  });

  // across the street with too little speed to get there
  it('lets him fall back into the street if he never gets to it', () => {
    const { player, sim } = house('window');
    stand(sim, -0.4, UPSTAIRS);
    player.wait(0.3);
    player.play('run 0.05, right 0.4, right+up 0.1');
    for (let i = 0; i < 60 && !sim.stickman.ragdoll.ghost; i++) player.play('right 0.0084');
    expect(sim.stickman.ragdoll.ghost).toBe(true);
    sim.stickman.ragdoll.addVelocity(-sim.stickman.ragdoll.velocity().x, 0);
    player.wait(3);
    expect(sim.stickman.ragdoll.ghost).toBe(false);
    expect(sim.stickman.ragdoll.centre().y).toBeGreaterThan(0);
    expect(sim.stickman.ragdoll.floor().height).toBeCloseTo(0, 1);
  });

  it('is not what a jump next to a wall does', () => {
    const { player, sim } = house('pane');
    stand(sim, FRONT + 1.2, UPSTAIRS);
    player.play('wait 0.3, up 0.1, wait 1.5');
    expect(sim.stickman.ragdoll.centre().x).toBeGreaterThan(FRONT);
  });

  describe('from a ladder next to it', () => {
    const LADDER = FRONT - 0.9;
    // up the outside of the house, past the window and on to the roof
    function outside(kind: 'window' | 'pane' = 'window', side: 1 | -1 = 1): { player: Playtester; sim: Simulation } {
      const player = new Playtester({ props: false }), { sim } = player, y = UPSTAIRS, sill = y + WINDOW.sill, far = 12, at = (x: number): number => side > 0 ? x : 2 * LADDER - x, span = (a: number, b: number): { from: number; to: number } => ({ from: Math.min(at(a), at(b)), to: Math.max(at(a), at(b)) });
      sim.build({
        platforms: [{ ...span(FRONT, far), y, thickness: 0.2 }, { ...span(FRONT - 0.3, far), y: y + 3.2, thickness: 0.2 }], ladders: [{ x: LADDER, from: 0, to: y + 3.2 }], ledges: [{ x: at(far), y, side: side > 0 ? 1 : -1, wall: false }],
        walls: kind === 'window' ? [{ x: at(FRONT), y, top: sill }, { x: at(FRONT), y: sill + WINDOW.high, top: y + 3 }] : [], things: [{ kind, x: at(FRONT), y }],
      });
      return { player, sim };
    }

    const inside = ({ stickman: { ragdoll } }: Simulation, side: number): boolean => side * (ragdoll.centre().x - LADDER) > 1.2 && ragdoll.floor().height > UPSTAIRS - 0.1;

    for (const kind of ['window', 'pane'] as const) for (const side of [1, -1] as const) for (const keys of ['up+DIR 2.5, DIR 0.5', 'up 1.8, DIR 0.7']) it(`takes him in through a ${kind} to the ${side > 0 ? 'right' : 'left'} with ${keys}`, () => {
      const { player, sim } = outside(kind, side);
      stand(sim, LADDER, 0);
      player.wait(0.3);
      player.play('interact 0.05, wait 0.3');
      expect(sim.stickman.rung).not.toBeNull();
      // however fast he climbs, he is told to go in somewhere near it
      if (!keys.startsWith('up+')) for (let i = 0; i < 600 && sim.stickman.ragdoll.centre().y < UPSTAIRS + 1.2; i++) player.hold('up', 1 / 120);
      player.play(`${keys.replaceAll('DIR', side > 0 ? 'right' : 'left').replace('up 1.8, ', '')}, wait 1.5`);
      expect(inside(sim, side)).toBe(true);
      expect(sim.stickman.health).toBe(100);
      expect(sim.stickman.ragdoll.embedded).toBe(false);
    });

    it('goes on up without a word about it', () => {
      const { player, sim } = outside();
      stand(sim, LADDER, 0);
      player.play('wait 0.3, interact 0.05, wait 0.2, up 1.5');
      expect(sim.stickman.rung).not.toBeNull();
    });

    it('is a way in for an enemy, with him inside', () => {
      const { player, sim } = outside();
      stand(sim, FRONT + 4, UPSTAIRS);
      const foe = sim.sendIn({ x: LADDER - 1.5, y: NECK_HEIGHT });
      sim.stickman.hurt = () => undefined;
      let came = false;
      for (let i = 0; i < 12 * 120 && !came; i++) {
        player.wait(1 / 120);
        came = foe.ragdoll.centre().x > FRONT + 0.5 && foe.ragdoll.centre().y > UPSTAIRS;
      }
      expect(came).toBe(true);
    });
  });

  it('is a way in for an enemy across the street', () => {
    const { player, sim } = house('window');
    stand(sim, FRONT + 5, UPSTAIRS);
    const foe = sim.sendIn({ x: -3, y: UPSTAIRS + NECK_HEIGHT });
    Object.assign(sim.crew.at(-1)!.mind!, { jumper: true });
    sim.stickman.hurt = () => undefined;
    let came = false;
    for (let i = 0; i < 12 * 120 && !came; i++) {
      player.wait(1 / 120);
      came = foe.ragdoll.centre().x > FRONT + 0.5 && foe.ragdoll.centre().y > UPSTAIRS;
    }
    expect(came).toBe(true);
  });
});
