import { describe, expect, it } from 'vitest';
import { LOW_PUNCHES, RISING_UPPERCUT, type Move } from '../../src/sim/attacks.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

const GROIN = 0.16;
const sides = [['right', 1], ['left', -1]] as const;

function crouched(side: number, enemy?: number, seed = 1): { player: Playtester; foe: Stickman | null } {
  const player = new Playtester({ props: false, ...(enemy !== undefined && { enemy: { x: side * enemy, fights: false } }), seed });
  player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.35, down 0.6`);
  return { player, foe: player.sim.enemy };
}
const move = (player: Playtester): Move | undefined => player.sim.stickman.attack?.strikes[0]!.move;
const cases = (['lightPunch', 'heavyPunch'] as const).flatMap(kind => LOW_PUNCHES[kind].map((low, i) => [kind, i, low] as const));

describe.each(cases)('%s %i from the crouch', (kind, _, low) => {
  it.each(sides)('lands between his legs, to the %s', (_, side) => {
    for (const away of [0.7, 0.9, 1.1]) for (const seed of [1, 2]) {
      const { player, foe } = crouched(side, away, seed);
      player.hold(['down', kind], 1 / 120);
      player.sim.stickman.attack!.strikes[0]!.move = low;
      const groin = (): number => foe!.ragdoll.end('torso', 'end').y;
      let before = groin(), hits = 0;
      for (let i = 0; i < 60; i++) {
        for (const { x, y, spot } of eventsOf(player.hold('down', 1 / 120), 'hit')) {
          hits++;
          expect(spot).toBe('groin');
          expect(Math.abs(y - before), `${away} m`).toBeLessThan(GROIN);
          expect(Math.abs(x - foe!.ragdoll.end('torso', 'end').x), `${away} m`).toBeLessThan(0.35);
        }
        before = groin();
      }
      expect(hits, `${away} m, seed ${seed}`).toBe(1);
      expectIntact(player.frames);
    }
  });

  it('leaves him as he was when there is nobody there', () => {
    const { player } = crouched(1), from = player.now.centre.x;
    player.hold(['down', kind], 1 / 120);
    player.sim.stickman.attack!.strikes[0]!.move = low;
    player.play('down 0.8');
    expect(player.now.action).toBe('duck');
    expect(Math.abs(player.now.centre.x - from)).toBeLessThan(0.15);
    player.wait(1.5);
    expectStanding(player.now);
    expectIntact(player.frames);
  });
});

it.each(sides)('keeps punching him there for as long as he stands, to the %s', (_, side) => {
  for (const seed of [1, 2, 3, 4]) {
    const { player, foe } = crouched(side, 0.9, seed), frames: Frame[] = [];
    let blows = 0;
    while (foe!.action !== 'down' && blows < 12) {
      frames.push(...player.play('down+lightPunch 0.05, down 0.25'));
      if (!foe!.helpless) break;
      blows++;
    }
    const hits = eventsOf(frames, 'hit');
    expect(hits.length).toBeGreaterThan(2);
    expect(hits.length).toBeGreaterThanOrEqual(blows - 4);
    expect(hits.every(({ spot }) => spot === 'groin')).toBe(true);
    expect(frames.every(({ action }) => action === 'duck')).toBe(true);
    // the last one of them is one too many
    player.play('down 1.4');
    expect(foe!.action).toBe('down');
    expectIntact(player.frames);
  }
});

it('varies them', () => {
  const { player } = crouched(1), seen = new Set<Move | undefined>();
  for (let i = 0; i < 12; i++) {
    player.play('down+lightPunch 0.05');
    seen.add(move(player));
    player.play('down 0.5');
  }
  expect(seen.size).toBe(LOW_PUNCHES.lightPunch.length);
});

it('tips him over with a heavy one', () => {
  const { player, foe } = crouched(1, 0.9);
  player.play('down+heavyPunch 0.05, down 0.5');
  expect(foe!.action).toBe('hurt');
  player.play('down 1');
  expect(foe!.action).toBe('down');
  expect(eventsOf(player.frames, 'cry')).toHaveLength(1);
});

describe('a jumping uppercut', () => {
  it.each(['down+up+heavyPunch 0.05', 'down+up 0.05, down+heavyPunch 0.05', 'down+heavyPunch 0.04, down+up+heavyPunch 0.05', 'up+heavyPunch 0.05'])('comes out of the crouch with %s', keys => {
    const { player } = crouched(1);
    player.play(`${keys}, wait 0.12`);
    expect(move(player)).toBe(RISING_UPPERCUT);
    const frames = player.wait(0.5);
    expect(highest(frames, ({ joints }) => joints.nearForearm.end.y)).toBeGreaterThan(2.3);
    player.wait(1.8);
    expectStanding(player.now);
    expectIntact(player.frames);
  });

  it('is an ordinary one if he stood up first', () => {
    const player = new Playtester({ props: false });
    player.play('wait 0.3, up+heavyPunch 0.05, wait 0.12');
    expect(move(player)).not.toBe(RISING_UPPERCUT);
  });

  it.each(sides)('sends somebody flying off his chin, to the %s', (_, side) => {
    for (const away of [0.6, 0.8, 1]) {
      const { player, foe } = crouched(side, away), stood = foe!.ragdoll.centre().y;
      player.play('down+up+heavyPunch 0.05');
      let top = 0, chin = Infinity;
      for (let i = 0; i < 120; i++) {
        const { x, y } = foe!.ragdoll.bodies.head.getPosition().clone();
        for (const hit of eventsOf(player.wait(1 / 120), 'hit')) chin = Math.min(chin, Math.hypot(hit.x - x, hit.y - y));
        top = Math.max(top, foe!.ragdoll.centre().y);
      }
      expect(chin, `${away} m`).toBeLessThan(0.35);
      expect(top - stood, `${away} m`).toBeGreaterThan(0.6);
      expect(foe!.action).toBe('down');
      expectIntact(player.frames);
    }
  });
});
