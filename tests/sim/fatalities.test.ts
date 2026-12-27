import { describe, expect, it } from 'vitest';
import { BAT_KILLS, COUPS_DE_GRACE, EXTINGUISHER_KILLS, FIST_KILLS, PISTOL_KILLS, SWORD_CLEAVES, SWORD_KILLS, type Duel } from '../../src/sim/duels.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';
import { expectIntact, expectStanding, lostTo } from './helpers.ts';

const STEP = 1 / 120;
const cases: [ItemKind | null, Duel[]][] = [['sword', [...SWORD_KILLS, ...SWORD_CLEAVES]], [null, FIST_KILLS], ['extinguisher', EXTINGUISHER_KILLS], ['bat', BAT_KILLS], ['gun', PISTOL_KILLS]];

describe('what he does to them, they do to him', () => {
  it.each(cases.flatMap(([weapon, duels]) => duels.map(duel => [duel.name, weapon, duel] as const)))('%s', (_, weapon, duel) => {
    for (const side of [1, -1]) {
      const player = new Playtester({ props: false }), { sim } = player, watch = new JankWatch(), hero = sim.stickman;
      player.wait(0.2);
      const foe = sim.sendIn({ x: side * 0.95, ...(weapon && { armed: weapon }) });
      player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.2`);
      hero.health = 1;
      let done: Duel | undefined;
      foe.duelWith = () => done = duel;
      for (let i = 0; i < 4 / STEP && !(done && hero.dead && !hero.doomed && !foe.attack); i++) {
        player.wait(STEP);
        watch.look(sim);
        if (!done) hero.health = 1;
      }
      expect(done).toBe(duel);
      expect(hero.dead).toBe(true);
      expect(say(watch.found)).toEqual([]);
      expect([...hero.ragdoll.lost].sort()).toEqual(lostTo(duel).sort());
      // nobody left to bother him while he gets up, or drops in anew
      foe.health = 0;
      player.play('wait 2, taunt 0.05, wait 6');
      expect(sim.stickman === hero).toBe(lostTo(duel).length === 0);
      expect(player.now.health).toBe(100);
      expect(sim.stickman.ragdoll.lost).toEqual([]);
      expectStanding(player.now);
    }
  });

  it('ends that way when he lies there with little left, and a sword comes along', () => {
    const ways = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) for (const side of [1, -1]) {
      const player = new Playtester({ props: false, seed }), { sim } = player, hero = sim.stickman;
      player.wait(0.2);
      const foe = sim.sendIn({ x: side * 1.3, armed: 'sword' });
      hero.hurt({ damage: 60, launch: [0.2, 0.5], spin: 2, knockdown: true }, -side, sim);
      for (let i = 0; i < 4 / STEP && !hero.dead; i++) {
        player.wait(STEP);
        if (foe.attack?.duel) ways.add(foe.attack.duel.plan.name);
      }
      expect(hero.dead).toBe(true);
      player.wait(2);
      expectIntact(player.frames);
    }
    expect([...ways].sort()).toEqual(COUPS_DE_GRACE.map(({ name }) => name).sort());
  });

  it('only stomps on somebody with plenty left', () => {
    const player = new Playtester({ props: false }), { sim } = player, hero = sim.stickman;
    player.wait(0.2);
    sim.sendIn({ x: 1.3, armed: 'sword' });
    hero.hurt({ damage: 10, launch: [0.2, 0.5], spin: 2, knockdown: true }, -1, sim);
    player.wait(2);
    expect(hero.health).toBe(72);
  });

  it('drops in whole after losing his head, and his old self stays where it fell', () => {
    const player = new Playtester({ props: false }), { sim } = player, hero = sim.stickman;
    player.wait(0.2);
    hero.hurt({ damage: 100, launch: [1, 1], spin: 1, knockdown: true }, 1, sim);
    hero.sever('head', 1, sim);
    player.play('wait 2, taunt 0.05, wait 4');
    expect(sim.stickman).not.toBe(hero);
    expect(sim.fallen).toEqual([hero]);
    expect(player.now.health).toBe(100);
    expectStanding(player.now);
  });
});
