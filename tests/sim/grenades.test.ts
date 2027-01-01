import { describe, expect, it } from 'vitest';
import { belongings } from '../../src/render/shapes.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { SKELETON, type BoneName } from '../../src/sim/skeleton.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding } from './helpers.ts';

function carrying(grenades: number, weapon?: ItemKind): { player: Playtester; him: Stickman } {
  const player = new Playtester({ props: false }), him = player.sim.stickman;
  if (weapon) him.take(player.sim['lay'](weapon, 0));
  him.grenades = grenades;
  player.wait(0.4);
  return { player, him };
}
const post = (player: Playtester, away: number, fights = false): Stickman => {
  const foe = player.sim.sendIn({ x: player.now.centre.x + away, fights });
  player.wait(0.3);
  return foe;
};
const withCabinet = (grenades: number, has = 0, weapon?: ItemKind) => {
  const all = carrying(has, weapon);
  all.player.sim.build({ fittings: [{ kind: 'grenadeCabinet', x: 0.3, y: 0, grenades }] });
  return { ...all, cabinet: all.player.sim.decor.find(({ kind }) => kind === 'grenadeCabinet')! };
};

describe('grenades in a cabinet', () => {
  it('go onto his belt, whatever he has in his hands', () => {
    const { player, him, cabinet } = withCabinet(2, 0, 'rifle'), bare = belongings(him).length;
    player.play('interact 0.05, wait 1.5');
    expect(him.grenades).toBe(2);
    expect(him.holding?.kind).toBe('rifle');
    expect(cabinet).toMatchObject({ grenades: 0, broken: true });
    expect(belongings(him).length).toBeGreaterThan(bare);
    expectStanding(player.now);
  });

  it('stay there when he has two', () => {
    const { player, him, cabinet } = withCabinet(3, 1);
    player.play('interact 0.05, wait 1.5, interact 0.05, wait 1');
    expect(him.grenades).toBe(2);
    expect(cabinet.grenades).toBe(2);
  });
});

describe('a grenade', () => {
  it.each([undefined, 'gun', 'rifle', 'shotgun', 'sword', 'bat', 'extinguisher'] as const)('is in his good hand and %s in the other, until it is gone', weapon => {
    const { player, him } = carrying(1, weapon);
    player.hold('grenade', 1);
    const [grenade] = player.sim.grenades, hand = him.ragdoll.end('nearForearm', 'end');
    expect(Math.hypot(grenade!.body.getPosition().x - hand.x, grenade!.body.getPosition().y - hand.y)).toBeLessThan(0.05);
    if (weapon) expect(him.holding).toMatchObject({ kind: weapon, arm: 'farForearm' });
    player.wait(0.8);
    expect(grenade!.by).toBe(null);
    if (weapon) expect(him.holding).toMatchObject({ kind: weapon, arm: 'nearForearm' });
    player.wait(2.5);
    expect(him.health).toBe(100);
    expectStanding(player.now);
    expectIntact(player.frames);
  });

  it.each([0.05, 1, 2, 2.6])('goes off three seconds after the pin is out, held for %f of them', held => {
    const { player } = carrying(1), from = player.now.time;
    player.hold('grenade', held);
    player.wait(3.4 - held);
    const boom = player.frames.find(({ events }) => events.some(({ kind }) => kind === 'explosion'))!;
    expect(boom.time - from).toBeCloseTo(3, 1);
    expect(eventsOf(player.frames, 'grenade').filter(({ does }) => does === 'pin')).toHaveLength(1);
    expect(player.sim.grenades).toEqual([]);
  });

  it('kills whoever keeps hold of it', () => {
    const { player, him } = carrying(1);
    player.hold('grenade', 3.1);
    expect(him.dead).toBe(true);
  });

  it.each([3, 6, 9])('gets to somebody %i metres away, and is the end of him when it is timed right', away => {
    const { player, him } = carrying(1), foe = post(player, away);
    player.play('grenade 2.3, wait 1');
    expect(foe.dead).toBe(true);
    if (away > 4) expect(him.health).toBe(100);
  });

  it('goes through the glass of a shut door, into the room behind it', () => {
    const { player, him } = carrying(1);
    post(player, 4);
    player.sim.build({ things: [{ kind: 'door', x: 1.5, y: 0, loose: false }] });
    const door = player.sim.doors.find(({ x }) => x === 1.5)!;
    expect(door.glazed).toBe(true);
    player.play('grenade 0.5, wait 0.7');
    expect(door.shattered).toBe(true);
    expect(door.open).toBe(false);
    player.wait(1);
    expect(player.sim.grenades[0]!.body.getPosition().x).toBeGreaterThan(door.x + 1);
    expect(him.ragdoll.centre().x).toBeLessThan(door.x);
  });

  it('does nothing to somebody behind a wall', () => {
    const { player } = carrying(0), foe = post(player, 4), { x } = foe.ragdoll.centre();
    player.sim.build({ walls: [{ x: x - 0.7, y: 0, top: 6 }] });
    player.sim['explode']({ x: x - 1.5, y: 0.1 });
    expect(foe.health).toBe(100);
  });

  it('is in for it if somebody hits him first', () => {
    const { player, him } = carrying(1, 'gun');
    player.hold('grenade', 0.8);
    him.hurt({ damage: 5, launch: [1, 0], spin: 0, knockdown: false }, -1, player.sim);
    player.hold('grenade', 0.1);
    expect(player.sim.grenades[0]).toMatchObject({ by: null, live: true });
    player.wait(3);
    expect(him.dead).toBe(true);
  });

  it('is not thrown with none left', () => {
    const { player } = carrying(0);
    player.play('grenade 0.5, wait 3');
    expect(eventsOf(player.frames, 'grenade')).toEqual([]);
  });

  it('rolls along the floor from the crouch', () => {
    const { player } = carrying(1);
    player.play('down 0.4, down+grenade 0.3, down 0.12');
    const [grenade] = player.sim.grenades;
    let top = 0;
    for (let i = 0; i < 10; i++) {
      player.hold('down', 0.05);
      top = Math.max(top, grenade!.body.getPosition().y);
    }
    expect(top).toBeLessThan(1.3);
  });
});

describe('an enemy with grenades', () => {
  it('has them where they can be seen, and drops them as they are when he dies', () => {
    const { player, him } = carrying(1, 'gun'), foe = post(player, 2);
    const bare = belongings(foe).length;
    foe.grenades = 2;
    expect(belongings(foe).length).toBeGreaterThan(bare);
    foe.hurt({ damage: 500, launch: [0.5, 0.5], spin: 1, knockdown: true }, 1, player.sim);
    player.wait(4);
    const { grenades } = player.sim;
    expect(grenades.map(({ live }) => live)).toEqual([false, false]);
    expect(eventsOf(player.frames, 'explosion')).toEqual([]);
    player.goTo(grenades[0]!.body.getPosition().x);
    player.play('wait 0.3, down 0.4, down+interact 0.1, down 0.6, wait 0.4');
    expect(him.grenades).toBeGreaterThan(1);
    expect(him.holding?.kind).toBe('gun');
  });

  it('pulls the pin, waits a little and throws it at him', () => {
    const { player } = carrying(0), foe = post(player, 7, true);
    foe.grenades = 1;
    player.wait(5);
    const does = eventsOf(player.frames, 'grenade').map(event => event.does).filter(what => what !== 'bounce');
    expect(does).toEqual(['pin', 'throw']);
    expect(foe.dead).toBe(false);
    expect(eventsOf(player.frames, 'explosion')).toHaveLength(1);
  });

  it('often throws himself on the floor, which hurts less, but there he is', () => {
    let down = 0, flat = 0, stood = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const player = new Playtester({ props: false, seed }), { sim } = player;
      sim.stickman.grenades = 1;
      player.wait(0.3);
      const foe = sim.sendIn({ x: player.now.centre.x + 7, fights: true });
      player.wait(0.3);
      player.hold('grenade', 0.05);
      for (let i = 0; i < 40 && !eventsOf(player.frames, 'explosion').length; i++) {
        player.wait(0.075);
        if (foe.action === 'down') down++;
        if (foe.action === 'down') break;
      }
      if (foe.action === 'down') flat++;
      else stood++;
    }
    expect(down).toBe(flat);
    expect(flat).toBeGreaterThan(6);
    expect(stood).toBeGreaterThan(3);
  });

  it('gets less of it lying down', () => {
    const hurt = (lies: boolean): number => {
      const { player } = carrying(0), foe = post(player, 4);
      if (lies) foe.hitTheDeck(1, player.sim);
      player.wait(0.7);
      const { x } = foe.ragdoll.centre();
      player.sim['explode']({ x: x - 1.6, y: 0.1 });
      return 100 - foe.health;
    };
    expect(hurt(true)).toBeGreaterThan(5);
    expect(hurt(true)).toBeLessThan(hurt(false) / 2);
  });

  it.each([0, 1, 2, 3, 4])('blows off what it tears off him well clear of the rest of him, thrown against a wall, seed %i', seed => {
    const player = new Playtester({ props: false, seed }), foe = post(player, 4);
    const { x } = foe.ragdoll.centre();
    player.sim.build({ walls: [{ x: x - 0.57, y: 0, top: 3.28 }] });
    player.sim['explode']({ x: x + 0.1, y: 0.1 });
    const { lost } = foe.ragdoll;
    expect(lost.length).toBeGreaterThan(0);
    const piece = lost.find(bone => !lost.includes(SKELETON[bone].parent as BoneName))!, { parent, attach } = SKELETON[piece];
    let away = 0;
    for (let i = 0; i < 0.22 * 120; i++) {
      player.wait(1 / 120);
      const stump = foe.ragdoll.end(parent!, attach), end = foe.ragdoll.end(piece, 'start');
      away = Math.max(away, Math.hypot(stump.x - end.x, stump.y - end.y));
    }
    // a body's width and more
    expect(away).toBeGreaterThan(1);
  });

  it.each([1, -1])('and a second one right after it does not send him after what the first took off, blown that way: %i', way => {
    for (let seed = 1; seed <= 12; seed++) {
      const player = new Playtester({ props: false, seed }), foe = post(player, 4), { x } = foe.ragdoll.centre();
      const apart = (): number[] => foe.ragdoll.lost.filter(bone => !foe.ragdoll.lost.includes(SKELETON[bone].parent as BoneName)).map(bone => {
        const { parent, attach } = SKELETON[bone], stump = foe.ragdoll.end(parent!, attach), end = foe.ragdoll.end(bone, 'start');
        return Math.hypot(stump.x - end.x, stump.y - end.y);
      });
      for (let i = 0; i < 2; i++) {
        player.sim['explode']({ x: x - way * 0.3, y: 0.1 });
        player.wait(1 / 120);
      }
      expect(apart().length).toBeGreaterThan(0);
      const furthest = apart();
      for (let i = 0; i < 0.22 * 120; i++) {
        player.wait(1 / 120);
        apart().forEach((away, n) => (furthest[n] = Math.max(furthest[n]!, away)));
      }
      for (const away of furthest) expect(away).toBeGreaterThan(0.3);
    }
  });
});

it('brings him back with a choir and some light', () => {
  const { player, him } = carrying(0);
  him.hurt({ damage: 500, launch: [1, 1], spin: 1, knockdown: true }, -1, player.sim);
  player.play('wait 2, taunt 0.05, wait 1');
  expect(eventsOf(player.frames, 'revived')).toHaveLength(1);
  expect(player.sim.stickman.dead).toBe(false);
});
