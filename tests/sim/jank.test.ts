import { describe, expect, it } from 'vitest';
import { FIST_KILLS, LONG_GUN_KILLS, PISTOL_KILLS, SKEWERS, SWORD_CLEAVES, SWORD_KILLS, type Duel } from '../../src/sim/duels.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { Showdown } from '../../src/sim/showdown.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';

const STEP = 1 / 120;

describe('nothing looks broken', () => {
  it.each([1, 3, 5, 7])('in demo fight %i', seed => {
    const show = new Showdown(seed), watch = new JankWatch();
    for (let i = 0; i < 120 / STEP && !show.done; i++) {
      show.step();
      watch.look(show.sim);
    }
    expect(show.done).toBe(true);
    expect(say(watch.found)).toEqual([]);
  }, 120_000);

  const kills: [ItemKind | null, 'lightPunch' | 'heavyPunch', Duel[]][] = [['sword', 'lightPunch', [...SKEWERS, ...SWORD_KILLS]], ['sword', 'heavyPunch', SWORD_CLEAVES], [null, 'lightPunch', FIST_KILLS], ['gun', 'heavyPunch', PISTOL_KILLS], ['rifle', 'heavyPunch', LONG_GUN_KILLS]];
  it.each(kills.flatMap(([weapon, key, duels]) => duels.map(duel => [duel.name, weapon, key, duel] as const)))('in %s', (_, weapon, key, duel) => {
    for (const side of [1, -1]) {
      const player = new Playtester({ props: false, seed: 2 }), { sim } = player, watch = new JankWatch();
      player.wait(0.2);
      if (weapon) sim.stickman.take(sim['lay'](weapon, 0));
      sim.sendIn({ x: side * 0.95, fights: false, health: 5 });
      player.play(`${side > 0 ? 'right' : 'left'} 0.02, wait 0.35`);
      sim.stickman.duelWith = () => duel;
      player.hold(key, 0.02);
      for (let i = 0; i < 2.5 / STEP; i++) {
        player.wait(STEP);
        watch.look(sim);
      }
      expect(say(watch.found)).toEqual([]);
    }
  });
});

describe('the watch itself notices', () => {
  const fight = (weapon: ItemKind | null): { player: Playtester; watch: JankWatch } => {
    const player = new Playtester({ props: false });
    if (weapon) player.sim.stickman.take(player.sim['lay'](weapon, 0));
    player.wait(0.3);
    return { player, watch: new JankWatch() };
  };

  it('a neck that goes round', () => {
    const { player: { sim }, watch } = fight(null);
    sim.stickman.target = { ...sim.stickman.target, head: 187 };
    watch.look(sim);
    expect(say(watch.found)[0]).toContain('is after a neck bent');
  });

  it('a limb that jumps', () => {
    const { player, watch } = fight(null), { bodies } = player.sim.stickman.ragdoll;
    watch.look(player.sim);
    bodies.nearFoot.setPosition(bodies.nearFoot.getPosition().clone().add({ x: 0.5, y: 0 }));
    watch.look(player.sim);
    expect(say(watch.found).join()).toContain('nearFoot that jumps');
  });

  it('a sword in the floor', () => {
    const { player, watch } = fight('sword'), { body } = player.sim.stickman.holding!;
    for (let i = 0; i < 12; i++) {
      player.wait(STEP);
      body.setPosition({ x: body.getPosition().x, y: -0.5 });
      watch.look(player.sim);
    }
    expect(say(watch.found).join()).toContain('into the floor');
  });
});
