import { Box, Vec2 } from 'planck';
import { describe, expect, it } from 'vitest';
import { ATTACKS } from '../../src/sim/attacks.ts';
import { BAT_KILLS, EXTINGUISHER_KILLS, FIST_KILLS, headroomFor, PISTOL_KILLS, RIFLE_KILLS, roundsFor, SHOTGUN_KILLS, SKEWER, SKEWERS, SWORD_CLEAVES, SWORD_KILLS, type Duel } from '../../src/sim/duels.ts';
import { isGun, type ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { BONE_NAMES } from '../../src/sim/skeleton.ts';
import { NO_INPUT, type Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding, lostTo } from './helpers.ts';

function facing(weapon: ItemKind | null, { health = 100, seed = 1, side = 1 } = {}): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false, seed }), { sim } = player;
  player.wait(0.2);
  if (weapon) sim.stickman.take(sim['lay'](weapon, 0));
  const foe = sim.sendIn({ x: side * 0.95, fights: false, health });
  player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.35`);
  return { player, foe };
}

const until = (player: Playtester, happens: () => boolean, seconds = 1): boolean => {
  for (let i = 0; i < seconds * 120 && !happens(); i++) player.wait(1 / 120);
  return happens();
};
const worstJoint = ({ ragdoll }: Stickman): number => Math.max(...BONE_NAMES.map(name => ragdoll.gap(name)));

describe.each([['right', 1], ['left', -1]] as const)('a stab to the %s', (_, side) => {
  it.each([1, 2, 3, 4])('goes through him and out again the same way, seed %i', seed => {
    const { player, foe } = facing('sword', { seed, side }), { stickman } = player.sim;
    stickman.duelWith = () => SKEWER;
    player.hold('lightPunch', 0.02);
    expect(until(player, () => stickman.attack?.duel?.beat === 1)).toBe(true);
    player.wait(0.12);
    const blade = stickman.holding!, tip = (): number => side * (blade.position().x + blade.direction().x * 0.5), chest = (): number => side * foe.ragdoll.bodies.torso.getPosition().x;
    expect(tip()).toBeGreaterThan(chest() + 0.4);
    expect(Math.abs(blade.direction().y)).toBeLessThan(0.15);
    expect(until(player, () => !stickman.attack?.duel)).toBe(true);
    expect(tip()).toBeLessThan(chest() + 0.15);
    const stabs = eventsOf(player.frames, 'stab');
    expect(stabs.map(({ direction, out }) => [direction * side, out])).toEqual([[1, false], [-1, true]]);
    player.wait(1.5);
    expect(foe.dead).toBe(false);
    expect(foe.ragdoll.lost).toEqual([]);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it.each(SKEWERS.map(skewer => [skewer.name, skewer] as const))('comes in several kinds: %s', (_, skewer) => {
    for (const seed of [1, 2, 3]) {
      const { player, foe } = facing('sword', { seed, side }), { stickman } = player.sim;
      stickman.duelWith = () => skewer;
      player.hold('lightPunch', 0.02);
      expect(until(player, () => stickman.attack?.duel?.plan === skewer)).toBe(true);
      let joints = 0, through = 0;
      while (stickman.attack?.duel) {
        player.wait(1 / 120);
        joints = Math.max(joints, worstJoint(foe));
        const blade = stickman.holding!;
        // he stands so close that he has to draw it back for a shallow one
        if (!skewer.shallow || (stickman.attack?.duel?.beat ?? 0) > 1) through = Math.max(through, side * (blade.position().x + blade.direction().x * 0.5 - foe.ragdoll.bodies.torso.getPosition().x));
      }
      if (skewer.shallow) expect(through).toBeLessThan(0.35);
      else expect(through).toBeGreaterThan(0.35);
      expect(joints).toBeLessThan(0.1);
      const stabs = eventsOf(player.frames, 'stab').map(({ out }) => out);
      expect(stabs).toEqual(stabs.map((_, i) => skewer.shallow === true || i % 2 === 1));
      expect(stabs.at(-1)).toBe(true);
      expect(foe.health).toBeCloseTo(skewer.shallow ? 78.55 : 67);
      player.wait(1.5);
      expectIntact(player.frames);
      expectStanding(player.now);
    }
  });
});

it('some stabs are over at once, and some take a while to get out again', () => {
  const lasts = SKEWERS.map(skewer => {
    const { player } = facing('sword'), { stickman } = player.sim;
    stickman.duelWith = () => skewer;
    player.hold('lightPunch', 0.02);
    until(player, () => !!stickman.attack?.duel);
    const from = player.now.time;
    until(player, () => !stickman.attack?.duel, 3);
    return player.now.time - from;
  });
  expect(Math.min(...lasts)).toBeLessThan(0.32);
  expect(Math.max(...lasts)).toBeGreaterThan(1);
});

it('does not stab the same way twice in a row', () => {
  const { player, foe } = facing('sword'), { stickman } = player.sim, seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    foe.revive();
    player.goTo(foe.ragdoll.centre().x - 0.95);
    player.hold('lightPunch', 0.02);
    if (until(player, () => !!stickman.attack?.duel)) seen.push(stickman.attack!.duel!.plan.name);
    player.wait(3);
  }
  expect(seen.length).toBeGreaterThan(4);
  seen.forEach((name, i) => expect(name).not.toBe(seen[i - 1]));
  expect(new Set(seen).size).toBeGreaterThan(3);
});

describe('two men close together', () => {
  const pair = (apart: number, { health = 100, side = 1, seed = 1 } = {}): { player: Playtester; foes: Stickman[] } => {
    const { player, foe } = facing('sword', { health, side, seed });
    return { player, foes: [foe, player.sim.sendIn({ x: side * (0.95 + apart), fights: false, health })] };
  };

  it.each([[1, 0.3], [1, 0.45], [1, 0.7], [-1, 0.45]])('end up on the same blade, facing %i and %f m apart', (side, apart) => {
    const { player, foes } = pair(apart, { side }), { stickman } = player.sim;
    stickman.duelWith = () => SKEWER;
    player.wait(0.1);
    player.hold('lightPunch', 0.02);
    expect(until(player, () => stickman.attack?.duel?.beat === 1)).toBe(true);
    player.wait(0.12);
    expect(foes.map(({ action }) => action)).toEqual(['held', 'held']);
    const blade = stickman.holding!, tip = side * (blade.position().x + blade.direction().x * 0.5);
    for (const { ragdoll } of foes) expect(tip).toBeGreaterThan(side * ragdoll.bodies.torso.getPosition().x + 0.1);
    let joints = 0;
    while (stickman.attack?.duel) {
      player.wait(1 / 120);
      joints = Math.max(joints, ...foes.map(worstJoint));
    }
    expect(joints).toBeLessThan(0.1);
    expect(eventsOf(player.frames, 'stab').map(({ out }) => out)).toEqual([false, false, true, true]);
    for (const { health } of foes) expect(health).toBeLessThan(100);
    expect(foes[1]!.health).toBeCloseTo(foes[0]!.health);
    player.wait(1.5);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it.each(SWORD_KILLS.map(kill => [kill.name, kill] as const))('both die of it: %s', (_, kill) => {
    const { player, foes } = pair(0.45, { health: 5 });
    player.sim.stickman.duelWith = () => kill;
    player.hold('lightPunch', 0.02);
    player.wait(3);
    expect(foes.map(({ dead, action }) => [dead, action])).toEqual([[true, 'down'], [true, 'down']]);
    expect(foes[1]!.ragdoll.lost).toEqual([]);
    expectIntact(player.frames);
  });

  it('but not when the other one stands further back', () => {
    const { player, foes } = pair(1.2);
    player.hold('lightPunch', 0.02);
    expect(until(player, () => foes[0]!.action === 'held')).toBe(true);
    player.wait(1);
    expect(foes[1]!.health).toBe(100);
  });
});

it('an enemy with a sword runs him through as well', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.sendIn({ x: 1.6, armed: 'sword' });
  expect(until(player, () => sim.stickman.action === 'held', 6)).toBe(true);
  expect(until(player, () => sim.stickman.action !== 'held')).toBe(true);
  player.wait(0.5);
  expectIntact(player.frames);
});

describe.each<[ItemKind | null, 'lightPunch' | 'heavyPunch', Duel[]]>([['sword', 'lightPunch', SWORD_KILLS], ['sword', 'heavyPunch', SWORD_CLEAVES], [null, 'lightPunch', FIST_KILLS], ['extinguisher', 'lightPunch', EXTINGUISHER_KILLS], ['bat', 'lightPunch', BAT_KILLS], ['gun', 'heavyPunch', PISTOL_KILLS], ['rifle', 'heavyPunch', RIFLE_KILLS], ['shotgun', 'heavyPunch', SHOTGUN_KILLS]])('finishing somebody off with %s', (weapon, key, kills) => {
  it.each(kills.flatMap(kill => [1, 2, 3].map(seed => [kill.name, seed, kill] as const)))('%s, seed %i', (_, seed, kill) => {
    const { player, foe } = facing(weapon, { health: 5, seed }), { stickman } = player.sim;
    stickman.duelWith = () => kill;
    player.hold(key, 0.02);
    expect(until(player, () => stickman.attack?.duel?.plan === kill)).toBe(true);
    let joints = 0;
    for (let i = 0; i < 240 && stickman.attack?.duel; i++) {
      // the rest is him following through
      expect(foe.action === 'held').toBe(stickman.attack.duel.beat < kill.beats.length);
      player.wait(1 / 60);
      joints = Math.max(joints, worstJoint(foe));
    }
    expect(foe.dead).toBe(true);
    if (weapon && isGun(weapon)) {
      expect(eventsOf(player.frames, 'shot')).toHaveLength(roundsFor(kill));
      expect(eventsOf(player.frames, 'impact').filter(({ material }) => material === 'flesh').length).toBeGreaterThanOrEqual(roundsFor(kill));
    }
    expect([...foe.ragdoll.lost].sort()).toEqual(lostTo(kill).sort());
    expect(joints).toBeLessThan(0.1);
    // some blow the smoke off the gun first
    player.wait(3);
    expect(foe.action).toBe('down');
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

it.each([1, 2, 3])('puts the bullet of an execution in his head, also with a wall right behind him, seed %i', seed => {
  for (const wall of [false, true]) {
    const { player, foe } = facing('gun', { health: 5, seed }), { sim } = player;
    if (wall) sim.world.createBody({ position: new Vec2(-0.45, 1) }).createFixture(new Box(0.1, 1));
    sim.stickman.duelWith = () => PISTOL_KILLS[0]!;
    player.hold('heavyPunch', 0.02);
    player.wait(2);
    expect(eventsOf(player.frames, 'impact').map(({ spot }) => spot)).toEqual(['head']);
    expect(foe.dead).toBe(true);
  }
});

it('cuts him in half: he goes one way, and his legs stand there for a moment', () => {
  const { player, foe } = facing('sword', { health: 5 }), { ragdoll } = foe;
  player.sim.stickman.duelWith = () => SWORD_CLEAVES[0]!;
  player.hold('heavyPunch', 0.02);
  expect(until(player, () => ragdoll.lost.length > 0, 2)).toBe(true);
  expect(eventsOf([player.now], 'sever')).toMatchObject([{ bone: 'torso' }]);
  player.wait(0.3);
  const [cut, hips] = ragdoll.lowerHalf()!;
  expect(hips.y).toBeGreaterThan(0.6);
  expect(Math.hypot(ragdoll.waist().x - cut.x, ragdoll.waist().y - cut.y)).toBeGreaterThan(0.2);
  let joints = 0;
  for (let i = 0; i < 240; i++) {
    player.wait(1 / 120);
    const { x, y } = ragdoll.end('nearThigh', 'start'), at = ragdoll.lowerHalf()![1];
    joints = Math.max(joints, Math.hypot(at.x - x, at.y - y));
  }
  expect(joints).toBeLessThan(0.1);
  expect(ragdoll.lowerHalf()![1].y).toBeLessThan(0.35);
  expect(ragdoll.bodies.torso.getPosition().y).toBeLessThan(0.4);
  expectIntact(player.frames);
});

it('that is rare', () => {
  const halved = Array.from({ length: 40 }, (_, seed) => {
    const { player, foe } = facing('sword', { health: 5, seed: seed + 1 });
    player.play('heavyPunch 0.05, wait 3');
    expect(foe.dead).toBe(true);
    return foe.ragdoll.lowerHalf() !== null;
  }).filter(Boolean).length;
  expect(halved).toBeGreaterThan(1);
  expect(halved).toBeLessThan(16);
});

it('bloodies the nose he does not have, twice, and it goes on as he flies', () => {
  const { player, foe } = facing(null, { health: 5 }), { stickman } = player.sim;
  stickman.duelWith = () => FIST_KILLS.find(({ name }) => name === 'Face to knee')!;
  player.hold('lightPunch', 0.02);
  until(player, () => Boolean(stickman.attack?.duel));
  let flying = 0;
  for (let i = 0; i < 180; i++) {
    player.wait(1 / 120);
    for (const event of player.now.events) {
      if (event.kind !== 'bleed') continue;
      const { x, y } = foe.ragdoll.bodies.head.getPosition();
      expect(event.spray).toBeDefined();
      expect(Math.hypot(event.x - x, event.y - y)).toBeLessThan(0.3);
      if (foe.action === 'down') flying++;
    }
  }
  expect(eventsOf(player.frames, 'hit').filter(({ attack, spot }) => attack === 'heavyKick' && spot === 'head')).toHaveLength(2);
  expect(flying).toBeGreaterThan(5);
});

it('a killing blow sometimes becomes one of them, and not always', () => {
  const special = Array.from({ length: 16 }, (_, seed) => {
    const { player } = facing(null, { health: 5, seed: seed + 1 });
    player.hold('heavyPunch', 0.02);
    return until(player, () => Boolean(player.sim.stickman.attack?.duel), 0.6);
  });
  expect(special).toContain(true);
  expect(special).toContain(false);
});

it('lets go of him when somebody knocks him away', () => {
  const { player, foe } = facing('sword'), { sim } = player;
  player.hold('lightPunch', 0.02);
  until(player, () => foe.action === 'held');
  sim.stickman.hurt({ damage: 5, launch: [2, 2], spin: 1, knockdown: true }, -1, sim);
  player.wait(0.05);
  expect(foe.action).not.toBe('held');
  player.wait(2);
  expectIntact(player.frames);
});

it('the others watch until it is over', () => {
  const { player } = facing(null, { health: 5 }), { sim } = player;
  sim.sendIn({ x: -1.4 });
  sim.stickman.duelWith = () => FIST_KILLS[2]!;
  player.hold('lightPunch', 0.02);
  until(player, () => Boolean(sim.stickman.attack?.duel));
  while (sim.stickman.attack?.duel) {
    player.wait(1 / 120);
    expect(sim.stickman.action).toBe('idle');
  }
});

it('lifts nobody through a ceiling', () => {
  const { player, foe } = facing(null), hero = player.sim.stickman;
  const strike = hero['strikeOf']('heavyPunch', ATTACKS.heavyPunch.moves[0]!, false);
  const picked = (headroom: number): (Duel | null)[] => Array.from({ length: 60 }, () => hero.duelWith(foe, strike, true, headroom));
  const lifts = (plan: Duel | null): boolean => plan !== null && headroomFor(plan) > 2;
  expect(picked(Infinity).some(lifts)).toBe(true);
  expect(picked(2).some(lifts)).toBe(false);
});

it.each([[false, true], [true, false]])('an enemy with a friend in the way (%s) runs him through: %s', (blocked, stabs) => {
  const player = new Playtester({ props: false }), { sim } = player;
  player.wait(0.2);
  const swordsman = sim.sendIn({ x: 1.05, fights: false, armed: 'sword' });
  player.wait(0.3);
  if (blocked) sim.sendIn({ x: 0.5, fights: false });
  swordsman.duelWith = () => SKEWER;
  const member = sim.crew.find(({ figure }) => figure === swordsman)!;
  let time = 0;
  member.mind = { think: () => ({ ...NO_INPUT, lightPunch: time++ % 60 < 3 }) } as unknown as typeof member.mind;
  expect(until(player, () => swordsman.attack?.duel != null, 2)).toBe(stabs);
});

// a beat that does nothing with the blade keeps it out in front, once he has come out of the cutting
it.each(SWORD_CLEAVES.flatMap(duel => [0.45, 0.95].map(at => [duel.name, at, duel] as const)))('keeps the sword in front of him after the cuts of %s, from %f m', (_, at, duel) => {
  const player = new Playtester({ props: false, seed: 2 }), { sim } = player, hero = sim.stickman;
  player.wait(0.2);
  hero.take(sim['lay']('sword', 0));
  sim.sendIn({ x: at, fights: false, health: 5 });
  player.play('right 0.02, wait 0.35');
  hero.duelWith = () => duel;
  player.hold('heavyPunch', 0.02);
  const last = duel.beats.findLastIndex(({ does, cuts }) => does === 'slash' || cuts !== undefined);
  let behind = 0;
  for (let i = 0; i < 2.5 * 120; i++) {
    player.wait(1 / 120);
    const state = hero.attack?.duel, sword = hero.holding!;
    if (!state || state.beat <= last + 1) continue;
    behind = Math.max(behind, -hero.ragdoll.facing * (sword.position().x + sword.direction().x / 2 - hero.ragdoll.end('torso', 'end').x));
  }
  expect(behind).toBeLessThan(0.5);
});

it('finishes nobody off with his fists who stands up on a step with only one foot over its edge', () => {
  const player = new Playtester({ props: false, seed: 1 }), { sim } = player;
  sim.build({ platforms: [{ from: 0.9, to: 3, y: 1, thickness: 1 }] });
  const foe = sim.sendIn({ x: 1.2, y: 2.2, fights: false, health: 5 });
  player.wait(0.8);
  // his hips go out over the edge, with a foot still up there
  foe.ragdoll['shift'](0.85 - foe.ragdoll.end('torso', 'end').x, 0);
  sim.step(NO_INPUT);
  expect(foe.feet().y).toBeLessThan(0.5);
  expect(Math.max(...(['nearFoot', 'farFoot'] as const).map(bone => foe.ragdoll.bodies[bone].getPosition().y))).toBeGreaterThan(0.9);
  sim.stickman['roll'] = () => 0;
  const strike = { kind: 'lightPunch', move: ATTACKS.lightPunch.moves[0]!, weapon: null } as never;
  expect(sim.stickman.duelWith(foe, strike, true, Infinity)).toBeNull();
});
