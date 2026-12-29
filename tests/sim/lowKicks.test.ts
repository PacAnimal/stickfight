import { describe, expect, it } from 'vitest';
import { LOW_KICKS, type Move } from '../../src/sim/attacks.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

type Kick = keyof typeof LOW_KICKS;
const cases = (['lightKick', 'heavyKick'] as const).flatMap(kind => LOW_KICKS[kind].map((move, i) => [kind, i, move] as const));

function kick(kind: Kick, move: Move, enemy?: number): { player: Playtester; frames: Frame[] } {
  const player = new Playtester({ props: false, ...(enemy !== undefined && { enemy: { x: enemy, fights: false } }), seed: 1 });
  player.play('down 0.7');
  player.play(`down+${kind} 0.0084`);
  player.sim.stickman.attack!.strikes[0]!.move = move;
  return { player, frames: player.play('down 1') };
}

describe.each(cases)('%s %i from the crouch', (kind, _, move) => {
  it('stretches the leg out, with his weight back and a hand by the floor', () => {
    const { player, frames } = kick(kind, move), strike = frames.filter(f => f.attackPhase === 'strike');
    const reach = (f: Frame): number => Math.max(f.joints.nearFoot.start.x, f.joints.farFoot.start.x) - f.joints.torso.end.x;
    const longest = strike.reduce((a, b) => reach(b) > reach(a) ? b : a);
    expect(reach(longest)).toBeGreaterThan(0.62);
    expect(longest.pose.torso).toBeGreaterThan(15);
    expect(Math.min(...strike.flatMap(f => [f.joints.nearForearm.end.y, f.joints.farForearm.end.y]))).toBeLessThan(0.2);
    expect(highest(strike, f => f.joints.torso.end.y)).toBeLessThan(0.55);
    expectIntact(frames);
    player.wait(1.5);
    expectStanding(player.now);
  });

  it('hits whoever is in front of him', () => {
    expect(eventsOf(kick(kind, move, 1.05).frames, 'hit').length).toBe(move.twice ? 2 : 1);
  });

  it('is finished even if he lets go of the key', () => {
    const player = new Playtester({ props: false, seed: 1 });
    player.play('down 0.7');
    player.play(`down+${kind} 0.0084`);
    player.sim.stickman.attack!.strikes[0]!.move = move;
    const frames = player.wait(move.seconds.windUp * 0.9);
    expect(frames.every(({ action }) => action === 'duck')).toBe(true);
    expectIntact(frames);
    player.wait(2);
    expectStanding(player.now);
  });
});

it('varies them', () => {
  const player = new Playtester({ props: false }), seen = new Set<Move>();
  player.play('down 0.5');
  for (let i = 0; i < 12; i++) {
    player.play('down+heavyKick 0.05, down 0.9');
    player.play('down+heavyKick 0.05');
    if (player.sim.stickman.attack) seen.add(player.sim.stickman.attack.strikes[0]!.move);
    player.play('down 0.9');
  }
  expect(seen.size).toBeGreaterThan(2);
});

it('sweeps anybody off his feet with a heavy one', () => {
  for (const move of LOW_KICKS.heavyKick) expect(kick('heavyKick', move, 1.05).player.now.enemy!.action).toMatch(/down|rise/);
});

it('goes round with nearly every heavy one, and with no light one', () => {
  expect(LOW_KICKS.heavyKick.filter(({ spins }) => spins).length / LOW_KICKS.heavyKick.length).toBeGreaterThan(0.8);
  expect(LOW_KICKS.lightKick.filter(({ spins }) => spins)).toEqual([]);
  expect(Math.min(LOW_KICKS.heavyKick.length, LOW_KICKS.lightKick.length)).toBeGreaterThan(6);
});
