import { type Elevator, LIFT } from '../sim/elevator.ts';
import type { Interior } from '../sim/level.ts';
import type { Point } from '../sim/ragdoll.ts';
import { BLACK, Brush, GREY, type Paint, shaded } from './brush.ts';

const STEEL = 0xb4bbc2, INSIDE = 0xe9e4d4, SHAFT = 0x2b2f33, GREEN = 0x35c04a, RED = 0xe0322b, UNLIT = 0x4a4f55;
const FRAME = 0.12, HALF = LIFT.width / 2;
// how much of the doors is left to see once he is behind them, and while it goes
const SEEN_THROUGH = { still: 0.4, moving: 0.58 };
// the car goes past this much of the slab it stops at
const SILL = 0.3;
const ROPES = [-0.12, 0.12];

export const floorsOf = ({ lift }: Elevator): number[] => [lift.low, lift.high];

// the inside of the car, with a rail along the back and a light in the ceiling
export function carArt({ lift, y }: Elevator): Paint[] {
  const brush = new Brush({ x: lift.x, y });
  brush.box(-HALF, 0, HALF, LIFT.height, INSIDE, BLACK, 2);
  for (const x of [-HALF / 3, HALF / 3]) brush.line([[x, 0.2], [x, LIFT.height - 0.12]], shaded(INSIDE, 0.82), 1.2);
  // the floor of it, as far back as the wall
  brush.box(-HALF, 0, HALF, 0.2, shaded(INSIDE, 0.7), null);
  brush.line([[-HALF, 0.2], [HALF, 0.2]], shaded(INSIDE, 0.5), 1.2);
  brush.box(-HALF + 0.08, 0.98, HALF - 0.08, 1.03, GREY, BLACK, 1);
  brush.box(-0.3, LIFT.height - 0.08, 0.3, LIFT.height - 0.02, 0xfffbe0, BLACK, 1);
  return brush.paints;
}

// nothing he holds sticks out through the wall beside it
export const insideCar = ({ lift }: Elevator, { x, y }: Point): Point => ({ x: Math.max(lift.x - HALF, Math.min(lift.x + HALF, x)), y });

// two of them, each into the wall on its own side
export function leavesArt({ lift, y, gap, state }: Elevator, floor = y, his = false): Paint[] {
  const brush = new Brush({ x: lift.x, y: floor }), open = floor === y ? gap * HALF : 0;
  if (open < HALF) for (const side of [-1, 1]) {
    brush.box(side * open, 0, side * HALF, LIFT.height, STEEL, BLACK, 1.5);
    const groove = side * (open + HALF * 0.5);
    if (Math.abs(groove) < HALF) brush.line([[groove, 0.15], [groove, LIFT.height - 0.15]], shaded(STEEL, 0.8), 1.2);
  }
  return his ? brush.paints.map(paint => ({ ...paint, opacity: SEEN_THROUGH[state === 'moving' ? 'moving' : 'still'] })) : brush.paints;
}

// what is on the wall of one floor, with the doors as they are there
export function elevatorArt(elevator: Elevator, floor: number): Paint[] {
  const { lift, y, boarded } = elevator, here = floor === y, brush = new Brush({ x: lift.x, y: floor }), edge = HALF + FRAME;
  brush.box(-edge, 0, edge, LIFT.front, shaded(STEEL, 0.75), BLACK, 2);
  const doors = here && boarded ? [] : [...(here ? carArt(elevator) : []), ...leavesArt(elevator, floor)];
  const { button } = LIFT, plate = new Brush({ x: lift.x + button.x, y: floor });
  plate.box(-0.09, button.y - 0.14, 0.09, LIFT.light.y + 0.1, STEEL, BLACK, 1.5);
  plate.round(0, button.y, 0.055, RED, BLACK);
  return [...brush.paints, ...doors, ...plate.paints];
}

// what shines, also in the dark: whether it works, and which way it is going
export function elevatorLights({ lift, y, speed, works, boarded }: Elevator, floor: number): Paint[] {
  const brush = new Brush({ x: lift.x, y: floor }), { light } = LIFT, up = (LIFT.height + LIFT.front) / 2;
  brush.round(light.x, light.y, 0.035, works ? GREEN : RED, BLACK);
  // the car he is in goes past in front of them
  if (boarded && y !== floor && y < floor + LIFT.front && y + LIFT.height > floor + LIFT.height) return brush.paints;
  for (const way of [1, -1]) {
    const x = -way * 0.09, tip = up + way * 0.05, foot = up - way * 0.04;
    brush.shape([[x - 0.055, foot], [x + 0.055, foot], [x, tip]], Math.sign(speed) === way ? GREEN : UNLIT, BLACK, 1);
  }
  return brush.paints;
}

// what is between the two floors, as if the wall in front of it were cut away
export function shaftArt({ lift, y }: Elevator, interiors: readonly Interior[] = []): Paint[] {
  const room = interiors.find(({ from, to, y: floor, top }) => lift.x > from && lift.x < to && lift.low > floor - 0.1 && lift.low < top);
  // in a hall it stands free, all the way up to its ledge
  const low = Math.max(lift.low + LIFT.front, room && room.top < lift.high ? room.top : -Infinity), high = lift.high - SILL, brush = new Brush({ x: lift.x, y: 0 });
  // through no more than a slab there is nothing to see
  if (high - low < 0.5) return [];
  brush.box(-HALF - 0.08, low, HALF + 0.08, high, SHAFT, BLACK, 2);
  for (const side of [-1, 1]) brush.box(side * (HALF + 0.03), low, side * (HALF - 0.03), high, GREY, null);
  const top = Math.max(low, Math.min(high, y + LIFT.height));
  if (top < high) for (const x of ROPES) brush.line([[x, top], [x, high]], GREY, 1.2);
  return brush.paints;
}
