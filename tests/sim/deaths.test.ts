import { describe, expect, it } from 'vitest';
import { cueFor, fresh, layersOf, type SoundName } from '../../src/render/sounds.ts';
import type { SimEvent } from '../../src/sim/events.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { alone, eventsOf } from './helpers.ts';

const at = { x: 0, y: 0, strength: 0 }, LETHAL = { damage: 1000, launch: [2, 2] as [number, number], spin: 0, knockdown: true };
const death = (how: 'beheaded' | 'headshot' | 'other'): string[] => layersOf(cueFor({ ...at, kind: 'death', how })!).flatMap(({ sounds }) => sounds);
const named = (names: string[], start: string): number => names.filter(name => name.startsWith(start)).length;
const versus = (x = 1.2, health = 100): { player: Playtester; foe: Stickman } => {
  const player = alone(), foe = player.sim.sendIn({ x, fights: false, health });
  player.wait(0.5);
  return { player, foe };
};

describe('a death', () => {
  it('is heard once for each of them', () => {
    const { player, foe } = versus();
    foe.hurt(LETHAL, 1, player.sim);
    expect(eventsOf(player.wait(3), 'death')).toMatchObject([{ how: 'other' }]);
  });

  it('is not heard from somebody who is only knocked down', () => {
    const { player, foe } = versus();
    foe.hurt({ ...LETHAL, damage: 5 }, 1, player.sim);
    expect(eventsOf(player.wait(3), 'death')).toEqual([]);
  });

  it('is heard again when he dies again', () => {
    const player = alone(), { sim } = player;
    for (let i = 0; i < 2; i++) {
      sim.stickman.hurt(LETHAL, 1, sim);
      player.play('wait 3, up 0.1, wait 5');
      expect(sim.stickman.dead).toBe(false);
    }
    expect(eventsOf(player.frames, 'death')).toHaveLength(2);
  });

  it('is a wheeze without a head', () => {
    const { player, foe } = versus();
    foe.hurt(LETHAL, 1, player.sim);
    foe.sever('head', 1, player.sim);
    expect(eventsOf(player.wait(1), 'death')).toMatchObject([{ how: 'beheaded' }]);
    expect(named(death('beheaded'), 'wheeze')).toBeGreaterThan(2);
    expect(death('beheaded').some(name => name.startsWith('die'))).toBe(false);
  });

  it('is told apart when it is a bullet in the head', () => {
    const player = alone(), { sim } = player;
    sim.stickman.take(sim['lay']('sniper', 0));
    sim.sendIn({ x: player.now.centre.x + 3, fights: false });
    player.play('wait 0.8, lightPunch, wait 1');
    const [shot] = eventsOf(player.frames, 'impact').filter(({ material }) => material === 'flesh');
    expect(eventsOf(player.frames, 'death')).toMatchObject([{ how: shot!.spot === 'head' ? 'headshot' : 'other' }]);
  });

  it('is mostly quiet, in many ways, and seldom a scream', () => {
    const names = death('other');
    expect(named(names, 'dieQuiet')).toBeGreaterThanOrEqual(20);
    expect(named(names, 'dieScream') / names.length).toBeLessThan(0.15);
    for (const cue of layersOf(cueFor({ ...at, kind: 'death', how: 'other' })!)) expect(cue.volume).toBeLessThanOrEqual(0.5);
  });
});

describe('falling off something', () => {
  // over the edge of a floor that high, knocked off it or on his own feet
  const over = (height: number, knocked: boolean): SimEvent[] => {
    const player = alone(), { sim } = player;
    sim.build({ platforms: [{ from: 1, to: 4, y: height, thickness: 0.3 }] });
    const foe = sim.sendIn({ x: 3.7, y: height + 1.5, fights: false });
    player.wait(0.5);
    if (knocked) foe.hurt({ damage: 5, launch: [4, 2], spin: 0, knockdown: true }, 1, sim);
    return eventsOf(player.wait(3), 'plummet');
  };

  it('is heard once when he is knocked off', () => expect(over(5, true)).toHaveLength(1));
  it('is not heard when nothing knocks him off, or from no height', () => {
    expect(over(5, false)).toEqual([]);
    expect(over(1, true)).toEqual([]);
  });

  it('is that famous scream once in a hundred', () => {
    const famous = layersOf(cueFor({ ...at, kind: 'plummet' })!).filter(({ sounds }) => (sounds as string[]).includes('wilhelm'));
    expect(famous).toMatchObject([{ sounds: ['wilhelm'], chance: 0.01 }]);
  });
});

describe('a wound', () => {
  it('from a bullet sounds different every time for a good while', () => {
    const cue = cueFor({ ...at, kind: 'impact', material: 'flesh' })!, heard: SoundName[] = [];
    expect(named(cue.sounds, 'bulletHit')).toBeGreaterThanOrEqual(20);
    for (let i = 0; i < 60; i++) heard.push(fresh(cue, heard)[0]!);
    for (let i = 10; i < 60; i++) expect(new Set(heard.slice(i - 10, i)).size).toBe(10);
  });

  it.each([['sword', 'carve'], ['bat', 'meatThud'], ['extinguisher', 'meatThud']] as const)('from a %s is heard in the flesh', (weapon, sound) => {
    const event: SimEvent = { ...at, kind: 'hit', attack: 'lightPunch', weapon, material: 'flesh', thrown: false };
    expect(named(layersOf(cueFor(event)!).flatMap(({ sounds }) => sounds), sound)).toBeGreaterThan(4);
  });
});
