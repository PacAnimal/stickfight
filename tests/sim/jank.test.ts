import { describe, expect, it } from 'vitest';
import { Vec2 } from 'planck';
import { BAT_KILLS, COUPS_DE_GRACE, EXTINGUISHER_KILLS, FIST_KILLS, FLOOR_STABS, PISTOL_KILLS, RIFLE_KILLS, SHOTGUN_KILLS, SKEWERS, SWORD_CLEAVES, SWORD_KILLS, type Duel } from '../../src/sim/duels.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { place } from '../../src/sim/ragdoll.ts';
import { Playtester, type Key } from '../../src/sim/playtester.ts';
import { Showdown } from '../../src/sim/showdown.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';

const STEP = 1 / 120;
const LONGEST_SECONDS = 140;

describe('nothing looks broken', () => {
  it.each([1, 3, 5, 7])('in demo fight %i', seed => {
    const show = new Showdown(seed), watch = new JankWatch();
    for (let i = 0; i < LONGEST_SECONDS / STEP && !show.done; i++) {
      show.step();
      watch.look(show.sim);
    }
    expect(show.done).toBe(true);
    expect(say(watch.found)).toEqual([]);
  });

  // every key at random, mostly to the right, through ledges, crates and doorways
  it.each([3, 14, 24, 41, 57])('in level %i, whatever he presses', seed => {
    const player = new Playtester({ level: true, seed }), watch = new JankWatch(), keys: Key[] = ['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick', 'interact', 'taunt'];
    let dice = seed * 7919;
    const roll = (): number => (dice = dice * 48271 % 2147483647) / 2147483647;
    while (player.sim.time < 90) {
      const held: Key[] = roll() < 0.75 ? [roll() < 0.8 ? 'right' : 'left'] : [], way = roll();
      if (way < 0.4) held.push(way < 0.25 ? 'up' : 'down');
      if (roll() < 0.08) held.push('run');
      if (roll() < 0.5) held.push(keys[Math.floor(roll() * keys.length)]!);
      for (let i = 0; i < 5 + roll() * 48; i++) {
        player.hold(held, STEP);
        player.frames.length = 0;
        watch.look(player.sim);
      }
    }
    expect(say(watch.found)).toEqual([]);
    // nor has anything fallen out of the world
    for (const { body } of [...player.sim.props, ...player.sim.items]) expect(body.getPosition().y).toBeGreaterThan(-20);
  });

  const kills: [ItemKind | null, 'lightPunch' | 'heavyPunch', Duel[]][] = [['sword', 'lightPunch', [...SKEWERS, ...SWORD_KILLS]], ['sword', 'heavyPunch', SWORD_CLEAVES], [null, 'lightPunch', FIST_KILLS], ['extinguisher', 'lightPunch', EXTINGUISHER_KILLS], ['bat', 'lightPunch', BAT_KILLS], ['gun', 'heavyPunch', PISTOL_KILLS], ['rifle', 'heavyPunch', RIFLE_KILLS], ['shotgun', 'heavyPunch', SHOTGUN_KILLS]];
  it.each(kills.flatMap(([weapon, key, duels]) => duels.map(duel => [duel.name, weapon, key, duel] as const)))('in %s', (_, weapon, key, duel) => {
    for (const side of [1, -1]) {
      const player = new Playtester({ props: false, seed: 2 }), { sim } = player, watch = new JankWatch();
      player.wait(0.2);
      if (weapon) sim.stickman.take(sim['lay'](weapon, 0));
      sim.sendIn({ x: side * 0.95, fights: false, health: 5 });
      player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.35`);
      sim.stickman.duelWith = () => duel;
      player.hold(key, 0.02);
      for (let i = 0; i < 2.5 / STEP; i++) {
        player.wait(STEP);
        watch.look(sim);
      }
      expect(say(watch.found)).toEqual([]);
    }
  });

  // from closer than they were drawn for, and whichever he picks there with a kick pressed too
  it.each([...FIST_KILLS.map(duel => [duel.name, null, duel] as const), ...BAT_KILLS.map(duel => [duel.name, 'bat', duel] as const), ['his own pick', 'bat', null] as const]
    .flatMap(([name, weapon, duel]) => [0.5, 0.6, 0.75].map(at => [name, at, weapon, duel] as const)))('in %s from %f m', (_, at, weapon, duel) => {
    const player = new Playtester({ props: false, seed: 2 }), { sim } = player, watch = new JankWatch();
    player.wait(0.2);
    if (weapon) sim.stickman.take(sim['lay'](weapon, 0));
    sim.sendIn({ x: at, fights: false, health: 5 });
    player.play('right 0.02, wait 0.35');
    if (duel) sim.stickman.duelWith = () => duel;
    else sim.stickman['roll'] = () => 0;
    player.hold(duel ? 'lightPunch' : ['heavyPunch', 'lightKick'], 0.02);
    for (let i = 0; i < 2.5 / STEP; i++) {
      player.wait(STEP);
      watch.look(sim);
    }
    expect(say(watch.found)).toEqual([]);
  });
});

// a leg hanging down, or one sticking up
it.each([[-0.8, false], [0.9, true]])('with a foot %f m over the floor he lies dead on, he is propped up: %s', (off, propped) => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim, { ragdoll } = stickman, watch = new JankWatch();
  player.wait(0.5);
  stickman.hurt({ damage: 999, launch: [0, 0], spin: 0, knockdown: true }, 1, sim);
  player.wait(2.5);
  const end = ragdoll.end.bind(ragdoll), floor = ragdoll.floor().height;
  ragdoll.end = (bone, which) => bone === 'farFoot' ? new Vec2(end(bone, which).x, floor + off) : end(bone, which);
  for (let i = 0; i < 3 / STEP; i++) {
    player.wait(STEP);
    watch.look(sim);
  }
  expect(say(watch.found).some(line => line.includes('up in the air'))).toBe(propped);
});

it.each([['on his shoulder', false], ['nowhere near him', true]] as const)('a blow with the extinguisher %s is too far from the middle of him: %s', (_, jank) => {
  const player = new Playtester({ props: false, enemy: { x: 0.9, fights: false } }), { sim } = player, { stickman } = sim, watch = new JankWatch();
  stickman.take(sim['lay']('extinguisher', 0));
  player.wait(0.5);
  player.play('lightPunch 0.05');
  while (stickman.attack?.phase !== 'strike') player.wait(STEP);
  const { torso } = sim.enemy!.ragdoll.bodies, club = stickman.holding!.body, { x, y } = torso.getPosition(), on = jank ? 1 : 0;
  // the arm along the top of his torso, and the rest of it over him
  place(stickman.ragdoll.bodies.nearForearm, new Vec2(x - 0.1, y + 0.2 + on), 90 * Math.PI / 180);
  place(club, new Vec2(x, y + 0.45 + on), 0);
  // as it turns into the one that kills him
  watch['duel'] = { plan: EXTINGUISHER_KILLS[0]!, foe: sim.enemy! } as never;
  sim.events = [{ kind: 'hit', attack: 'lightPunch', weapon: 'extinguisher', material: 'flesh', thrown: false, x, y, strength: 5 }];
  watch.look(sim);
  expect(say(watch.found).some(line => line.includes('m away'))).toBe(jank);
});

it('says nothing of somebody lying dead with his hips just past the edge of a floor', () => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim, { ragdoll } = stickman, watch = new JankWatch();
  player.wait(0.5);
  stickman.hurt({ damage: 999, launch: [0, 0], spin: 0, knockdown: true }, 1, sim);
  player.wait(2.5);
  // everything to one side of his hips is on the floor, and they are not
  const hips = ragdoll.end('torso', 'end').x, side = Math.sign(ragdoll.end('head', 'end').x - hips), { floorAt } = sim, floor = ragdoll.floor.bind(ragdoll), end = ragdoll.end.bind(ragdoll);
  sim.floorAt = (x, y, boxes) => (x - hips) * side < 0.05 ? -4 : floorAt.call(sim, x, y, boxes);
  ragdoll.floor = () => ({ ...floor(), height: -4 });
  ragdoll.end = (bone, which) => bone === 'farFoot' ? new Vec2(end(bone, which).x, -0.9) : end(bone, which);
  for (let i = 0; i < 3 / STEP; i++) {
    player.wait(STEP);
    watch.look(sim);
  }
  expect(say(watch.found).filter(line => line.includes('up in the air'))).toEqual([]);
});

// what is torn off and held up for him to see is not still on, however close to the stump it is held
it('says nothing of an arm torn off and held next to where it was, in Lend me a hand', () => {
  const player = new Playtester({ props: false, seed: 2 }), { sim } = player, watch = new JankWatch(), duel = FIST_KILLS.find(({ name }) => name === 'Lend me a hand')!;
  player.wait(0.2);
  const foe = sim.sendIn({ x: 0.75, fights: false, health: 5 });
  player.play('right 0.02, wait 0.35');
  sim.stickman.duelWith = () => duel;
  player.hold('lightPunch', 0.02);
  let severed = false;
  for (let i = 0; i < 2.5 / STEP; i++) {
    player.wait(STEP);
    // as if it were held right up against the stump
    severed ||= foe.ragdoll.lost.includes('nearUpperArm');
    if (severed && sim.stickman.attack?.duel) {
      const arm = foe.ragdoll.bodies.nearUpperArm, stump = foe.ragdoll.end('torso', 'start');
      arm.setPosition(new Vec2(stump.x, stump.y - 0.15));
    }
    watch.look(sim);
  }
  expect(severed).toBe(true);
  expect(say(watch.found).filter(line => line.includes('still seems'))).toEqual([]);
});

describe('nothing looks broken over somebody on the floor', () => {
  it.each([...FLOOR_STABS.map(duel => [duel.name, 'lightPunch', duel] as const), ...COUPS_DE_GRACE.map(duel => [duel.name, 'heavyPunch', duel] as const)])('in %s', (_, key, duel) => {
    for (const side of [1, -1]) for (const seed of [1, 2, 3]) {
      const player = new Playtester({ props: false, seed }), { sim } = player, watch = new JankWatch();
      player.wait(0.2);
      sim.stickman.take(sim['lay']('sword', 0));
      player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.3`);
      const foe = sim.sendIn({ x: side * 0.7, fights: false });
      player.wait(0.2);
      foe.hurt({ damage: 0, launch: [0.2, 0.5], spin: 2, knockdown: true }, side, sim);
      for (let i = 0; i < 360 && !foe.floored; i++) player.wait(STEP);
      player.hold('down', 0.4);
      const pick = sim.stickman['pick'].bind(sim.stickman);
      sim.stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => (choices as readonly unknown[]).includes(duel) ? duel as T : pick(choices, suits);
      player.hold(['down', key], 0.03);
      expect(sim.stickman.attack?.duel?.plan).toBe(duel);
      for (let i = 0; i < 2 / STEP; i++) {
        player.hold('down', STEP);
        watch.look(sim);
      }
      expect(say(watch.found)).toEqual([]);
    }
  });
});

describe('the watch itself notices', () => {
  const fight = (weapon: ItemKind | null): { player: Playtester; watch: JankWatch } => {
    const player = new Playtester({ props: false });
    if (weapon) player.sim.stickman.take(player.sim['lay'](weapon, 0));
    player.wait(0.3);
    return { player, watch: new JankWatch() };
  };

  it('a neck that goes round', () => {
    const { player: { sim }, watch } = fight(null);
    sim.stickman.target = { ...sim.stickman.target, head: 187 };
    watch.look(sim);
    expect(say(watch.found)[0]).toContain('is after a neck bent');
  });

  it('a limb that jumps', () => {
    const { player, watch } = fight(null), { bodies } = player.sim.stickman.ragdoll;
    watch.look(player.sim);
    bodies.nearFoot.setPosition(bodies.nearFoot.getPosition().clone().add({ x: 0.5, y: 0 }));
    watch.look(player.sim);
    expect(say(watch.found).join()).toContain('nearFoot that jumps');
  });

  it('a sword in the floor', () => {
    const { player, watch } = fight('sword'), { body } = player.sim.stickman.holding!;
    for (let i = 0; i < 12; i++) {
      player.wait(STEP);
      body.setPosition({ x: body.getPosition().x, y: -0.5 });
      watch.look(player.sim);
    }
    expect(say(watch.found).join()).toContain('into the floor');
  });
});

it('begins no finishing move he is far too close for', () => {
  const player = new Playtester({ props: false, seed: 2 }), { sim } = player;
  player.wait(0.2);
  sim.stickman.take(sim['lay']('bat', 0));
  const foe = sim.sendIn({ x: 0.45, fights: false, health: 5 });
  player.play('right 0.02, wait 0.35');
  sim.stickman['roll'] = () => 0;
  const plan = sim.stickman.duelWith(foe, sim.stickman['strikeWith']('heavyPunch'), true, 3);
  expect(plan === null || plan.beats[0]!.gap - Math.abs(foe.ragdoll.centre().x - sim.stickman.ragdoll.centre().x) < 0.35).toBe(true);
});

// he tugs at the blade, and the arm swings a little behind the drawing
it.each([['swings along', false], ['is stuck', true]] as const)('an arm that %s in Stuck fast cannot get where it should be: %s', (_, stuck) => {
  const player = new Playtester({ props: false, seed: 2 }), { sim } = player, { stickman } = sim, { ragdoll } = stickman, watch = new JankWatch(), duel = SKEWERS.find(({ name }) => name === 'Stuck fast')!;
  player.wait(0.2);
  stickman.take(sim['lay']('sword', 0));
  sim.sendIn({ x: 0.95, fights: false, health: 500 });
  player.play('right 0.02, wait 0.35');
  stickman.duelWith = () => duel;
  player.hold('lightPunch', 0.02);
  const pose = ragdoll.pose.bind(ragdoll);
  let tugs = false;
  for (let i = 0; i < 2 / STEP; i++) {
    player.wait(STEP);
    tugs ||= stickman.attack?.duel?.plan === duel;
    if (stuck) ragdoll.pose = () => ({ ...pose(), nearForearm: pose().torso - 60 });
    watch.look(sim);
    ragdoll.pose = pose;
  }
  expect(tugs).toBe(true);
  expect(say(watch.found).some(line => line.includes('arm where it should be'))).toBe(stuck);
});

it.each([[2, false], [6, true]] as const)('climbing the same edge %i times in a row is jank: %s', (times, jank) => {
  const player = new Playtester({ props: false, enemy: { x: 3, fights: false } }), { sim } = player, watch = new JankWatch();
  player.wait(0.3);
  for (let i = 0; i < times; i++) for (const action of ['climb', 'idle'] as const) {
    sim.enemy!.action = action;
    watch.look(sim);
    sim.enemy!.action = 'idle';
    player.wait(0.5);
  }
  expect(say(watch.found).some(line => line.includes('climbs the same edge'))).toBe(jank);
});

it.each([['by way of hanging from it', ['climb', 'hang', 'climb', 'idle'], 3], ['and knocked off it every time', ['climb', 'hang', 'down', 'idle'], 7]] as const)('climbing the same edge %s is no jank', (_, actions, times) => {
  const player = new Playtester({ props: false, enemy: { x: 3, fights: false } }), { sim } = player, watch = new JankWatch();
  player.wait(0.3);
  for (let i = 0; i < times; i++) {
    for (const action of actions) {
      sim.enemy!.action = action;
      watch.look(sim);
    }
    sim.enemy!.action = 'idle';
    player.wait(0.5);
  }
  expect(say(watch.found).filter(line => line.includes('climbs the same edge'))).toEqual([]);
});
