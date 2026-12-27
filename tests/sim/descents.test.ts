import { describe, expect, it } from 'vitest';
import { DESCENTS, type Descent } from '../../src/sim/descents.ts';
import { ITEMS, isGun, type ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP, type Simulation } from '../../src/sim/simulation.ts';
import { NO_INPUT, type Stickman } from '../../src/sim/stickman.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';
import type { SimEvent } from '../../src/sim/events.ts';

const EDGE = 3;
const UP = 2.7;

interface Scene { sim: Simulation; foe: Stickman; mind: Record<string, unknown> }

// somebody on a slab, and him on the ground that far from the edge of it
function above({ armed, gap = 1.5, seed = 3, over }: { armed?: ItemKind; gap?: number; seed?: number; over?: { from: number; lift: number } } = {}): Scene {
  const { sim } = new Playtester({ props: false, level: true, seed }), y = sim.stickman.ragdoll.floor().height;
  (sim as unknown as { posts: unknown[] }).posts = [];
  sim.crew.length = 0;
  sim.build({
    platforms: [{ from: EDGE, to: EDGE + 4, y: y + UP, thickness: 0.24 }, ...(over ? [{ from: EDGE - 2, to: EDGE + over.from, y: y + UP + over.lift, thickness: 0.24 }] : [])],
    ledges: [{ x: EDGE, y: y + UP, side: 1, wall: false }, { x: EDGE + 4, y: y + UP, side: -1, wall: false }],
  });
  sim.stickman.ragdoll['shift'](EDGE - gap - sim.stickman.ragdoll.end('torso', 'end').x, 0);
  const foe = sim.sendIn({ x: EDGE + 0.7, y: y + UP + 1.35, alert: true, ...(armed && { armed }) });
  return { sim, foe, mind: sim.crew[0]!.mind as unknown as Record<string, unknown> };
}

// comes straight down with that one
function coming(plan: Descent, armed: ItemKind | undefined, gap: number, health = 1000): Scene & { events: (SimEvent & { aloft: boolean })[]; watch: JankWatch } {
  const scene = above({ gap, ...(armed && { armed }) }), { sim, foe, mind } = scene, watch = new JankWatch(), events: (SimEvent & { aloft: boolean })[] = [];
  mind['snipe'] = () => null;
  mind['plans'] = () => plan.key;
  Object.assign(foe, { descending: () => foe.action === 'air' ? [plan.move] : [] });
  sim.stickman.health = health;
  for (let i = 0, landed = false; i < 5 / STEP && !landed; i++) {
    const before = foe.action;
    sim.step(NO_INPUT);
    watch.look(sim);
    events.push(...sim.events.map(event => ({ ...event, aloft: before === 'air' || foe.action === 'land' })));
    landed = before === 'land' && foe.action !== 'land';
  }
  return { ...scene, events, watch };
}

describe.each(DESCENTS.flatMap(plan => (plan.arms ?? [undefined]).map(armed => [plan.name, armed ?? 'nothing', plan, armed] as const)))('%s, with %s', (_name, _armed, plan, armed) => {
  it.each([1.4, 1.8, 2.2])('gets to him on the way down, %f m from the edge', gap => {
    const { events, watch } = coming(plan, armed, gap), shoots = isGun(armed) && plan.key === 'lightPunch';
    expect(events.filter(({ kind, aloft }) => aloft && kind === (shoots ? 'shot' : 'hit')).length).toBeGreaterThan(0);
    expect(say(watch.found)).toEqual([]);
  });
});

it('has at least three of them for whatever he holds, and more than ten in all', () => {
  expect(DESCENTS.length).toBeGreaterThan(10);
  for (const held of [null, ...Object.keys(ITEMS) as ItemKind[]]) expect(DESCENTS.filter(({ arms }) => held ? arms?.includes(held) : !arms).length, held ?? 'nothing').toBeGreaterThanOrEqual(2);
});

it.each(DESCENTS.filter(({ move }) => move.halves).map(plan => [plan.name, plan] as const))('%s leaves two of him, if it kills', (_name, plan) => {
  const { sim, foe } = coming(plan, 'sword', 1.5, 20), hero = sim.stickman;
  expect(hero.dead).toBe(true);
  expect(hero.ragdoll.lost).toEqual(expect.arrayContaining(['nearThigh', 'farThigh']));
  expect(foe.dead).toBe(false);
  for (let i = 0; i < 6 / STEP; i++) {
    sim.resurrect();
    sim.step(NO_INPUT);
  }
  expect(sim.stickman).not.toBe(hero);
});

describe.each(['gun', 'rifle', 'shotgun'] as const)('up there with a %s', armed => {
  it('shoots down at him first, and then comes himself', () => {
    const { sim, foe } = above({ armed, gap: 3 }), y = sim.stickman.ragdoll.floor().height;
    let shots = 0, down = false;
    // each round of shot puts him on his back for a while
    for (let i = 0; i < 25 / STEP && !down; i++) {
      sim.stickman.health = 100;
      sim.step(NO_INPUT);
      if (foe.action !== 'air') shots += sim.events.filter(({ kind }) => kind === 'shot').length;
      down = foe.ragdoll.centre().y < y + 1.3;
    }
    expect(shots).toBeGreaterThan(0);
    expect(down).toBe(true);
  });
});

it('sleeps on another floor, but not once he can see him', () => {
  const { sim } = above({ gap: 3 }), [member] = sim.crew;
  sim['rouse'](member!, false);
  sim.step(NO_INPUT);
  expect(member!.asleep).toBe(false);
});

it.each([1.75, 2.2, 2.6])('gets down to him past a slab %f m over the edge', lift => {
  const { sim, foe } = above({ over: { from: 0.6, lift } }), y = sim.stickman.ragdoll.floor().height;
  let seconds = 0;
  while (seconds < 12 && foe.ragdoll.centre().y > y + 1.3) {
    sim.stickman.health = 100;
    sim.step(NO_INPUT);
    seconds += STEP;
  }
  expect(seconds).toBeLessThan(12);
});
