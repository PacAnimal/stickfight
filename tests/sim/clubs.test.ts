import { describe, expect, it } from 'vitest';
import { BAT_MOVES, EXTINGUISHER_MOVES, HEADBUTTS, KNEES } from '../../src/sim/attacks.ts';
import { ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { BAT_KILLS } from '../../src/sim/duels.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { Level, type Thing } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { expectIntact } from './helpers.ts';

const SEEDS = Array.from({ length: 10 }, (_, i) => (i + 1) * 7919);

function facing(x: number, seed: number, holding?: ItemKind, health = 100): Playtester {
  const player = new Playtester({ props: false, seed, enemy: { x, fights: false } });
  player.sim.enemy!.health = health;
  if (holding) {
    player.sim.build({ things: [{ kind: holding, x: 0, y: 0 }] });
    player.sim.stickman.take(player.sim.items.at(-1)!);
  }
  player.wait(0.2);
  return player;
}

const hits = (player: Playtester, script: string) => player.play(script).flatMap(({ events }) => events).filter(event => event.kind === 'hit' && event.material === 'flesh');

describe('a kick at somebody right in front of him', () => {
  it.each(['lightKick', 'heavyKick'] as const)('%s is a knee, and lands', key => {
    for (const seed of SEEDS) for (const x of [0.15, 0.3, 0.42]) {
      const player = facing(x, seed), landed = hits(player, `${key} 0.05`);
      expect(KNEES[key]).toContain(player.sim.stickman.attack!.strikes[0]!.move);
      expect([...landed, ...hits(player, 'wait 0.6')].length, `seed ${seed}, ${x} m`).toBeGreaterThan(0);
    }
  });

  it.each(['lightKick', 'heavyKick'] as const)('%s is still a kick with room for one', key => {
    for (const seed of SEEDS) {
      const player = facing(0.9, seed);
      player.play(`${key} 0.05`);
      expect(KNEES[key]).not.toContain(player.sim.stickman.attack!.strikes[0]!.move);
    }
  });
});

describe('a quick punch nose to nose', () => {
  const many = Array.from({ length: 16 }, (_, i) => i + 1);
  const butts = (player: Playtester): boolean => HEADBUTTS.includes(player.sim.stickman.attack!.strikes[0]!.move);

  it.each([0.2, 0.3, 0.42])('is often a headbutt, which lands on his head, %s m off', x => {
    let butted = 0;
    for (const seed of many) {
      const player = facing(x, seed), landed = hits(player, 'lightPunch 0.05');
      if (!butts(player)) continue;
      butted++;
      expect([...landed, ...hits(player, 'wait 0.6')], `seed ${seed}`).toMatchObject([{ attack: 'lightPunch', weapon: null }]);
      expectIntact(player.frames);
    }
    expect(butted).toBeGreaterThan(3);
    expect(butted).toBeLessThan(many.length);
  });

  it.each([['with room for an arm', 0.9, null, undefined], ['with somebody else about', 0.3, 1.5, undefined], ['with something in his hand', 0.3, null, 'bat']] as const)('is never one %s', (_, x, other, holding) => {
    for (const seed of many) {
      const player = facing(x, seed, holding);
      if (other) player.sim.sendIn({ x: other, fights: false });
      player.play('wait 0.1, lightPunch 0.05');
      expect(butts(player)).toBe(false);
    }
  });
});

describe('a baseball bat', () => {
  it.each([100, 20])('sends him across the room folded round it, with his hands and feet behind the rest of him, at %i health', health => {
    const player = facing(1.1, 1, 'bat', health), him = player.sim.stickman, foe = player.sim.enemy!, homer = BAT_MOVES.heavyPunch!.find(({ homers }) => homers)!;
    him.duelWith = () => null;
    him['pick'] = (moves => moves.includes(homer as never) ? homer : moves[0]) as (typeof him)['pick'];
    const { x } = foe.ragdoll.centre();
    player.play('heavyPunch 0.05');
    for (let i = 0; i < 60 && foe.action !== 'down'; i++) player.wait(0.01);
    player.wait(0.25);
    const hips = foe.ragdoll.end('torso', 'end').x;
    for (const limb of ['nearForearm', 'farForearm', 'nearShin', 'farShin'] as const) if (!foe.ragdoll.lost.includes(limb)) expect(foe.ragdoll.end(limb, 'end').x).toBeLessThan(hips);
    player.wait(0.5);
    expect(foe.ragdoll.centre().x - x).toBeGreaterThan(5);
    expectIntact(player.frames);
  });

  it.each(['lightPunch', 'heavyPunch'] as const)('hits with %s, whatever the distance', key => {
    for (const seed of SEEDS) for (const x of [0.6, 1, 1.25]) {
      const player = facing(x, seed, 'bat'), [hit] = hits(player, `${key} 0.05, wait 0.9`);
      expect(hit, `seed ${seed}, ${x} m`).toMatchObject({ weapon: 'bat', thrown: key === 'heavyPunch' });
    }
  });

  it('is swung round him and never poked with, every way there is', () => {
    for (const move of [...BAT_MOVES.lightPunch!, ...BAT_MOVES.heavyPunch!]) {
      const player = facing(1.1, 1, 'bat', 1000), him = player.sim.stickman, turns: number[] = [];
      player.play('heavyPunch 0.02');
      him.attack!.strikes[0]!.move = move;
      for (let i = 0; i < 100; i++) {
        player.wait(1 / 120);
        if (him.attack?.phase === 'strike') turns.push(him.twist * 180 / Math.PI);
      }
      // from behind one shoulder to the other side of him
      expect(Math.max(...turns)).toBeGreaterThan(90);
      expect(Math.min(...turns)).toBeLessThan(-65);
    }
  });

  it('hits harder with the heavy one, which floors everybody', () => {
    const left = (key: string): number[] => SEEDS.map(seed => {
      const player = facing(1, seed, 'bat', 1000);
      player.play(`${key} 0.05, wait 0.9`);
      return player.sim.enemy!.health;
    });
    expect(Math.max(...left('heavyPunch'))).toBeLessThan(Math.min(...left('lightPunch')));
  });

  it('now and then comes up between his legs, and that hurts', () => {
    const groins = [...SEEDS, ...SEEDS.map(seed => seed + 1), ...SEEDS.map(seed => seed + 2)].flatMap(seed => {
      const player = facing(1, seed, 'bat', 1000);
      return player.play('heavyPunch 0.05, wait 1.2').flatMap(({ events }) => events).filter(event => (event.kind === 'hit' && event.spot === 'groin') || event.kind === 'cry').map(({ kind }) => kind);
    });
    expect(groins).toContain('hit');
    expect(groins).toContain('cry');
    expect(BAT_MOVES.heavyPunch!.some(({ scoops }) => scoops)).toBe(true);
  });

  it('leans on a wall until he takes it, without bending down', () => {
    const player = new Playtester({ props: false });
    player.sim.build({ things: [{ kind: 'bat', x: 0.4, y: 0, lean: 10 }] });
    const [bat] = player.sim.items, { x, y } = bat!.position();
    player.play('wait 0.5');
    expect(bat!.position()).toMatchObject({ x, y });
    const taking = player.play('interact 0.05, wait 0.6');
    expect(player.sim.stickman.holding).toBe(bat);
    expect(taking.some(({ action }) => action === 'duck')).toBe(false);
    player.play('down+interact 0.1, wait 1');
    expect(player.sim.stickman.holding).toBeNull();
    expect(bat!.position().y).toBeLessThan(0.1);
  });

  it('is found against the walls of the levels, never on the floor', () => {
    const things = SEEDS.flatMap(seed => {
      const level = new Level(seed), found: Thing[] = [];
      for (let x = 0; x < 300; x += 20) found.push(...(level.grow(x)?.things ?? []));
      return found.filter(({ kind }) => kind === 'bat');
    });
    expect(things.length).toBeGreaterThan(5);
    for (const bat of things) expect(bat).toHaveProperty('lean');
  });
});

describe('a fire extinguisher in his hands', () => {
  const beside = (seed = 1): Playtester => {
    const player = new Playtester({ props: false, seed });
    player.sim.build({ fittings: [{ kind: 'extinguisher', x: 0.35, y: 0 }] });
    player.play('wait 0.1, interact 0.05, wait 0.6');
    return player;
  };

  it('is crouched for, once he finds it low beside him', () => {
    const player = new Playtester({ props: false }), { sim } = player;
    player.wait(0.3);
    const item = sim['lay']('extinguisher', 0.35, 0.35);
    item.prop({ x: 0.35, y: 0.35 });
    sim.stickman['reachFor'](item);
    let stooped = 0;
    // down held, as an enemy does who is going for something on the floor
    for (let i = 0; i < 1.6 * 120; i++) {
      player.hold('down', 1 / 120);
      if (player.sim.stickman.stooping) stooped += 1 / 120;
    }
    expect(player.sim.stickman.holding?.kind).toBe('extinguisher');
    expect(stooped).toBeLessThan(1);
  });

  it('comes off the wall', () => {
    const { sim } = beside();
    expect(sim.stickman.holding?.kind).toBe('extinguisher');
    expect(sim.decor).toHaveLength(0);
  });

  it('hits in several ways', () => {
    for (const seed of SEEDS) for (const x of [0.6, 1]) expect(hits(facing(x, seed, 'extinguisher'), 'lightPunch 0.05, wait 0.9')[0], `seed ${seed}, ${x} m`).toMatchObject({ weapon: 'extinguisher' });
    expect(EXTINGUISHER_MOVES.lightPunch!.length).toBeGreaterThan(2);
  });

  it('is mostly swung round him, and only now and then poked with', () => {
    const swung = EXTINGUISHER_MOVES.lightPunch!.filter(move => {
      const player = facing(1.1, 1, 'extinguisher', 1000), him = player.sim.stickman, turns: number[] = [];
      player.play('lightPunch 0.02');
      him.attack!.strikes[0]!.move = move;
      for (let i = 0; i < 100; i++) {
        player.wait(1 / 120);
        if (him.attack?.phase === 'strike') turns.push(him.twist * 180 / Math.PI);
      }
      return Math.max(...turns) > 80 && Math.min(...turns) < -55;
    });
    expect(swung.length).toBeGreaterThanOrEqual(5);
    expect(swung.length / EXTINGUISHER_MOVES.lightPunch!.length).toBeGreaterThan(0.7);
  });

  it('is thrown with the heavy one, and takes somebody off his feet', () => {
    for (const seed of SEEDS) {
      const player = facing(2.5, seed, 'extinguisher', 1000), [hit] = hits(player, 'heavyPunch 0.05, wait 0.8');
      expect(player.sim.stickman.holding).toBeNull();
      expect(hit, `seed ${seed}`).toMatchObject({ weapon: 'extinguisher', thrown: true });
    }
  });

  it('drops where it hit, rather than bouncing back', () => {
    for (const seed of SEEDS) {
      const player = facing(2.5, seed, 'extinguisher', 1000), [tank] = player.sim.items;
      player.play('heavyPunch 0.05, wait 1.6');
      expect(tank!.position().x, `seed ${seed}`).toBeGreaterThan(1.2);
      expect(tank!.position().y).toBeLessThan(0.5);
    }
  });

  it('comes back, if somebody picks it up', () => {
    const player = new Playtester({ props: false });
    player.sim.sendIn({ x: 3.4, health: 1000 });
    player.sim.build({ things: [{ kind: 'extinguisher', x: 2.6, y: 0 }] });
    const enemy = player.sim.enemy!, came: string[] = [];
    let carried = false;
    for (let i = 0; i < 12 * 120 && came.length === 0; i++) {
      player.play('wait 0.0083');
      carried ||= enemy.holding?.kind === 'extinguisher';
      for (const event of player.sim.events) if (event.kind === 'hit' && event.weapon === 'extinguisher') came.push(event.kind);
    }
    expect(carried).toBe(true);
    expect(came).toHaveLength(1);
    expect(player.sim.stickman.health).toBeLessThan(100);
  });

  it('goes off like a rocket when somebody shoots it out of his hands', () => {
    const shot = SEEDS.filter(seed => {
      const player = facing(5, seed, 'gun', 1000), { sim } = player;
      sim.build({ things: [{ kind: 'extinguisher', x: 5, y: 0 }] });
      sim.enemy!.take(sim.items.at(-1)!);
      player.wait(0.4);
      for (let i = 0; i < 10 && sim.canisters.length === 0; i++) player.play('lightPunch 0.05, wait 0.3');
      if (sim.canisters.length > 0) expect(sim.enemy!.holding).toBeNull();
      return sim.canisters.length > 0;
    });
    expect(shot.length).toBeGreaterThan(0);
  });
});

it('lets go of reaching for an extinguisher that a bullet has made a canister of', () => {
  const player = new Playtester({ props: false });
  player.sim.build({ things: [{ kind: 'extinguisher', x: 0.4, y: 0, lean: 10 }] });
  player.play('wait 0.5, interact 0.02');
  const [extinguisher] = player.sim.items;
  player.sim['clear'](extinguisher!);
  expect(() => player.play('wait 0.6')).not.toThrow();
  expect(player.sim.stickman.holding).toBeNull();
});

// somebody in the way of whatever it is
it('gives up reaching for something he gets no nearer to', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ things: [{ kind: 'bat', x: 0.95, y: 0 }], walls: [{ x: 0.45, y: 0, top: 3 }] });
  player.play('wait 0.3, down+interact 0.05');
  let stooped = 0;
  for (let i = 0; i < 240; i++) {
    player.play(`down ${1 / 120}`);
    stooped += Number(sim.stickman.stooping);
  }
  expect(stooped / 120).toBeLessThan(1);
  expect(sim.stickman.holding).toBeNull();
});

it.each([1, -1])('taps him on the head with the bat before the blow that kills, side %i', side => {
  const player = new Playtester({ props: false, seed: 2 }), { sim } = player, hero = sim.stickman;
  player.wait(0.2);
  hero.take(sim['lay']('bat', 0));
  const foe = sim.sendIn({ x: side * 0.95, fights: false, health: 5 });
  player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.35`);
  hero.duelWith = () => BAT_KILLS.find(({ name }) => name === 'Knock, knock')!;
  player.hold('lightPunch', 0.02);
  const taps: number[] = [];
  for (let i = 0; i < 1.4 / STEP; i++) {
    const frames = player.wait(STEP);
    if (!frames.some(({ events }) => events.some(event => event.kind === 'hit'))) continue;
    const { x, y } = hero.holding!.body.getLocalPoint(foe.ragdoll.bodies.head.getPosition());
    taps.push(Math.hypot(Math.max(0, Math.abs(x) - ITEMS.bat.length / 2), y));
  }
  expect(taps.slice(1, 3).every(off => off < 0.15)).toBe(true);
});
