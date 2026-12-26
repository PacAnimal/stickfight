import { describe, expect, it } from 'vitest';
import { FIST_KILLS, killsWith, SWORD_CLEAVES, type Duel } from '../../src/sim/duels.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { HEAD_RADIUS } from '../../src/sim/skeleton.ts';
import { belongings, buriedShape, figureShape, unburiedShape } from '../../src/render/shapes.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf } from './helpers.ts';

const STEP = 1 / 120;
const named = (name: string): Duel => [...FIST_KILLS, ...SWORD_CLEAVES, ...killsWith('extinguisher')].find(kill => kill.name === name)!;

// plays all of it, looking at both of them after every step
function perform(name: string, side: number, look: (beat: number, him: Stickman, foe: Stickman) => void, weapon: 'extinguisher' | null = null): Playtester {
  const player = new Playtester({ props: false, seed: 2 }), { sim } = player, { stickman } = sim, kill = named(name);
  player.wait(0.2);
  if (weapon) stickman.take(sim['lay'](weapon, 0));
  const foe = sim.sendIn({ x: side * 0.95, fights: false, health: 5 });
  player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.35`);
  stickman.duelWith = () => kill;
  player.hold('lightPunch', 0.02);
  for (let i = 0; i < 5 / STEP; i++) {
    player.wait(STEP);
    if (stickman.attack?.duel) look(stickman.attack.duel.beat, stickman, foe);
  }
  expect(foe.dead).toBe(true);
  return player;
}

describe.each([['right', 1], ['left', -1]] as const)('over the top, to the %s', (_, side) => {
  it('puts a foot out of his back while he still stands, held by both wrists', () => {
    let through = -Infinity, grip = Infinity;
    const player = perform('Foot in the door', side, (beat, him, foe) => {
      if (beat !== 3) return;
      const foot = him.ragdoll.end('nearFoot', 'start'), chest = foe.aimPoint('chest');
      through = Math.max(through, side * (foot.x - chest.x));
      grip = Math.min(grip, ...(['nearForearm', 'farForearm'] as const).map(arm => Math.hypot(him.ragdoll.end(arm, 'end').x - foe.ragdoll.end(arm, 'end').x, him.ragdoll.end(arm, 'end').y - foe.ragdoll.end(arm, 'end').y)));
      expect(foe.action).toBe('held');
      expect(buriedShape(him)).toHaveLength(3);
      expect(unburiedShape(him)).toHaveLength(figureShape(him).length - 3);
    });
    expect(through).toBeGreaterThan(0.08);
    expect(buriedShape(player.sim.stickman)).toEqual([]);
    expect(grip).toBeLessThan(0.1);
    expect(eventsOf(player.frames, 'bleed').some(({ spray }) => spray && side * spray.x > 2)).toBe(true);
  });

  it('holds a heart out behind him, which beats twice and is crushed', () => {
    const sizes: number[] = [];
    let shown = 0;
    const player = perform('Change of heart', side, (_beat, him, foe) => {
      if (him.heart === null) return;
      shown++;
      sizes.push(him.heart);
      if (shown > 20) expect(side * (him.ragdoll.end('nearForearm', 'end').x - foe.aimPoint('chest').x)).toBeGreaterThan(0.1);
      expect(belongings(him).length).toBeGreaterThan(0);
    });
    expect(eventsOf(player.frames, 'gore').map(({ what }) => what)).toEqual(['pierce', 'heartbeat', 'heartbeat', 'crush', 'withdraw']);
    expect(Math.max(...sizes)).toBeGreaterThan(1.4);
    expect(player.sim.stickman.heart).toBeNull();
  });

  it('hits him in the head with his own arm, twice', () => {
    let hand = 0;
    const near: number[] = [], player = perform('Lend me a hand', side, (beat, him, foe) => {
      const { ragdoll } = foe, held = him.ragdoll.end('nearForearm', 'end');
      if (beat < 2 || beat > 8) return;
      expect(ragdoll.lost).toContain('nearForearm');
      hand = Math.max(hand, Math.hypot(ragdoll.end('nearForearm', 'end').x - held.x, ragdoll.end('nearForearm', 'end').y - held.y));
      const { x, y } = ragdoll.bodies.head.getPosition(), at = ragdoll.bodies.nearUpperArm.getPosition();
      if (beat === 5) near.push(Math.hypot(x - at.x, y - at.y));
    });
    expect(hand).toBeLessThan(0.15);
    expect(Math.min(...near)).toBeLessThan(HEAD_RADIUS + 0.2);
    expect(eventsOf(player.frames, 'gore').filter(({ what }) => what === 'slap')).toHaveLength(2);
  });

  it('gives him his leg to hold', () => {
    let apart = 0;
    perform('Last leg', side, (beat, _him, { ragdoll }) => {
      if (beat !== 7) return;
      const hands = ragdoll.end('nearForearm', 'end'), knee = ragdoll.end('nearShin', 'start');
      apart = Math.max(apart, Math.hypot(hands.x - knee.x, hands.y - knee.y));
    });
    expect(apart).toBeGreaterThan(0);
    expect(apart).toBeLessThan(0.1);
  });

  it('sinks one head and blows up another', () => {
    const radius = (figure: Stickman): number => Math.max(...figureShape(figure).map(shape => shape.radius));
    let least = Infinity, most = 0;
    perform('Jack in the box', side, (beat, _him, foe) => { if (beat === 6) least = Math.min(least, radius(foe)); });
    perform('Under pressure', side, (_beat, _him, foe) => { most = Math.max(most, radius(foe)); }, 'extinguisher');
    expect(least).toBeLessThan(HEAD_RADIUS * 0.5);
    expect(most).toBeGreaterThan(HEAD_RADIUS * 2);
  });
});

it('only grabs the wrists of somebody with empty hands, and needs all of him', () => {
  const strike = { kind: 'lightPunch', move: {}, weapon: null } as never;
  for (const [armed, whole] of [[false, true], [true, true], [false, false]]) {
    const player = new Playtester({ props: false }), { sim } = player, picked = new Set<Duel>();
    player.wait(0.2);
    const foe = sim.sendIn({ x: 0.9, fights: false, ...(armed && { armed: 'sword' }) });
    if (!whole) foe.sever('nearForearm', 1, sim);
    for (let i = 0; i < 1500; i++) {
      const duel = sim.stickman.duelWith(foe, strike, true, 9);
      if (duel) picked.add(duel);
    }
    expect(picked.has(named('Foot in the door'))).toBe(!armed && whole);
    expect(picked.has(named('Change of heart'))).toBe(whole);
  }
});

it('does nothing by hand to somebody a step higher up', () => {
  const player = new Playtester({ props: false }), { sim } = player, strike = { kind: 'lightPunch', move: {}, weapon: null } as never;
  sim.build({ platforms: [{ from: 0.5, to: 3, y: 0.4, thickness: 0.4 }], ledges: [] });
  player.wait(0.2);
  const foe = sim.sendIn({ x: 0.9, y: 1.95, fights: false });
  player.wait(0.5);
  expect(foe['upright']).toBe(true);
  expect(Array.from({ length: 300 }, () => sim.stickman.duelWith(foe, strike, true, 9)).every(duel => duel === null)).toBe(true);
});

it('carries somebody as high over a box as anywhere else', () => {
  const highest = [false, true].map(boxed => {
    const player = new Playtester({ props: false, seed: 2 }), { sim } = player, { stickman } = sim;
    player.wait(0.2);
    const foe = sim.sendIn({ x: 0.95, fights: false, health: 5 });
    player.play('right 0.02, wait 0.35');
    stickman.duelWith = () => named('Return to sender');
    player.hold('lightPunch', 0.02);
    let up = 0;
    for (let i = 0; i < 1.5 / STEP; i++) {
      player.wait(STEP);
      // once he is off the ground, so it is only ever below him
      if (boxed && stickman.attack?.duel?.beat === 2 && stickman.attack.duel.time < STEP * 1.5) sim.build({ platforms: [{ from: 0.75, to: 1.6, y: 0.5, thickness: 0.5 }], ledges: [] });
      if (stickman.attack?.duel?.beat === 3) up = Math.max(up, foe.ragdoll.end('torso', 'end').y);
    }
    return up;
  });
  expect(highest[0]).toBeGreaterThan(1.5);
  expect(Math.abs(highest[1]! - highest[0]!)).toBeLessThan(0.2);
});
