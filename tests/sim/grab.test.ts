import { describe, expect, it } from 'vitest';
import { THROW } from '../../src/sim/attacks.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

function against(...others: number[]): Playtester {
  const [first, ...rest] = others;
  const player = new Playtester({ props: false, enemy: { x: first!, fights: false }, seed: 4 });
  for (const x of rest) player.sim.sendIn({ x, fights: false });
  player.wait(0.4);
  return player;
}

describe.each([['right', 1], ['left', -1]] as const)('grabbing somebody on the %s', (side, sign) => {
  const facing = (...others: number[]): Playtester => {
    const player = against(...others.map(x => sign * x));
    player.play(`${side} 0.02, wait 0.4`);
    return player;
  };

  it('throws him over his head to the other side', () => {
    const player = facing(0.9), frames = player.play('interact 0.05, wait 1.6');
    expect(eventsOf(frames, 'hit')).toMatchObject([{ thrown: true, material: 'flesh' }]);
    const over = frames.filter(({ centre, enemy }) => Math.abs(enemy!.centre.x - centre.x) < 0.15);
    expect(highest(over, ({ enemy }) => enemy!.centre.y)).toBeGreaterThan(1.5);
    expect(sign * (player.now.enemy!.centre.x - player.now.centre.x)).toBeLessThan(-1.2);
    player.wait(6);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it('knocks down whoever stands behind him', () => {
    const player = facing(0.9, -1.9), other = player.sim.crew[1]!.figure;
    player.play('interact 0.05');
    let fell = false;
    for (let i = 0; i < 30; i++) {
      player.wait(0.05);
      fell ||= other.action === 'down';
    }
    expect(fell).toBe(true);
    expectIntact(player.frames);
  });
});

it('takes hold of him with both hands first', () => {
  const player = against(0.9);
  player.play('interact 0.05');
  const { attack, ragdoll } = player.sim.stickman, neck = player.sim.enemy!.ragdoll;
  expect(attack!.strikes[0]!.move).toBe(THROW);
  let nearest = Infinity;
  while (player.sim.stickman.attack?.phase === 'windUp') {
    const at = neck.end('torso', 'start');
    nearest = Math.min(nearest, Math.max(...(['nearForearm', 'farForearm'] as const).map(arm => Math.hypot(ragdoll.end(arm, 'end').x - at.x, ragdoll.end(arm, 'end').y - at.y))));
    player.wait(1 / 120);
  }
  expect(nearest).toBeLessThan(0.2);
});

it.each([['out of reach', 2.5, ''], ['with a man on the floor', 0.9, 'down']])('grabs nobody %s', (_, x, action) => {
  const player = against(x);
  if (action) player.sim.enemy!.hurt({ damage: 0, launch: [0, 0], spin: 0, knockdown: true }, 1, player.sim);
  player.play('interact 0.05');
  expect(player.sim.stickman.attack).toBeNull();
});
