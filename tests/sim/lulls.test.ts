import { describe, expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { LullWatch, PLAYS, type Lull } from '../../tools/lulls.ts';
import { eventsOf } from './helpers.ts';

const say = (found: Lull[]): string[] => found.map(({ at, seconds, who, what, detail }) => `${at.toFixed(2)}s ${who} ${what} for ${seconds.toFixed(2)} s: ${detail}`);

describe('the action never takes a break', () => {
  // seconds, longer than which somebody would wonder what they are waiting for
  const MOST: Record<string, number> = { hovers: 0.8, slides: 1.7, 'stand about': 2.5, 'takes a break': 2.5, 'lies about': 4 };

  it.each(['hero', 'gate', 'keys', 'show', 'brawl', 'gunslinger'].flatMap(name => [1, 2, 3].map(seed => [name, seed] as const)))('in %s %i', (name, seed) => {
    const play = PLAYS[name]!(seed), watch = new LullWatch();
    while (!play.done && play.sim.time < 45) {
      play.step();
      watch.look(play.sim);
    }
    expect(say(watch.found.filter(({ what, seconds }) => seconds > (MOST[what] ?? Infinity)))).toEqual([]);
  });
});

describe('while he is on the floor', () => {
  it('they close in on him, but nobody hits him', () => {
    const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim;
    player.wait(0.2);
    for (const x of [-5, 5, 6]) sim.sendIn({ x });
    stickman.hurt({ damage: 5, launch: [1, 2], spin: 2, knockdown: true }, 1, sim);
    const off = (): number[] => sim.crew.map(({ figure }) => Math.abs(figure.ragdoll.centre().x - stickman.ragdoll.centre().x)), before = off(), { health } = stickman;
    for (let i = 0; i < 1 / STEP && stickman.helpless; i++) player.wait(STEP);
    expect(off().every((gap, i) => gap < before[i]! - 0.5)).toBe(true);
    expect(stickman.health).toBe(health);
  });
});

it('nobody who has been knocked over glides along the floor', () => {
  const player = new Playtester({ props: false }), { sim } = player, foe = sim.sendIn({ x: 2, fights: false });
  player.wait(0.2);
  foe.hurt({ damage: 0, launch: [3, 1.5], spin: 2, knockdown: true }, 1, sim);
  for (let i = 0; i < 2 / STEP && !foe.floored; i++) player.wait(STEP);
  player.wait(0.3);
  expect(Math.abs(foe.ragdoll.velocity().x)).toBeLessThan(0.35);
});

describe('bullet time', () => {
  const leap = (wall: number | null, flair = true): Playtester => {
    const player = new Playtester({ props: false, seed: 3 }), { sim } = player, { x } = player.now.centre;
    sim.stickman.flair = flair;
    sim.stickman.take(sim.lay('gun', 0));
    // low enough to see his head over
    if (wall !== null) sim.build({ walls: [{ x: x + wall, y: 0, top: 1.25 }] });
    sim.sendIn({ x: x + 7, fights: false });
    player.play('wait 0.3, right+run 0.6, right+up 0.12, right+lightPunch 0.02, wait 1.2');
    return player;
  };

  it('always comes to somebody who shows off', () => {
    expect(eventsOf(leap(null).frames, 'bulletTime').map(({ does }) => does)).toEqual(['slow', 'fast']);
  });

  it('never in front of a wall he would fly into', () => {
    for (const wall of [3, 3.5, 4]) expect(eventsOf(leap(wall).frames, 'bulletTime')).toEqual([]);
  });

  it('is over as soon as something stops him', () => {
    const player = new Playtester({ props: false, seed: 3 }), { sim } = player;
    sim.stickman.flair = true;
    sim.stickman.take(sim.lay('gun', 0));
    sim.sendIn({ x: player.now.centre.x + 7, fights: false });
    player.play('wait 0.3, right+run 0.6, right+up 0.12, right+lightPunch 0.02');
    expect(sim.stickman.slowed).toBe(true);
    sim.stickman.ragdoll.addVelocity(-sim.stickman.ragdoll.velocity().x, 0);
    player.wait(0.05);
    expect(sim.stickman.action).toBe('air');
    expect(sim.stickman.slowed).toBe(false);
  });
});

it('does not count the time he was dead as lying about', () => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim, watch = new LullWatch();
  const lie = (seconds: number): void => {
    for (let i = 0; i < seconds / STEP; i++) {
      player.wait(STEP);
      stickman.action = 'down';
      watch.look(sim);
    }
  };
  player.wait(0.2);
  lie(1.2);
  const { health } = stickman;
  stickman.health = 0;
  lie(2);
  stickman.health = health;
  lie(1.2);
  stickman.action = 'idle';
  watch.look(sim);
  expect(say(watch.found)).toEqual([]);
});
