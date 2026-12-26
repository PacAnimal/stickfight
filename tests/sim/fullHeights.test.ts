import { describe, expect, it } from 'vitest';
import { ascending, holdAt, TOPS, type Ascent, type Climbing, type Start, type Top } from '../../src/sim/ascents.ts';
import type { ItemKind } from '../../src/sim/items.ts';
import { Playtester, type Frame, type Key } from '../../src/sim/playtester.ts';
import type { Simulation } from '../../src/sim/simulation.ts';
import type { Stickman } from '../../src/sim/stickman.ts';
import { BONE_NAMES } from '../../src/sim/skeleton.ts';
import { describe as told, JankWatch } from '../../tools/jank.ts';
import { eventsOf, expectIntact, highest } from './helpers.ts';

const EDGE = 3;
const HEIGHTS = [1.5, 1.7, 2, 2.3, 2.6, 3, 3.2];
// how far a hand may slip, and a toe that is about to push off or has just landed
const SLIPS = { hand: 0.15, toe: 0.25 };
// for the muscles to catch up with the drawing
const SETTLING = 0.07;
// what a limb may dip into the corner on its way round it, and for how long
const DIPS = { depth: 0.1, seconds: 0.06 };

interface Climber { hold: { climb: Ascent | null; tempo: number } | null; actionTime: number; ragdoll: Stickman['ragdoll']; pickTop(start: Start, ...rest: unknown[]): Ascent }
const climber = (figure: Stickman): Climber => figure as unknown as Climber;
const nowOf = (figure: Stickman): Climbing | null => {
  const { hold, actionTime } = climber(figure);
  return hold?.climb && 'moments' in hold.climb ? ascending(hold.climb, actionTime / hold.tempo) : null;
};

// a rise of the ground, and him so far from it
function before(height: number, away: number, seed = 1, arms?: ItemKind): Playtester {
  const player = new Playtester({ props: false, seed: seed * 7919 }), { sim } = player, { stickman } = sim;
  sim.build({ solids: [{ from: EDGE, to: 19, low: -1, high: height }], platforms: [{ from: EDGE, to: 19, y: height, thickness: height + 0.5 }], ledges: [{ x: EDGE, y: height, side: 1, wall: true }] });
  const x = EDGE - away - stickman.ragdoll.end('torso', 'end').x;
  for (const body of stickman.ragdoll.all()) body.setPosition({ x: body.getPosition().x + x, y: body.getPosition().y });
  if (arms) stickman.take(sim['lay'](arms, EDGE - away));
  player.wait(0.3);
  return player;
}

const awayFrom = ({ sim }: Playtester): number => EDGE - sim.stickman.ragdoll.end('torso', 'end').x;
function runTo(player: Playtester, distance: number): void {
  player.hold(['right', 'run'], 1 / 120);
  while (awayFrom(player) > distance) player.hold('right', 1 / 120);
}

const up: Key[] = ['right', 'up'];
// from standing right up against it to jumping much too early
const APPROACHES: Record<string, { away: number; go: (player: Playtester) => void }> = {
  'right against it': { away: 0.42, go: player => player.hold('up', 0.1) },
  'from a little way off': { away: 0.65, go: player => player.hold('up', 0.1) },
  'walking into it': { away: 1.5, go: player => player.hold(up, 0.1) },
  'after walking up against it': { away: 1.2, go: player => player.hold('right', 1.5) },
  'with up held from far away': { away: 4.6, go: player => (player.hold(['right', 'run'], 1 / 120), player.hold(up, 0.1)) },
  'with a tap, and later the rest': { away: 0.6, go: player => (player.hold(up, 0.06), player.wait(0.7)) },
  ...Object.fromEntries([0.5, 1, 1.5, 2, 2.5].map(distance => [`jumping ${distance} m before it at a run`, { away: 4.6, go: (player: Playtester) => runTo(player, distance) }])),
};
const STANDING = ['right against it', 'from a little way off', 'after walking up against it', 'with a tap, and later the rest'];

// how far whatever he holds on with has moved, and how long any of him is in the ground
class Watch {
  readonly slips: string[] = [];
  readonly dips: string[] = [];
  private readonly held = new Map<string, { since: number; xs: number[]; ys: number[] }>();
  private readonly inside = new Map<string, number>();
  private readonly height: number;

  constructor(height: number) {
    this.height = height;
  }

  look(sim: Simulation): void {
    const { stickman: { ragdoll }, time } = sim, { stickman } = sim, holds = Object.entries(nowOf(stickman)?.holds ?? {}), keys = holds.map(([limb, hold]) => `${limb} ${JSON.stringify(hold)}`);
    for (const key of this.held.keys()) if (!keys.includes(key)) this.held.delete(key);
    holds.forEach(([limb, hold], i) => {
      if ('floor' in hold) return;
      const side = limb.startsWith('near') ? 'near' : 'far', arm = limb.endsWith('Arm'), at = ragdoll.end(`${side}${arm ? 'elbow' in hold ? 'UpperArm' : 'Forearm' : 'wall' in hold ? 'Foot' : 'Shin'}`, 'end');
      const spot = this.held.get(keys[i]!) ?? { since: time, xs: [], ys: [] };
      this.held.set(keys[i]!, spot);
      if (time - spot.since < SETTLING) return;
      spot.xs.push(at.x);
      spot.ys.push(at.y);
      const slipped = Math.max(Math.max(...spot.xs) - Math.min(...spot.xs), Math.max(...spot.ys) - Math.min(...spot.ys));
      if (slipped > (arm ? SLIPS.hand : SLIPS.toe)) this.slips.push(`${keys[i]} slips ${slipped.toFixed(2)} m`);
    });
    for (const bone of BONE_NAMES) {
      const start = ragdoll.end(bone, 'start'), end = ragdoll.end(bone, 'end');
      const deep = [0, 0.25, 0.5, 0.75, 1].some(t => Math.min(start.x + (end.x - start.x) * t - EDGE, this.height - start.y - (end.y - start.y) * t) > DIPS.depth);
      this.inside.set(bone, deep ? (this.inside.get(bone) ?? 0) + 1 / 120 : 0);
      if (this.inside.get(bone)! > DIPS.seconds) this.dips.push(`${bone} is in the wall at ${time.toFixed(2)}`);
    }
  }
}

interface Climbed { player: Playtester; frames: Frame[]; tops: string[]; watch: Watch; jank: string[] }
// gets up there whatever it takes, and stops
function getsUp(height: number, approach: string, seed = 1, arms?: ItemKind): Climbed {
  const { away, go } = APPROACHES[approach]!, player = before(height, away, seed, arms), { sim } = player, watch = new Watch(height), jank = new JankWatch(), tops = topsOf(sim.stickman), hold = player.hold.bind(player);
  player.hold = (keys, seconds) => {
    const first = player.frames.length;
    for (let i = Math.max(1, Math.round(seconds * 120)); i > 0; i--) {
      hold(keys, 1 / 120);
      watch.look(sim);
      jank.look(sim);
    }
    return player.frames.slice(first);
  };
  go(player);
  for (let i = 0; i < 480 && !(player.now.grounded && player.now.action !== 'climb' && player.now.centre.y > height + 0.6); i++) player.hold(STANDING.includes(approach) ? 'up' : up, 1 / 120);
  player.wait(1.2);
  return { player, frames: player.frames, tops, watch, jank: told(jank.found) };
}

// which ways he picks from now on
function topsOf(figure: Stickman): string[] {
  const picked: string[] = [], self = climber(figure), pick = self.pickTop.bind(figure);
  self.pickTop = (start, ...rest) => {
    const ascent = pick(start, ...rest);
    // the same start always gives the same way up
    const top = TOPS.find(({ build }) => [true, false].some(on => JSON.stringify(build({ ...start, on }).moments) === JSON.stringify(ascent.moments)));
    picked.push(top!.name);
    return ascent;
  };
  return picked;
}

const forced = (figure: Stickman, top: Top): void => void (climber(figure).pickTop = start => top.build(start));

describe.each(HEIGHTS)('a wall of %f m', height => {
  it.each(Object.keys(APPROACHES))('is got up %s', approach => {
    for (const [seed, arms] of [[1, undefined], [2, undefined], [3, 'sword'], [4, 'rifle']] as const) {
      const { player, frames, watch, jank } = getsUp(height, approach, seed, arms), about = `seed ${seed}, ${arms}`;
      expect(player.now.action, about).toBe('idle');
      expect(player.now.centre.x, about).toBeGreaterThan(EDGE);
      expect(player.now.headTop - height, about).toBeGreaterThan(1.5);
      expectIntact(frames);
      expect(watch.slips, about).toEqual([]);
      expect(watch.dips, about).toEqual([]);
      expect(jank, about).toEqual([]);
    }
  });
});

describe('getting up a wall', () => {
  const seen = (heights: number[], approaches: string[], seeds: number): Set<string> => new Set(heights.flatMap(height => approaches.flatMap(approach => Array.from({ length: seeds }, (_, i) => getsUp(height, approach, i + 1).tops).flat())));

  it('is done in at least four ways at a run', () => {
    expect(seen([1.7, 2.6], ['jumping 1.5 m before it at a run'], 12).size).toBeGreaterThanOrEqual(4);
  });

  it('is done in at least three ways from a standstill', () => {
    for (const height of [1.5, 2.3, 3.2]) expect(seen([height], ['from a little way off'], 12).size, `${height} m`).toBeGreaterThanOrEqual(3);
  });

  it('takes more steps up a higher wall', () => {
    const steps = (height: number): number => {
      const player = before(height, 4.6), seen = new Set<string>();
      runTo(player, 1.5);
      for (let i = 0; i < 120 && !nowOf(player.sim.stickman)?.holds.nearArm; i++) {
        player.hold(up, 1 / 120);
        for (const [limb, hold] of Object.entries(nowOf(player.sim.stickman)?.holds ?? {})) if ('wall' in hold) seen.add(`${limb} ${hold.wall}`);
      }
      return seen.size;
    };
    expect([1.7, 2.6, 3.2].map(steps)).toEqual([1, 2, 3]);
  });

  it('does not stop him when he runs', () => {
    for (const height of [1.5, 2, 2.6]) for (const top of TOPS.filter(({ fast, hangs }) => fast && !hangs)) {
      const player = before(height, 4.6);
      forced(player.sim.stickman, top);
      runTo(player, 1.5);
      const from = player.frames.length;
      for (let i = 0; i < 240 && !(player.now.action === 'walk' && player.now.centre.y > height); i++) player.hold(up, 1 / 120);
      expect((player.frames.length - from) / 120, `${top.name} ${height}`).toBeLessThan(1.4);
      expect(player.now.velocity.x, `${top.name} ${height}`).toBeGreaterThan(3);
      player.hold('right', 0.4);
      expect(player.now.velocity.x, `${top.name} ${height}`).toBeGreaterThan(4);
    }
  });

  it.each(TOPS.map(top => [top.name, top] as const))('has him land on his feet: %s', (_, top) => {
    for (const height of HEIGHTS.filter(height => height >= (top.least ?? 0))) {
      const player = before(height, top.still ? 0.6 : 4.6);
      forced(player.sim.stickman, top);
      if (!top.still) runTo(player, 1.2);
      player.hold(top.still ? 'up' : up, 0.6);
      player.hold('up', 2.6);
      player.wait(1);
      expect(player.now.action).toBe('idle');
      expect(player.now.headTop - height).toBeGreaterThan(1.55);
      expectIntact(player.frames);
      expect(highest(player.frames, ({ time, pose }) => time > player.now.time - 0.2 ? Math.abs(pose.torso) : 0)).toBeLessThan(15);
    }
  });

  it('has him hang there with his feet against the wall until he is told to go on', () => {
    const player = before(2.6, 0.6);
    player.hold('up', 0.06);
    player.wait(3);
    expect(player.now.action).toBe('hang');
    for (const foot of ['nearFoot', 'farFoot'] as const) expect(Math.abs(EDGE - player.now.joints[foot].end.x)).toBeLessThan(0.12);
    for (const arm of ['nearForearm', 'farForearm'] as const) expect(Math.hypot(player.now.joints[arm].end.x - EDGE, player.now.joints[arm].end.y - 2.6)).toBeLessThan(0.25);
    player.hold('down', 0.05);
    player.wait(1.2);
    expect(player.now.action).toBe('idle');
    expect(player.now.centre.y).toBeLessThan(1.5);
  });

  it('is over as soon as he lets go or somebody hits him', () => {
    for (const lets of [(player: Playtester) => void player.hold('down', 0.05), ({ sim }: Playtester) => void sim.stickman.hurt({ damage: 5, launch: [1, 1], spin: 0, knockdown: false }, -1, sim)]) {
      const player = before(3.2, 4.6);
      runTo(player, 1.5);
      while (player.now.action !== 'climb' || player.now.centre.y < 1.4) player.hold(up, 1 / 120);
      lets(player);
      player.wait(1 / 120);
      expect(player.now.action).not.toBe('climb');
      player.wait(1.5);
      expect(player.now.centre.y).toBeLessThan(1.6);
      expectIntact(player.frames);
    }
  });

  it('is heard, every step of it', () => {
    const { frames } = getsUp(3.2, 'jumping 1.5 m before it at a run');
    expect(eventsOf(frames, 'step').filter(({ y }) => y > 0.4 && y < 3).length).toBeGreaterThanOrEqual(3);
    expect(eventsOf(frames, 'impact').some(({ material, y }) => material === 'leather' && y > 3)).toBe(true);
  });

  it('is nothing special for enemies, nor with somebody waiting up there', () => {
    const picks = (figure: Stickman, sim: Simulation, fast: boolean): Set<Top> => {
      const start: Start = { hips: { x: -0.42, y: -0.9 }, speed: { x: 0, y: 1 }, drawing: figure.target, holds: { nearArm: { top: 0.06 }, farArm: { top: 0.13 } }, room: 2.6, on: false, fast };
      const same = (ascent: Ascent): Top => TOPS.find(({ build }) => JSON.stringify(build(start).moments) === JSON.stringify(ascent.moments))!;
      return new Set(Array.from({ length: 60 }, () => same(climber(figure).pickTop(start, sim, sim.ledges[0]))));
    };
    const { sim } = before(2.6, 0.6), foe = sim.sendIn({ x: 0, fights: false });
    for (const fast of [true, false]) {
      expect([...picks(foe, sim, fast)].every(({ plain }) => plain)).toBe(true);
      expect([...picks(sim.stickman, sim, fast)].some(({ showy }) => showy)).toBe(true);
    }
    const watched = before(2.6, 0.6);
    watched.sim.sendIn({ x: EDGE + 3, y: 4, fights: false });
    watched.wait(0.6);
    for (const fast of [true, false]) expect([...picks(watched.sim.stickman, watched.sim, fast)].some(({ showy }) => showy)).toBe(false);
  });

  it('needs no more room than there is', () => {
    const player = before(2, 4.6), { sim } = player;
    sim.build({ platforms: [{ from: EDGE, to: 19, y: 4.2, thickness: 0.2 }] });
    runTo(player, 1.5);
    player.hold(up, 1.4);
    expect(highest(player.frames, ({ joints }) => Math.max(joints.head.end.y, joints.nearFoot.end.y, joints.farFoot.end.y))).toBeLessThan(4);
    expectIntact(player.frames);
  });

  it('goes to the left as well', () => {
    for (const height of [1.5, 2.3, 3.2]) for (const runs of [true, false]) {
      const player = new Playtester({ props: false, seed: 7919 });
      player.sim.build({ solids: [{ from: -19, to: -EDGE, low: -1, high: height }], platforms: [{ from: -19, to: -EDGE, y: height, thickness: height + 0.5 }], ledges: [{ x: -EDGE, y: height, side: -1, wall: true }] });
      player.hold('left', runs ? 0.3 : 1.5);
      player.hold(runs ? ['left', 'run'] : 'left', 1 / 120);
      player.hold(['left', 'up'], 3);
      player.wait(1);
      expect(player.now.centre.x).toBeLessThan(-EDGE);
      expect(player.now.headTop - height).toBeGreaterThan(1.5);
      expectIntact(player.frames);
    }
  });

  it('has his toes on the face of it and not beside it', () => {
    expect(holdAt({ wall: -1 }, 2, 160).x).toBeLessThan(-0.05);
    expect(holdAt({ top: 0.2 }, 2, 90).y).toBeGreaterThan(0);
  });
});
