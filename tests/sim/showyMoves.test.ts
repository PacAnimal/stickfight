import { describe, expect, it } from 'vitest';
import { CRESCENT_KICK, JUMP_KICKS, MULE_KICK, VAULT, WHIRLWIND_KICK, type Move } from '../../src/sim/attacks.ts';
import { COMBOS } from '../../src/sim/combos.ts';
import { FIST_KILLS } from '../../src/sim/duels.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { JankWatch } from '../../tools/jank.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

// the showier moves
const meeting = (x: number, seed = 4): Playtester => {
  const player = new Playtester({ props: false, enemy: { x, fights: false }, seed });
  player.wait(0.3);
  return player;
};
const move = (player: Playtester): Move | undefined => player.sim.stickman.attack?.strikes[0]!.move;
const facedBy = (player: Playtester): number => Math.sign(player.now.enemy!.centre.x - player.now.centre.x);

describe.each([1, -1])('towards %i', side => {
  const ahead = side === 1 ? 'right' : 'left';

  it('goes over his head and lands behind him, face to face', () => {
    const player = meeting(side * 1.9);
    player.play(`${ahead} 0.2, ${ahead}+up 0.15, ${ahead} 0.1, interact 0.05`);
    expect(move(player)).toBe(VAULT);
    const frames = player.wait(2.2);
    expect(facedBy(player)).toBe(-side);
    expect(player.now.facing).toBe(-side);
    expect(player.now.enemy!.health).toBe(100);
    expect(highest(frames, ({ joints }) => joints.torso.end.y - joints.torso.start.y)).toBeGreaterThan(0.3);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it('kicks whoever is behind him from the crouch, with both hands on the floor', () => {
    const player = meeting(side * 0.8);
    // his back to him
    player.play(`${side === 1 ? 'left' : 'right'} 0.05, wait 0.4`);
    player.play('down 0.4, down+heavyKick 0.05');
    expect(move(player)).toBe(MULE_KICK);
    const frames = player.play('down 0.6'), [hit] = eventsOf(frames, 'hit');
    expect(hit).toMatchObject({ attack: 'heavyKick', thrown: true });
    expect(-highest(frames, ({ joints }) => -Math.max(joints.nearForearm.end.y, joints.farForearm.end.y))).toBeLessThan(0.15);
    expect(side * (player.now.enemy!.centre.x - player.now.centre.x)).toBeGreaterThan(1.2);
    player.wait(1.5);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it.each(['Special delivery', 'Return to sender'])('lifts him over his head: %s', name => {
    const player = meeting(side * 0.9), { stickman, enemy } = player.sim, watch = new JankWatch();
    player.play(`${ahead} ${STEP}`);
    stickman.duelWith = () => FIST_KILLS.find(kill => kill.name === name)!;
    enemy!.health = 1;
    player.hold('heavyPunch', 0.05);
    let upsideDown = 0;
    for (let i = 0; i < 2.5 / STEP; i++) {
      player.wait(STEP);
      watch.look(player.sim);
      upsideDown = Math.max(upsideDown, enemy!.ragdoll.end('torso', 'end').y - enemy!.ragdoll.end('torso', 'start').y);
    }
    expect(upsideDown).toBeGreaterThan(0.45);
    expect(enemy!.dead).toBe(true);
    expect(watch.found).toEqual([]);
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

it('hangs in the air with his arms out before he kicks', () => {
  const crane = JUMP_KICKS.find(({ hangs }) => hangs)!, player = meeting(1.1), { stickman } = player.sim;
  player.play('up 0.2');
  Object.assign(stickman, { pick: (from: readonly Move[]) => from.includes(crane) ? crane : from[0]! });
  player.play('heavyKick 0.05');
  expect(move(player)).toBe(crane);
  const held = player.wait(0.5).slice(24), heights = held.map(({ centre }) => centre.y);
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.15);
  expect(eventsOf(player.wait(0.5), 'hit')).toHaveLength(1);
  player.wait(1);
  expectIntact(player.frames);
  expectStanding(player.now);
});

it('ends the whirlwind in the air, with the second leg', () => {
  const combo = COMBOS.find(({ moves }) => moves.includes(WHIRLWIND_KICK))!;
  expect(combo.moves[0]!.drawings).toBe(CRESCENT_KICK.drawings);
  const player = meeting(1);
  // whichever combo it would have been
  const others = COMBOS.filter(one => one !== combo && one.keys.join() === combo.keys.join()), all = [...COMBOS];
  COMBOS.splice(0, COMBOS.length, ...all.filter(one => !others.includes(one)));
  try {
    for (const _ of combo.keys) player.play('heavyKick 0.05, wait 0.45');
  } finally {
    COMBOS.splice(0, COMBOS.length, ...all);
  }
  player.wait(1.5);
  const hits = eventsOf(player.frames, 'hit'), landed = player.frames.find(({ events }) => events.includes(hits.at(-1)!))!;
  expect(landed.action).toBe('air');
  expect(landed.joints.farFoot.end.x).toBeGreaterThan(landed.joints.nearFoot.end.x);
  expect(hits.map(({ thrown }) => thrown)).toEqual([false, false, true]);
  expectIntact(player.frames);
  expectStanding(player.now);
});
