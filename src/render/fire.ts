import { Brush, type Corner, type Paint, shaded } from './brush.ts';
import { FIRE, type Fire } from '../sim/scenery.ts';

const FLAMES = [{ colour: 0xe2571e, high: 0.62, wide: 1 }, { colour: 0xf79a24, high: 0.44, wide: 0.72 }, { colour: 0xffe27a, high: 0.24, wide: 0.4 }];
const GROWS = 1.2, DIES = 2.5;
const SMOKE = { puffs: 9, seconds: 2.4, rises: 0.95, colour: 0x4a4d50 };

// grows, burns, and dies down
export const blaze = ({ age }: Fire): number => Math.max(0, Math.min(1, (age + 0.15) / GROWS, (FIRE.seconds - age) / DIES));

export function flames(fire: Fire): Paint[] {
  const { x, y, width, age, serial } = fire, strong = blaze(fire), brush = new Brush({ x, y }), smoke = new Brush({ x, y });
  for (let i = 0; i < SMOKE.puffs; i++) {
    const seconds = age - i * SMOKE.seconds / SMOKE.puffs;
    if (seconds < 0) continue;
    const old = seconds % SMOKE.seconds / SMOKE.seconds, drift = Math.sin(serial + i * 2.4 + age * 0.4);
    smoke.round(drift * (0.08 + 0.28 * old), 0.35 + SMOKE.rises * old * SMOKE.seconds / 1.6, 0.07 + 0.2 * old, SMOKE.colour, null);
    smoke.paints.at(-1)!.opacity = 0.42 * strong * (1 - old);
  }
  const tongues = Math.max(3, Math.round(width / 0.16));
  for (const { colour, high, wide } of FLAMES) for (let i = 0; i < tongues; i++) {
    const at = ((i + 0.5) / tongues - 0.5) * width, licks = 0.68 + 0.32 * Math.sin(age * (9 + i % 3 * 2.3) + i * 2.1 + serial), middle = 1 - Math.abs(at / width), half = width / tongues * 0.85 * wide * strong, tall = high * strong * licks * middle, sways = Math.sin(age * 6.5 + i * 1.7) * 0.06 * strong;
    const tongue: Corner[] = [[at - half, 0], [at - half * 0.9, tall * 0.3], [at - half * 0.35 + sways * 0.4, tall * 0.62], [at + sways, tall], [at + half * 0.45 + sways * 0.5, tall * 0.55], [at + half * 0.9, tall * 0.26], [at + half, 0], [at, -0.05]];
    brush.shape(tongue, colour, null);
  }
  return [...smoke.paints, ...brush.paints];
}

// how black it has become
export const scorched = (paints: Paint[], share: number): Paint[] => share <= 0 ? paints : paints.map(paint => paint.fill === undefined ? paint : { ...paint, fill: shaded(paint.fill, 1 - 0.7 * share) });
