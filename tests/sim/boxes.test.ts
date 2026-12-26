import { describe, expect, it } from 'vitest';
import { Playtester, type Frame } from '../../src/sim/playtester.ts';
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
