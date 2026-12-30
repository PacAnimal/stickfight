import { describe, expect, it } from 'vitest';
import type { AttackKind } from '../../src/sim/attacks.ts';
import { CROWDED_MOVES, type CrowdedMove } from '../../src/sim/crowded.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester, type Key } from '../../src/sim/playtester.ts';
import { BONE_NAMES, SKELETON } from '../../src/sim/skeleton.ts';
import type { Stickman } from '../../src/sim/stickman.ts';

function between(ahead: number, behind: number, arms?: ItemKind | null, fights = false, seed = 7919): { player: Playtester; pair: Stickman[] } {
  const player = new Playtester({ props: false, seed, enemy: { x: ahead, fights } }), { sim } = player;
  sim.sendIn({ x: -behind, fights });
  if (arms) sim.stickman.take(sim['lay'](arms, 0, 0.5));
  return { player, pair: sim.crew.map(({ figure }) => figure) };
}

const armsFor = ({ arms }: CrowdedMove): (ItemKind | null)[] => Array.isArray(arms) ? arms : [null];
const each = CROWDED_MOVES.flatMap(move => armsFor(move).map(arms => [move.name, arms ?? 'nothing', move, arms] as const));

describe('somebody close on either side', () => {
  it('has at least twenty moves', () => {
    expect(new Set(CROWDED_MOVES.map(({ name }) => name)).size).toBe(CROWDED_MOVES.length);
    expect(CROWDED_MOVES.length).toBeGreaterThanOrEqual(20);
  });

  it.each(CROWDED_MOVES.map(move => [move.name, move] as const))('%s bends nothing too far, and is for both of them', (_name, { move, apart: [least, most] }) => {
    for (const drawing of Object.values(move.drawings).flat()) for (const bone of BONE_NAMES) {
      const { parent, limits: [low, high] } = SKELETON[bone], angle = parent ? drawing[bone] - drawing[parent] : low;
      expect(angle, bone).toBeGreaterThanOrEqual(low);
      expect(angle, bone).toBeLessThanOrEqual(high);
    }
    expect(new Set(move.touches!.map(({ side }) => side))).toEqual(new Set(['front', 'back']));
    expect(least).toBeLessThan(most);
  });

  it.each(each)('%s with %s hits both of them, and only once he gets there', (_name, _arms, crowded, arms) => {
    for (const [ahead, behind] of [[0.45, 0.5], [0.6, 0.5], [0.5, 0.65]] as const) for (const fights of [false, true]) {
      const { player, pair } = between(ahead, behind, arms, fights), { stickman } = player.sim, gaps: number[] = [], reached = stickman.reached.bind(stickman);
      stickman['varied'] = () => crowded;
      stickman.reached = () => {
        const landed = reached();
        if (landed?.strike.touch) gaps.push(Math.min(...[landed.figure.bodyAt(landed.at.y), landed.figure.ragdoll.bodies.head.getPosition()].map(({ x }) => Math.abs(x - landed.at.x))));
        return landed;
      };
      const down: Key[] = crowded.low ? ['down'] : [];
      player.hold(down, 0.4);
      player.hold([...down, crowded.key], 0.02);
      player.hold(down, crowded.move.seconds.windUp + crowded.move.seconds.strike + 0.1);
      for (const figure of pair) expect(figure.health, `${ahead} ${behind} ${fights}`).toBeLessThan(100);
      expect(Math.max(0, ...gaps)).toBeLessThan(0.45);
      expect(stickman.action).not.toBe('down');
    }
  });

  const KEYS: [AttackKind, ItemKind | null][] = [
    ...(['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick'] as const).map(key => [key, null] as [AttackKind, null]),
    ['lightPunch', 'sword'], ['heavyPunch', 'sword'], ['heavyKick', 'sword'], ['lightKick', 'sword'], ['lightPunch', 'bat'], ['heavyPunch', 'bat'], ['lightPunch', 'extinguisher'],
    ['lightPunch', 'gun'], ['heavyPunch', 'gun'], ['heavyKick', 'gun'], ['heavyPunch', 'shotgun'], ['heavyPunch', 'rifle'],
  ];

  it.each(KEYS)('%s with %s gets him out of it, whatever they do', (key, arms) => {
    for (let i = 0; i < 6; i++) {
      const { player, pair } = between(0.4 + 0.1 * (i % 3), 0.4 + 0.1 * (i % 4), arms, true, 100 + i * 37), { stickman } = player.sim;
      player.wait(0.55);
      for (let k = 0; k < 8; k++) for (const keys of [[key], []] as Key[][]) player.hold(keys, 0.125);
      for (const figure of pair) expect(figure.health, `fight ${i}`).toBeLessThan(100);
      expect(player.frames.some(({ action }) => action === 'down')).toBe(false);
      expect(stickman.health).toBeGreaterThan(50);
    }
  });

  it('does not do the same thing over and over', () => {
    const { player } = between(0.5, 0.5), { stickman } = player.sim, done = new Set<string>(), varied = stickman['varied'].bind(stickman);
    stickman['varied'] = moves => {
      const move = varied(moves);
      done.add(move.name);
      return move;
    };
    for (let i = 0; i < 4; i++) stickman['varied'](CROWDED_MOVES.filter(({ key, arms }) => key === 'heavyPunch' && !arms));
    expect(done.size).toBe(4);
  });

  it('claps their heads together', () => {
    const { player, pair } = between(0.5, 0.55), { stickman } = player.sim;
    stickman['varied'] = () => CROWDED_MOVES.find(({ name }) => name === 'Heads together')!;
    player.wait(0.3);
    player.tap('heavyPunch');
    const apart: number[] = [];
    for (let i = 0; i < 110; i++) {
      player.wait(1 / 120);
      const [a, b] = pair.map(({ ragdoll }) => ragdoll.bodies.head.getPosition());
      apart.push(Math.hypot(a!.x - b!.x, a!.y - b!.y));
    }
    // out, and then in until they touch
    expect(Math.max(...apart.slice(0, 60))).toBeGreaterThan(1.05);
    expect(Math.min(...apart)).toBeLessThan(0.36);
    expect(player.frames.flatMap(({ events }) => events).some(event => event.kind === 'hit' && event.clonks)).toBe(true);
  });

  it('leaves him alone with one of them, or when one of them is down', () => {
    const { player, pair } = between(0.5, 0.5), { stickman } = player.sim;
    player.wait(0.2);
    expect(stickman['crowded']('heavyPunch').length).toBeGreaterThan(0);
    pair[1]!['fall']();
    player.wait(0.1);
    expect(stickman['crowded']('heavyPunch')).toEqual([]);
  });

  it('does not come in the middle of landing, while he is still crouched from it', () => {
    const { player } = between(0.5, 0.5), { stickman } = player.sim;
    player.wait(0.2);
    stickman['enter']('land', 0);
    expect(stickman['crowded']('heavyKick')).toEqual([]);
  });

  it('is never for the enemies', () => {
    const { player, pair } = between(0.5, 0.5);
    player.wait(0.2);
    expect(pair.every(figure => figure['crowded']('heavyPunch').length === 0)).toBe(true);
  });
});

it('looks again at who is beside him when one of these goes straight into the next', () => {
  const { player, pair } = between(0.8, 0.8, 'gun'), { stickman } = player.sim;
  player.play('heavyPunch 0.02');
  expect(stickman.attack?.strikes[0]!.move.touches).toBeDefined();
  for (const figure of pair) figure.health = 0;
  while (stickman.attack!.phase !== 'recover') player.play(`wait ${1 / 120}`);
  // pressed at once, so there is no step without one
  player.play(`heavyPunch ${1 / 120}`);
  expect(stickman.attack?.phase).toBe('windUp');
  expect(stickman.attack?.strikes[0]!.move.touches).toBeUndefined();
});

it('is not done again at the two he has just killed', () => {
  const { player, pair } = between(0.8, 0.8, 'gun'), { stickman } = player.sim;
  player.play('heavyPunch 0.02');
  const first = stickman.attack;
  for (const figure of pair) figure.health = 0;
  // pressed again and again, as somebody does who is surrounded
  for (let i = 0; i < 240 && stickman.attack === first; i++) player.play(i % 15 === 0 ? `lightPunch ${1 / 120}` : `wait ${1 / 120}`);
  expect(stickman.attack?.strikes[0]!.move.touches).toBeUndefined();
});
