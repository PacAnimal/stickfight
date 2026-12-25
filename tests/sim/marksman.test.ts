import { describe, expect, it } from 'vitest';
import { DRILLS, type Spot } from '../../src/sim/attacks.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, highest, lowest } from './helpers.ts';

interface Range { player: Playtester; foe: Stickman }

function range(x: number, seed = 1, fights = false, runs = false): Range {
  const player = new Playtester({ hideout: true, seed });
  const gun = player.sim.items.find(({ kind }) => kind === 'gun')!;
  player.sim.stickman.take(gun);
  const foe = player.sim.sendIn({ x, fights, runs });
  player.wait(0.3);
  return { player, foe };
}

const spots = (player: Playtester): Spot[] => eventsOf(player.frames, 'impact').flatMap(({ spot }) => spot ?? []);
const plan = ({ player }: Range, wanted: Spot[]): void => {
  const { stickman } = player.sim;
  Object.defineProperty(stickman, 'planShots', { value: () => wanted });
};
const shootThree = (player: Playtester): void => { for (let i = 0; i < 3; i++) player.play('lightPunch, wait 0.7'); };

describe('three shots at the same man', () => {
  const runs = Array.from({ length: 40 }, (_, i) => {
    const { player, foe } = range(2, i + 1);
    shootThree(player);
    return { spots: spots(player).join(), foe, player };
  });
  const share = (wanted: string): number => runs.filter(run => run.spots === wanted).length / runs.length;

  it('are often two to the chest and one to the head, but not always', () => {
    expect(share('chest,chest,head')).toBeGreaterThan(0.4);
    expect(share('chest,chest,head')).toBeLessThan(0.85);
  });

  it('are now and then one to the chest and two to the groin', () => {
    expect(share('chest,groin,groin')).toBeGreaterThan(0.05);
  });

  it('go where he meant them to, and kill', () => {
    const drills = DRILLS.close.map(drill => drill.spots.join());
    for (const run of runs) {
      expect(drills).toContain(run.spots);
      expect(run.foe.dead).toBe(true);
      expectIntact(run.player.frames);
    }
  });
});

it.each([1.2, 2, 4, 5.5])('a shot in the head kills whatever he has left, from %d m', x => {
  const { player, foe } = range(x);
  plan({ player, foe }, ['head']);
  foe.health = 1e6;
  player.play('lightPunch, wait 1');
  expect(spots(player)).toEqual(['head']);
  expect(foe.dead).toBe(true);
  expect(foe.action).toBe('down');
});

it('starts over with the next man', () => {
  const { player, foe } = range(2);
  plan({ player, foe }, ['chest', 'chest', 'head']);
  player.play('lightPunch, wait 0.7, lightPunch, wait 0.7');
  foe.health = 0;
  foe.hurt({ damage: 1, launch: [0, 0], spin: 0, knockdown: true }, 1, player.sim);
  player.wait(1);
  player.sim.sendIn({ x: 4, fights: false });
  player.play('wait 0.3, lightPunch, wait 0.5');
  expect(spots(player)).toEqual(['chest', 'chest', 'chest']);
});

it('leaves him bent double after one in the groin', () => {
  const { player, foe } = range(2);
  plan({ player, foe }, ['groin']);
  player.play('lightPunch, wait 0.5');
  expect(foe.action).toBe('hurt');
  expect(foe.ragdoll.pose().torso).toBeLessThan(-30);
});

describe('a leg shot from far away', () => {
  it('is something he does, but only from far away', () => {
    const first = (x: number): Spot[] => Array.from({ length: 20 }, (_, i) => {
      const { player } = range(x, i + 1);
      player.play('lightPunch, wait 0.3');
      return spots(player)[0]!;
    });
    expect(first(2)).not.toContain('leg');
    const far = first(5);
    expect(far).toContain('leg');
    expect(far).toContain('chest');
  });

  const lamed = (drags: boolean): { pace: number; player: Playtester; foe: Stickman } => {
    const { player, foe } = range(5.5, 1, true);
    foe.lame = { side: 'near', drags };
    foe.ragdoll.numb = 'near';
    const from = foe.ragdoll.centre().x;
    player.wait(2);
    return { pace: (from - foe.ragdoll.centre().x) / 2, player, foe };
  };

  it.each([['limping', false], ['dragging it', true]] as const)('leaves him %s, slower but on his feet', (_, drags) => {
    const { pace, player, foe } = lamed(drags);
    expect(pace).toBeGreaterThan(0.3);
    expect(pace).toBeLessThan(1.1);
    expect(foe.action).toBe('walk');
    expect(highest(player.frames, f => f.enemy!.headTop)).toBeLessThan(1.75);
    expect(lowest(player.frames, f => f.enemy!.headTop)).toBeGreaterThan(1.2);
    expectIntact(player.frames);
  });

  it('brings down a runner, who gets up and limps on', () => {
    const { player, foe } = range(7, 1, true, true);
    plan({ player, foe }, ['leg']);
    player.wait(0.5);
    player.play('lightPunch, wait 0.4');
    expect(foe.action).toBe('down');
    player.wait(5);
    expect(foe.lame).not.toBeNull();
    expect(['walk', 'idle']).toContain(foe.action);
  });
});
