import { describe, expect, it } from 'vitest';
import { FLYING_KICKS, ATTACKS, CHEST_KICK, GROIN_KICK, HANGING_KICKS, LIGHT_KICKS, STOMACH_KICK, type AttackKind, type Move } from '../../src/sim/attacks.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { alone, eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

function kick(kind: AttackKind, move: Move): { frames: Frame[]; before: Frame } {
  const player = alone();
  player.wait(1);
  const before = player.now;
  // from its very first step
  player.hold(kind, 1 / 120);
  player.sim.stickman.attack!.strikes[0]!.move = move;
  player.wait(2);
  expectIntact(player.frames);
  expectStanding(player.now);
  return { frames: player.frames.filter(({ time }) => time > before.time), before };
}

const kicks = [...LIGHT_KICKS.map((move, i) => ['lightKick', i, move] as const), ...ATTACKS.heavyKick.moves.map((move, i) => ['heavyKick', i, move] as const)];

it.each(kicks)('%s %i keeps the other foot where it stands', (kind, _, move) => {
  const { frames, before } = kick(kind, move), heel = before.joints.farFoot.start;
  expect(highest(frames.filter(({ attackPhase }) => attackPhase === 'strike'), ({ joints }) => joints.nearFoot.start.y)).toBeGreaterThan(move.spot === 'leg' ? 0.3 : 0.6);
  const kicking = frames.filter(({ attack }) => attack), out = kicking.filter(({ attackPhase }) => attackPhase !== 'recover');
  expect(highest(out, ({ joints }) => Math.abs(joints.farFoot.start.x - heel.x))).toBeLessThan(0.06);
  expect(highest(out, ({ joints }) => joints.farFoot.start.y - heel.y)).toBeLessThan(0.06);
  // afterwards he may bring it back under him, but never kicks out behind
  expect(highest(kicking, ({ joints }) => heel.x - joints.farFoot.start.x)).toBeLessThan(0.06);
});

describe.each([['stomach', STOMACH_KICK], ['chest', CHEST_KICK]])('a knee-first kick to the %s', (_, move) => {
  const { frames, before } = kick('lightKick', move);
  const hips = ({ joints }: Frame): number => joints.torso.end.x - before.joints.torso.end.x;

  it('lifts the knee before the foot goes out', () => {
    const up = frames.findLast(({ attackPhase }) => attackPhase === 'windUp')!;
    expect(up.joints.nearShin.start.y).toBeGreaterThan(up.joints.torso.end.y);
    expect(up.pose.nearShin).toBeLessThan(30);
    expect(highest(frames, ({ pose }) => pose.nearShin)).toBeGreaterThan(75);
  });

  it('pushes the hips forward only as the leg straightens', () => {
    expect(highest(frames.filter(({ attackPhase }) => attackPhase === 'windUp'), hips)).toBeLessThan(0.03);
    expect(highest(frames.filter(({ attack }) => attack), hips)).toBeGreaterThan(0.06);
  });
});

it.each(['lightKick', 'heavyKick'] as const)('stays on his feet however fast he presses %s', kind => {
  for (const gap of [0.05, 0.15, 0.25]) for (const enemy of [null, { x: 0.95, fights: false }]) {
    const player = new Playtester({ props: false, ...(enemy && { enemy }), seed: 2 });
    player.wait(0.5);
    const start = player.now.joints.torso.end.y;
    for (let time = 0; time < 6; time += gap + 0.05) player.play(`${kind} 0.05, wait ${gap}`);
    expect(highest(player.frames, ({ joints }) => start - joints.torso.end.y)).toBeLessThan(0.2);
    expect(highest(player.frames, ({ joints }) => Math.abs(joints.farFoot.start.x - joints.torso.end.x))).toBeLessThan(0.55);
    player.wait(2);
    expectStanding(player.now);
  }
});

describe('holding light kick', () => {
  const player = alone();
  player.wait(0.5);
  player.play('lightKick 0.6');
  const knee = (f: Frame): number => f.joints.nearShin.start.y - f.joints.torso.end.y;

  it('keeps the leg up, standing on the other one', () => {
    const heel = player.now.joints.farFoot.start.x, frames = player.play('lightKick 1.5');
    // above the hip, and never quite still
    expect(-highest(frames, f => -knee(f))).toBeGreaterThan(0.08);
    expect(highest(frames, knee) + highest(frames, f => -knee(f))).toBeGreaterThan(0.05);
    expect(highest(frames, ({ joints }) => Math.abs(joints.farFoot.start.x - heel))).toBeLessThan(0.05);
    expect(highest(frames, ({ pose }) => Math.abs(pose.torso))).toBeLessThan(20);
  });

  it('kicks again from there without lowering the knee', () => {
    player.wait(0.08);
    const frames = player.play('lightKick 0.4');
    expect(frames.some(({ attackPhase }) => attackPhase === 'strike')).toBe(true);
    expect(highest(frames, ({ pose }) => pose.nearShin)).toBeGreaterThan(60);
    expect(-highest(frames, f => -knee(f))).toBeGreaterThan(-0.2);
  });

  it('puts it down once he lets go', () => {
    player.wait(1.2);
    expect(player.now.attack).toBeNull();
    expectStanding(player.now);
  });

  it('is not what a tap does', () => {
    const tapped = alone();
    tapped.wait(0.5);
    tapped.play('lightKick 0.08, wait 0.45');
    expect(tapped.now.attack).toBeNull();
  });

  it('hits every time', () => {
    const fight = new Playtester({ props: false, enemy: { x: 0.95, fights: false }, seed: 1 });
    fight.wait(0.4);
    for (let i = 0; i < 3; i++) fight.play('lightKick 0.4, wait 0.06');
    expect(eventsOf(fight.frames, 'hit')).toHaveLength(3);
  });

  it.each(HANGING_KICKS.map(move => [move.spot!, move] as const))('gets him in the %s', (spot, move) => {
    const fight = new Playtester({ props: false, enemy: { x: 0.95, fights: false }, seed: 2 }), enemy = fight.sim.crew[0]!.figure;
    fight.wait(0.4);
    // the one before it is always the same, or he stands differently for this one
    fight.hold('lightKick', 1 / 120);
    fight.sim.stickman.attack!.strikes[0]!.move = STOMACH_KICK;
    fight.play('lightKick 0.7, wait 0.06');
    fight.hold('lightKick', 1 / 120);
    fight.sim.stickman.attack!.strikes[0]!.move = move;
    const neck = enemy.ragdoll.end('torso', 'start').y, hips = enemy.ragdoll.end('torso', 'end').y, middle = (neck + hips) / 2;
    const [hit] = eventsOf(fight.play('lightKick 0.35'), 'hit');
    const [low, high] = { groin: [hips - 0.2, middle], chest: [middle - 0.05, neck + 0.05], head: [neck, neck + 0.5], leg: [0, hips] }[spot]!;
    expect(hit!.y).toBeGreaterThan(low!);
    expect(hit!.y).toBeLessThan(high!);
  });
});

it('topples somebody over with a heavy one to the groin, after a moment to think about it', () => {
  const player = new Playtester({ props: false, enemy: { x: 0.95, fights: false }, seed: 1 }), enemy = player.sim.crew[0]!.figure;
  player.wait(0.4);
  player.hold('heavyKick', 1 / 120);
  player.sim.stickman.attack!.strikes[0]!.move = GROIN_KICK;
  expect(eventsOf(player.wait(0.5), 'hit')).toMatchObject([{ attack: 'heavyKick', thrown: true }]);
  player.wait(0.4);
  expect(enemy.action).toBe('hurt');
  player.wait(1.2);
  expect(enemy.action).toBe('down');
  expect(enemy.ragdoll.centre().y).toBeLessThan(0.5);
  expectIntact(player.frames);
  expectStanding(player.now);
});

// he never tries one that needs a whole turn first at somebody running at him
describe.each(FLYING_KICKS.filter(({ late }) => !late).map((move, i) => [i, move] as const))('flying kick %i', (_, move) => {
  it.each([1.6, 1.9, 2.2, 2.5])('lands on somebody running at him from %f m, with whichever foot gets there first', distance => {
    const player = new Playtester({ props: false, seed: 1 }), foe = player.sim.sendIn({ x: 9, runs: true });
    const gap = (): number => foe.ragdoll.centre().x - player.now.centre.x;
    player.play('run 0.02');
    while (gap() > distance + 1) player.hold('right', 1 / 120);
    player.play('right+up 0.12');
    while (gap() > distance) player.hold('right', 1 / 120);
    player.play('right+heavyKick 0.0084');
    player.sim.stickman.attack!.strikes[0]!.move = move;
    const frames = player.play('right 0.5');
    expect(eventsOf(frames, 'hit')[0]).toMatchObject({ attack: 'heavyKick' });
    expectIntact(frames);
  });
});
