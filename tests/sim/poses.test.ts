import { describe, expect, it } from 'vitest';
import { ATTACK_KINDS, ATTACKS, JUMP_KICKS } from '../../src/sim/attacks.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { POSES } from '../../src/sim/poses.ts';

const cases = ATTACK_KINDS.flatMap(kind => ATTACKS[kind].moves.map((move, i) => [kind, i, move] as const));

describe('elbows', () => {
  it('are drawn on the right side', () => {
    const drawings = [...Object.values(POSES), ...[...cases.map(([, , move]) => move), ...JUMP_KICKS].flatMap(({ drawings }) => Object.values(drawings).flat())];
    for (const p of drawings) for (const side of ['near', 'far'] as const) expect(p[`${side}Forearm`] - p[`${side}UpperArm`]).toBeGreaterThanOrEqual(-25);
  });

  it.each(cases)('never bend backwards in %s %i', (kind, _, move) => {
    const player = new Playtester({ props: false, enemy: { x: 0.95, fights: false }, seed: 1 }), { stickman } = player.sim;
    player.wait(0.3);
    player.hold(kind, 1 / 120);
    stickman.attack!.strikes[0]!.move = move;
    for (let i = 0; i < 100; i++) {
      player.wait(1 / 120);
      const is = stickman.ragdoll.pose();
      for (const side of ['near', 'far'] as const) expect(is[`${side}Forearm`] - is[`${side}UpperArm`]).toBeGreaterThan(-32);
    }
  });
});
