import { Vec2, type Body } from 'planck';
import { describe, expect, it } from 'vitest';
import { ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { PLUNGES, plungesWith, type Plunge } from '../../src/sim/plunges.ts';
import { STEP, type Simulation } from '../../src/sim/simulation.ts';
import { NO_INPUT, type Input, type Stickman } from '../../src/sim/stickman.ts';
import { describe as say, JankWatch } from '../../tools/jank.ts';
import type { SimEvent } from '../../src/sim/events.ts';

const EDGE = 2, UP = 3.4;
const CROWD = [0.6, 1.3, 2.1, 2.8];
const KEYS = ['down', 'lightPunch', 'heavyPunch', 'lightKick', 'heavyKick'] as const;
const WEAPONS = [null, ...Object.keys(ITEMS) as ItemKind[]];

interface Scene { sim: Simulation; hero: Stickman; foes: Stickman[]; watch: JankWatch; events: SimEvent[] }

const planOf = (hero: Stickman): Plunge | null => (hero as unknown as { plunge: { plan: Plunge } | null }).plunge?.plan ?? null;

// him up on a slab near the edge, or on the ground, and people below in front of it
function above({ armed = null, crowd = CROWD, up = UP, fights = false }: { armed?: ItemKind | null; crowd?: number[]; up?: number; fights?: boolean } = {}): Scene {
  const { sim } = new Playtester({ props: false, level: true, seed: 3 }), hero = sim.stickman, y = hero.ragdoll.floor().height;
  (sim as unknown as { posts: unknown[] }).posts = [];
  sim.crew.length = 0;
  if (up > 0) sim.build({ platforms: [{ from: EDGE - 6, to: EDGE, y: y + up, thickness: 0.24 }], ledges: [{ x: EDGE, y: y + up, side: -1, wall: false }] });
  hero.ragdoll['shift'](EDGE - 1.1 - hero.ragdoll.end('torso', 'end').x, up);
  if (armed) hero.take(sim['lay'](armed, 0));
  for (let i = 0; i < 40; i++) sim.step(NO_INPUT);
  const foes = crowd.map(x => sim.sendIn({ x: EDGE + x, y: y + 1, alert: true, fights }));
  for (let i = 0; i < 30; i++) sim.step(NO_INPUT);
  return { sim, hero, foes, watch: new JankWatch(), events: [] };
}

function step({ sim, watch, events }: Scene, keys: Partial<Input> = {}): void {
  sim.step({ ...NO_INPUT, ...keys });
  watch.look(sim);
  events.push(...sim.events);
}

// over the edge, and that key once he is in the air. gives the move he does, if any
function drop(scene: Scene, key: typeof KEYS[number] | null, { run = false, seconds = 4 }: { run?: boolean; seconds?: number } = {}): Plunge | null {
  const { hero } = scene;
  let plan: Plunge | null = null, down = false;
  for (let i = 0; i < seconds / STEP; i++) {
    const { x } = hero.ragdoll.end('torso', 'end'), falling = hero.action === 'air';
    down ||= falling;
    step(scene, plan ? {} : { right: true, run: run && i === 0, up: run && x > EDGE - 0.5 && !down, ...(key && { [key]: falling && i % 4 === 0 }) });
    plan ??= planOf(hero);
    if (plan ? !planOf(hero) : !key && down && hero.action !== 'air') break;
  }
  return plan;
}

// whatever the dice say, it is that one
function always(hero: Stickman, plan: Plunge): void {
  const dice = hero as unknown as { pick: (choices: readonly unknown[], ...more: unknown[]) => unknown }, pick = dice.pick.bind(hero);
  dice.pick = (choices, ...more) => choices.includes(plan) ? plan : pick(choices, ...more);
}

const EVERY = PLUNGES.flatMap(plan => (plan.arms === 'any' ? WEAPONS : plan.arms ?? [null]).map(armed => [plan.name, armed ?? 'nothing', plan, armed] as const));

describe.each(EVERY)('%s, with %s', (_name, _armed, plan, armed) => {
  // what goes with anything is only tried from a walk without
  const walks = !plan.flies && (plan.arms !== 'any' || !armed);
  it.each([...(walks ? [['walking off', false] as const] : []), ['with a running jump', true] as const])('comes down on a crowd, %s, and gets up without a scratch', (_how, run) => {
    const scene = above({ armed }), { hero, foes, watch, events } = scene;
    always(hero, plan);
    expect(drop(scene, plan.key, { run })).toBe(plan);
    expect(foes.filter(({ dead, health }) => dead || health < 100).length).toBeGreaterThanOrEqual(2);
    const slams = events.filter(({ kind }) => kind === 'slam');
    expect(slams).toHaveLength(1);
    expect(slams[0]!.y).toBeLessThan(hero.ragdoll.floor().height + 0.1);
    expect(slams[0]!.strength).toBeGreaterThan(4);
    expect(hero.health).toBe(100);
    expect(say(watch.found)).toEqual([]);
    expect(hero.ragdoll.lost).toEqual([]);
    for (let i = 0; i < 1 / STEP; i++) step(scene);
    expect(hero.action).toBe('idle');
  });
});

describe('which one it is', () => {
  it.each(WEAPONS.flatMap(armed => KEYS.map(key => [armed ?? 'nothing', key, armed] as const)))('has one with %s and %s, also from low down and with nobody there', (_name, key, armed) => {
    for (const setting of [{ up: 1.7 }, { crowd: [] }, {}]) {
      const plan = drop(above({ armed, ...setting }), key);
      expect(plan, JSON.stringify(setting)).not.toBeNull();
      expect(plungesWith(armed, key)).toContain(plan);
    }
  });

  it('is a knee in the floor for down, on any jump', () => {
    const scene = above({ up: 0, crowd: [] }), { hero } = scene;
    for (let i = 0; i < 0.3 / STEP; i++) step(scene, { up: i < 12 });
    step(scene, { down: true });
    expect(planOf(hero)?.key).toBe('down');
    for (let i = 0; i < 2 / STEP; i++) step(scene);
    expect(scene.events.some(({ kind }) => kind === 'slam')).toBe(true);
    expect(hero.action).toBe('idle');
  });

  it.each(['lightPunch', 'heavyPunch', 'lightKick', 'heavyKick'] as const)('leaves %s in an ordinary jump alone', key => {
    const scene = above({ up: 0, crowd: [] });
    for (let i = 0; i < 1 / STEP; i++) {
      step(scene, { up: i < 12, [key]: scene.hero.action === 'air' && i % 20 === 0 });
      expect(planOf(scene.hero)).toBeNull();
    }
  });

  it.each(['lightKick', 'heavyPunch'] as const)('takes over from the kick he was already in the middle of, with %s', key => {
    const scene = above(), { hero } = scene;
    while (hero.action !== 'air') step(scene, { right: true });
    hero.attack = { ...hero['newAttack']('lightKick'), strikes: [hero['strikeWith']('lightKick')] };
    step(scene, { [key]: true });
    expect(planOf(hero)?.key).toBe(key);
  });

  it('is never the same few over and over', () => {
    const names = new Set<string>(), scene = above({ crowd: [] }), { hero } = scene, y = hero.ragdoll.end('torso', 'end').y;
    for (let i = 0; i < 4; i++) {
      names.add(drop(scene, 'down')!.name);
      hero.ragdoll['shift'](EDGE - 1.1 - hero.ragdoll.end('torso', 'end').x, y - hero.ragdoll.end('torso', 'end').y);
      for (let j = 0; j < 40; j++) step(scene);
    }
    expect(names.size).toBe(4);
  });
});

describe('safety', () => {
  it('does nothing by itself', () => {
    const scene = above();
    expect(drop(scene, null)).toBeNull();
    expect(scene.events.some(({ kind }) => kind === 'slam')).toBe(false);
  });

  it.each(KEYS)('nobody touches him from %s until he is on his feet', key => {
    const scene = above({ fights: true }), { hero } = scene;
    while (!planOf(hero)) step(scene, { right: true, [key]: hero.action === 'air' });
    while (planOf(hero)) {
      hero.shot('head', hero.ragdoll.bodies.head, 1, scene.sim);
      hero.hurt({ damage: 50, launch: [3, 3], spin: 0, knockdown: true }, 1, scene.sim);
      step(scene);
    }
    expect(hero.dead).toBe(false);
    expect(hero.health).toBe(100);
  });

  it('goes through bullets', () => {
    const scene = above({ crowd: [4] }), { hero, sim } = scene;
    while (!planOf(hero)) step(scene, { right: true, down: hero.action === 'air' });
    const { x, y } = hero.aimPoint('chest'), from = new Vec2(x + 0.8, y), hit = (): Body | null => sim['trace'](from, from, new Vec2(-1, 0), null, true, false, false, false).body;
    expect(hit() && hero.ragdoll.has(hit()!)).toBeFalsy();
  });

  it('is hurt like anybody else afterwards', () => {
    const scene = above({ crowd: [] });
    drop(scene, 'down');
    scene.hero.hurt({ damage: 10, launch: [1, 0], spin: 0, knockdown: false }, 1, scene.sim);
    expect(scene.hero.health).toBe(90);
  });
});
