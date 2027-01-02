import { DEAFENING } from '../sim/noise.ts';
import type { Simulation } from '../sim/simulation.ts';
import { BLACK, Brush, WHITE, type Paint } from './brush.ts';

// how fast it falls back, a share of the meter a second, and how long the loudest stays marked
const FALLS = 0.9, PEAK_SECONDS = 0.8;
// green, then yellow, then red, from the bottom up
const BANDS: readonly [share: number, colour: number][] = [[0.3, 0x55b04a], [0.6, 0xe0c43a], [1, 0xd8432f]];
const UNLIT = 0xe6e6e6, PEAK = 0xd8432f;
// the gap between two segments is a share of one, and the loudest is a line as thick as a tenth of one, in the gap
const FRAME = 0.028, SEGMENTS = 14, GAP = 0.3, MARK = 0.1;

// Shows how loud he is, jumping up with every noise and falling back slowly
export class NoiseMeter {
  level = 0;
  peak = 0;
  private held = 0;

  update({ noise }: Simulation, seconds: number): void {
    const now = Math.min(1, noise / DEAFENING);
    this.level = Math.max(now, this.level - FALLS * seconds);
    this.held = now >= this.peak ? 0 : this.held + seconds;
    this.peak = now >= this.peak ? now : this.held < PEAK_SECONDS ? this.peak : Math.max(this.level, this.peak - FALLS * seconds);
  }
}

// how many segments are lit, and in the gap above the last of those the loudest is marked
export const litOf = (share: number): number => Math.min(SEGMENTS, Math.round(share * SEGMENTS));

// lit segments from the bottom, in the colour of where they are, and over them a red line for the loudest
export function noiseMeterArt({ x, low, width, height }: { x: number; low: number; width: number; height: number }, { level, peak }: NoiseMeter): Paint[] {
  const brush = new Brush({ x, y: low }), tall = height / SEGMENTS, lit = litOf(level), marked = litOf(peak);
  brush.box(-2 * FRAME, -2 * FRAME, width + 2 * FRAME, height + 2 * FRAME, BLACK, null).box(-FRAME, -FRAME, width + FRAME, height + FRAME, WHITE, null);
  for (let i = 0; i < SEGMENTS; i++) {
    const colour = BANDS.find(([top]) => (i + 1) / SEGMENTS <= top + 1e-9)![1];
    brush.box(0, i * tall + GAP * tall / 2, width, (i + 1) * tall - GAP * tall / 2, i < lit ? colour : UNLIT, null);
  }
  // over the top segment it is as high as it goes, inside the frame
  const mark = Math.min(marked * tall, height - MARK * tall / 2);
  if (marked > 0) brush.box(0, mark - MARK * tall / 2, width, mark + MARK * tall / 2, PEAK, null);
  return brush.paints;
}
