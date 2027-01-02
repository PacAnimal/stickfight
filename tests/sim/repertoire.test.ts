import { describe, expect, it } from 'vitest';
import { AIR_PUNCHES, ATTACKS, BAT_MOVES, CLUB_DROPS, CLUB_SLIDES, EXTINGUISHER_MOVES, FLYING_KICKS, KNEES, LOW_KICKS, PISTOL_WHIPS, SHOTGUN_MOVES, SWORD_DROPS, SWORD_MOVES, type AttackKind, type Move } from '../../src/sim/attacks.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

const STEP = 1 / 120;
const KINDS = ['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick'] as const;
interface Way { gap: number; before: string; during: string }
const WAYS: Record<string, Way> = {
  standing: { gap: 0.85, before: '', during: '' },
  'up close': { gap: 0.3, before: '', during: '' },
  crouching: { gap: 0.85, before: 'down 0.4', during: 'down' },
  'jumping up': { gap: 1.1, before: 'up 0.15', during: '' },
  'in a running jump': { gap: 2.6, before: 'run 0.02, right 0.25, right+up 0.12', during: 'right' },
  sliding: { gap: 2.6, before: 'run 0.02, right 0.3, right+down 0.12', during: 'right+down' },
};
const lists: [string, ItemKind | null, AttackKind, readonly Move[]][] = [
  ...KINDS.map(kind => ['standing', null, kind, ATTACKS[kind].moves] as [string, null, AttackKind, Move[]]),
  ...KINDS.map(kind => ['standing', 'bat', kind, BAT_MOVES[kind] ?? []] as [string, ItemKind, AttackKind, Move[]]),
  ...KINDS.map(kind => ['standing', 'extinguisher', kind, EXTINGUISHER_MOVES[kind] ?? []] as [string, ItemKind, AttackKind, Move[]]),
  ...KINDS.map(kind => ['standing', 'sword', kind, SWORD_MOVES[kind] ?? []] as [string, ItemKind, AttackKind, Move[]]),
  ['up close', null, 'lightKick', KNEES.lightKick], ['up close', null, 'heavyKick', KNEES.heavyKick],
  ['standing', 'gun', 'heavyPunch', PISTOL_WHIPS], ['standing', 'shotgun', 'heavyPunch', SHOTGUN_MOVES.heavyPunch ?? []],
  ['crouching', null, 'heavyKick', LOW_KICKS.heavyKick], ['crouching', null, 'lightKick', LOW_KICKS.lightKick], ['in a running jump', null, 'heavyKick', FLYING_KICKS],
  ['jumping up', null, 'heavyPunch', AIR_PUNCHES.heavyPunch], ['jumping up', 'sword', 'heavyPunch', SWORD_DROPS],
  ['jumping up', 'bat', 'heavyPunch', CLUB_DROPS], ['sliding', 'bat', 'heavyPunch', CLUB_SLIDES],
];

function meeting(how: string, weapon: ItemKind | null, key: AttackKind, move: Move): { player: Playtester; used: () => boolean; watch: JankWatch } {
  const { gap, before, during } = WAYS[how]!, player = new Playtester({ props: false, seed: 11 }), { sim } = player, { stickman } = sim, watch = new JankWatch();
  player.wait(0.2);
  if (weapon) stickman.take(sim['lay'](weapon, 0));
  const foe = sim.sendIn({ x: gap, fights: false });
  foe.health = 1000;
  player.play('right 0.02, wait 0.35');
  const pick = stickman['pick'].bind(stickman);
  let used = false;
  stickman['pick'] = <T>(choices: readonly T[], suits?: (choice: T) => boolean): T => {
    if (!(choices as readonly unknown[]).includes(move)) return pick(choices, suits);
    used = true;
    return move as T;
  };
  stickman['link'] = () => null;
  if (before) player.play(before);
  player.play(`${during ? `${during}+` : ''}${key} 0.02`);
  for (let i = 0; i < 1 / STEP; i++) {
    if (during) player.play(`${during} ${STEP}`);
    else player.wait(STEP);
    watch.look(sim);
  }
  return { player, used: () => used, watch };
}

describe.each(lists.filter(([,,, moves]) => moves.length > 0))('%s with %s, %s', (how, weapon, key, moves) => {
  it.each([...moves.keys()])('lands, number %i', way => {
    const { player, used, watch } = meeting(how, weapon, key, moves[way]!);
    expect(used()).toBe(true);
    expect(eventsOf(player.frames, 'hit').length).toBeGreaterThan(0);
    expect(say(watch.found)).toEqual([]);
    player.wait(3);
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

it.each([...FLYING_KICKS.keys()])('never stays standing on whoever he has kicked, flying kick %i', way => {
  const { player } = meeting('in a running jump', null, 'heavyKick', FLYING_KICKS[way]!);
  let steps = 0;
  for (const { action, centre, enemy, joints } of player.frames) {
    const low = Math.min(joints.nearFoot.end.y, joints.farFoot.end.y);
    if (action === 'air' && low > 0.5 && enemy && Math.abs(enemy.centre.x - centre.x) < 0.3) steps++;
  }
  expect(steps * STEP).toBeLessThan(0.5);
});
