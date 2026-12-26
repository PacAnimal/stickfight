import { describe, expect, it } from 'vitest';
import { THROWS, type Move } from '../../src/sim/attacks.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

function against(...others: number[]): Playtester {
  const [first, ...rest] = others;
  const player = new Playtester({ props: false, enemy: { x: first!, fights: false }, seed: 4 });
  for (const x of rest) player.sim.sendIn({ x, fights: false });
  player.wait(0.4);
  return player;
}

const slinging = (player: Playtester, move: Move): Playtester => {
  player.hold('interact', 1 / 120);
  player.sim.stickman.attack!.strikes[0]!.move = move;
  return player;
};
const over = THROWS.filter(({ blow }) => blow!.launch[0] > 0), away = THROWS.filter(({ blow }) => blow!.launch[0] < 0);

describe.each([['right', 1], ['left', -1]] as const)('grabbing somebody on the %s', (side, sign) => {
  const facing = (...others: number[]): Playtester => {
    const player = against(...others.map(x => sign * x));
    player.play(`${side} 0.02, wait 0.4`);
    return player;
  };

  it.each([...over.keys()])('throws him over his head to the other side, way %i', way => {
    const player = slinging(facing(0.9), over[way]!), frames = player.wait(1.65);
    expect(eventsOf(frames, 'hit')).toMatchObject([{ thrown: true, material: 'flesh' }]);
    const above = frames.filter(({ centre, enemy }) => Math.abs(enemy!.centre.x - centre.x) < 0.15);
    expect(highest(above, ({ enemy }) => enemy!.centre.y)).toBeGreaterThan(over[way] === THROWS[0] ? 1.5 : 1.2);
    expect(sign * (player.now.enemy!.centre.x - player.now.centre.x)).toBeLessThan(-1.2);
    player.wait(6);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it.each([...away.keys()])('swings him round and lets go of him, way %i', way => {
    const player = slinging(facing(0.9), away[way]!), turned: number[] = [];
    for (let i = 0; i < 200; i++) {
      player.wait(1 / 120);
      turned.push(Math.abs(player.sim.stickman.yaw));
    }
    expect(Math.max(...turned)).toBeGreaterThan(Math.PI);
    expect(player.sim.stickman.ragdoll.facing).toBe(sign);
    expect(sign * (player.now.enemy!.centre.x - player.now.centre.x)).toBeGreaterThan(1.5);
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
  expect(THROWS).toContain(attack!.strikes[0]!.move);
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
