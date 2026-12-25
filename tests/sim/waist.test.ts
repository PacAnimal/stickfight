import { expect, it } from 'vitest';
import { ATTACKS, type AttackKind } from '../../src/sim/attacks.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

const FOLDED = 35;

function facing(x = 0.95): { player: Playtester; foe: Stickman } {
  const player = new Playtester({ props: false, enemy: { x, fights: false } });
  player.wait(0.3);
  return { player, foe: player.sim.crew[0]!.figure };
}

// how far he is bent at the waist while he takes it
function struck(kind: AttackKind, below: number, direction = 1): { player: Playtester; foe: Stickman; most: number; moved: number } {
  const { player, foe } = facing(3), { x } = foe.ragdoll.centre();
  foe.hurt(ATTACKS[kind].blow, direction, player.sim, foe.ragdoll.end('torso', 'start').y - below);
  let most = 0;
  for (let i = 0; i < 60; i++) {
    player.wait(1 / 120);
    most = Math.max(most, Math.abs(foe.ragdoll.pose().fold));
  }
  return { player, foe, most, moved: foe.ragdoll.centre().x - x };
}

it.each(['heavyPunch', 'heavyKick'] as const)('a %s in the stomach bends him double and pushes him back, and he stays up', kind => {
  const { player, foe, most, moved } = struck(kind, 0.35);
  expect(most).toBeGreaterThan(FOLDED);
  expect(moved).toBeGreaterThan(0.2);
  expect(foe.action).not.toBe('down');
  player.wait(1.5);
  expect(foe.action).toBe('idle');
  expect(Math.abs(foe.ragdoll.pose().fold)).toBeLessThan(2);
  expect(foe.ragdoll.end('head', 'end').y).toBeGreaterThan(1.4);
});

it('works from behind too', () => {
  const { foe, most, moved } = struck('heavyKick', 0.35, -1);
  expect(most).toBeGreaterThan(FOLDED);
  expect(moved).toBeLessThan(-0.2);
  expect(foe.action).not.toBe('down');
});

it.each([['heavyPunch', 0], ['lightPunch', 0.35], ['lightKick', 0.35]] as const)('a %s %d m below the neck does not', (kind, below) => {
  expect(struck(kind, below).most).toBeLessThan(5);
});

it('his back is straight as long as nobody hits it', () => {
  const player = new Playtester({ props: false });
  const frames: Frame[] = player.play('wait 0.3, right 1, run 0.05, right 1, left 0.6, up 0.1, wait 1, down 0.6, heavyKick 0.05, wait 1, heavyPunch 0.05, wait 1');
  expect(highest(frames, ({ pose }) => Math.abs(pose.fold))).toBeLessThan(2);
  expectIntact(frames);
  expectStanding(player.now);
});

it('blows that are really thrown get there', () => {
  const folds = Array.from({ length: 12 }, (_, seed) => {
    const player = new Playtester({ props: false, enemy: { x: 0.95, fights: false }, seed: seed + 1 }), foe = player.sim.crew[0]!.figure;
    player.wait(0.3);
    let most = 0;
    const frames = player.play('heavyPunch 0.05');
    for (let i = 0; i < 100; i++) {
      frames.push(...player.wait(1 / 120));
      most = Math.max(most, Math.abs(foe.ragdoll.pose().fold));
    }
    expect(eventsOf(frames, 'hit').length).toBeGreaterThan(0);
    return most > FOLDED;
  });
  expect(folds).toContain(true);
});

it('the dead lie flat, however they were thrown', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const player = new Playtester({ props: false, enemy: { x: 2, fights: false }, seed }), foe = player.sim.crew[0]!.figure;
    player.wait(0.3);
    foe.hurt({ damage: 200, launch: [1 + seed % 7, seed % 5], spin: seed % 11 - 3, knockdown: true }, seed % 2 ? 1 : -1, player.sim);
    player.wait(3);
    expect(Math.max(...Object.values(foe.ragdoll.bodies).map(body => body.getPosition().y)), `seed ${seed}`).toBeLessThan(0.5);
  }
});
