import { expect, it } from 'vitest';
import { decorShape, hourOf } from '../../src/render/furniture.ts';
import { Decor } from '../../src/sim/scenery.ts';

// the last two lines are the hands, degrees clockwise from the top
const handsAt = (kind: 'clock' | 'tallClock', hour: number): number[] => decorShape(new Decor(kind, 0, 0, 3), 0, hour).slice(-2).map(({ points: [from, to] }) => (Math.round(Math.atan2(to!.x - from!.x, to!.y - from!.y) * 180 / Math.PI) + 360) % 360);

it.each(['clock', 'tallClock'] as const)('shows what the time is on a %s', kind => {
  expect(handsAt(kind, 3)).toEqual([90, 0]);
  expect(handsAt(kind, 16.5)).toEqual([135, 180]);
  expect(handsAt(kind, hourOf(new Date(2026, 0, 5, 9, 30)))).toEqual([285, 180]);
});
