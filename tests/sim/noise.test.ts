import { describe, expect, it } from 'vitest';
import { acousticsOf, DEAFENING, loudnessOf, MUFFLED, spread } from '../../src/sim/noise.ts';
import { ITEMS, type Door } from '../../src/sim/items.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { NoiseMeter, noiseMeterArt } from '../../src/render/noiseMeter.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';
import { temperAt } from '../../src/sim/temper.ts';
import type { SimEvent } from '../../src/sim/events.ts';
import { blank, STOREY, type Level } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { pickUp } from './helpers.ts';

// a room from 0 to 8 with a floor at 0 and one above it at 3, and something at the right wall
const ROOM = { walls: [{ x: 0, y: 0, top: 3 }], platforms: [{ from: -10, to: 20, y: 3.24, thickness: 0.24 }], grounds: [{ from: -30, to: 30, y: 0 }], solids: [], ladders: [] };
const door = (open: boolean, shattered = false): Door => ({ x: 8, y: 0, top: 3, open, fallen: null, shattered, holes: [] }) as unknown as Door;
const heard = (level: Pick<Level, 'walls' | 'platforms' | 'grounds' | 'solids' | 'ladders'>, doors: Door[] = [], glass: { x: number; low: number; high: number }[] = []) => {
  const from = { x: 4, y: 1.5 };
  return spread(from, 40, acousticsOf(level, doors, glass, from, 40));
};
const shot = (weapon: keyof typeof ITEMS): number => loudnessOf({ kind: 'shot', weapon, x: 0, y: 0, to: { x: 1, y: 0 }, others: [], strength: 1 });

describe('how loud', () => {
  it('walking is quiet, running a little louder', () => {
    const step = (strength: number): number => loudnessOf({ kind: 'step', material: 'concrete', x: 0, y: 0, strength });
    expect(step(1.4)).toBeLessThan(3);
    expect(step(5)).toBeGreaterThan(step(1.4));
    expect(step(5)).toBeLessThan(5);
  });

  it('fists are quieter than a sword, a bat or an extinguisher', () => {
    const hit = (weapon: keyof typeof ITEMS | null): number => loudnessOf({ kind: 'hit', attack: 'heavyPunch', weapon, material: 'flesh', thrown: false, x: 0, y: 0, strength: 3 });
    for (const weapon of ['sword', 'bat', 'extinguisher'] as const) expect(hit(weapon)).toBeGreaterThan(hit(null));
  });

  it('a pistol is loud, rifles louder, and a shotgun and the sniper rifle go bang', () => {
    expect(shot('gun')).toBeGreaterThan(2 * loudnessOf({ kind: 'hit', attack: 'heavyPunch', weapon: 'bat', material: 'flesh', thrown: true, x: 0, y: 0, strength: 3 }));
    for (const rifle of ['rifle', 'assault'] as const) expect(shot(rifle)).toBeGreaterThan(shot('gun'));
    for (const bang of ['shotgun', 'sniper'] as const) expect(shot(bang)).toBeGreaterThan(shot('rifle'));
    expect(shot('sniper')).toBe(DEAFENING);
  });

  it('a pane going is as loud as a pistol', () => {
    const wreck: SimEvent = { kind: 'wreck', what: 'pane', x: 0, y: 0, direction: 1, width: 0.05, height: 3, serial: 1, strength: 3 };
    expect(loudnessOf(wreck)).toBeLessThan(shot('gun'));
    expect(loudnessOf(wreck)).toBeGreaterThan(shot('gun') * 0.7);
  });
});

describe('through what is in the way', () => {
  it('carries through the open as far as it goes', () => {
    expect(heard(ROOM)({ x: 14, y: 1.5 })).toBeCloseTo(10, 0);
  });

  it('an open door lets it through, a shut one less, a wall least of all', () => {
    const beyond = { x: 14, y: 1.5 }, walled = { ...ROOM, walls: [...ROOM.walls, { x: 8, y: 0, top: 3 }] };
    const open = heard(ROOM, [door(true)])(beyond), shut = heard(ROOM, [door(false)])(beyond), broken = heard(ROOM, [door(false, true)])(beyond), wall = heard(walled)(beyond);
    expect(open).toBeLessThan(broken);
    expect(broken).toBeLessThan(shut);
    expect(shut).toBeLessThan(wall);
    expect(shut - open).toBeCloseTo(MUFFLED.door, 0);
    expect(wall - open).toBeCloseTo(MUFFLED.wall, 0);
  });

  it('goes round through a door rather than through the wall next to it', () => {
    const walled = { ...ROOM, walls: [...ROOM.walls, { x: 8, y: 0, top: 3 }, { x: 8, y: 3.24, top: 6 }] }, open = { ...ROOM, walls: [...ROOM.walls, { x: 8, y: 3.24, top: 6 }] };
    // only a little further, up by the ceiling
    expect(heard(open, [door(true)])({ x: 9, y: 2.6 }) - heard(walled)({ x: 9, y: 2.6 })).toBeLessThan(-MUFFLED.wall / 2);
  });

  it('goes up through the hole round a ladder more easily than through the floor', () => {
    const laddered = { ...ROOM, ladders: [{ x: 6, from: 0, to: 3.24 }] }, upstairs = { x: 6, y: 4.5 };
    expect(heard(laddered)(upstairs)).toBeLessThan(heard(ROOM)(upstairs) - MUFFLED.floor / 2);
  });

  it('costs a wall the same wherever the noise is and however far it goes', () => {
    const walled = { ...ROOM, walls: [...ROOM.walls, { x: 8, y: 0, top: 3 }] };
    for (const y of [0.05, 0.6, 1.2, 1.3, 1.35, 1.5, 2.2, 2.9]) for (const reach of [12, 12.3, 20]) {
      const from = { x: 4, y }, open = spread(from, reach, acousticsOf(ROOM, [], [], from, reach)), shut = spread(from, reach, acousticsOf(walled, [], [], from, reach));
      expect(shut({ x: 10, y: 1.5 }) - open({ x: 10, y: 1.5 }), `${y} ${reach}`).toBeCloseTo(MUFFLED.wall, 5);
    }
  });

  it('a step on a floor is heard on that floor, however far it goes', () => {
    for (const reach of [5, 5.2, 5.4, 7, 11]) {
      const from = { x: 4, y: 3.24 }, away = spread(from, reach, acousticsOf(ROOM, [], [], from, reach));
      expect(away({ x: 6, y: 4.8 }), `${reach}`).toBeLessThan(away({ x: 6, y: 1.5 }));
    }
  });

  it('hardly gets through rock', () => {
    // with nothing but rock over it, as under the gate
    const rock = { ...ROOM, platforms: [], solids: [{ from: 9, to: 12, low: 0, high: 3 }, { from: -30, to: 30, low: 3, high: 30 }] };
    expect(heard(rock)({ x: 13, y: 1.5 })).toBeGreaterThan(heard({ ...rock, solids: rock.solids.slice(1) })({ x: 13, y: 1.5 }) + 2 * MUFFLED.rock);
  });
});

describe('who hears it', () => {
  it('better hearing, further off', () => {
    expect(temperAt(1).hears).toBeGreaterThan(2 * temperAt(0).hears);
  });

  it('the meter shows walking, and running louder', () => {
    const player = new Playtester({ props: false });
    const walking = meter(player, () => player.hold('right', 1.5)), running = meter(player, () => player.hold(['right', 'run'], 1.5));
    expect(walking).toBeGreaterThan(0);
    expect(running).toBeGreaterThan(walking);
  });

  it('whoever sleeps upstairs wakes to a shot, not to a punch', () => {
    let tried = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const punched = sleeperAfter(seed, false), shot = sleeperAfter(seed, true);
      if (punched === null || shot === null) continue;
      expect(punched, `seed ${seed}`).toBe(true);
      expect(shot, `seed ${seed}`).toBe(false);
      tried++;
    }
    expect(tried).toBeGreaterThan(1);
  });
});

// whether somebody asleep is still asleep after a punch or a shot a floor below him. null with nobody there
function sleeperAfter(seed: number, fires: boolean): boolean | null {
  const sim = new Simulation({ level: true, seed }), { ragdoll } = sim.stickman;
  for (let x = 0; x < 160; x += 2) {
    const y = sim.level!.pathAt(x);
    ragdoll.centre = () => ({ x, y: y + 0.95 });
    ragdoll.floor = () => ({ height: y, material: 'concrete' });
    sim.step(NO_INPUT);
    // on a slab, over a floor a metre along, with no wall in between
    const slabbed = (at: number, height: number): boolean => [...sim.level!.platforms, ...sim.level!.grounds].some(({ from, to, y: top }) => at > from && at < to && Math.abs(top - height) < 0.1);
    const sleeper = sim.crew.find(({ asleep, figure: { ragdoll } }) => asleep && slabbed(ragdoll.centre().x + 1, ragdoll.floor().height - STOREY) && !sim.level!.walls.some(({ x }) => x > ragdoll.centre().x - 0.5 && x < ragdoll.centre().x + 1.5) && !sim.doors.some(({ x }) => x > ragdoll.centre().x - 0.5 && x < ragdoll.centre().x + 1.5));
    if (!sleeper) continue;
    for (const member of sim.crew) if (member !== sleeper) member.asleep = true;
    const { x: under } = sleeper.figure.ragdoll.centre(), at = { x: under + 1, y: sleeper.figure.ragdoll.floor().height - STOREY + 1.2 };
    sim.events = [fires ? { kind: 'shot', weapon: 'gun', ...at, to: { x: at.x + 3, y: at.y }, others: [], strength: 1 } : { kind: 'hit', attack: 'lightPunch', weapon: null, material: 'flesh', thrown: false, ...at, strength: 2 }];
    (sim as unknown as { listen(): void }).listen();
    return sleeper.asleep;
  }
  return null;
}

// the loudest it got while that went on
function meter(player: Playtester, does: () => unknown): number {
  let most = 0;
  const { sim } = player, step = sim.step.bind(sim);
  sim.step = input => {
    step(input);
    most = Math.max(most, sim.noise);
  };
  does();
  sim.step = step;
  return most;
}

it('a gunshot is louder on the meter than a punch', () => {
  const player = new Playtester();
  const punch = meter(player, () => player.play('lightPunch, wait 0.6'));
  pickUp(player, 'gun');
  const bang = meter(player, () => player.play('lightPunch, wait 0.6'));
  expect(bang).toBeGreaterThan(2 * punch);
});

describe('the meter', () => {
  const at = (noise: number): Simulation => ({ noise }) as Simulation;

  it('jumps up at a noise and falls back slowly', () => {
    const meter = new NoiseMeter();
    meter.update(at(DEAFENING), STEP);
    expect(meter.level).toBe(1);
    meter.update(at(0), 0.25);
    expect(meter.level).toBeGreaterThan(0.6);
    expect(meter.peak).toBe(1);
    for (let i = 0; i < 20; i++) meter.update(at(0), 0.25);
    expect(meter.level).toBe(0);
    expect(meter.peak).toBe(0);
  });

  it('marks the loudest in red, as a thin line between two segments rather than on one', () => {
    const meter = new NoiseMeter(), place = { x: 0, low: 0, width: 0.2, height: 2.8 };
    meter.update(at(shot('gun')), STEP);
    for (let i = 0; i < 40; i++) meter.update(at(0), STEP);
    expect(meter.peak).toBeGreaterThan(meter.level);
    const paints = noiseMeterArt(place, meter), highs = paints.map(({ points }) => Math.max(...points.map(({ y }) => y))), lows = paints.map(({ points }) => Math.min(...points.map(({ y }) => y)));
    const segments = paints.map((_, i) => i).filter(i => highs[i]! - lows[i]! > 0.1 && highs[i]! - lows[i]! < 0.2), mark = paints.at(-1)!, i = paints.length - 1;
    expect(mark.fill).toBe(0xd8432f);
    expect(highs[i]! - lows[i]!).toBeLessThan(0.03);
    // in the gap, touching no segment
    expect(segments.every(n => highs[n]! < lows[i]! || lows[n]! > highs[i]!)).toBe(true);
  });

  it('keeps the mark inside the frame at the very top', () => {
    const meter = new NoiseMeter();
    meter.update(at(DEAFENING * 2), STEP);
    const mark = noiseMeterArt({ x: 0, low: 0, width: 0.2, height: 2.8 }, meter).at(-1)!;
    expect(mark.fill).toBe(0xd8432f);
    expect(Math.max(...mark.points.map(({ y }) => y))).toBeLessThanOrEqual(2.8 + 1e-9);
  });

  it('lights more of itself the louder it is', () => {
    const lit = (noise: number): number => {
      const meter = new NoiseMeter();
      meter.update(at(noise), STEP);
      // segments only, not the thin line for the loudest
      return noiseMeterArt({ x: 0, low: 0, width: 0.2, height: 2 }, meter).filter(({ fill, points }) => fill !== undefined && ![0x000000, 0xffffff, 0xe6e6e6].includes(fill) && Math.max(...points.map(({ y }) => y)) - Math.min(...points.map(({ y }) => y)) > 0.05).length;
    };
    expect(lit(0)).toBe(0);
    expect(lit(shot('gun'))).toBeGreaterThan(lit(3));
    expect(lit(shot('shotgun'))).toBeGreaterThan(lit(shot('gun')));
  });
});

describe('whose noise it is', () => {
  it('a cart he kicks through a glass wall is his, and as loud as a pistol', () => {
    const player = new Playtester({ props: false });
    player.sim.build({ ...blank(), things: [{ kind: 'cart', x: 0.8, y: 0 }, { kind: 'pane', x: 4, y: 0 }] });
    let pane = 0;
    const loudest = meter(player, () => {
      for (let i = 0; i < 240; i++) {
        player.play(i === 0 ? 'heavyKick 0.05' : 'wait 0.01');
        if (player.sim.events.some(event => event.kind === 'wreck' && event.what === 'pane')) pane = player.sim.noise;
      }
    });
    expect(pane).toBeGreaterThan(0.7 * shot('gun'));
    expect(loudest).toBeGreaterThanOrEqual(pane);
  });

  it('an enemy firing right by him is not on his meter', () => {
    const player = new Playtester({ props: false, enemy: { x: 4, fights: false } }), { sim } = player, enemy = sim.enemy!, update = enemy.update.bind(enemy);
    // a shot beside his head, every step, as the enemy does what he does
    enemy.update = (input, dt, around) => {
      update(input, dt, around);
      const { x, y } = sim.stickman.ragdoll.centre();
      around.emit({ kind: 'shot', weapon: 'shotgun', x: x + 0.5, y, to: { x: x - 3, y }, others: [], strength: 1 });
    };
    expect(meter(player, () => player.wait(0.5))).toBeLessThan(shot('gun'));
    enemy.update = update;
  });

  it('his grenade is his wherever it goes off', () => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.stickman.grenades = 1;
    const loudest = meter(player, () => player.play('grenade 0.6, wait 4'));
    expect(loudest).toBe(loudnessOf({ kind: 'explosion', x: 0, y: 0, strength: 20 }));
  });
});
