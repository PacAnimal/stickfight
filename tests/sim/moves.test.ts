import { describe, expect, it } from 'vitest';
import { FLIP_KICK, GUN_KATA, PISTOL_WHIPS, SLIDE_KICK, SWORD_DROPS, SWORD_SPINS, type Move } from '../../src/sim/attacks.ts';
import { Item, ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import type { Entrance } from '../../src/sim/simulation.ts';
import { eventsOf, expectIntact, expectStanding, highest } from './helpers.ts';

function meeting(holding: ItemKind | null, ...others: number[]): Playtester {
  const [first, ...rest] = others.map((x): Entrance => ({ x, fights: false }));
  const player = new Playtester({ props: false, ...(first && { enemy: first }), seed: 4 }), { sim } = player;
  for (const entrance of rest) sim.sendIn(entrance);
  if (holding) {
    const item = new Item(sim.world, holding, 0);
    sim.items.push(item);
    sim.stickman.take(item);
  }
  player.wait(0.4);
  return player;
}

const move = (player: Playtester): Move | undefined => player.sim.stickman.attack?.strikes[0]!.move;
const stands = (player: Playtester): void => {
  player.wait(2.5);
  expectIntact(player.frames);
  expectStanding(player.now);
};

describe('on the run', () => {
  it('slides on his hip and takes the legs away', () => {
    const player = meeting(null, 5.2);
    player.play('run 0.05, right 0.9');
    const frames = player.play('right+down 0.1');
    expect(player.now.action).toBe('slide');
    expect(move(player)).toBe(SLIDE_KICK);
    frames.push(...player.play('right+down 0.6'));
    expect(-highest(frames, ({ joints }) => -joints.torso.end.y)).toBeLessThan(0.45);
    expect(eventsOf(frames, 'hit')[0]).toMatchObject({ thrown: true });
    stands(player);
  });

  it('skids before he runs the other way', () => {
    const player = meeting(null);
    player.play('run 0.05, right 1');
    const { x } = player.now.centre, frames = player.play('left 0.8');
    expect(eventsOf(frames, 'skid')).toHaveLength(1);
    expect(frames.some(({ action }) => action === 'skid')).toBe(true);
    expect(highest(frames, ({ centre }) => centre.x) - x).toBeGreaterThan(0.3);
    expect(player.now.velocity.x).toBeLessThan(-1);
    expectIntact(frames);
  });
});

it.each([0.6, 0.8, 1, 1.1, 1.2, 1.3, 1.5])('keeps a foot on the floor all through a skid, after running for %d s', seconds => {
  const player = meeting(null);
  player.play(`run 0.05, right ${seconds}`);
  const skid = player.play('left 0.6').filter(({ action }) => action === 'skid');
  // he may be between two strides when it starts, and has to swap his feet
  expect(highest(skid.slice(12), ({ lowestFoot }) => lowestFoot)).toBeLessThan(0.16);
  expect(highest(skid.slice(36), ({ lowestFoot }) => lowestFoot)).toBeLessThan(0.1);
});

describe('in the air', () => {
  it('climbs up him with one kick for every press', () => {
    const player = meeting(null, 1.5);
    player.play('right 0.25, up+right 0.2');
    const { x } = player.sim.crew[0]!.figure.ragdoll.centre(), frames: Frame[] = [];
    for (let i = 0; i < 4; i++) frames.push(...player.play('lightKick 0.04, wait 0.1'));
    frames.push(...player.wait(0.5));
    const hits = eventsOf(frames, 'hit');
    expect(hits.map(({ thrown }) => thrown)).toEqual([false, false, false, true]);
    expect(hits.at(-1)!.y).toBeGreaterThan(hits[0]!.y + 0.15);
    expect(player.sim.crew[0]!.figure.ragdoll.centre().x).toBeGreaterThan(x + 0.5);
    stands(player);
  });

  it('gets no more than one climb out of a jump, however slowly he kicks', () => {
    const player = meeting(null, 1.5);
    player.play('right 0.25, up+right 0.2');
    const frames: Frame[] = [];
    for (let i = 0; i < 10; i++) frames.push(...player.play('lightKick 0.04, wait 0.24'));
    const landed = frames.findIndex(({ action }) => action !== 'air'), hits = eventsOf(frames.slice(0, landed), 'hit');
    expect(landed / 120).toBeLessThan(1.5);
    expect(hits.length).toBeLessThanOrEqual(4);
    expect(hits.at(-1)!.y).toBeGreaterThan(hits[0]!.y + 0.15);
    stands(player);
  });

  it('comes down again after a single one', () => {
    const player = meeting(null, 1.5);
    expect(eventsOf(player.play('right 0.25, up+right 0.2, lightKick 0.04, wait 0.8'), 'hit').length).toBeLessThan(2);
    stands(player);
  });

  it('goes over backwards and lands on his feet', () => {
    for (const enemy of [[], [0.9]]) {
      const player = meeting(null, ...enemy);
      player.play('up 0.05');
      for (let i = 0; i < 40 && !player.sim.stickman.attack; i++) player.hold('heavyKick', 1 / 120);
      player.sim.stickman.attack!.strikes[0]!.move = FLIP_KICK;
      expect(highest(player.wait(0.8), ({ pose }) => pose.torso)).toBeGreaterThan(250);
      stands(player);
    }
  });

  it('chops downwards with the sword, knees up', () => {
    const player = meeting('sword', 1);
    const frames = player.play('up 0.12, up+heavyPunch 0.1');
    expect(SWORD_DROPS).toContain(move(player));
    frames.push(...player.wait(0.6));
    expect(eventsOf(frames, 'hit')[0]).toMatchObject({ weapon: 'sword' });
    stands(player);
  });
});

describe('the sword up close', () => {
  const swing = (kind: 'lightPunch' | 'heavyPunch', which: number, ...others: number[]): Frame[] => {
    const player = meeting('sword', ...others);
    player.hold(kind, 1 / 120);
    const { attack } = player.sim.stickman;
    attack!.strikes[0]!.move = ITEMS.sword.moves[kind]![which]!;
    return player.wait(0.6);
  };

  it.each((['lightPunch', 'heavyPunch'] as const).flatMap(kind => ITEMS.sword.moves[kind]!.map((_, which) => [kind, which] as const)))('is not stopped by whoever it cuts: %s %i', (kind, which) => {
    const free = swing(kind, which);
    for (const away of [0.5, 0.7, 0.9]) {
      const met = swing(kind, which, away), hand = ({ joints, centre }: Frame): { x: number; y: number } => ({ x: joints.nearForearm.end.x - centre.x, y: joints.nearForearm.end.y - centre.y });
      const been = met.map(hand), off = free.map(hand).map(({ x, y }) => Math.min(...been.map(at => Math.hypot(at.x - x, at.y - y))));
      // a stab is meant to stick in him
      if (kind === 'heavyPunch') expect(Math.max(...off), `${away} m`).toBeLessThan(0.3);
      expect(eventsOf(met, 'hit'), `${away} m`).toMatchObject([{ weapon: 'sword', material: 'flesh' }]);
    }
  });
});

describe('between two of them', () => {
  const sides = (player: Playtester): boolean[] => player.sim.crew.map(({ figure }) => figure.health < 100 || figure.dead);

  it.each([['fists', null, 0.75], ['a sword', 'sword', 1]] as const)('hits both with %s', (_, holding, away) => {
    const player = meeting(holding, away, -away);
    player.play('heavyPunch 0.05, wait 0.8');
    expect(sides(player)).toEqual([true, true]);
  });

  it('spins with the sword while he walks', () => {
    const player = meeting('sword');
    player.play('right 0.5, right+heavyPunch 0.05');
    expect(SWORD_SPINS).toContain(move(player));
    stands(player);
  });

  it('shoots both ways', () => {
    const player = meeting('gun', 2, -2), frames = player.play('heavyPunch 0.05');
    expect(move(player)).toBe(GUN_KATA);
    frames.push(...player.wait(1.3));
    expect(eventsOf(frames, 'shot').map(({ x, to }) => Math.sign(to.x - x))).toEqual([1, -1, 1, -1]);
    expect(sides(player)).toEqual([true, true]);
    stands(player);
  });
});

describe('guns', () => {
  it.each(PISTOL_WHIPS.map((whip, i) => [i, whip] as const))('hits with the pistol itself on a heavy punch, %i', (_, whip) => {
    for (const away of [0.6, 0.8, 1]) {
      const player = meeting('gun', away), frames = player.hold('heavyPunch', 1 / 120);
      expect(PISTOL_WHIPS).toContain(move(player));
      player.sim.stickman.attack!.strikes[0]!.move = whip;
      frames.push(...player.wait(0.5));
      const hits = eventsOf(frames, 'hit');
      expect(hits, `${away} m`).toHaveLength(1);
      // on the head, not a poke in the stomach
      expect(hits[0]!.y, `${away} m`).toBeGreaterThan(1.4);
      expect(eventsOf(frames, 'shot')).toHaveLength(0);
    }
  });

  it.each(['heavyPunch', 'down+heavyPunch', 'right+heavyPunch'])('never fires it on %s, with nobody near', keys => {
    const player = meeting('gun', 3);
    const frames = player.play(`${keys} 0.05, wait 1`);
    expect(eventsOf(frames, 'shot')).toHaveLength(0);
    expect(eventsOf(frames, 'swing')).toHaveLength(1);
    stands(player);
  });

  it('would rather hit the one in his face than shoot both ways', () => {
    const player = meeting('gun', 0.8, -2);
    player.play('heavyPunch 0.05');
    expect(PISTOL_WHIPS).toContain(move(player));
  });

  it('keeps his free hand on his chest while he runs and shoots', () => {
    const player = meeting('gun');
    player.play('run 0.05, right 0.8, right+lightPunch 0.1');
    for (const { joints, attackPhase } of player.play('right 0.12')) {
      if (attackPhase !== 'strike') continue;
      expect(Math.hypot(joints.farForearm.end.x - joints.torso.start.x, joints.farForearm.end.y - joints.torso.start.y)).toBeLessThan(0.45);
    }
  });

  it('blows somebody off his feet with the shotgun', () => {
    const player = meeting('shotgun', 1.8), frames = player.play('lightPunch 0.05, wait 0.4');
    const [shot] = eventsOf(frames, 'shot');
    expect(shot!.others).toHaveLength(7);
    expect(player.sim.crew.every(({ figure }) => figure.dead || figure.action === 'down')).toBe(true);
    stands(player);
  });

  it.each(['shotgun', 'rifle'] as const)('holds the %s in both hands, also on the run', kind => {
    const player = meeting(kind);
    player.play('run 0.05, right 0.8');
    let apart = 0;
    for (let i = 0; i < 60; i++) {
      const [frame] = player.hold('right', 1 / 120), fore = player.sim.stickman.holding!.fore()!, hand = frame!.joints.farForearm.end;
      apart += Math.hypot(hand.x - fore.x, hand.y - fore.y) / 60;
    }
    expect(apart).toBeLessThan(0.15);
  });

  it.each(['shotgun', 'rifle'] as const)('uses the other end of the %s up close', kind => {
    const player = meeting(kind, 0.85), frames = player.play('heavyPunch 0.05, wait 0.5');
    expect(eventsOf(frames, 'hit')).toMatchObject([{ thrown: true }]);
    expect(eventsOf(frames, 'shot')).toHaveLength(0);
  });
});

describe('on his haunches', () => {
  it.each(['lightKick', 'heavyKick'] as const)('stays down when he punches after a run and a %s', kick => {
    const player = meeting(null);
    player.play('run 0.05, right 0.8, wait 0.1');
    const frames = player.play(`down 0.6, down+${kick} 0.1, down 0.1, down+heavyPunch 0.1, down 0.6`).slice(80);
    expect(highest(frames, ({ lowestFoot }) => lowestFoot)).toBeLessThan(0.14);
    stands(player);
  });

  it('turns round without jumping to the other side', () => {
    const player = meeting(null);
    player.play('down 0.5');
    const frames = player.play('down+left 0.3, down+right 0.3, down 0.3');
    expect(frames.some(({ facing }) => facing === -1)).toBe(true);
    expect(highest(frames.slice(1), frame => Math.abs(frame.centre.x - frames[frames.indexOf(frame) - 1]!.centre.x))).toBeLessThan(0.1);
  });
});

describe('showing off', () => {
  it.each([null, 'sword', 'gun'] as const)('takes a moment with %s in his hand, and stays on his feet', holding => {
    const player = meeting(holding);
    for (let i = 0; i < 6; i++) {
      player.play('taunt 0.05');
      expect(player.sim.stickman.taunting).toBe(true);
      player.wait(2.6);
      expect(player.sim.stickman.taunting).toBe(false);
      expectStanding(player.now);
    }
    expectIntact(player.frames);
  });

  it('forgets about it when there is something to do', () => {
    const player = meeting(null);
    player.play('taunt 0.05, wait 0.2, lightPunch 0.05');
    expect(player.sim.stickman.taunting).toBe(false);
    expect(player.sim.stickman.attack).not.toBeNull();
  });
});

it('keeps the empty hand at his chest while he shoots to both sides with a pistol', () => {
  const player = meeting('gun', 2.5);
  player.sim.sendIn({ x: player.now.centre.x - 2.5, fights: false });
  player.wait(0.3);
  const frames = player.play('heavyPunch 0.05, wait 1');
  expect(eventsOf(frames, 'shot').length).toBeGreaterThan(2);
  expect(highest(frames.slice(20), ({ joints }) => Math.abs(joints.farForearm.end.x - joints.torso.start.x))).toBeLessThan(0.38);
  expectIntact(frames);
});
