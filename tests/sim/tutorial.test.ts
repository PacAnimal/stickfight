import { describe, expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';
import { Simulation } from '../../src/sim/simulation.ts';
import { Demo, SCENES } from '../../src/sim/demo.ts';
import type { Lesson } from '../../src/sim/tutorial.ts';

const level = (): Playtester => new Playtester({ props: false, level: true, seed: 1 });
const shown = ({ sim }: Playtester): Lesson[] => sim.tutorial!.signs.filter(({ opacity }) => opacity > 0).map(({ lesson }) => lesson);
const sign = ({ sim }: Playtester, lesson: Lesson) => sim.tutorial!.signs.find(one => one.lesson === lesson);
const swordsman = (): Playtester => {
  const player = level(), { sim } = player;
  sim.build({ things: [{ kind: 'sword', x: sim.stickman.ragdoll.centre().x, y: sim.stickman.ragdoll.floor().height }] });
  sim.stickman.take(sim.items.at(-1)!);
  return player;
};
const shatters = (player: Playtester, does: () => void): number => {
  let count = 0;
  const step = player.sim.step.bind(player.sim);
  player.sim.step = input => {
    step(input);
    count += player.sim.events.filter(event => event.kind === 'shatter' && event.sign !== undefined).length;
  };
  does();
  player.sim.step = step;
  return count;
};

describe('the tutorial', () => {
  it('starts a level with how to move, how to jump over the first crate and how to fight', () => {
    const player = level();
    player.wait(1);
    expect(shown(player)).toEqual(expect.arrayContaining(['move', 'jump', 'fight']));
    const crate = player.sim.props.filter(({ kind }) => kind === 'crate').map(({ body }) => body.getPosition().x).sort((a, b) => a - b)[0]!;
    expect(Math.abs(sign(player, 'jump')!.at.x - crate)).toBeLessThan(0.5);
    for (const lesson of ['move', 'jump', 'fight'] as const) expect(sign(player, lesson)!.lines.join(' ')).toMatch(lesson === 'move' ? /←.*→/ : lesson === 'jump' ? /↑/ : /A.*S.*D.*F/s);
  });

  it('is not in the old room, or behind the title', () => {
    expect(new Simulation({ seed: 1 }).tutorial).toBeNull();
    expect(new Demo(SCENES[0]!, 1).sim.tutorial).toBeNull();
  });

  it('breaks like glass when he hits it, and is gone for good', () => {
    const player = swordsman(), { sim } = player;
    player.wait(0.5);
    const { at } = sign(player, 'move')!;
    // face it, close enough to hit
    const broken = shatters(player, () => {
      for (let i = 0; i < 8 && sign(player, 'move')!.opacity > 0; i++) {
        const x = sim.stickman.ragdoll.centre().x;
        if (Math.abs(x - at.x) > 1) player.hold(at.x < x ? 'left' : 'right', 0.15); else player.tap(at.x < x ? 'left' : 'right');
        player.tap('heavyPunch');
        player.wait(0.8);
      }
    });
    expect(broken).toBe(1);
    expect(sign(player, 'move')!.broken).toBe(true);
    player.wait(20);
    expect(shown(player)).not.toContain('move');
  });

  it.each(['move', 'jump', 'fight'] as const)('the one about %s is within reach of a jump kick with bare feet', lesson => {
    const player = level(), { sim } = player, { at } = sign(player, lesson)!, ragdoll = sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void };
    player.wait(0.5);
    ragdoll.shift(at.x - 0.6 - sim.stickman.ragdoll.centre().x, 0);
    sim.crew.length = 0;
    player.wait(0.5);
    const broken = shatters(player, () => {
      for (let i = 0; i < 3 && !sign(player, lesson)!.broken; i++) {
        player.tap('up');
        player.wait(0.15);
        player.tap('lightKick');
        player.wait(1.2);
      }
    });
    expect(broken).toBe(1);
  });

    it('breaks when a round goes through it', () => {
    const player = level(), { sim } = player, one = sign(player, 'jump')!;
    player.wait(1);
    const { x } = sim.stickman.ragdoll.centre();
    // a round that passes through it in the middle of a step, as rounds are fired
    const update = sim.tutorial!.update.bind(sim.tutorial);
    sim.tutorial!.update = (...args) => {
      sim.emit({ kind: 'shot', x, y: one.at.y, to: { x: one.at.x + 3, y: one.at.y }, others: [], weapon: 'gun', strength: 1 });
      sim.tutorial!.update = update;
      update(...args);
    };
    const broken = shatters(player, () => player.wait(0.1));
    expect(broken).toBe(1);
  });

  it('tells him about G the first time he has a grenade, and about B the first time he has painkillers, once each', () => {
    const player = level(), { sim } = player;
    player.wait(0.5);
    expect(shown(player)).not.toContain('grenade');
    sim.stickman.grenades = 1;
    player.wait(0.5);
    expect(shown(player)).toContain('grenade');
    expect(sign(player, 'grenade')!.lines.join(' ')).toMatch(/\bG\b/);
    sim.stickman.painkillers = 1;
    player.wait(0.5);
    expect(shown(player)).toContain('pills');
    expect(sign(player, 'pills')!.lines.join(' ')).toMatch(/\bB\b/);
    // above him, where he got them
    const { x } = sim.stickman.ragdoll.centre(), pills = sign(player, 'pills')!;
    expect(Math.abs(pills.at.x - x)).toBeLessThan(1.5);
    expect(pills.at.y).toBeGreaterThan(sim.stickman.ragdoll.floor().height + 1);
    sim.stickman.grenades = 0;
    sim.stickman.painkillers = 0;
    player.wait(0.5);
    sim.stickman.grenades = 2;
    sim.stickman.painkillers = 2;
    player.wait(0.5);
    expect(sim.tutorial!.signs.filter(({ lesson }) => lesson === 'grenade' || lesson === 'pills')).toHaveLength(2);
  });

  it('hangs a new one clear of those already there', () => {
    const player = level(), { sim } = player;
    player.hold('right', 0.6);
    sim.stickman.grenades = 1;
    sim.stickman.painkillers = 1;
    player.wait(0.5);
    const up = sim.tutorial!.signs.filter(({ opacity }) => opacity > 0);
    for (const one of up) for (const other of up) if (one !== other) {
      const apart = Math.abs(one.at.x - other.at.x) > (one.width + other.width) / 2 || Math.abs(one.at.y - other.at.y) > (one.height + other.height) / 2;
      expect(apart, `${one.lesson} on ${other.lesson}`).toBe(true);
    }
  });

    it('points out the noise meter the first time he makes a noise, and not for footsteps', () => {
    const player = level(), { sim } = player;
    player.hold('right', 1);
    expect(shown(player)).not.toContain('noise');
    sim.build({ things: [{ kind: 'gun', x: sim.stickman.ragdoll.centre().x, y: sim.stickman.ragdoll.floor().height }] });
    sim.stickman.take(sim.items.at(-1)!);
    player.tap('lightPunch');
    player.wait(0.5);
    expect(shown(player)).toContain('noise');
    expect(sign(player, 'noise')!.lines).toEqual(['Noise Meter', 'Making noise alerts enemies']);
    expect(sign(player, 'noise')!.points).toBe('meter');
  });

  it('fades what is far behind him, and it does not come back', () => {
    const player = level(), { sim } = player;
    player.wait(0.5);
    const ragdoll = sim.stickman.ragdoll as unknown as { shift(x: number, y: number): void };
    ragdoll.shift(30, 0);
    player.wait(2);
    expect(shown(player)).not.toContain('move');
    ragdoll.shift(-30, 0);
    player.wait(2);
    expect(shown(player)).not.toContain('move');
  });
});
