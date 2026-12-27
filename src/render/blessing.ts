import type { Point } from '../sim/ragdoll.ts';
import { KINDLING_SECONDS } from '../sim/simulation.ts';
import { Brush, type Paint } from './brush.ts';

export const BLESSED_SECONDS = 2.8;
const LIGHT = 0xffe066, RISING = 1.1;
export const COOLING_SECONDS = 3;

// how much of the light is in him, from when he was called back, and from when he was on his feet again, if he is
export const glow = (called: number, risen: number | null): number => called < 0 ? 0 : Math.min(1, called / KINDLING_SECONDS) * (risen === null ? 1 : Math.max(0, 1 - risen / COOLING_SECONDS));
export const lit = (colour: number, share: number): number => [16, 8, 0].reduce((sum, shift) => sum + (Math.round(((colour >> shift) & 0xff) * (1 - share) + ((LIGHT >> shift) & 0xff) * share) << shift), 0);

// light from above on somebody who gets another go. at is where his feet are
export function blessing(at: Point, time: number): Paint[] {
  if (time < 0 || time >= BLESSED_SECONDS) return [];
  const shows = Math.min(1, time / 0.25, (BLESSED_SECONDS - time) / 0.9), paints: Paint[] = [], add = (opacity: number, draw: (brush: Brush) => Brush): void => {
    for (const paint of draw(new Brush(at)).paints) paints.push({ ...paint, opacity: opacity * shows });
  };
  for (const [top, foot, opacity] of [[0.5, 0.95, 0.16], [0.34, 0.68, 0.2], [0.18, 0.4, 0.26]] as const) add(opacity, brush => brush.shape([[-foot, 0], [foot, 0], [top, 4.5], [-top, 4.5]], LIGHT, null));
  for (let i = 1; i <= 4; i++) add(0.13, brush => brush.round(0, 0.95, i * 0.24 + 0.04 * Math.sin(time * 6), LIGHT, null, i * 0.32));
  add(0.5, brush => brush.round(0, 0.02, 0.95, LIGHT, null, 0.07));
  for (let i = 0; i < 16; i++) {
    const age = (time / RISING + i * 0.618) % 1, x = Math.sin(i * 2.4 + time * 1.5) * (0.65 - age * 0.25), y = age * 2.3, r = 0.045 * Math.sin(age * Math.PI);
    add(0.95, brush => brush.shape([[x, y - 2 * r], [x + r * 0.5, y], [x, y + 2 * r], [x - r * 0.5, y]], 0xffffff, 0xf0b400, 1));
  }
  return paints;
}
