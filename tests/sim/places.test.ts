import { describe, expect, it } from 'vitest';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
import { Signpost } from '../../src/sim/signpost.ts';
import { Simulation, STEP } from '../../src/sim/simulation.ts';
import { NO_INPUT } from '../../src/sim/stickman.ts';
import { JankWatch } from '../../tools/jank.ts';
import { alone, eventsOf } from './helpers.ts';

const STAIRS = { from: 1, to: 5.5, low: 0, high: 2.7, up: 1 as const, steps: 15 };
const door = (loose: boolean, x = 1.2): Playtester => {
  const player = alone();
  player.sim.build({ things: [{ kind: 'door', x, y: 0, loose }] });
  player.play('wait 0.1');
  return player;
};
const KICKED_IN = 'right 0.35, wait 0.2, heavyKick, wait 1.5';

describe('stairs', () => {
  it('are walked up and down again, without a jump', () => {
    const player = alone();
    player.sim.build({ stairs: [STAIRS], grounds: [{ from: STAIRS.to, to: 15, y: STAIRS.high }] });
    player.play('right 5.5, wait 0.5');
    expect(player.sim.stickman.ragdoll.floor().height).toBeCloseTo(STAIRS.high, 1);
    player.play('left 5.6, wait 0.6');
    expect(player.sim.stickman.ragdoll.floor().height).toBeLessThan(0.4);
    expect(player.frames.some(({ action }) => action === 'down')).toBe(false);
  });

  it('do not stop an enemy who is after him', () => {
    const player = alone(), { sim } = player;
    sim.build({ stairs: [STAIRS], grounds: [{ from: STAIRS.to, to: 15, y: STAIRS.high }] });
    player.play('right 5.5, wait 0.2');
    const { figure } = (sim.sendIn({ x: -1 }), sim.crew[0]!);
    player.play('wait 7');
    expect(figure.ragdoll.floor().height).toBeGreaterThan(1.5);
  });

  // nor walks into the side of stopped ones that come down in front of him, but goes round
  it('make an enemy who cannot get up them stop walking into them', () => {
    const player = alone(), { sim } = player, wall = { from: 1, to: 7, low: 0, high: 4.2, up: -1 as const, steps: 20, inside: true as const };
    // a ledge, far off, is what makes it indoors
    sim.build({ stairs: [wall], platforms: [{ from: -6, to: 1, y: 4.2, thickness: 0.24 }], ledges: [{ x: -6, y: 4.2, side: 1, wall: false }] });
    player.play('wait 0.1');
    sim.stickman.ragdoll['shift'](8.5 - sim.stickman.ragdoll.centre().x, 0);
    const { figure } = (sim.sendIn({ x: -3 }), sim.crew[0]!);
    const watch = new JankWatch();
    for (let i = 0; i < 8 * 120; i++) {
      sim.step(NO_INPUT);
      watch.look(sim);
    }
    expect(watch.found.filter(({ what }) => what.includes('walks in place'))).toEqual([]);
    expect(figure.dead).toBe(false);
  });

  it('make an enemy who only sways back and forth against a wall do something about it', () => {
    const player = alone(), { sim } = player;
    sim.build({ grounds: [{ from: 1, to: 4, y: 1 }], ledges: [{ x: -6, y: 1, side: 1, wall: false }] });
    const foe = sim.sendIn({ x: 0.2 }), mind = sim.crew[0]!.mind!, keys = { ...NO_INPUT, right: true };
    sim.stickman.ragdoll['shift'](6 - sim.stickman.ragdoll.centre().x, 1);
    foe['enter']('walk', 0);
    // a little forward and a little back, as a step does against it
    const tried = Array.from({ length: 0.8 / STEP }, (_, i) => {
      foe.ragdoll['shift'](Math.sin(i * STEP * 8) * 0.0125, 0);
      return mind['unblock'](foe, sim.stickman, keys, sim, STEP);
    });
    expect(tried.some(input => input.up || input.heavyKick || !input.right)).toBe(true);
  });
});

// from the edge of the step he stands on to the nearest end of the foot, less than nothing if it sticks out
const onStep = (player: Playtester, foot: 'nearFoot' | 'farFoot'): number => {
  const { ragdoll } = player.sim.stickman, ends = [ragdoll.end(foot, 'start').x, ragdoll.end(foot, 'end').x], run = (STAIRS.to - STAIRS.from) / STAIRS.steps;
  const edge = STAIRS.from + Math.floor(((ends[0]! + ends[1]!) / 2 - STAIRS.from) / run) * run;
  return Math.min(Math.min(...ends) - edge, edge + run - Math.max(...ends));
};

it('he stands with all of both feet on the steps, wherever he stops', () => {
  const places = new Set<string>();
  for (const way of ['', ', left 0.5']) for (let i = 0; i < 10; i++) {
    const player = alone();
    player.sim.build({ stairs: [STAIRS], grounds: [{ from: STAIRS.to, to: 15, y: STAIRS.high }] });
    player.play(`right ${(1.9 + i * 0.13).toFixed(2)}${way}, wait 1`);
    for (const foot of ['nearFoot', 'farFoot'] as const) {
      expect(onStep(player, foot)).toBeGreaterThan(-0.01);
      places.add(onStep(player, foot).toFixed(3));
    }
  }
  // not in the very same spot every time
  expect(places.size).toBeGreaterThan(5);
});

describe('a door', () => {
  it.each([[1.2, 'right', 1], [-1.2, 'left', -1]] as const)('at %s is kicked open away from him', (x, key, way) => {
    const player = door(false, x), [it] = player.sim.doors;
    player.play(KICKED_IN.replace('right', key));
    expect(it!.open).toBe(true);
    expect(it!.way).toBe(way);
  });

  it.each([['heavyKick', 0.25], ['heavyKick', 0.3], ['lightKick', 0.25], ['lightKick', 0.3]] as const)('right in front of him opens only once the %s is on its way, %f m off', (key, off) => {
    const player = alone(), { sim } = player;
    sim.build({ things: [{ kind: 'door', x: sim.stickman.ragdoll.centre().x + off, y: 0, loose: false }] });
    player.wait(0.3);
    let phase: string | undefined;
    for (let i = 0; i < 90 && !sim.doors[0]!.open; i++) {
      if (i < 6) player.hold(key, 1 / 120);
      else player.wait(1 / 120);
      phase = sim.stickman.attack?.phase;
    }
    expect(sim.doors[0]!.open).toBe(true);
    expect(phase).toBe('strike');
  });

  it('comes off its hinges and lands flat, if they are loose', () => {
    const player = door(true), frames = player.play(KICKED_IN), [it] = player.sim.doors;
    expect(eventsOf(frames, 'doorFall')).toHaveLength(1);
    expect(it!.fallen!.angle).toBeCloseTo(Math.PI / 2);
    player.play('right 1.5');
    expect(player.now.centre.x).toBeGreaterThan(it!.x + 0.5);
  });

  it.each([true, false])('hits whoever stands behind it, off its hinges %s', loose => {
    const player = door(loose), foe = player.sim.sendIn({ x: 1.75, fights: false, alert: false });
    player.play('wait 0.3');
    const before = foe.health;
    player.play(KICKED_IN);
    expect(foe.health).toBeLessThan(before);
  });

  describe.each(['bat', 'extinguisher'] as const)('and the %s', kind => {
    it.each([[0.9, true], [1, false], [-0.9, true]] as const)('at %s gives after a few blows, glass first: %s', (x, glazed) => {
      const player = door(false, x), [it] = player.sim.doors;
      player.sim.build({ things: [{ kind, x: 0, y: 0 }] });
      player.sim.stickman.take(player.sim.items.at(-1)!);
      player.play(x > 0 ? 'wait 0.3' : 'left 0.1, wait 0.3');
      expect(it!.glazed).toBe(glazed);
      let blows = 0;
      while (!it!.open && blows < 12) {
        const frames = player.play('lightPunch, wait 0.7');
        blows++;
        if (eventsOf(frames, 'wreck').length > 0) expect(it!.open).toBe(false);
      }
      expect(it!.open).toBe(true);
      expect(it!.way).toBe(Math.sign(x));
      expect(it!.shattered).toBe(glazed);
      expect(blows).toBeGreaterThan(2);
      expect(blows).toBeLessThan(7);
    });
  });

  it('loses its glass to a thrown extinguisher', () => {
    const player = door(false, 2.1), [it] = player.sim.doors;
    player.sim.build({ things: [{ kind: 'extinguisher', x: 0, y: 0 }] });
    player.sim.stickman.take(player.sim.items.at(-1)!);
    player.play('wait 0.3, heavyPunch, wait 1.5');
    expect(it!.shattered).toBe(true);
    expect(it!.open).toBe(false);
  });

  describe('and a gun', () => {
    const shoot = (kind: 'gun' | 'shotgun' | 'rifle', x: number): { player: Playtester; frames: Frame[] } => {
      const player = door(false, x);
      player.sim.build({ things: [{ kind, x: 0, y: 0 }] });
      player.sim.stickman.take(player.sim.items.at(-1)!);
      player.play(x > 0 ? 'wait 0.3' : 'left 0.1, wait 0.5');
      return { player, frames: player.play('lightPunch, wait 1.5') };
    };

    it.each([[1.6, 1], [-1.6, -1], [4, 1]] as const)('at %s is blown off its hinges by a shotgun', (x, way) => {
      const { player, frames } = shoot('shotgun', x), [it] = player.sim.doors;
      expect(eventsOf(frames, 'door')).toMatchObject([{ kicked: true, torn: true, blasted: true }]);
      expect(it!.way).toBe(way);
      expect(eventsOf(frames, 'doorFall')).toHaveLength(1);
    });

    it.each([['gun', 1.6], ['rifle', 1.6], ['shotgun', 8]] as const)('is not opened by a %s at %s', (kind, x) => {
      const { player, frames } = shoot(kind, x);
      expect(eventsOf(frames, 'shot').length).toBeGreaterThan(0);
      expect(player.sim.doors[0]!.open).toBe(false);
    });

    it.each([['rifle', true], ['gun', false]] as const)('%s rounds go through it: %s', (kind, through) => {
      const player = door(false, 1.6), foe = player.sim.sendIn({ x: 3, fights: false, alert: false }), [it] = player.sim.doors;
      player.sim.build({ things: [{ kind, x: 0, y: 0 }] });
      player.sim.stickman.take(player.sim.items.at(-1)!);
      player.play('wait 0.3');
      const before = foe.health;
      player.play('lightPunch, wait 1');
      expect(foe.health < before).toBe(through);
      expect(it!.holes).toHaveLength(through ? 1 : 0);
      expect(it!.open).toBe(false);
    });

    // the glass is as high as a man's chest and head
    it.each(['gun', 'rifle', 'shotgun'] as const)('%s rounds go through where the glass was, and leave the door alone', kind => {
      const player = door(false, 6.9), foe = player.sim.sendIn({ x: 8.4, fights: false, alert: false }), [it] = player.sim.doors;
      expect(it!.glazed).toBe(true);
      it!.shattered = true;
      player.sim.build({ things: [{ kind, x: 0, y: 0 }] });
      player.sim.stickman.take(player.sim.items.at(-1)!);
      player.play('wait 0.3, lightPunch, wait 1');
      expect(foe.health).toBeLessThan(100);
      expect(it!.holes).toEqual([]);
      expect(it!.open).toBe(false);
    });

    it('a shotgun close by takes the door with it, glass or no glass', () => {
      const player = door(false, 1.5), [it] = player.sim.doors;
      it!.shattered = true;
      player.sim.build({ things: [{ kind: 'shotgun', x: 0, y: 0 }] });
      player.sim.stickman.take(player.sim.items.at(-1)!);
      player.play('wait 0.3, lightPunch, wait 1');
      expect(it!.open).toBe(true);
    });

    // every third door has glass in it, by where it stands
    it.each([[1.5, true], [8.1, false]] as const)('at %s has no glass left after a shotgun, and is open: %s', (x, open) => {
      const { player, frames } = shoot('shotgun', x), [it] = player.sim.doors;
      expect(eventsOf(frames, 'wreck')).toMatchObject([{ what: 'pane' }]);
      expect(it!.shattered).toBe(true);
      expect(it!.open).toBe(open);
    });

    it('flies some way before it lands flat, with a hole in it', () => {
      const { player } = shoot('shotgun', 1.6), [it] = player.sim.doors;
      expect(it!.fallen!.away).toBeGreaterThan(1.5);
      expect(it!.fallen!.angle).toBeCloseTo(Math.PI / 2);
      expect(it!.fallen!.up).toBe(0);
      expect(it!.fallen!.hole).toBeGreaterThan(1);
      expect(it!.fallen!.hole).toBeLessThan(1.7);
    });

    it.each([1, 2.6])('stops at a wall %s m behind it', room => {
      const player = door(false, 1.6), [it] = player.sim.doors;
      player.sim.build({ things: [{ kind: 'shotgun', x: 0, y: 0 }], walls: [{ x: 1.6 + room, y: 0, top: 3 }] });
      player.sim.stickman.take(player.sim.items.at(-1)!);
      player.play('wait 0.3, lightPunch');
      for (let i = 0; i < 180; i++) {
        player.wait(1 / 120);
        if (it!.fallen) expect(it!.fallen.away + 2.1 * Math.sin(it!.fallen.angle)).toBeLessThan(room + 0.05);
      }
      expect(it!.fallen).not.toBeNull();
      // it leans on one that is too close
      if (room < 2) expect(it!.fallen!.angle).toBeLessThan(0.6);
      else expect(it!.fallen!.angle).toBeCloseTo(Math.PI / 2);
    });

    it('takes whoever is behind it down', () => {
      const player = door(false, 1.6), foe = player.sim.sendIn({ x: 2.6, fights: false, alert: false });
      player.sim.build({ things: [{ kind: 'shotgun', x: 0, y: 0 }] });
      player.sim.stickman.take(player.sim.items.at(-1)!);
      player.play('wait 0.3');
      const before = foe.health;
      player.play('lightPunch, wait 1');
      expect(foe.health).toBeLessThan(before);
    });
  });
});

it('a printer works away until it is kicked to pieces', () => {
  const player = alone();
  player.sim.build({ fittings: [{ kind: 'printer', x: 1.6, y: 0 }] });
  expect(eventsOf(player.play('wait 4'), 'print').length).toBeGreaterThan(0);
  player.play('right 0.4, wait 0.2');
  const frames = player.play(Array(6).fill('heavyKick, wait 0.8').join(', '));
  expect(eventsOf(frames, 'wreck').map(({ what }) => what)).toEqual(['printer']);
  expect(eventsOf(player.play('wait 4'), 'print')).toHaveLength(0);
});

it('glass breaks when he runs into it, and does not stop him', () => {
  const player = alone();
  player.sim.build({ things: [{ kind: 'pane', x: 4, y: 0 }] });
  const frames = player.play('run 0.05, right 1.8');
  expect(eventsOf(frames, 'wreck').map(({ what }) => what)).toEqual(['pane']);
  expect(player.now.centre.x).toBeGreaterThan(4.5);
});

describe('in a level', () => {
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
  // as if he were standing there
  const standAt = ({ stickman: { ragdoll } }: Simulation, x: number, y: number): void => {
    ragdoll.centre = () => ({ x, y: y + 0.95 });
    ragdoll.floor = () => ({ height: y, material: 'concrete' });
  };

  it('an arrow points up or down wherever the way does', () => {
    const ways = new Set<string>();
    for (const seed of SEEDS) {
      const sim = new Simulation({ level: true, seed }), level = sim.level!;
      level.grow(80);
      for (const { x, go } of level.turns) {
        standAt(sim, x - 0.5, level.pathAt(x - 0.5));
        const { arrow } = new Signpost(sim);
        expect(Math.sign(arrow?.angle ?? 0), `${go} at ${x}, seed ${seed}`).toBe(go === 'up' ? 1 : -1);
        ways.add(go);
      }
    }
    expect([...ways].sort()).toEqual(['down', 'up']);
  });

  it('whoever is on another floor sleeps until he gets there', () => {
    let woken = 0;
    for (const seed of SEEDS) {
      const sim = new Simulation({ level: true, seed }), health = sim.stickman.health;
      for (let x = 0; x < 60 && woken < 5; x += 5) {
        standAt(sim, x, sim.level!.pathAt(x));
        sim.step(NO_INPUT);
        const sleeper = sim.crew.find(({ asleep, figure }) => asleep && Math.abs(figure.ragdoll.centre().x - x) < 5);
        if (!sleeper) continue;
        const at = sleeper.figure.ragdoll.centre();
        for (let i = 0; i < 30; i++) sim.step(NO_INPUT);
        expect(sleeper.figure.ragdoll.centre()).toEqual(at);
        for (const member of sim.crew) if (member !== sleeper) member.asleep = true;
        standAt(sim, at.x, at.y - 0.95);
        sim.step(NO_INPUT);
        expect(sleeper.asleep).toBe(false);
        woken++;
        break;
      }
      expect(sim.stickman.health).toBe(health);
    }
    expect(woken).toBeGreaterThan(2);
  });

  it('whoever is on his own floor is there when he comes, however many are awake elsewhere', () => {
    let met = 0;
    for (const seed of SEEDS) {
      const sim = new Simulation({ level: true, seed }), waiting = (): { x: number; y: number }[] => (sim as unknown as { posts: { x: number; y: number }[] }).posts;
      sim.step(NO_INPUT);
      const post = waiting().find(({ x, y }) => x > 15 && Math.abs(y - sim.level!.pathAt(x)) < 0.1);
      if (!post) continue;
      while (sim.crew.filter(({ asleep }) => !asleep).length < 8) sim.sendIn({ x: post.x + 9, y: post.y + 1.4, alert: false });
      standAt(sim, post.x - 5.5, post.y);
      sim.step(NO_INPUT);
      expect(waiting(), `seed ${seed}`).not.toContain(post);
      met++;
    }
    expect(met).toBeGreaterThan(2);
  });

  it('nobody on his own floor sleeps on, however many are awake elsewhere', () => {
    let met = 0;
    for (const seed of SEEDS) {
      const sim = new Simulation({ level: true, seed });
      for (let x = 0; x < 90; x += 5) {
        standAt(sim, x, sim.level!.pathAt(x));
        sim.step(NO_INPUT);
        const sleeper = sim.crew.find(({ asleep, figure }) => asleep && Math.abs(figure.ragdoll.centre().x - x) < 5);
        if (!sleeper) continue;
        // everybody else is up, and together they are as many as there may be
        for (const member of sim.crew) if (member !== sleeper) member.asleep = false;
        while (sim.crew.filter(({ asleep }) => !asleep).length < 8) sim.sendIn({ x: x + 9, y: sim.level!.pathAt(x + 9) + 1.4, alert: false });
        const at = sleeper.figure.ragdoll.centre();
        standAt(sim, at.x - 2, at.y - 0.95);
        sim.step(NO_INPUT);
        expect(sleeper.asleep, `seed ${seed}`).toBe(false);
        met++;
        break;
      }
    }
    expect(met).toBeGreaterThan(2);
  });
});
