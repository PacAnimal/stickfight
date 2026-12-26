import { describe, expect, it } from 'vitest';
import { ATTACK_KINDS, type AttackKind, type Move } from '../../src/sim/attacks.ts';
import { COMBOS } from '../../src/sim/combos.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

interface Blow { move: Move; hand: 'near' | 'far' }

// taps the keys about as fast as fingers go, at somebody who just stands there
function tapAll(keys: AttackKind[], seed = 1): { player: Playtester; blows: Blow[] } {
  const player = new Playtester({ props: false, enemy: { x: 0.95, fights: false }, seed }), hero = player.sim.stickman, blows: Blow[] = [];
  player.wait(0.3);
  let last = hero.attack;
  for (const key of keys) for (let step = 0; step < 26; step++) {
    player.hold(step < 10 ? [key] : [], 1 / 120);
    if (hero.attack && hero.attack !== last) blows.push({ move: hero.attack.strikes[0]!.move, hand: hero.attack.mirrored ? 'far' : 'near' });
    last = hero.attack;
  }
  // the last kick of some takes most of that
  player.wait(1);
  return { player, blows };
}

const one = (keys: AttackKind[]): boolean => new Set(keys).size === 1;
// the same key over and over is one of several combos, which the first blow settles
const seedsFor = (name: string, keys: AttackKind[]): number[] => {
  const rivals = COMBOS.filter(combo => one(keys) && one(combo.keys) && combo.keys[0] === keys[0]);
  const settled = (seed: number): string => {
    const player = new Playtester({ props: false, enemy: { x: 0.95, fights: false }, seed });
    player.wait(0.3);
    player.hold([keys[0]!], 1 / 120);
    return player.sim.stickman.attack!.strikes[0]!.chain!.combo.name;
  };
  return Array.from({ length: 40 }, (_, i) => i + 1).filter(seed => rivals.every(rival => rival.name === name) || settled(seed) === name).slice(0, 5);
};

const unique = [...new Map(COMBOS.map(combo => [combo.keys.join(), combo])).values()];

describe.each(unique.map(({ name, keys }) => [name, keys] as const))('%s', (name, keys) => {
  it.each(seedsFor(name, keys))('lands every blow and ends with a throw, seed %i', seed => {
    const { player } = tapAll(keys, seed);
    const hits = eventsOf(player.frames, 'hit');
    expect(hits.map(({ attack }) => attack)).toEqual(keys);
    expect(hits.map(({ thrown }) => thrown)).toEqual(keys.map((_, i) => i === keys.length - 1));
    expect(hits.at(-1)!.combo).toBe(name);
    expect(player.frames.some(f => f.enemy!.action === 'down')).toBe(true);
    expectIntact(player.frames);
    player.wait(2);
    expectStanding(player.now);
  });
});

it('no combo begins with all of another, except the same key over and over', () => {
  for (const a of unique) for (const b of unique) if (a !== b && !(one(a.keys) && one(b.keys))) expect(b.keys.join().startsWith(a.keys.join())).toBe(false);
});

it('sometimes climbs from the shin to the face with quick kicks, and goes over backwards', () => {
  const keys = Array.from({ length: 5 }, () => 'lightKick' as const);
  const [seed] = seedsFor('Stairway to heaven', keys), { player } = tapAll(keys, seed);
  const heights = eventsOf(player.frames, 'hit').map(({ y }) => y);
  for (let i = 1; i < 4; i++) expect(heights[i]).toBeGreaterThan(heights[i - 1]! + 0.1);
  expect(Math.max(...player.frames.map(({ pose }) => pose.torso))).toBeGreaterThan(250);
  expect(player.frames.some(({ action }) => action === 'air')).toBe(true);
  expect(seedsFor('Knock knock', keys).length).toBeGreaterThan(0);
});

it('punches right, left, right, left and right', () => {
  const { blows } = tapAll(Array.from({ length: 5 }, () => 'lightPunch' as const));
  expect(blows.map(({ hand }) => hand)).toEqual(['near', 'far', 'near', 'far', 'near']);
});

it('mixes its quick punches', () => {
  const openings = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => tapAll(Array.from({ length: 5 }, () => 'lightPunch' as const), seed).blows.map(({ move }) => move));
  for (const moves of openings) expect(new Set(moves).size).toBeGreaterThan(2);
  expect(new Set(openings.flat()).size).toBeGreaterThan(5);
});

it('forgets a combo after a breather', () => {
  const { player } = tapAll(['lightPunch', 'lightPunch']);
  player.wait(1);
  player.play('heavyPunch, wait 0.5');
  expect(eventsOf(player.frames, 'hit').some(({ combo }) => combo)).toBe(false);
});

it('punches the old way with nobody near', () => {
  const player = new Playtester({ props: false });
  player.play('lightPunch 0.05');
  expect(player.sim.stickman.attack!.strikes[0]!.chain).toBeNull();
});

it.each(ATTACK_KINDS)('opens with a %s up close, whether or not a combo does', kind => {
  const { player } = tapAll([kind]);
  expect(eventsOf(player.frames, 'hit')).toMatchObject([{ attack: kind }]);
});
