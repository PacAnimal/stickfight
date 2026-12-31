import { describe, expect, it } from 'vitest';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import type { Simulation } from '../../src/sim/simulation.ts';
import { expectIntact, expectStanding } from './helpers.ts';

const SIZE = 0.5;

function boxes(...spots: [x: number, y: number][]): Playtester {
  const player = new Playtester({ props: false });
  for (const [x, y] of spots) player.sim['addCrate'](x, y + SIZE / 2, SIZE);
  player.wait(0.5);
  return player;
}
const hips = ({ joints }: Frame): number => joints.torso.end.y;

describe.each([['right', 1], ['left', -1]] as const)('small boxes, going %s', (key, side) => {
  it.each([false, true])('goes up and over one without stopping or shoving it, running: %s', running => {
    const player = boxes([side * 2, 0]), box = player.sim.props[0]!.body, { x } = box.getPosition();
    if (running) player.tap('run');
    const frames = player.hold(key, running ? 1.4 : 3);
    expectIntact(frames);
    expect(side * player.now.centre.x).toBeGreaterThan(3);
    expect(frames.every(({ action }) => action === 'walk' || action === 'idle')).toBe(true);
    expect(Math.abs(box.getPosition().x - x)).toBeLessThan(0.05);
    const foot = Math.max(...frames.flatMap(({ joints }) => [joints.nearFoot.start.y, joints.farFoot.start.y]));
    expect(foot).toBeGreaterThan(SIZE);
    // smoothly, not in one jerk
    for (let i = 1; i < frames.length; i++) expect(Math.abs(hips(frames[i]!) - hips(frames[i - 1]!)) * 120).toBeLessThan(running ? 4 : 2.6);
    player.wait(1);
    expectStanding(player.now);
  });

  it('climbs a pile of them like stairs', () => {
    const player = boxes([side * 1.5, 0], [side * 2, 0], [side * 2, SIZE]);
    const frames = player.hold(key, 3);
    expectIntact(frames);
    expect(Math.max(...frames.map(hips))).toBeGreaterThan(1.5);
    expect(side * player.now.centre.x).toBeGreaterThan(2.4);
  });

  it('stands wherever he stops, with one foot up or both', () => {
    const ways = new Set<number>();
    for (let stop = 0.8; stop < 1.9; stop += 0.1) {
      const player = boxes([side * 2, 0]);
      for (let i = 0; i < 480 && side * player.now.centre.x < stop; i++) player.hold(key, 1 / 120);
      // still panting, which sways him a little
      player.wait(2);
      const { joints, action, velocity } = player.now, up = [joints.nearFoot, joints.farFoot].filter(({ start }) => start.y > SIZE);
      ways.add(up.length);
      expect(action, `${stop}`).toBe('idle');
      expect(Math.abs(velocity.x), `${stop}`).toBeLessThan(0.1);
      expect(hips(player.now), `${stop}`).toBeGreaterThan(0.6);
      for (const { start } of [joints.nearFoot, joints.farFoot]) expect(Math.min(Math.abs(start.y - 0.06), Math.abs(start.y - 0.06 - SIZE)), `${stop}`).toBeLessThan(0.12);
      expectIntact(player.frames);
    }
    expect(ways.has(1)).toBe(true);
  });
});

it.each([[0.4, -1], [0.4, -5], [0.5, -5]])('somebody knocked down by a box he stands on, %f m off, gets up without throwing it and him into the air', (off, push) => {
  const player = boxes([1, 0]), { sim } = player;
  sim.stickman.ragdoll['shift'](1 - sim.stickman.ragdoll.centre().x, SIZE);
  player.wait(0.8);
  const foe = sim.sendIn({ x: 1 + off, y: 0, fights: false });
  player.wait(0.3);
  foe['fall']();
  foe.ragdoll.addVelocity(push, 0);
  let highest = 0;
  for (let i = 0; i < 4 * 120; i++) {
    player.wait(1 / 120);
    highest = Math.max(highest, sim.stickman.ragdoll.velocity().y);
  }
  expect(highest).toBeLessThan(1);
  expect(sim.stickman.ragdoll.floor().height).toBeGreaterThan(SIZE * 0.9);
});

it('a big crate stays solid to somebody getting up against it, whoever stands on it', () => {
  const player = new Playtester({ props: false }), { sim } = player;
  sim['addCargo'](1, 0, 1);
  sim['addCrate'](3, SIZE / 2, SIZE);
  const foe = sim.sendIn({ x: 0, fights: false });
  player.wait(0.3);
  const [cargo, crate] = sim.props.map(({ body }) => body);
  foe['enter']('rise', 0);
  const touching = (body: typeof cargo) => ({ getFixtureA: () => foe.ragdoll.bodies.head.getFixtureList(), getFixtureB: () => body!.getFixtureList() }) as unknown as Parameters<Simulation['pries']>[0];
  for (const body of [cargo, crate]) {
    const { x, y } = body!.getPosition();
    for (const foot of ['nearFoot', 'farFoot'] as const) sim.stickman.ragdoll.bodies[foot].setPosition({ x, y: y + (body === cargo ? 0.5 : SIZE / 2) + 0.02 });
    expect(sim['pries'](touching(body)), body === cargo ? 'cargo' : 'crate').toBe(body === crate);
  }
});

it.each(['heavyKick', 'lightKick'] as const)('a box in front of him takes no %s before the foot is on its way', key => {
  const player = new Playtester({ props: false }), { sim } = player, hero = sim.stickman;
  player.wait(0.3);
  // where the knee comes up
  sim['addCrate'](hero.ragdoll.centre().x + 0.45 * hero.ragdoll.facing, 0.2, 0.4);
  player.wait(0.5);
  const phases: string[] = [];
  player.hold(key, 1 / 120);
  for (let i = 0; i < 120 && hero.attack; i++) {
    const frames = player.wait(1 / 120);
    if (frames.some(({ events }) => events.some(event => event.kind === 'hit'))) phases.push(hero.attack?.phase ?? 'none');
  }
  expect(phases).not.toContain('windUp');
});

it.each(['heavyKick', 'lightKick', 'heavyPunch'] as const)('a wall in front of him takes no %s before it is on its way', key => {
  const player = new Playtester({ props: false }), { sim } = player, hero = sim.stickman;
  player.wait(0.3);
  sim.build({ walls: [{ x: hero.ragdoll.centre().x + 0.3 * hero.ragdoll.facing, y: 0, top: 3 }] });
  player.wait(0.4);
  const phases: string[] = [];
  player.hold(key, 1 / 120);
  for (let i = 0; i < 120 && hero.attack; i++) {
    const frames = player.wait(1 / 120);
    if (frames.some(({ events }) => events.some(event => event.kind === 'hit'))) phases.push(hero.attack?.phase ?? 'none');
  }
  expect(phases).not.toContain('windUp');
});

it('a box that tumbles in between his feet while he is busy with a blow does not lift his hips up off them', () => {
  const player = new Playtester({ props: false }), { sim } = player, hero = sim.stickman;
  player.wait(0.5);
  const hips = hero.ragdoll.end('torso', 'end').y;
  // he means to stay where he is and not step onto it
  hero['survey'] = () => void (hero['footing'] = null);
  sim['addCrate'](hero.ragdoll.end('torso', 'end').x, 0.5, 0.5);
  sim.props.at(-1)!.body.setAngle(Math.PI / 4);
  let highest = 0;
  for (let i = 0; i < 0.6 * 120; i++) {
    player.hold(i % 30 === 0 ? 'lightPunch' : [], 1 / 120);
    highest = Math.max(highest, hero.ragdoll.end('torso', 'end').y - hips);
  }
  // only as far as his legs splay over it
  expect(highest).toBeLessThan(0.2);
});
