import { describe, expect, it } from 'vitest';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { Hero } from '../../src/sim/hero.ts';
import { Grenade } from '../../src/sim/grenade.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';

// Plays for that long with the real keys, against everybody, with only the health he has
function played(seed: number, seconds: number, buildings?: number, enough: (sim: Simulation, hero: Hero) => boolean = () => false): { sim: Simulation; hero: Hero; gate: number; furthest: number; kills: number } {
  const sim = new Simulation({ level: true, seed, ...(buildings !== undefined && { buildings, stage: 'base' as const }) }), hero = new Hero(), dead = new Set<object>();
  let gate = Infinity, furthest = 0;
  for (let i = 0; i < seconds / STEP && !enough(sim, hero); i++) {
    sim.step(hero.press(sim));
    const { x } = sim.stickman.ragdoll.centre();
    furthest = Math.max(furthest, x);
    if (gate === Infinity && sim.level!.complex && x > sim.level!.complex.from) gate = hero.deaths;
    for (const { figure } of sim.crew) if (figure.dead) dead.add(figure);
  }
  return { sim, hero, gate, furthest, kills: dead.size };
}

describe('somebody who only knows the keys', () => {
  // every level is played once, in a test of its own, and then they count together
  const once = (play: (seed: number) => ReturnType<typeof played>): typeof play => {
    const levels = new Map<number, ReturnType<typeof played>>();
    return seed => levels.get(seed) ?? levels.set(seed, play(seed)).get(seed)!;
  };

  describe('through the gate and down into the complex', () => {
    const SEEDS = [2, 16, 6, 10], under = (sim: Simulation, hero: Hero): boolean => hero.used.length > 0 && sim.stickman.ragdoll.centre().y < sim.level!.complex!.y;
    const level = once(seed => played(seed, 180, 0, under));

    it.each(SEEDS)('fights his way, seed %i', seed => {
      expect(level(seed).gate).toBeLessThan(Infinity);
    });

    // one unlucky fight says nothing, so all of them together
    it('dies seldom, and takes a good many with him', () => {
      const levels = SEEDS.map(level), sum = (of: (one: ReturnType<typeof played>) => number): number => levels.reduce((total, one) => total + of(one), 0), deaths = sum(({ hero }) => hero.deaths);
      expect(sum(({ gate }) => gate)).toBeLessThanOrEqual(SEEDS.length);
      expect(deaths).toBeLessThanOrEqual(3.5 * SEEDS.length);
      expect(sum(({ kills }) => kills)).toBeGreaterThan(5 * deaths);
    });

    // one fight more or less decides whether he gets there in time
    it('is hard, but not hopeless', () => {
      const levels = SEEDS.map(level);
      expect(levels.reduce((sum, { hero }) => sum + hero.deaths, 0)).toBeGreaterThan(0);
      expect(levels.filter(({ sim, hero }) => under(sim, hero)).length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('down through the bunker and up in the elevator', () => {
    it.each([1, 2, 3])('comes out at the base on his own, seed %i', seed => {
      const sim = new Simulation({ level: true, seed, buildings: 0 }), hero = new Hero(), level = sim.level!;
      let rode = false;
      for (let i = 0; i < 330 / STEP && !(rode && !sim.stickman.riding); i++) {
        sim.step(hero.press(sim));
        rode ||= sim.stickman.riding !== null;
      }
      expect(rode).toBe(true);
      const { x } = sim.stickman.ragdoll.centre();
      expect(x).toBeGreaterThan(level.base!);
      expect(sim.stickman.ragdoll.floor().height).toBeCloseTo(level.pathAt(x), 1);
    });
  });

  describe('into the first buildings', () => {
    const SEEDS = [1, 2, 3, 4, 5, 6], level = once(seed => played(seed, 120));

    it.each(SEEDS)('gets well into them, seed %i', seed => {
      expect(level(seed).furthest).toBeGreaterThan(55);
    });

    it('does so without dying much', () => {
      expect(SEEDS.map(level).reduce((sum, { hero }) => sum + hero.deaths, 0) / SEEDS.length).toBeLessThan(1.5);
    });
  });

  it('walks over to a health kit when he is hurt and nobody is about, and uses it', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero();
    sim.build({ fittings: [{ kind: 'healthKit', x: 2.5, y: 0 }] });
    sim.stickman.health = 30;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    for (let i = 0; i < 8 / STEP; i++) sim.step(hero.press(sim));
    expect(hero.kits).toBeGreaterThan(0);
    expect(sim.stickman.health).toBeGreaterThan(60);
  });

  it('leaves a health kit on the far side of a stairwell alone, rather than turn back for it on every step', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), { ragdoll } = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    const { x } = ragdoll.centre(), y = ragdoll.floor().height, from = x + 1, to = from + 4.5, high = y + 2.7;
    sim.build({ stairs: [{ from, to, low: y, high, up: 1, steps: 15 }], grounds: [{ from: to, to: to + 9, y: high }], platforms: [{ from: x - 4, to: from + 0.5, y: high, thickness: 0.24 }], fittings: [{ kind: 'healthKit', x: from, y: high }] });
    sim.stickman.health = 50;
    let i = 0;
    while (i < 20 / STEP && ragdoll.centre().x < to + 3) {
      sim.step(hero.press(sim));
      i++;
    }
    expect(i * STEP).toBeLessThan(5);
  });

  // the way somebody plays who has the keys under his fingers
  // the first minutes of this one go past drops high enough to come down from
  it('runs, flies and slides at them, and comes down on them from above', () => {
    const sim = new Simulation({ level: true, seed: 2 }), hero = new Hero(), stickman = sim.stickman, seen = new Set<object>(), done = new Set<string>();
    let ran = 0, steps = 0;
    for (; steps < 300 / STEP; steps++) {
      sim.step(hero.press(sim));
      ran += Number(stickman.running);
      const { attack, action } = stickman, plunge = (stickman as unknown as { plunge: object | null }).plunge;
      if (attack && !seen.has(attack)) done.add(action);
      if (plunge) done.add('plunge');
      if (attack) seen.add(attack);
    }
    expect(ran / steps).toBeGreaterThan(0.5);
    expect([...done]).toEqual(expect.arrayContaining(['air', 'slide', 'plunge']));
  });

  it('comes down on nobody who is on his way up the edge he jumps off', () => {
    // seed 3 brings one up the edge at 17 as he jumps off it at 25 seconds
    const sim = new Simulation({ level: true, seed: 3 }), hero = new Hero();
    const plunged: string[] = [];
    for (let i = 0; i < 27 / STEP; i++) {
      sim.step(hero.press(sim));
      if (hero.why === 'comes down on them') plunged.push(sim.crew.filter(({ figure }) => !figure.dead && Math.abs(figure.ragdoll.centre().x - sim.stickman.ragdoll.centre().x) < 4).map(({ figure }) => figure.action).join());
    }
    expect(plunged.every(actions => actions.split(',').some(action => action !== 'hang' && action !== 'climb'))).toBe(true);
  });

    it('cooks a grenade and throws it through the glass of a door at whoever is behind it', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), stickman = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    const floor = stickman.ragdoll.floor().height, at = Math.round((stickman.ragdoll.centre().x + 3) * 10) / 10;
    // every third one has glass
    const x = at + (3 - Math.round(at * 10) % 3) % 3 / 10;
    sim.build({ things: [{ kind: 'door', x, y: floor, loose: false }] });
    const foe = sim.sendIn({ x: x + 2.5, fights: false });
    stickman.grenades = 1;
    const door = sim.doors.find(one => one.x === x)!;
    let cooked = 0, shutAsItWent = false;
    for (let i = 0; i < 3.5 / STEP; i++) {
      sim.step(hero.press(sim));
      cooked = Math.max(cooked, stickman.cooking ?? 0);
      shutAsItWent ||= door.shattered && !door.open;
    }
    expect(cooked).toBeGreaterThan(1.5);
    expect(shutAsItWent).toBe(true);
    expect(foe.health).toBeLessThan(50);
  });

  it('kicks open a shut door between him and a man on the floor he goes to stomp', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), stickman = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    const floor = stickman.ragdoll.floor().height, at = Math.round((stickman.ragdoll.centre().x + 0.9) * 10) / 10;
    // one without glass, so that it is not a grenade
    const x = at + (4 - Math.round(at * 10) % 3) % 3 / 10;
    sim.build({ things: [{ kind: 'door', x, y: floor, loose: false }] });
    const foe = sim.sendIn({ x: x + 0.9, fights: false });
    foe['fall']();
    const door = sim.doors.find(one => one.x === x)!;
    for (let i = 0; i < 1.5 / STEP && !door.open; i++) sim.step(hero.press(sim));
    expect(door.glazed).toBe(false);
    expect(door.open).toBe(true);
  });

  it('takes the boards off a door barred on his side at a man behind it, and fights him', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), stickman = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    // boarded up on his side, the side the man is not
    const floor = stickman.ragdoll.floor().height, x = Math.round((stickman.ragdoll.centre().x + 0.7) * 10) / 10;
    sim.build({ things: [{ kind: 'door', x, y: floor, loose: false, barred: -1 }] });
    const foe = sim.sendIn({ x: x + 1.4, fights: false }), door = sim.doors.find(one => one.x === x)!;
    for (let i = 0; i < 6 / STEP && foe.health === 100; i++) sim.step(hero.press(sim));
    expect(door.barred).toBeNull();
    expect(foe.health).toBeLessThan(100);
  });

  it('does not run into a wall to get away from a grenade', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), stickman = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    const floor = stickman.ragdoll.floor().height, { x } = stickman.ragdoll.centre();
    sim.build({ walls: [{ x: x + 0.45, y: floor, top: floor + 4 }] });
    const grenade = new Grenade(sim.world, { x: x - 1.2, y: floor + 0.1 });
    grenade.live = true;
    sim.grenades.push(grenade);
    let into = 0;
    for (let i = 0; i < 0.6 / STEP; i++) {
      const keys = hero.press(sim);
      if (keys.right && hero.why === 'runs from a grenade') into++;
      sim.step(keys);
    }
    expect(into).toBe(0);
  });

  it('takes cover in the corner a grenade has driven him into, rather than go back and forth in it', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), stickman = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    // the way on is to the right, past the grenade
    const floor = stickman.ragdoll.floor().height, { x } = stickman.ragdoll.centre();
    sim.build({ walls: [{ x: x - 1.2, y: floor, top: floor + 4 }] });
    const grenade = new Grenade(sim.world, { x: x + 1.5, y: floor + 0.1 });
    grenade.live = true;
    sim.grenades.push(grenade);
    let back = 0;
    for (let i = 0; i < 2 / STEP; i++) {
      const keys = hero.press(sim);
      if (keys.right) back++;
      sim.step(keys);
    }
    expect(back).toBe(0);
    expect(hero.why).toBe('takes cover from a grenade');
  });

  it('gets well away from a grenade with somebody to fight beyond it, rather than back and forth at the edge of it', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), stickman = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    const floor = stickman.ragdoll.floor().height, { x } = stickman.ragdoll.centre();
    const grenade = new Grenade(sim.world, { x: x - 2.5, y: floor + 0.1 });
    grenade.live = true;
    sim.grenades.push(grenade);
    sim.sendIn({ x: x - 1.6 });
    let turns = 0, was = '';
    for (let i = 0; i < 0.6 / STEP; i++) {
      const keys = hero.press(sim), way = keys.left ? 'left' : keys.right ? 'right' : was;
      if (way !== was && was !== '') turns++;
      was = way;
      sim.step(keys);
    }
    let nearest = Infinity;
    for (let i = 0; i < 1.5 / STEP; i++) {
      sim.step(hero.press(sim));
      nearest = Math.min(nearest, Math.abs(stickman.ragdoll.centre().x - grenade.body.getPosition().x));
    }
    // and only goes back for him once it is well behind him
    expect(nearest).toBeGreaterThan(4);
    expect(turns).toBeLessThan(2);
  });

  it('goes down a hole on his way, rather than turn back at the edge of it with his hips out over it', () => {
    const sim = new Simulation({ level: true, seed: 3, stage: 'base', buildings: 0 }), hero = new Hero(), { ragdoll } = sim.stickman;
    for (let x = 10; x < 200; x += 10) sim.level!.grow(x, -200);
    const hole = sim.level!.ways.find(({ kind }) => kind === 'hole')!;
    sim['explore'](hole.x);
    ragdoll['shift'](hole.above.to + 0.15 - ragdoll.centre().x, hole.y + 1 - ragdoll.centre().y);
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    for (let i = 0; i < 1.5 / STEP; i++) sim.step(hero.press(sim));
    expect(sim.stickman.feet().y).toBeLessThan(hole.low + 0.5);
  });

  // on a platform high up, with the edge on his right
  function upThere(): { sim: Simulation; hero: Hero; x: number; y: number; floor: number } {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), { ragdoll } = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    const from = ragdoll.centre().x, floor = ragdoll.floor().height, x = from + 1.5, y = floor + 4.5;
    sim.build({ platforms: [{ from: from - 1, to: x, y, thickness: 0.24 }], ledges: [{ x, y, side: -1, wall: false }] });
    ragdoll['shift'](0, 4.5);
    for (let i = 0; i < 0.3 / STEP; i++) sim.step(NO_INPUT);
    return { sim, hero, x, y, floor };
  }

  it('falls through a narrow gap by a wall, rather than jump back up', () => {
    const { sim, hero, x, floor } = upThere();
    sim.build({ solids: [{ from: x + 0.7, to: x + 0.9, low: floor + 2.3, high: floor + 9 }] });
    for (let i = 0; i < 6 / STEP; i++) sim.step(hero.press(sim));
    expect(sim.stickman.feet().y).toBeLessThan(floor + 2);
  });

  it('and so does anybody else who gets wedged in there, without a key', () => {
    const { sim, x, floor } = upThere(), { stickman } = sim, { ragdoll } = stickman;
    sim.build({ solids: [{ from: x + 0.7, to: x + 0.9, low: floor + 2.3, high: floor + 9 }] });
    for (let i = 0; i < 2 / STEP && stickman.action !== 'air'; i++) sim.step({ ...NO_INPUT, right: true, run: i === 0 });
    for (let i = 0; i < 2.5 / STEP; i++) {
      sim.step(NO_INPUT);
      if (ragdoll.limp) expect(['down', 'rise']).toContain(stickman.action);
    }
    expect(stickman.feet().y).toBeLessThan(floor + 0.5);
    expect(ragdoll.end('torso', 'end').y).toBeLessThan(floor + 1.2);
  });

  it('lets go of the edge he has just stepped off, rather than climb back up', () => {
    const { sim, hero, x, y } = upThere(), { stickman } = sim, { ragdoll } = stickman;
    hero.press(sim);
    ragdoll['shift'](x + 0.35 - ragdoll.centre().x, -1.2);
    for (let i = 0; i < 1 / STEP && stickman.action !== 'hang'; i++) sim.step({ ...NO_INPUT, left: true });
    expect(stickman.action).toBe('hang');
    for (let i = 0; i < 1 / STEP; i++) sim.step(hero.press(sim));
    expect(stickman.feet().y).toBeLessThan(y - 2.5);
  });

  it('dives through a window that is on his way', () => {
    const sim = new Simulation({ level: true, seed: 1 }), hero = new Hero(), stickman = sim.stickman;
    (sim as unknown as { posts: unknown[] }).posts = [];
    sim.crew.length = 0;
    const floor = stickman.ragdoll.floor().height, x = stickman.ragdoll.centre().x + 3;
    sim.windows.push({ x, low: floor + 0.8, high: floor + 2 });
    let dived = false;
    for (let i = 0; i < 3 / STEP; i++) {
      sim.step(hero.press(sim));
      dived ||= (stickman as unknown as { opening: object | null }).opening !== null;
    }
    expect(dived).toBe(true);
  });

  it('plays the same level the same way every time', () => {
    const end = (): unknown => played(3, 15, 0).sim.stickman.ragdoll.centre();
    expect(end()).toEqual(end());
  });
});

it('blows and bullets do less to him in a level, but not in the arena', () => {
  expect(new Simulation({ level: true, seed: 1 }).stickman.feels).toBeLessThan(1);
  expect(new Simulation({}).stickman.feels).toBe(1);
});

it.each([1, -1])('hits whoever stands between him and a gun, rather than walking into him, on side %i', side => {
  const sim = new Simulation({ props: false }), hero = new Hero(), near = sim.sendIn({ x: side * 0.7, fights: false, health: 1000 });
  sim.sendIn({ x: side * 2.5, fights: false, armed: 'shotgun' });
  let struck = false;
  for (let i = 0; i < 1.5 / STEP; i++) {
    sim.step(hero.press(sim));
    struck ||= near.health < 1000;
  }
  expect(struck).toBe(true);
});
