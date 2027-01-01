import { Vec2 } from 'planck';
import { place } from '../../src/sim/ragdoll.ts';
import { describe, expect, it } from 'vitest';
import { GET_UPS, KIP_UP } from '../../src/sim/getUps.ts';
import { Playtester, type Key } from '../../src/sim/playtester.ts';
import type { BoneName } from '../../src/sim/skeleton.ts';
import { STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT, type Stickman } from '../../src/sim/stickman.ts';
import { eventsOf, expectIntact, expectStanding, withProps } from './helpers.ts';

// metres from where his hips are over the floor, and radians
const ON_HIS_HEAD: Record<BoneName, [number, number, number]> = {
  torso: [0.008, 0.633, -3.112], head: [-0.122, 0.2, -3.872],
  nearThigh: [-0.096, 0.758, -0.561], nearShin: [-0.172, 0.806, -3.242], nearFoot: [-0.196, 1.08, -2.604],
  farThigh: [-0.094, 0.757, -0.55], farShin: [-0.166, 0.803, -3.255], farFoot: [-0.193, 1.073, -2.524],
  nearUpperArm: [-0.153, 0.375, -1.692], nearForearm: [-0.372, 0.232, -0.297], farUpperArm: [-0.132, 0.271, -1.058], farForearm: [-0.442, 0.13, -1.229],
};

const BLOW = { damage: 1, launch: [1.5, 3] as [number, number], spin: 4, knockdown: true };

// knocked onto his back, head away from the blow
function floored(direction: 1 | -1, seed = 1): Playtester {
  const player = new Playtester({ props: false, seed });
  player.wait(0.3);
  player.sim.stickman.hurt(BLOW, direction, player.sim);
  while (!player.sim.stickman.ragdoll.lying) player.wait(0.05);
  player.wait(0.5);
  return player;
}

const headSide = ({ sim: { stickman: { ragdoll } } }: Playtester): number => Math.sign(ragdoll.end('head', 'end').x - ragdoll.end('torso', 'end').x);

describe.each([1, -1] as const)('knocked down towards %d', direction => {
  it.each(['up', 'left', 'right'] as const)('gets up both ways with %s', key => {
    for (const again of [false, true]) {
      const player = floored(direction);
      if (again) {
        player.play(`${key} 0.3, wait 2`);
        player.sim.stickman.hurt(BLOW, direction, player.sim);
        while (!player.sim.stickman.ragdoll.lying) player.wait(0.05);
        player.wait(0.5);
      }
      expect(player.now.action).toBe('down');
      player.hold(key, 0.3);
      expect(player.now.action).toBe('rise');
      player.wait(2.5);
      expectIntact(player.frames);
      expectStanding(player.now);
    }
  });
});

it('gets up differently depending on the push, and not the same way twice', () => {
  const drawings = (key: Key, times: number): string[] => {
    const player = floored(1), seen: string[] = [];
    for (let i = 0; i < times; i++) {
      player.hold(key, 0.3);
      seen.push(JSON.stringify(player.now.target));
      player.wait(2);
      player.sim.stickman.hurt(BLOW, 1, player.sim);
      while (!player.sim.stickman.ragdoll.lying) player.wait(0.05);
      player.wait(0.5);
    }
    return seen;
  };
  const all = (['up', 'left', 'right'] as const).flatMap(key => drawings(key, 2));
  expect(new Set(all).size).toBe(6);
});

it('rolls away over his head, or comes up towards his feet', () => {
  const moved = (towards: 'head' | 'feet', seed: number): number => {
    const player = floored(1, seed), side = headSide(player), { x } = player.now.centre;
    player.hold((side === 1) === (towards === 'head') ? 'right' : 'left', 0.05);
    player.wait(1.5);
    return side * (player.now.centre.x - x);
  };
  expect(GET_UPS.head[0]!.travel).toBeLessThan(0);
  // each seed picks its own way up
  const furthest = (towards: 'head' | 'feet'): number => Math.max(...[1, 2, 3, 4, 5, 6].map(seed => moved(towards, seed)));
  expect(furthest('head')).toBeGreaterThan(furthest('feet') + 0.4);
});

it('stays down a while if nobody pushes, then gets up by himself', () => {
  const player = floored(1);
  player.wait(0.5);
  expect(player.now.action).toBe('down');
  player.wait(4);
  expectStanding(player.now);
});

it('gets up with somebody standing over him', () => {
  const player = new Playtester({ props: false, enemy: { x: 1.2, fights: true } });
  player.wait(12);
  const downs = player.frames.filter((f, i, all) => f.action === 'rise' && all[i - 1]!.action === 'down').length;
  expect(downs).toBeGreaterThan(0);
  expect(player.frames.filter((f, i, all) => f.action !== 'rise' && all[i - 1]?.action === 'rise').length).toBeGreaterThan(0);
  expectIntact(player.frames);
});

describe('a flying crate', () => {
  const struckAt = (speed: number): Playtester => {
    const player = withProps(), { body } = player.sim.props.find(p => p.kind === 'crate')!;
    player.goTo(1.75);
    player.wait(1.5);
    place(body, new Vec2(2.45, 1.1), 0);
    body.setLinearVelocity(new Vec2(-speed, 1));
    player.wait(1);
    return player;
  };

  it('only nudges him when it is slow', () => {
    const player = struckAt(1.4);
    expect(player.frames.some(f => f.action === 'hurt' || f.action === 'down')).toBe(false);
  });

  it('staggers him when it is fast', () => {
    const player = struckAt(4.4);
    expect(player.frames.some(f => f.action === 'hurt')).toBe(true);
    expect(player.frames.some(f => f.action === 'down')).toBe(false);
    expect(player.now.health).toBeLessThan(100);
    expect(eventsOf(player.frames, 'thud').some(e => e.material === 'wood')).toBe(true);
  });

  it('floors him when it is faster still', () => {
    const player = struckAt(10), { x } = player.frames.at(-120)!.centre;
    expect(player.frames.some(f => f.action === 'down')).toBe(true);
    expect(player.now.centre.x).toBeLessThan(x - 0.5);
    player.wait(5);
    expectIntact(player.frames);
    expectStanding(player.now);
  });
});

it('gets off a pile of crates he was thrown onto', () => {
  const player = withProps();
  player.goTo(4.4);
  player.sim.stickman.hurt({ damage: 1, launch: [1.5, 4.5], spin: 4, knockdown: true }, 1, player.sim);
  player.wait(8);
  // another crate may come down on him afterwards
  expect(player.frames.some(({ action }, i) => action === 'idle' && player.frames[i - 1]?.action === 'rise')).toBe(true);
  expectIntact(player.frames);
});

it('is back on his feet sooner than they are', () => {
  const seconds = (hero: boolean): number => {
    const player = new Playtester({ props: false }), { sim } = player, figure = hero ? sim.stickman : sim.sendIn({ x: 3, fights: false });
    player.wait(0.3);
    figure.hurt(BLOW, 1, sim);
    while (!figure.ragdoll.lying) player.hold(hero ? 'up' : [], 1 / 120);
    const from = player.now.time;
    while (figure.floored || figure.action === 'rise') player.hold(hero ? 'up' : [], 1 / 120);
    return player.now.time - from;
  };
  expect(seconds(true)).toBeLessThan(1);
  expect(seconds(false)).toBeGreaterThan(2);
});

describe.each([1, -1] as const)('a direction and a kick on the floor, knocked towards %d', direction => {
  const kickedUp = (towards: 'head' | 'feet', kick: Key, late = 0): { player: Playtester; foe: Stickman; before: number } => {
    const player = floored(direction), side = headSide(player) * (towards === 'head' ? 1 : -1), key: Key = side === 1 ? 'right' : 'left';
    const foe = player.sim.sendIn({ x: player.now.centre.x + side * (towards === 'head' ? 0.75 : 1.2), fights: false }), before = foe.health;
    if (late) player.hold(key, late);
    player.hold([key, kick], 0.2);
    return { player, foe, before };
  };

  it.each([['head', 'heavyKick'], ['head', 'lightKick'], ['feet', 'heavyKick'], ['feet', 'lightKick']] as const)('kicks whoever stands by his %s with %s, and lands on his feet', (towards, kick) => {
    const { player, foe, before } = kickedUp(towards, kick);
    player.wait(2.5);
    expect(eventsOf(player.frames, 'hit')).toHaveLength(1);
    expect(foe.health).toBeLessThan(before);
    expectIntact(player.frames);
    expectStanding(player.now);
  });

  it('takes the kick a moment late too', () => {
    const { player } = kickedUp('head', 'heavyKick', 0.05);
    player.wait(1);
    expect(eventsOf(player.frames, 'hit')).toHaveLength(1);
  });
});

it('hits nobody when he just gets up', () => {
  const player = floored(1), side = headSide(player);
  player.sim.sendIn({ x: player.now.centre.x + side * 0.75, fights: false });
  player.hold(side === 1 ? 'right' : 'left', 0.2);
  player.wait(1.5);
  expect(eventsOf(player.frames, 'hit')).toHaveLength(0);
});

it('somebody propped up on something does not glide off across the floor, and gets up in the end', () => {
  const { sim } = new Playtester({ props: false, enemy: { x: 3, fights: false } }), { figure } = sim.crew[0]!, { ragdoll } = figure, { torso } = ragdoll.bodies, from = ragdoll.centre().x;
  figure['fall']();
  let furthest = 0;
  for (let i = 0; i < 8 / STEP && (figure.action as string) !== 'idle'; i++) {
    const { y } = torso.getPosition();
    if (y < 0.9) torso.applyForceToCenter({ x: 0, y: 0.95 * ragdoll.mass * 9.81 * (y < 0.75 ? 1.2 : 1) }, true);
    sim.step(NO_INPUT);
    furthest = Math.max(furthest, Math.abs(ragdoll.centre().x - from));
  }
  expect(figure.action).toBe('idle');
  expect(furthest).toBeLessThan(1.5);
});

it('somebody propped up and slipping along at a crawl comes to a stop and gets up', () => {
  const { sim } = new Playtester({ props: false, enemy: { x: 3, fights: false } }), { figure } = sim.crew[0]!, { ragdoll } = figure, { torso } = ragdoll.bodies;
  figure['fall']();
  let gliding = 0;
  for (let i = 0; i < 8 / STEP && (figure.action as string) !== 'idle'; i++) {
    const { y } = torso.getPosition();
    if (y < 0.9) torso.applyForceToCenter({ x: 0, y: 0.95 * ragdoll.mass * 9.81 * (y < 0.75 ? 1.2 : 1) }, true);
    // still slipping along from the fall, until he has a hold on the floor again
    if (figure.action === 'down' && ragdoll['slippery'] && i > 0.1 / STEP) for (const body of ragdoll['parts']) body.setLinearVelocity({ x: 0.65, y: body.getLinearVelocity().y });
    sim.step(NO_INPUT);
    if (figure.action === 'down' && ragdoll.velocity().x > 0.4) gliding += STEP;
  }
  expect(figure.action).toBe('idle');
  expect(gliding).toBeLessThan(4);
});

it('somebody down but propped up on his slippery legs does not glide along on them', () => {
  const { sim } = new Playtester({ props: false, enemy: { x: 3, fights: false } }), { figure } = sim.crew[0]!, { ragdoll } = figure;
  figure['fall']();
  for (let i = 0; i < 1.2 / STEP; i++) sim.step(NO_INPUT);
  ragdoll['shift'](0, 0.3);
  for (const body of ragdoll['parts']) body.setLinearVelocity({ x: 0.6, y: 0 });
  let slid = 0;
  for (let i = 0; i < 1 / STEP && figure.action === 'down'; i++) {
    // his upper body held up at the height it was, so that only his legs are on the floor
    const middle = ragdoll.centre().y;
    for (const body of [ragdoll.bodies.torso, ragdoll.bodies.head, ragdoll['belly']]) body.applyForceToCenter({ x: 0, y: body.getMass() * (9.81 * 2 + 300 * (0.46 - middle) - 40 * ragdoll.velocity().y) }, true);
    ragdoll['slippery'] = true;
    const before = ragdoll.centre().x;
    sim.step(NO_INPUT);
    slid += Math.abs(ragdoll.centre().x - before);
  }
  // at 0.6 m/s he would be 0.4 m on
  expect(slid).toBeLessThan(0.3);
});

it.each([[-0.6, -0.36, true], [0.6, 0.36, true], [-0.6, 0, false], [-0.6, -1.2, false]])('on the stairs, going %f, %f is going along the floor: %s', (x, y, along) => {
  const { sim } = new Playtester({ props: false, enemy: { x: 6, fights: false } }), { figure } = sim.crew[0]!, { ragdoll } = figure;
  sim.build({ stairs: [{ from: 1, to: 5.5, low: 0, high: 2.7, up: 1, steps: 15 }], grounds: [{ from: 5.5, to: 15, y: 2.7 }] });
  ragdoll['shift'](3.3 - ragdoll.centre().x, 1.4 - ragdoll.floor().height + 0.1);
  expect(figure['alongFloor'](x, y)).toBe(along);
});

it('a dead man on the stairs does not slide down them', () => {
  const { sim } = new Playtester({ props: false, enemy: { x: 6, fights: false } }), { figure } = sim.crew[0]!, { ragdoll } = figure;
  sim.build({ stairs: [{ from: 1, to: 5.5, low: 0, high: 2.7, up: 1, steps: 15 }], grounds: [{ from: 5.5, to: 15, y: 2.7 }] });
  ragdoll['shift'](3.3 - ragdoll.centre().x, 1.4 - ragdoll.floor().height + 0.1);
  figure.hurt({ damage: 999, launch: [0, 0], spin: 0, knockdown: true }, 1, sim);
  for (let i = 0; i < 1 / STEP; i++) sim.step(NO_INPUT);
  const start = ragdoll.centre().x;
  // until he is laid to rest
  for (let i = 0; i < 1.5 / STEP; i++) sim.step(NO_INPUT);
  expect(start - ragdoll.centre().x).toBeLessThan(0.2);
});

it.each([[0.6, 1, 0.1, 2], [0.6, -1, 0.6, -2], [0.3, -1, 0.3, 0]])('a dead man by a step %f high does not slide off from where he fell (side %i, %f away, pushed %f)', (step, side, off, push) => {
  const { sim } = new Playtester({ props: false });
  sim.build({ grounds: side > 0 ? [{ from: 3 + off, to: 9, y: step }] : [{ from: -2, to: 3 - off, y: step }] });
  sim.stickman.ragdoll['shift'](-6 - sim.stickman.ragdoll.centre().x, 0);
  const foe = sim.sendIn({ x: 3, fights: false });
  for (let i = 0; i < 0.4 / STEP; i++) sim.step(NO_INPUT);
  foe['fall']();
  foe.health = 0;
  foe.ragdoll.addVelocity(push, 0);
  let settled: number | null = null, furthest = 0;
  for (let i = 0; i < 5 / STEP; i++) {
    sim.step(NO_INPUT);
    // the dead stay where they are for this
    for (const member of sim.crew) member.deadSeconds = 0;
    const { x, y } = foe.ragdoll.velocity();
    if (settled === null && i > 0.5 / STEP && Math.hypot(x, y) < 0.15) settled = foe.ragdoll.centre().x;
    if (settled !== null) furthest = Math.max(furthest, Math.abs(foe.ragdoll.centre().x - settled));
  }
  expect(settled).not.toBeNull();
  // tipping over from where he leans on it, and no more
  expect(furthest).toBeLessThan(0.5);
});

it('whoever is still lying there when he should be up stays down and tries again, rather than be lifted off the floor', () => {
  const { sim } = new Playtester({ props: false }), foe = sim.sendIn({ x: 3, fights: false });
  for (let i = 0; i < 1 / STEP; i++) sim.step(NO_INPUT);
  foe['fall']();
  for (let i = 0; i < 1 / STEP; i++) sim.step(NO_INPUT);
  foe['startGetUp'](NO_INPUT, sim);
  // it goes wrong
  while (foe['actionTime'] < foe['getUp'].seconds - 2 * STEP && foe.action === 'rise') {
    for (const body of foe.ragdoll.all()) body.setLinearVelocity(new Vec2(0, -1));
    sim.step(NO_INPUT);
  }
  for (let i = 0; i < 4; i++) sim.step(NO_INPUT);
  expect(foe.action).toBe('down');
  for (let i = 0; i < 6 / STEP; i++) sim.step(NO_INPUT);
  expect(foe.action).toBe('idle');
  expect(foe.ragdoll.end('torso', 'end').y).toBeGreaterThan(0.6);
});

it.each([1, -1] as const)('whoever lands balanced on his head and his arms goes over, and does not slide off like that (facing %i)', facing => {
  const { sim } = new Playtester({ props: false }), foe = sim.sendIn({ x: 3, fights: false }), { ragdoll } = foe;
  for (let i = 0; i < 1 / STEP; i++) sim.step(NO_INPUT);
  if (ragdoll.facing !== facing) foe.ragdoll.turn();
  foe['fall']();
  const { height } = ragdoll.floor(), at = { ...ON_HIS_HEAD, belly: ON_HIS_HEAD.torso };
  for (const body of ragdoll.all()) {
    const [x, y, angle] = at[(Object.keys(ragdoll.bodies) as BoneName[]).find(bone => ragdoll.bodies[bone] === body) ?? 'belly'];
    place(body, new Vec2(3 + x * facing, height + y), angle * facing);
    body.setLinearVelocity(new Vec2(0, 0));
    body.setAngularVelocity(0);
  }
  let slid = 0;
  for (let i = 0; i < 1 / STEP && ragdoll.end('torso', 'end').y - height > 0.6; i++) {
    sim.step(NO_INPUT);
    slid = Math.abs(ragdoll.end('head', 'end').x - 3);
  }
  expect(ragdoll.end('torso', 'end').y - height).toBeLessThan(0.6);
  expect(slid).toBeLessThan(0.45);
});

// on his behind there, both legs out in front of him
function seat({ ragdoll }: Stickman, x: number, y: number): void {
  const hips = ragdoll.end('torso', 'end'), over = x - hips.x, drop = y + 0.08 - hips.y;
  for (const body of ragdoll.all()) {
    const bone = (Object.keys(ragdoll.bodies) as BoneName[]).find(name => ragdoll.bodies[name] === body), along = bone?.endsWith('Thigh') ? 0.18 : bone?.endsWith('Shin') ? 0.55 : bone?.endsWith('Foot') ? 0.8 : null;
    const at = body.getPosition();
    if (along === null) place(body, new Vec2(at.x + over, at.y + drop), body.getAngle());
    else place(body, new Vec2(x + along, y + 0.08), Math.PI / 2);
  }
}

it.each([['the floor', 0], ['the edge of something', 2]] as const)('whoever lands on his behind on %s is down, and does not shoot up onto his feet', (_, y) => {
  const { sim } = new Playtester({ props: false }), edge = 3;
  if (y > 0) sim.build({ platforms: [{ from: -4, to: edge, y, thickness: 0.24 }] });
  const foe = sim.sendIn({ x: 2, y: y + 1.3, fights: false }), { ragdoll } = foe;
  for (let i = 0; i < 1.5 / STEP; i++) sim.step(NO_INPUT);
  if (ragdoll.facing < 0) ragdoll.turn();
  foe['enter']('land', 0);
  // over the edge, if there is one
  seat(foe, edge + 0.1, y);
  sim.step(NO_INPUT);
  sim.step(NO_INPUT);
  expect(foe.action).toBe('down');
});

it.each([['on the floor', 0, false], ['one foot on something low', 0.12, false], ['dragging a leg', 0, true]] as const)('whoever walks on from deep in his knees, %s, does not take off', (_, high, lame) => {
  const player = new Playtester({ props: false }), { sim } = player, { stickman } = sim, { ragdoll } = stickman, { x } = ragdoll.centre();
  if (high > 0) sim.build({ grounds: [{ from: x + 0.1, to: x + 3, y: high }] });
  if (lame) stickman.lame = { side: 'near', drags: true };
  player.play('down 0.6');
  expect(ragdoll.end('torso', 'end').y).toBeLessThan(0.6);
  for (let i = 0; i < 0.5 / STEP; i++) {
    sim.step({ ...NO_INPUT, right: true });
    expect(stickman.action).not.toBe('air');
    expect(ragdoll.velocity().y).toBeLessThan(2.6);
  }
  expect(ragdoll.end('torso', 'end').y).toBeGreaterThan(0.7);
});

it.each(['idle', 'walk', 'duck'] as const)('whoever sits on the floor when he should %s gets up from there', action => {
  const player = new Playtester({ props: false }), { stickman } = player.sim, { ragdoll } = stickman;
  player.wait(0.5);
  stickman['enter'](action, 0);
  let down = false;
  for (let i = 0; i < 0.6 / STEP; i++) {
    // held there by whatever he has got tangled up with
    if (!down) {
      for (const body of ragdoll.all()) body.setLinearVelocity(new Vec2(0, 0));
      seat(stickman, 0, 0);
    }
    player.sim.step({ ...NO_INPUT, right: action === 'walk', down: action === 'duck' });
    down ||= stickman.action === 'down';
  }
  expect(down).toBe(true);
});

it('kips up off his shoulders: curled up with both legs in the air, and then up onto his feet', () => {
  let kipped = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const player = floored(1, seed), { stickman } = player.sim, { ragdoll } = stickman;
    player.hold('up', 0.05);
    if (stickman['getUp'].drawings !== KIP_UP.drawings) continue;
    kipped++;
    let curled = -1, flew = -1;
    for (let i = 0; stickman.action === 'rise' && i < 200; i++) {
      const shoulders = ragdoll.end('torso', 'start').y, hips = ragdoll.end('torso', 'end').y, feet = Math.min(ragdoll.end('nearFoot', 'end').y, ragdoll.end('farFoot', 'end').y), { nearThigh, nearShin } = ragdoll.pose();
      if (shoulders < 0.35 && hips > shoulders && feet > shoulders + 0.3 && Math.abs(nearThigh - nearShin) > 60) curled = i;
      // both feet and his shoulders off the floor at once
      if (shoulders > 0.45 && feet > 0.15 && hips > 0.4) flew = i;
      player.wait(STEP);
    }
    expect(curled, `seed ${seed}`).toBeGreaterThan(-1);
    expect(flew, `seed ${seed}`).toBeGreaterThan(curled);
    player.wait(1);
    expectStanding(player.now);
  }
  expect(kipped).toBeGreaterThan(0);
});
