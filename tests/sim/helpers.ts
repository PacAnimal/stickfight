import { expect } from 'vitest';
import { BONE_NAMES } from '../../src/sim/skeleton.ts';
import { Playtester, wrapDegrees, type Frame } from '../../src/sim/playtester.ts';
import type { SimEvent } from '../../src/sim/events.ts';

export const alone = (): Playtester => new Playtester({ props: false });
export const withProps = (): Playtester => new Playtester();

export type EventOf<K extends SimEvent['kind']> = SimEvent & { kind: K };
export const eventsOf = <K extends SimEvent['kind']>(frames: Frame[], kind: K): EventOf<K>[] =>
  frames.flatMap(f => f.events).filter((e): e is EventOf<K> => e.kind === kind);

export const highest = (frames: Frame[], of: (f: Frame) => number): number => Math.max(...frames.map(of));
export const lowest = (frames: Frame[], of: (f: Frame) => number): number => Math.min(...frames.map(of));

// how far the worst bone is from where its muscles want it, degrees
export const poseError = (f: Frame): number => Math.max(...BONE_NAMES.map(b => Math.abs(wrapDegrees(f.pose[b] - f.target[b]))));

export function expectStanding(f: Frame): void {
  expect(f.action).toBe('idle');
  expect(f.headTop).toBeGreaterThan(1.55);
  expect(Math.abs(f.pose.torso)).toBeLessThan(15);
  expect(Math.abs(f.velocity.x)).toBeLessThan(0.1);
}

// true of any frame, whatever the player does
export function expectIntact(frames: Frame[]): void {
  for (const f of frames) {
    const numbers = [f.centre.x, f.centre.y, f.velocity.x, f.velocity.y];
    if (!numbers.every(Number.isFinite) || f.jointGap > 0.1 || f.lowestFoot < -0.12 || Math.abs(f.centre.x) > 20.2 || f.centre.y < 0) {
      expect.fail(`broken at ${f.time.toFixed(3)}s: ${JSON.stringify({ ...f, joints: undefined, pose: undefined, target: undefined })}`);
    }
  }
}

export function pickUp(player: Playtester, item: 'sword' | 'gun'): void {
  player.goTo(item === 'sword' ? -1.1 : 1.1);
  player.play('wait 0.3, down 0.5, down+interact 0.05, down 0.5, wait 0.6');
  expect(player.now.holding).toBe(item);
}
