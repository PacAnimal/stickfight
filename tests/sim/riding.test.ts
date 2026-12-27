import { describe, expect, it } from 'vitest';
import { Level } from '../../src/sim/level.ts';
import { Signpost } from '../../src/sim/signpost.ts';
import { LIFT } from '../../src/sim/elevator.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { eventsOf } from './helpers.ts';

const HIGH = 14, X = 3;

// a floor far above the arena with an elevator down to it, and him by the button
function place({ works = true, up = false }: { works?: boolean; up?: boolean } = {}): Playtester {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ platforms: [{ from: X - 6, to: X + 6, y: HIGH, thickness: 1 }], lifts: [{ x: X, low: 0, high: HIGH, works, main: true }] });
  player.wait(0.3);
  if (up) player.sim.stickman.ragdoll.carry(HIGH);
  player.goTo(X + LIFT.button.x - 0.2);
  player.wait(0.6);
  return player;
}
const does = (player: Playtester): string[] => eventsOf(player.frames, 'elevator').map(event => event.does).filter(one => one !== 'run');
const until = (player: Playtester, done: () => boolean, most = 30): void => {
  for (let i = 0; !done(); i++) {
    if (i * STEP > most) throw new Error(`not after ${most} s: ${does(player).join(' ')}`);
    player.wait(STEP);
  }
};
const board = (player: Playtester): void => {
  const [elevator] = player.sim.elevators, floor = player.sim.stickman.ragdoll.floor().height;
  player.tap('interact');
  until(player, () => elevator!.opensOn(Math.round(floor)));
  player.tap('interact');
  until(player, () => player.sim.stickman.riding !== null, 4);
};

describe('riding an elevator', () => {
  it('he calls it, waits, walks in, and comes out on the other floor on his feet', () => {
    const player = place(), { stickman } = player.sim;
    board(player);
    until(player, () => stickman.riding === null);
    player.wait(0.5);
    expect(does(player)).toEqual(['press', 'start', 'stop', 'ding', 'open', 'music', 'close', 'start', 'stop', 'ding', 'open']);
    expect(stickman.ragdoll.floor().height).toBeCloseTo(HIGH, 1);
    expect(Math.abs(stickman.ragdoll.centre().x - X)).toBeLessThan(0.3);
    expect(player.now.action).toBe('idle');
    expect(stickman.health).toBe(100);
    player.goTo(X + 3);
    expect(stickman.ragdoll.floor().height).toBeCloseTo(HIGH, 1);
  });

  it('it goes down just as well', () => {
    const player = place({ up: true }), { stickman } = player.sim;
    board(player);
    until(player, () => stickman.riding === null);
    player.wait(0.5);
    expect(stickman.ragdoll.floor().height).toBeCloseTo(0, 1);
    expect(player.now.action).toBe('idle');
  });

  it('he goes straight up with the car, and never sideways', () => {
    const player = place(), { stickman, elevators: [elevator] } = player.sim;
    board(player);
    const { x, y } = stickman.ragdoll.centre(), up = y - elevator!.y;
    until(player, () => {
      if (!stickman.riding) return true;
      const at = stickman.ragdoll.centre();
      expect(at.x).toBeCloseTo(x, 5);
      expect(at.y - elevator!.y).toBeCloseTo(up, 5);
      expect(stickman.ragdoll.floor().height).toBeCloseTo(elevator!.y, 5);
      return false;
    });
  });

  it('nobody can touch him in there, and nothing he presses matters', () => {
    const player = place(), { sim } = player, { stickman } = sim;
    board(player);
    const foe = sim.sendIn({ x: X + 1.2, armed: 'gun' });
    stickman.hurt({ damage: 50, launch: [3, 1], spin: 0, knockdown: true }, 1, sim);
    player.hold(['right', 'heavyKick', 'up'], 1);
    expect(stickman.riding).not.toBeNull();
    expect(stickman.health).toBe(100);
    expect(sim.sees(foe, stickman)).toBe(false);
  });

  it.each([-0.5, 0.45])('wherever he can reach the button from, he can also step in, %f m from it', off => {
    const player = place();
    player.goTo(X + LIFT.button.x + off);
    player.wait(0.6);
    expect(Math.abs(player.sim.stickman.ragdoll.centre().x - X - LIFT.button.x - off)).toBeLessThan(0.15);
    board(player);
    expect(player.sim.stickman.riding).not.toBeNull();
  });

  it('somebody who was running walks in just the same', () => {
    const player = place();
    player.tap('run');
    board(player);
    expect(player.sim.stickman.riding).not.toBeNull();
  });

  it('he stands still in there, and is not caught in the middle of a step', () => {
    const player = place(), { ragdoll } = player.sim.stickman;
    board(player);
    expect(Math.abs(ragdoll.end('nearShin', 'end').x - ragdoll.end('farShin', 'end').x)).toBeLessThan(0.45);
    for (const foot of ['nearShin', 'farShin'] as const) expect(ragdoll.end(foot, 'end').y).toBeLessThan(0.2);
  });

  it('a blow on his way in keeps him out of it', () => {
    const player = place(), { sim } = player, { stickman, elevators: [elevator] } = sim;
    player.tap('interact');
    until(player, () => elevator!.opensOn(0));
    player.tap('interact');
    player.wait(0.1);
    stickman.hurt({ damage: 5, launch: [2, 1], spin: 0, knockdown: true }, 1, sim);
    player.wait(3);
    expect(stickman.riding).toBeNull();
    expect(elevator!.y).toBe(0);
  });

  it('what he holds comes along', () => {
    const player = place(), { sim } = player, { stickman } = sim;
    stickman.take(sim['lay']('sword', X));
    board(player);
    until(player, () => stickman.riding === null);
    player.wait(0.5);
    expect(stickman.holding?.kind).toBe('sword');
    expect(stickman.holding!.position().y).toBeGreaterThan(HIGH);
  });

  it('a dead one only says no, however often he asks', () => {
    const player = place({ works: false });
    for (let i = 0; i < 3; i++) {
      player.tap('interact');
      player.wait(0.8);
    }
    expect(does(player)).toEqual(['denied', 'denied', 'denied']);
    expect(player.sim.stickman.riding).toBeNull();
  });

  it('does nothing for him away from the button', () => {
    const player = place();
    player.goTo(X + 3);
    player.wait(0.4);
    player.tap('interact');
    player.wait(1);
    expect(does(player)).toEqual([]);
  });
});

describe('the way to it', () => {
  const at = (sim: Simulation, x: number, floor: number): Signpost => {
    const { ragdoll } = sim.stickman, centre = ragdoll.centre();
    ragdoll.carry(floor + 0.97 - centre.y);
    (ragdoll as unknown as { shift(x: number): void }).shift(x - centre.x);
    return new Signpost(sim);
  };

  it('the arrow points along the corridor, and then up beside the elevator', () => {
    const sim = new Simulation({ level: true, seed: 1, buildings: 0 }), level = sim.level!;
    for (let x = 0; !level.bunker; x += 10) level.grow(x);
    const lift = level.lifts.find(({ main }) => main)!;
    sim.build({ platforms: [{ from: lift.x - 15, to: lift.x + 3, y: lift.low, thickness: 0.3 }] });
    expect(at(sim, lift.x - 10, lift.low).arrow!.angle).toBe(0);
    const { angle, at: { x } } = at(sim, lift.x - 3, lift.low).arrow!;
    expect(angle).toBeCloseTo(Math.PI / 2, 5);
    expect(Math.abs(x - lift.x)).toBeLessThan(1);
  });

  it('down is the way in the bunker, but not on the ground above it', () => {
    const level = new Level(1, 0);
    for (let x = 0; !level.bunker; x += 10) level.grow(x);
    const { from, y, bottom } = level.bunker!;
    expect(level.downhill(from + 5, bottom)).not.toBeNull();
    expect(level.downhill(level.base! + 1, y)).toBeNull();
    expect(level.downhill(level.base! + 1, bottom)).not.toBeNull();
    expect(level.downhill(from - 5, y)).toBeNull();
  });
});

describe('an ambush', () => {
  const crew = [{ x: 0, y: 0, health: 60 }, { x: 0, y: 0, health: 60 }];
  const lurking = (when: 'ahead' | 'behind', x: number): Playtester => {
    const player = new Playtester({ props: false });
    player.sim.build({ platforms: [{ from: x - 3, to: x + 3, y: HIGH, thickness: 1 }], lifts: [{ x, low: 0, high: HIGH, works: when === 'ahead', ambush: { when, crew } }] });
    return player;
  };
  const riders = ({ sim }: Playtester): number => sim.crew.filter(({ figure }) => figure.riding).length;
  const comesFor = ({ sim }: Playtester): boolean => sim.crew.some(({ figure }) => !figure.riding && Math.abs(figure.ragdoll.centre().x - sim.stickman.ragdoll.centre().x) < 1.6);

  it('in front of him: a ding as it comes into the picture, and then they come out', () => {
    const player = lurking('ahead', 7), { sim } = player;
    player.wait(1);
    expect(does(player)).toEqual([]);
    player.goTo(3);
    expect(does(player)).toEqual(expect.arrayContaining(['ding']));
    expect(sim.crew).toHaveLength(2);
    until(player, () => riders(player) === 0, 3);
    until(player, () => comesFor(player), 8);
  });

  it('they stand in the car on his floor from the ding on, wherever it was before', () => {
    const player = lurking('ahead', 7), { sim } = player;
    player.goTo(3);
    expect(riders(player)).toBe(2);
    until(player, () => {
      for (const { figure: { ragdoll } } of sim.crew) {
        expect(ragdoll.floor().height).toBeCloseTo(0, 1);
        expect(ragdoll.centre().y).toBeGreaterThan(0.7);
        expect(ragdoll.centre().y).toBeLessThan(1.1);
        expect(Math.abs(ragdoll.centre().x - 7)).toBeLessThan(LIFT.width / 2);
      }
      return riders(player) === 0;
    }, 3);
  });

  it('nobody can hit them before the doors are open', () => {
    const player = lurking('ahead', 7), { sim } = player;
    player.goTo(3);
    const [{ figure }] = sim.crew as [typeof sim.crew[number]];
    expect(figure.riding).not.toBeNull();
    figure.hurt({ damage: 50, launch: [3, 1], spin: 0, knockdown: true }, 1, sim);
    expect(figure.health).toBe(60);
  });

  it('behind him: a dead one, until he is past it and it is out of the picture', () => {
    const player = lurking('behind', 0), { sim } = player, [elevator] = sim.elevators;
    player.goTo(-2.5);
    player.goTo(1);
    player.wait(0.5);
    expect(elevator!.works).toBe(false);
    expect(does(player)).toEqual([]);
    player.goTo(6.6);
    expect(does(player)).toEqual(expect.arrayContaining(['ding']));
    expect(Math.abs(sim.stickman.ragdoll.centre().x)).toBeGreaterThan(5.3);
    expect(elevator!.works).toBe(true);
    until(player, () => comesFor(player), 12);
  });

  it('happens only once', () => {
    const player = lurking('ahead', 7), { sim } = player;
    player.goTo(3);
    until(player, () => riders(player) === 0, 3);
    for (const { figure } of sim.crew) figure.health = 0;
    player.goTo(-3);
    player.goTo(3);
    player.wait(1);
    expect(does(player).filter(one => one === 'ding')).toHaveLength(1);
    expect(sim.elevators[0]!.ambush).toBeNull();
  });
});
