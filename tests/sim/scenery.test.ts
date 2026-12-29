import { describe, expect, it } from 'vitest';
import { Brush } from '../../src/render/brush.ts';
import { PICTURES } from '../../src/render/pictures.ts';
import { debris, decorShape } from '../../src/render/furniture.ts';
import { shedding, SHEDDING_SECONDS } from '../../src/render/shedding.ts';
import { interiorShape, vista } from '../../src/render/walls.ts';
import { itemColour } from '../../src/render/shapes.ts';
import { DARK, darkness, inTheDark } from '../../src/render/world.ts';
import { ROOMS, type Theme } from '../../src/sim/rooms.ts';
import type { Interior } from '../../src/sim/level.ts';
import type { Point } from '../../src/sim/ragdoll.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { eventsOf } from './helpers.ts';
import { crosses, Decor, DECOR, Lamp, type DecorKind } from '../../src/sim/scenery.ts';

const KINDS = Object.keys(DECOR) as DecorKind[];
const ROOM: Interior = { from: 0, to: 8, y: 0, top: 3, dark: true, style: 0, theme: 'bare' };

const area = (points: Point[]): number => Math.abs(points.reduce((sum, { x, y }, i) => sum + x * points[(i + 1) % points.length]!.y - points[(i + 1) % points.length]!.x * y, 0)) / 2;
const dark = (lamps: Lamp[]): number => darkness(ROOM, lamps).reduce((sum, shape) => sum + area(shape), 0);
const lit = (x: number): Lamp => new Lamp(x, 3, 0, true);

describe('what stands about', () => {
  it.each(KINDS)('a %s breaks after as many blows as it is strong, and only once', kind => {
    const thing = new Decor(kind, 2, 0, 5), ends = Array.from({ length: DECOR[kind].strength + 2 }, () => thing.take(1, 1, {}));
    expect(ends.filter(Boolean)).toHaveLength(1);
    expect(ends.indexOf(true)).toBe(DECOR[kind].strength - 1);
  });

  it('feels one blow once, however long it lasts', () => {
    const thing = new Decor('shelf', 0, 0, 1), blow = {};
    for (let i = 0; i < 10; i++) thing.take(1, 1, blow);
    expect(thing.broken).toBe(false);
  });

  it.each(KINDS)('a %s looks different broken, and leaves pieces', kind => {
    const thing = new Decor(kind, 2, 0, 5), { width, height } = DECOR[kind], whole = decorShape(thing);
    thing.take(9, 1);
    expect(decorShape(thing)).not.toEqual(whole);
    expect(debris({ kind: 'wreck', what: kind, x: 2, y: 1, strength: 1, direction: 1, width, height, serial: 5 }).length).toBeGreaterThan(5);
  });
});

describe('what comes out of things as they are hit', () => {
  const SHEDS = KINDS.filter(kind => DECOR[kind].sheds);

  // a kind of thing right behind where his blows land
  const kicked = (kind: DecorKind): Playtester => {
    const player = new Playtester({ props: false });
    player.sim.build({ fittings: [{ kind, x: 0.7, y: 0 }] });
    player.wait(0.3);
    player.play('lightKick, wait 0.7, lightKick, wait 0.7');
    return player;
  };

  it('sends paper flying off a bookcase with every kick, long before it falls', () => {
    const player = kicked('bookcase'), papers = eventsOf(player.frames, 'shed');
    expect(papers).toHaveLength(2);
    for (const { what, direction } of papers) expect({ what, direction }).toEqual({ what: 'paper', direction: 1 });
    expect(player.sim.decor[0]!.broken).toBe(false);
    expect(eventsOf(player.frames, 'wreck')).toEqual([]);
  });

  it('sends paper flying out of a printer', () => {
    const player = new Playtester({ props: false });
    player.sim.build({ fittings: [{ kind: 'printer', x: 1.1, y: 0 }] });
    player.wait(0.3);
    player.play('heavyKick, wait 0.8');
    expect(eventsOf(player.frames, 'shed').map(({ what }) => what)).toContain('paper');
  });

  it('leaves everything else alone', () => {
    expect(eventsOf(kicked('statue').frames, 'shed')).toEqual([]);
  });

  it.each(SHEDS)('a %s sheds the last time too', kind => {
    const { strength, sheds } = DECOR[kind], player = new Playtester({ props: false }), { sim } = player;
    sim.build({ fittings: [{ kind, x: 3, y: 0 }] });
    const { x, y } = sim.decor[0]!.middle;
    for (let i = 0; i < strength; i++) {
      sim.emit({ kind: 'shot', weapon: 'shotgun', x: x - 2, y, to: { x: x + 2, y }, others: [{ x: x + 2, y: y + 9 }], strength: 1 });
      (sim as unknown as { wreck(): void }).wreck();
    }
    expect(sim.decor[0]!.broken).toBe(true);
    expect(sim.events.filter(event => event.kind === 'shed' && event.what === sheds)).toHaveLength(strength);
  });

  it.each(Object.keys(SHEDDING_SECONDS) as (keyof typeof SHEDDING_SECONDS)[])('%s is gone in the end, and never under the floor', what => {
    const event = { kind: 'shed', what, x: 0, y: 1.1, strength: 1, direction: 1, width: 1, height: 2, serial: 7 } as const, seconds = SHEDDING_SECONDS[what];
    expect(shedding(event, 0.1, 0).length).toBeGreaterThan(1);
    for (let time = 0; time < seconds; time += 0.05) for (const { points } of shedding(event, time, 0)) for (const { x, y } of points) expect(y > -0.12 && Math.abs(x) < 4).toBe(true);
    expect(shedding(event, seconds, 0)).toEqual([]);
  });

  it('paper takes its time on the way down, and never jumps', () => {
    const event = { kind: 'shed', what: 'paper', x: 0, y: 1.1, strength: 1, direction: 1, width: 1, height: 2, serial: 7 } as const;
    const high = (time: number): number => shedding(event, time, 0).filter(({ points }) => points[0]!.y > 0.1).length;
    expect(high(1)).toBeGreaterThan(8);
    expect(high(SHEDDING_SECONDS.paper - 0.1)).toBeLessThan(4);
    for (let time = 0.02; time < 3.9; time += 0.02) {
      const before = shedding(event, time - 0.02, 0), after = shedding(event, time, 0), middle = ({ points }: { points: Point[] }): Point => ({ x: (points[0]!.x + points[2]!.x) / 2, y: (points[0]!.y + points[2]!.y) / 2 });
      for (const [i, sheet] of after.entries()) expect(Math.hypot(middle(sheet).x - middle(before[i]!).x, middle(sheet).y - middle(before[i]!).y)).toBeLessThan(0.16);
    }
  });
});

describe('what is behind it all', () => {
  const room = (theme: Theme, style = 3): string => JSON.stringify(interiorShape({ ...ROOM, theme, style }));

  it('no two kinds of room look alike but offices and lounges, which have wallpaper to choose from', () => {
    const themes = (Object.keys(ROOMS) as Theme[]).filter(theme => theme !== 'office');
    expect(new Set(themes.map(theme => room(theme))).size).toBe(themes.length);
    expect(new Set(Array.from({ length: 20 }, (_, style) => room('lounge', style))).size).toBe(20);
  });

  it.each(Object.keys(ROOMS) as Theme[])('the walls of a %s stay between its floor and its ceiling', theme => {
    for (let style = 0; style < 20; style++) for (const { points } of interiorShape({ ...ROOM, theme, style })) for (const { x, y } of points) expect(x >= -0.001 && x <= 8.001 && y >= -0.001 && y <= 3.001, `style ${style}: ${x}, ${y}`).toBe(true);
  });

  it('there is nothing far away at the start, and something later on', () => {
    expect(vista(-4, 10, 0, -5)).toEqual([]);
    for (const x of [60, 130, 200, 270, 900]) expect(vista(x, x + 14, 0, -5).length).toBeGreaterThan(3);
  });
});

it('a line crosses a box when it goes through it, not when it stops short', () => {
  const box: [Point, number, number] = [{ x: 5, y: 1 }, 0.5, 0.5];
  expect(crosses({ x: 0, y: 1 }, { x: 10, y: 1 }, ...box)).toBe(true);
  expect(crosses({ x: 0, y: 1 }, { x: 4, y: 1 }, ...box)).toBe(false);
  expect(crosses({ x: 0, y: 2 }, { x: 10, y: 2 }, ...box)).toBe(false);
});

describe('a lamp in a dark room', () => {
  it('comes on once, flickering, when he gets near', () => {
    const lamp = new Lamp(4, 3, 0, false), at = (x: number, seconds: number): boolean[] => Array.from({ length: seconds * 120 }, () => lamp.step(1 / 120, { x, y: 1 }));
    expect(at(0, 1).some(Boolean)).toBe(false);
    expect(lamp.lit).toBe(false);
    expect(at(3, 1).filter(Boolean)).toHaveLength(1);
    expect(at(-9, 1).some(Boolean)).toBe(false);
    expect(lamp.lit).toBe(true);
  });

  it('does not come on for somebody on another floor', () => {
    const lamp = new Lamp(4, 3, 0, false);
    expect(lamp.step(1 / 120, { x: 4, y: 4.2 })).toBe(false);
    expect(lamp.step(1 / 120, { x: 4, y: -2 })).toBe(false);
  });

  it('takes its light out of the dark, and gives it back when it breaks', () => {
    const whole = dark([]), lamp = lit(4);
    expect(whole).toBeCloseTo(24, 5);
    expect(dark([lamp])).toBeLessThan(whole - 3);
    expect(inTheDark(ROOM, [lamp], { x: 4, y: 0.5 })).toBe(false);
    expect(inTheDark(ROOM, [lamp], { x: 0.5, y: 0.5 })).toBe(true);
    lamp.broken = true;
    expect(dark([lamp])).toBeCloseTo(whole, 5);
  });

  it('never lights the same spot twice', () => {
    const one = 24 - dark([lit(3)]), both = 24 - dark([lit(3), lit(4)]);
    expect(both).toBeGreaterThan(one);
    expect(both).toBeLessThan(2 * one);
  });
});

describe('a lamp in the way of a blow', () => {
  // the ceiling of a room, right above where he lands his blows
  const under = (lampX: number): { player: Playtester; lamp: Lamp } => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.build({ fittings: [{ kind: 'lamp', x: lampX, y: 3 }], things: [{ kind: 'sword', x: 0.3, y: 0 }] });
    sim.stickman.take(sim.items[0]!);
    player.wait(0.5);
    return { player, lamp: sim.lamps[0]! };
  };

  it('swings when a sword comes by overhead, and goes on shining', () => {
    const swung = [0.2, 0.4, 0.6].map(x => {
      const { player, lamp } = under(x);
      let most = 0;
      for (let i = 0; i < 8; i++) {
        player.tap('heavyPunch');
        for (let j = 0; j < 90 && most < 0.3; j++) { player.wait(1 / 120); most = Math.max(most, Math.abs(lamp.angle)); }
      }
      return most > 0.3 && !lamp.broken;
    });
    expect(swung).toContain(true);
  });

  it('swings the way it was hit, harder the faster, and comes to rest', () => {
    const most = (speed: number): number => {
      const lamp = lit(0), angles: number[] = [];
      expect(lamp.knock(speed, {})).toBe(false);
      for (let i = 0; i < 120 * 20; i++) { lamp.step(1 / 120, { x: 99, y: 0 }); angles.push(lamp.angle); }
      expect(Math.abs(angles.at(-1)!)).toBeLessThan(0.05);
      return angles.slice(0, 30).reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a);
    };
    expect(most(1)).toBeGreaterThan(0.2);
    expect(most(2)).toBeGreaterThan(most(1));
    expect(most(-2)).toBeCloseTo(-most(2), 5);
  });

  it('counts one blow once, and breaks at the third', () => {
    const lamp = lit(0), blow = {};
    expect([lamp.knock(3, blow), lamp.knock(3, blow), lamp.knock(3, {}), lamp.knock(3, {})]).toEqual([false, null, false, true]);
  });

  it('is left alone by whoever only stands under it', () => {
    const { player, lamp } = under(0.4);
    player.wait(3);
    expect(lamp.angle).toBe(0);
    expect(eventsOf(player.frames, 'impact')).toEqual([]);
  });
});

describe('a fire extinguisher', () => {
  const besideHim = (x: number, holding?: 'sword' | 'gun'): Playtester => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.build({ walls: [{ x: -3, y: 0, top: 3 }, { x: 7, y: 0, top: 3 }], platforms: [{ from: -3, to: 7, y: 3.24, thickness: 0.24 }], fittings: [{ kind: 'extinguisher', x, y: 0 }] });
    if (holding) {
      sim.build({ things: [{ kind: holding, x: 0, y: 1 }] });
      sim.stickman.take(sim.items.at(-1)!);
    }
    player.wait(0.3);
    return player;
  };

  it('only rattles when it is punched or kicked', () => {
    const player = besideHim(0.7);
    player.play('lightPunch, wait 0.6, heavyPunch, wait 0.8, heavyKick, wait 0.8, lightKick, wait 0.6');
    expect(player.sim.decor[0]!.sinceHit).toBeLessThan(5);
    expect(player.sim.decor[0]!.broken).toBe(false);
    expect(player.sim.canisters).toHaveLength(0);
  });

  it.each([['gun', 1.5, 'lightPunch, wait 0.2'], ['sword', 0.8, 'heavyPunch, wait 0.6']] as const)('takes off with a hole in it from a %s, and stays in the room', (holding, x, keys) => {
    const player = besideHim(x, holding);
    player.play(keys);
    const [canister] = player.sim.canisters, places: number[] = [];
    expect(canister).toBeDefined();
    for (let i = 0; i < 40; i++) {
      player.wait(0.1);
      const at = canister!.body.getPosition();
      places.push(at.x);
      expect(at.x > -3 && at.x < 7 && at.y > 0 && at.y < 3).toBe(true);
    }
    expect(Math.max(...places) - Math.min(...places)).toBeGreaterThan(3);
    expect(canister!.burning).toBe(false);
    expect(eventsOf(player.frames, 'foam').length).toBeGreaterThan(50);
  });

  it('knocks over whoever is in its way', () => {
    const player = besideHim(1.5, 'gun'), foe = player.sim.sendIn({ x: 5, fights: false, alert: false });
    player.wait(0.2);
    foe.health = 1000;
    player.play('lightPunch, wait 2.5');
    expect(player.frames.length).toBeGreaterThan(0);
    expect(eventsOf(player.frames, 'thud').some(({ material, strength }) => material === 'flesh' && strength === 7)).toBe(true);
  });
});

it('no two paintings are alike', () => {
  const shapes = PICTURES.map(picture => {
    const brush = new Brush({ x: 0, y: 0 });
    picture(brush);
    for (const { points } of brush.paints) for (const { x, y } of points) expect(Math.abs(x) <= 0.32 && y >= 0.04 && y <= 0.52).toBe(true);
    return JSON.stringify(brush.paints);
  });
  expect(new Set(shapes).size).toBe(PICTURES.length);
});

it('shows a weapon in the dark in the same colour as him, but not what has a colour of its own', () => {
  for (const kind of ['gun', 'shotgun', 'rifle', 'sniper', 'assault', 'sword'] as const) {
    expect(itemColour({ kind }, 0)).toBe(0x000000);
    expect(itemColour({ kind }, 0, DARK.him)).toBe(DARK.him);
  }
  expect(itemColour({ kind: 'bat' }, 0, DARK.him)).toBe(itemColour({ kind: 'bat' }, 0));
});
