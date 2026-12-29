import { BLACK, Brush, shaded, type Corner, type Paint } from './brush.ts';
import { ESCALATOR, heightOn, type Escalator } from '../sim/escalator.ts';
import { SLAB } from '../sim/level.ts';

const STEEL = 0xb9c2c8, DARK = 0x33393e, GLASS = 0xbfe0ec, RUBBER = 0x22262a;
// how far the handrail goes on past the first and the last step, and how thick what carries it all is
const PAST = 0.55, THICK = 0.5;

// how high the floor or the slope is at x, also a little beside it
const along = ({ belt }: Escalator, x: number): number => heightOn(belt, Math.max(belt.from, Math.min(belt.to, x)))!;

function rail(escalator: Escalator, above: number): Corner[] {
  const { from, to } = escalator.belt;
  return [from - PAST, from, to, to + PAST].map(x => [x, along(escalator, x) + above]);
}

// the steps, what carries them, and the far side of it. people stand in front of this
export function escalatorShape(escalator: Escalator): Paint[] {
  const { belt, halted } = escalator, brush = new Brush({ x: 0, y: 0 }), { from, to, low } = belt;
  // the edge of the floor it goes up through, which has a hole there
  brush.box(from, belt.high - SLAB, to, belt.high, 0xe6e2da, null);
  const line = rail(escalator, 0), under: Corner[] = [...line].reverse().map(([x, y]) => [x, Math.max(low, y - THICK)]);
  brush.shape([[from, along(escalator, from)], [to, along(escalator, to)], [belt.up > 0 ? to : from, low]], 0xe6e2da, null);
  brush.shape([...line, ...under], shaded(STEEL, 0.85)).line(rail(escalator, ESCALATOR.rail), shaded(RUBBER, 1), 4);
  for (const { left, right, high: y } of escalator.treads()) {
    const base = Math.max(low, y - ESCALATOR.rise * 1.6);
    brush.box(left, base, right, y, 0x8d979e, BLACK, 1);
    for (let i = 1; i < 5; i++) brush.line([[left + (right - left) * i / 5, base + 0.02], [left + (right - left) * i / 5, y - 0.045]], 0x737d84, 1);
    brush.line([[left, y - 0.02], [right, y - 0.02]], halted ? 0x9a8a50 : 0xf0cf50, 2.5);
  }
  return brush.paints;
}

// the near side, which people are behind up to their hips
export function escalatorFront(escalator: Escalator): Paint[] {
  const { belt, phase, halted } = escalator, top = rail(escalator, ESCALATOR.rail), foot = rail(escalator, 0.06), brush = new Brush({ x: 0, y: 0 });
  const [pane] = new Brush({ x: 0, y: 0 }).shape([...foot, ...[...top].reverse()], GLASS, null).paints;
  brush.shape([...rail(escalator, 0.08), ...rail(escalator, -0.2).reverse().map(([x, y]): Corner => [x, Math.max(belt.low, y)])], STEEL);
  for (let x = belt.from; x <= belt.to + 0.01; x += (belt.to - belt.from) / 4) brush.line([[x, along(escalator, x) + 0.08], [x, along(escalator, x) + ESCALATOR.rail]], 0x9fb4bd, 1.5);
  for (const [i, end] of [top[0]!, top.at(-1)!].entries()) {
    const side = i ? 1 : -1;
    brush.line([end, [end[0] + side * 0.13, end[1] - 0.12], [end[0] + side * 0.13, end[1] - 0.3], [end[0], end[1] - 0.42]], RUBBER, 6);
  }
  brush.line(top, RUBBER, 6);
  // marks on the handrail, so that it can be seen to move
  const way = belt.climbs ? belt.up : -belt.up, wide = belt.to - belt.from, shift = halted ? 0 : phase * ESCALATOR.run;
  for (let x = way > 0 ? shift : ESCALATOR.run - shift; x < wide; x += ESCALATOR.run * 2) brush.line([[belt.from + x, along(escalator, belt.from + x) + ESCALATOR.rail + 0.015], [belt.from + Math.min(wide, x + 0.1), along(escalator, belt.from + x + 0.1) + ESCALATOR.rail + 0.015]], 0x6a747b, 2);
  // which way it goes, or that it does not
  const foremost = belt.climbs === belt.up > 0 ? belt.from : belt.to, y = along(escalator, foremost) + 0.45;
  brush.round(foremost, y, 0.1, halted ? 0xc03028 : 0x3fa050, DARK).line(halted ? [[foremost - 0.05, y], [foremost + 0.05, y]] : [[foremost - 0.05 * way, y], [foremost + 0.05 * way, y]], 0xffffff, 3);
  if (!halted) brush.line([[foremost, y + 0.05], [foremost + 0.055 * way, y], [foremost, y - 0.05]], 0xffffff, 2);
  return [{ ...pane!, opacity: 0.3 }, ...brush.paints];
}
