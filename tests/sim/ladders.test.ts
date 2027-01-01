import { describe, expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';
import { eyeOn, figureShape } from '../../src/render/shapes.ts';
import { Door } from '../../src/sim/items.ts';
import { RUNG } from '../../src/sim/ladders.ts';
import { LIMB_RADIUS } from '../../src/sim/skeleton.ts';
import { expectIntact, expectStanding } from './helpers.ts';

const FLOOR = 3.24, X = 1;

function below(): Playtester {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ platforms: [{ from: -3, to: 5, y: FLOOR, thickness: 0.24 }], ladders: [{ x: X, from: 0, to: FLOOR }] });
  player.goTo(X);
  player.wait(0.4);
  player.tap('interact');
  expect(player.now.action).toBe('ladder');
  return player;
}

const climbTo = (player: Playtester, height: number): void => {
  for (let i = 0; i < 1200 && player.now.action === 'ladder' && player.now.centre.y < height; i++) player.hold('up', 1 / 120);
};

it('goes up through the floor, and stands on it', () => {
  const player = below();
  player.hold('up', 5);
  player.wait(1);
  expectIntact(player.frames);
  expectStanding(player.now);
  expect(player.now.centre.y).toBeGreaterThan(FLOOR + 0.6);
});

it.each([0.6, 1.4, 2, 2.4, 2.8, 3.1, 3.3, 3.5, 3.8])('can let go anywhere on it, at %f m', height => {
  const player = below();
  player.wait(0.1);
  climbTo(player, height);
  player.tap('interact');
  player.wait(4);
  expectIntact(player.frames);
  expectStanding(player.now);
});

it.each([0.5, 0.63, 0.77, 0.9, 1.1])('has both feet on a step once he stops, %f s up', seconds => {
  const player = below();
  player.hold('up', seconds);
  player.wait(0.6);
  for (const foot of ['nearFoot', 'farFoot'] as const) {
    const sole = player.sim.stickman.ragdoll.end(foot, 'start').y - LIMB_RADIUS;
    expect(Math.abs(sole - Math.round(sole / RUNG) * RUNG)).toBeLessThan(0.03);
  }
});

it('is seen from behind, with a hand and a foot on either side', () => {
  const player = below();
  player.hold('up', 0.9);
  player.wait(0.4);
  const { stickman } = player.sim, across = figureShape(stickman).map(({ to }) => to.x - X);
  expect(Math.max(...across)).toBeGreaterThan(0.12);
  expect(Math.min(...across)).toBeLessThan(-0.12);
  expect(eyeOn(stickman)({ x: X + 0.5, y: 1 }).x).toBeCloseTo(X, 1);
});

// a window on the second floor, with a ladder outside that goes past it. he is indoors, on his way out
function window({ glass = true, beyond = 0.75 } = {}): Playtester {
  const player = new Playtester({ props: false }), { sim } = player;
  sim.build({ platforms: [{ from: -6, to: X, y: FLOOR, thickness: 0.24 }], ladders: [{ x: X + beyond, from: 0, to: 2 * FLOOR }], things: glass ? [{ kind: 'pane', x: X, y: FLOOR }] : [] });
  sim.stickman.ragdoll['shift'](X - 3.5 - sim.stickman.ragdoll.end('torso', 'end').x, FLOOR);
  player.wait(0.3);
  return player;
}

const past = (player: Playtester): number => player.sim.stickman.ragdoll.end('torso', 'end').x - player.sim.ladders[0]!.x;

// runs and jumps at it, and presses space when he is that far past the ladder
function rush(player: Playtester, at: number, keys: ('heavyKick' | 'lightKick')[] = []): void {
  player.hold(['right', 'run'], 1 / 120);
  while (past(player) < -1.4) player.hold('right', 1 / 120);
  for (let i = 0; i < 240 && past(player) < at; i++) player.hold(['right', 'up', ...(player.now.action === 'air' ? keys : [])], 1 / 120);
  player.hold(['right', 'interact'], 1 / 120);
}

describe('on his way out of a window', () => {
  it.each([true, false].flatMap(glass => [-0.7, -0.4, 0, 0.3, 0.6].map(at => [glass ? 'through the glass' : 'with no glass in it', at, glass] as const)))('catches the ladder outside, %s, with space %f m past it', (_name, at, glass) => {
    const player = window({ glass });
    rush(player, at);
    player.hold('right', 0.3);
    expect(player.now.action).toBe('ladder');
    if (glass) expect(player.sim.props).toHaveLength(0);
    player.wait(1);
    expect(Math.abs(past(player))).toBeLessThan(0.05);
    expectIntact(player.frames);
    player.hold('down', 6);
    player.wait(1.5);
    expectStanding(player.now);
  });

  it.each(['lightKick', 'heavyKick'] as const)('catches it out of a flying %s', key => {
    const player = window();
    rush(player, 0.1, [key]);
    player.wait(0.3);
    expect(player.now.action).toBe('ladder');
  });

  it('swings past before he comes to rest', () => {
    const player = window({ glass: false });
    rush(player, 0);
    const off: number[] = [];
    for (let i = 0; i < 120; i++) {
      player.wait(1 / 120);
      off.push(past(player));
    }
    expect(Math.max(...off)).toBeGreaterThan(0.12);
    expect(Math.max(...off)).toBeLessThan(0.7);
    expect(Math.abs(off.at(-1)!)).toBeLessThan(0.05);
  });

  it('catches it out of a superhero drop too', () => {
    const player = window({ glass: false });
    player.hold(['right', 'run'], 1 / 120);
    while (player.now.action !== 'air') player.hold('right', 1 / 120);
    player.hold(['right', 'heavyPunch'], 1 / 120);
    expect(player.sim.stickman.untouchable).toBe(true);
    player.tap('interact');
    player.wait(0.3);
    expect(player.now.action).toBe('ladder');
    expect(player.sim.stickman.untouchable).toBe(false);
  });

  it('goes right past it without space', () => {
    const player = window();
    rush(player, -3);
    for (let i = 0; i < 240; i++) {
      player.hold('right', 1 / 120);
      expect(player.now.action).not.toBe('ladder');
    }
  });

  it('is too late once it is well behind him', () => {
    const player = window({ glass: false });
    rush(player, 1.6);
    player.wait(0.3);
    expect(player.now.action).not.toBe('ladder');
  });
});

describe('taking hold of one', () => {
  const beside = (off: number, extras: (player: Playtester) => void = () => {}): Playtester => {
    const player = new Playtester({ props: false }), { sim } = player, x = sim.stickman.ragdoll.end('torso', 'end').x - off;
    sim.build({ platforms: [{ from: x - 0.6, to: x + 5, y: FLOOR, thickness: 0.24 }], ladders: [{ x, from: 0, to: FLOOR }] });
    extras(player);
    player.wait(0.2);
    return player;
  };

  it.each([-0.55, -0.45, -0.26, 0.26, 0.45, 0.55])('works from %f m to the side of it', off => {
    const player = beside(off);
    expectIntact(player.play('interact 0.05, wait 0.6'));
    expect(player.now.action).toBe('ladder');
    expect(Math.abs(player.sim.stickman.rung!.off)).toBeLessThan(0.05);
  });

  it.each([-0.75, 0.75])('does not from %f m', off => {
    const player = beside(off);
    player.play('interact 0.05, wait 0.3');
    expect(player.now.action).toBe('idle');
  });

  it.each(['left', 'right'] as const)('lasts with %s still held, until it is pressed again', way => {
    const player = beside(-0.26);
    player.play(`${way} 0.05, ${way}+interact 0.05, ${way} 0.4`);
    expect(player.now.action).toBe('ladder');
    player.play(`wait 0.1, ${way} 0.1`);
    expect(player.now.action).not.toBe('ladder');
  });

  it('works from a crate that has ended up on top of it', () => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.build({ platforms: [{ from: -3, to: 5, y: FLOOR, thickness: 0.24 }], ladders: [{ x: X, from: 0, to: FLOOR }] });
    sim['addCrate'](X, FLOOR + 0.26, 0.5);
    const { x, y } = sim.stickman.ragdoll.centre();
    sim.stickman.ragdoll['shift'](X - x, FLOOR + 0.55);
    player.wait(0.6);
    player.frames.length = 0;
    expectStanding(player.now);
    expect(player.now.centre.y - y).toBeGreaterThan(FLOOR + 0.4);
    expectIntact(player.play('interact 0.05, wait 0.6'));
    expect(player.now.action).toBe('ladder');
    expectIntact(player.play('down 4, wait 1'));
    expectStanding(player.now);
    expect(player.now.centre.y).toBeLessThan(FLOOR / 2);
  });

  it.each(['bat', 'sword', 'shotgun'] as const)('goes down it from crates on top of it with a %s in his hand, which does not stay on them', kind => {
    const player = new Playtester({ props: false }), { sim } = player;
    sim.build({ platforms: [{ from: -3, to: 5, y: FLOOR, thickness: 0.24 }], ladders: [{ x: X, from: 0, to: FLOOR }] });
    for (const off of [-0.55, 0, 0.55]) sim['addCrate'](X + off, FLOOR + 0.26, 0.5);
    const { x } = sim.stickman.ragdoll.centre();
    sim.stickman.ragdoll['shift'](X - x, FLOOR + 0.55);
    player.wait(0.6);
    sim.stickman.take(sim['lay'](kind, X, FLOOR + 1.4));
    player.wait(0.4);
    player.play('interact 0.05, wait 0.6');
    expect(player.now.action).toBe('ladder');
    player.play('down 4, wait 1');
    expect(sim.stickman.holding?.kind).toBe(kind);
    expect(player.now.centre.y).toBeLessThan(FLOOR / 2);
  });

  it('waits its turn when a door is nearer', () => {
    let door!: Door;
    const player = beside(-0.55, ({ sim }) => { sim.doors.push(door = new Door(sim.world, sim.stickman.ragdoll.centre().x + 0.45, 0)); });
    player.play('interact 0.05, wait 0.3');
    expect(door.open).toBe(true);
    expect(player.now.action).toBe('idle');
  });
});

// with rock right next to the shaft, which he swings into on his way through
it.each([0.45, 0.6, 0.75, 0.9])('whoever is knocked off it halfway through the floor lands on the one below, with rock %f m away', gap => {
  for (const height of [3.3, 3.6, 3.9, 4.2]) for (const way of [1, -1] as const) {
    const player = below(), { sim } = player, { stickman } = sim;
    sim.build({ solids: [{ from: X + gap, to: X + 20, low: -5, high: FLOOR }] });
    climbTo(player, height);
    stickman.hurt({ damage: 1, launch: [1.5, 1], spin: 2, knockdown: true }, way, sim);
    player.hold('right', 1.5);
    player.wait(3);
    expect(player.now.centre.y).toBeGreaterThan(0);
    expect(stickman.ragdoll.ghost).toBe(false);
  }
});
