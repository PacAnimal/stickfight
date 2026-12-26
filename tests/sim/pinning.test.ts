import { describe, expect, it } from 'vitest';
import { ATTACK_KINDS, ATTACKS, type AttackKind, type Move } from '../../src/sim/attacks.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { ARENA_HALF_WIDTH } from '../../src/sim/simulation.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

// one in the groin folds him up wherever he stands
const cases = ATTACK_KINDS.flatMap(kind => ATTACKS[kind].moves.map((move, i) => [kind, i, move] as const)).filter(([, , move]) => !move.blow?.topples);

// his back to the wall, and already softened up
function cornered(): Playtester {
  const player = new Playtester({ props: false, enemy: { x: ARENA_HALF_WIDTH - 0.35, fights: false } });
  player.goTo(ARENA_HALF_WIDTH - 1.15);
  player.hold('right', 0.02);
  player.wait(0.4);
  return player;
}

function finish(player: Playtester, kind: AttackKind, move: Move): void {
  player.sim.stickman.flurry.land = () => true;
  player.tap(kind);
  player.sim.stickman.attack!.strikes[0]!.move = move;
  // some go all the way round first
  player.wait(Math.max(0.45, move.seconds.windUp + (move.late ?? 0) + 0.1));
}

describe.each(cases)('%s %i against a wall', (kind, _, move) => {
  it('pins him there with the limb bent, then lets him slide down', () => {
    const player = cornered();
    finish(player, kind, move);
    expect(eventsOf(player.frames, 'hit')).toMatchObject([{ thrown: true }]);
    expect(player.now.enemy!.action).toBe('pinned');
    expect(player.now.attackPhase).toBe('strike');
    expect(Math.abs(player.now.enemy!.centre.x - ARENA_HALF_WIDTH)).toBeLessThan(0.45);
    expect(highest(player.frames, f => f.enemy!.centre.x)).toBeLessThan(ARENA_HALF_WIDTH);
    player.wait(1);
    expect(player.now.enemy!.action).toBe('down');
    player.wait(5);
    expect(player.now.enemy!.action).toBe('idle');
    // nose to nose their guards keep brushing
    player.goTo(ARENA_HALF_WIDTH - 2.2);
    player.wait(1);
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

it('sends him flying where there is no wall', () => {
  const player = new Playtester({ props: false, enemy: { x: 0.9, fights: false } });
  player.wait(0.3);
  finish(player, 'heavyKick', ATTACKS.heavyKick.moves[0]!);
  expect(player.frames.some(f => f.enemy!.action === 'pinned')).toBe(false);
  expect(player.now.enemy!.action).toBe('down');
});
