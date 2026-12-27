import { describe, expect, it } from 'vitest';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { HEAD_RADIUS } from '../../src/sim/skeleton.ts';
import { eventsOf, expectStanding } from './helpers.ts';

const willing = (player: Playtester): void => { player.sim.stickman['roll'] = () => 0; };

function gunfight(weapon: ItemKind, { others = [] as number[], rounds = 9 } = {}): Playtester {
  const player = new Playtester({ props: false, seed: 3 }), { sim } = player;
  player.wait(0.2);
  sim.stickman.take(sim['lay'](weapon, 0));
  sim.stickman.holding!.rounds = rounds;
  sim.sendIn({ x: 2.2, fights: false, health: 5 });
  for (const x of others) sim.sendIn({ x, fights: false });
  player.wait(0.4);
  willing(player);
  return player;
}
const blown = (frames: Frame[]): Frame[] => frames.filter(({ events }) => events.some(event => event.kind === 'smoke' && event.blown));

describe('the smoke off his gun', () => {
  it.each(['gun', 'shotgun', 'rifle', 'sniper', 'assault'] as const)('is blown away once the last of them is down: %s', weapon => {
    const player = gunfight(weapon), foe = player.sim.enemy!, frames = player.play('lightPunch 0.03, wait 2.6');
    expect(foe.dead).toBe(true);
    const [puff, ...more] = blown(frames);
    expect(more).toEqual([]);
    const [event] = eventsOf([puff!], 'smoke'), before = eventsOf(frames, 'smoke').filter(smoke => !smoke.blown);
    expect(before.length).toBeGreaterThan(3);
    expect(event!.drift.x).toBeGreaterThan(1);
    expect(event!.y).toBeGreaterThan(1.35);
    expectStanding(player.now);
    expect(player.sim.stickman.taunting).toBe(false);
  });

  it.each(['gun', 'shotgun', 'rifle', 'sniper', 'assault'] as const)('never has him look down the barrel: %s', weapon => {
    const player = gunfight(weapon), { sim } = player, { ragdoll } = sim.stickman;
    player.play('lightPunch 0.03');
    let steps = 0;
    for (let i = 0; i < 320; i++) {
      player.wait(1 / 120);
      if (!sim.stickman.taunting) continue;
      steps++;
      const gun = sim.stickman.holding!, muzzle = gun.muzzle(), along = gun.direction(), head = ragdoll.end('head', 'end');
      expect(muzzle.x).toBeGreaterThan(head.x + HEAD_RADIUS);
      // and leans away from him, if anything
      expect(along.x).toBeGreaterThan(0);
    }
    expect(steps).toBeGreaterThan(100);
  });

  it('comes from in front of his mouth', () => {
    const player = gunfight('gun');
    player.play('lightPunch 0.03');
    for (let i = 0; i < 300 && blown([player.now]).length === 0; i++) player.wait(1 / 120);
    const muzzle = player.sim.stickman.holding!.muzzle(), head = player.sim.stickman.ragdoll.bodies.head.getPosition();
    expect(Math.hypot(muzzle.x - head.x, muzzle.y - head.y)).toBeLessThan(0.62);
    expect(muzzle.x).toBeGreaterThan(head.x);
  });

  it('is left alone with somebody else around, or with nothing left in the gun', () => {
    expect(eventsOf(gunfight('gun', { others: [-3] }).play('lightPunch 0.03, wait 2.6'), 'smoke')).toEqual([]);
    expect(eventsOf(gunfight('gun', { rounds: 1 }).play('lightPunch 0.03, wait 2.6'), 'smoke')).toEqual([]);
  });

  it('is forgotten as soon as he has something else to do', () => {
    const player = gunfight('gun');
    player.play('lightPunch 0.03');
    for (let i = 0; i < 300 && !player.sim.stickman.taunting; i++) player.wait(1 / 120);
    expect(player.sim.stickman.taunting).toBe(true);
    expect(blown(player.play('right 0.6, wait 1'))).toEqual([]);
  });

  it('is only blown away now and then', () => {
    const times = Array.from({ length: 30 }, (_, seed) => {
      const player = new Playtester({ props: false, seed: seed + 1 }), { sim } = player;
      sim.stickman.take(sim['lay']('gun', 0));
      sim.sendIn({ x: 2.2, fights: false, health: 5 });
      player.wait(0.4);
      return blown(player.play('lightPunch 0.03, wait 2.6')).length;
    }).reduce((sum, count) => sum + count, 0);
    expect(times).toBeGreaterThan(4);
    expect(times).toBeLessThan(22);
  });

  it('never comes twice in a row, and never stays away for long', () => {
    const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim, blows: boolean[] = [];
    const rolls = [0, 0, 0, 0.99, 0.99, 0.99, 0.99, 0.99];
    player.wait(0.2);
    stickman.take(sim['lay']('gun', 0));
    for (const roll of rolls) {
      const foe = sim.sendIn({ x: stickman.ragdoll.centre().x + 2.2 * stickman.ragdoll.facing, fights: false, health: 5 });
      stickman.holding!.rounds = 9;
      player.wait(0.4);
      stickman['roll'] = () => roll;
      blows.push(blown(player.play('lightPunch 0.03, wait 3')).length > 0);
      expect(foe.dead).toBe(true);
    }
    expect(blows).toEqual([true, false, true, false, false, false, false, true]);
  });

  it('is something an enemy who has shot him does too', () => {
    const player = new Playtester({ props: false }), { sim } = player;
    player.wait(0.2);
    sim.stickman.health = 1;
    const foe = sim.sendIn({ x: 3, armed: 'gun' }), other = sim.sendIn({ x: 5, fights: false });
    foe['roll'] = () => 0;
    const frames: Frame[] = [];
    for (let i = 0; i < 1500 && blown(frames).length === 0; i++) frames.push(...player.wait(1 / 120));
    expect(blown(frames)).toHaveLength(1);
    expect(sim.stickman.dead).toBe(true);
    expect(other.dead).toBe(false);
  });
});
