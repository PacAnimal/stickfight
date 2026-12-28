import { describe, expect, it } from 'vitest';
import { Demo, SCENES } from '../../src/sim/demo.ts';
import { play } from '../../tools/audition.ts';

describe.each(SCENES)('the scene $name', scene => {
  it('has several takes', () => {
    expect(scene.seeds.length).toBeGreaterThan(3);
  });

  it.each(scene.seeds)('is worth watching, take %i', seed => {
    const { died, janks, lulls, counts, seconds } = play(scene, seed);
    expect(janks).toEqual([]);
    expect(lulls).toEqual([]);
    if (scene.moves.grenade) expect(counts.explosion).toBeGreaterThan(0);
    expect(died).toBe(false);
    expect(counts.kill).toBeGreaterThan(1);
    expect(seconds).toBeLessThan(scene.seconds + 0.1);
  }, 60_000);
});

it('never leaves anybody in the dark, whatever happens to the fuse box', () => {
  const demo = new Demo(SCENES.find(({ name }) => name === 'down the corridor')!, 48);
  let blown = false;
  while (!demo.done) {
    demo.step();
    blown ||= demo.sim.decor.some(({ kind, broken }) => kind === 'fusebox' && broken);
    expect(demo.sim.level!.interiors.some(({ dark }) => dark)).toBe(false);
  }
  expect(blown).toBe(true);
}, 60_000);

it('has people going through windows, off roofs, to pieces and up in the air', () => {
  const seen = SCENES.flatMap(scene => Object.entries(play(scene, scene.seeds[0]!).counts).filter(([, many]) => many > 0).map(([what]) => what));
  for (const what of ['pane', 'plummet', 'sever', 'explosion', 'slam', 'shot', 'bulletTime']) expect(seen).toContain(what);
}, 60_000);
