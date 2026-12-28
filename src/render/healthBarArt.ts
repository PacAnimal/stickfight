import { BLACK, Brush, shaded, WHITE, type Corner, type Paint } from './brush.ts';

// shares of a full bar: what he has, what he had before the last blow, and where the painkillers will get him
export interface Gauge { health: number; was: number; goal: number }
// x is the end it drains towards, and a negative width goes to the left of it
export interface Place { x: number; top: number; width: number; height: number }

const FRAME = 0.028;
const LOW = 0.25;
const FLASHES = 5;
// top, middle and bottom of what fills it, as light falls on a tube
const BANDS = [0.3, 0.4, 0.3];
type Tube = [top: number, middle: number, bottom: number];
const GONE: Tube = [0xcfcfcf, 0xe6e6e6, 0xf4f4f4], TRAIL: Tube = [0xfff7a0, 0xffd91a, 0xf0a800], COMING: Tube = [0x7c7c7c, 0x6a6a6a, 0x585858];
const STRIPES = { colour: 0xb0b0b0, every: 0.13, thick: 0.055, speed: 0.4 };

const mixed = (colour: number, white: number): number => [16, 8, 0].reduce((sum, shift) => sum + (Math.round((colour >> shift & 255) * (1 - white) + 255 * white) << shift), 0);
const glossy = (colour: number, white = 0): Tube => [mixed(colour, 0.38 + white), mixed(colour, white), shaded(mixed(colour, white), 0.72)];

export function healthBarArt({ x, top, width, height }: Place, { health, was, goal }: Gauge, colour: number, time: number): Paint[] {
  const way = Math.sign(width), long = Math.abs(width), brush = new Brush({ x, y: top - height });
  const box = (from: number, low: number, to: number, high: number, colour: number): Brush => brush.box(way * from, low, way * to, high, colour, null);
  const tube = (from: number, to: number, colours: Tube): void => {
    let high = height;
    for (const [i, share] of BANDS.entries()) {
      box(from * long, high - share * height, to * long, high, colours[i]!);
      high -= share * height;
    }
  };
  box(-2 * FRAME, -2 * FRAME, long + 2 * FRAME, height + 2 * FRAME, BLACK);
  box(-FRAME, -FRAME, long + FRAME, height + FRAME, WHITE);
  tube(0, 1, GONE);
  if (was > health) tube(health, was, TRAIL);
  if (goal > health) {
    tube(health, goal, COMING);
    stripes(brush, way, health * long, goal * long, height, time);
  }
  if (health > 0) tube(0, health, glossy(colour, health <= LOW && Math.floor(time * FLASHES * 2) % 2 === 1 ? 0.3 : 0));
  return brush.paints;
}

// arrowheads on their way from what he has to what he will have
function stripes(brush: Brush, way: number, from: number, to: number, height: number, time: number): void {
  const { colour, every, thick, speed } = STRIPES, tip = height / 2, inside = (x: number): number => way * Math.max(from, Math.min(to, x));
  for (let x = from - tip - thick + (time * speed) % every; x < to; x += every) {
    const corners: Corner[] = [[x, 0], [x + thick, 0], [x + thick + tip, height / 2], [x + thick, height], [x, height], [x + tip, height / 2]];
    if (x + thick + tip > from) brush.shape(corners.map(([at, y]) => [inside(at), y] as const), colour, null);
  }
}
