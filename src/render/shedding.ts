import { Brush, type Paint, WHITE } from './brush.ts';
import type { SimEvent } from '../sim/events.ts';
import type { Point } from '../sim/ragdoll.ts';
import type { Shed } from '../sim/scenery.ts';

// What comes out of things as they are hit: sheets of paper that take their time, sparks, and steam.
export const SHEDDING_SECONDS: Record<Shed, number> = { paper: 4, sparks: 0.7, steam: 1.3, water: 0.9, ribbons: 4.5, goods: 5, coins: 4 };

const PAPER = { sheets: 13, sinks: 0.62, drag: 2.6, fades: 0.8, half: 0.075, tall: 0.1 };
const SPARKS = { count: 16, gravity: 9, long: 0.025 };
const WATER_DROPS = { count: 26, gravity: 11, long: 0.03 };
// so many pieces in a strip, and how long each is
const RIBBONS = { count: 3, pieces: 14, long: 0.09 };
const STEAM = { puffs: 14, speed: 2.8 };

// how many, how big, and how much of its speed is left after it has bounced
const GOODS = { count: 9, gravity: 10, size: 0.075, bounce: 0.35, colours: [0xd05040, 0xe0b840, 0x4a8a5a, 0x4aa0e0, 0xe08ac0, 0xf4f1e6, 0xe07a30] }, COINS = { count: 22, size: 0.022 };

const mixed = (i: number, salt: number): number => Math.abs(Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1;

type Shedding = SimEvent & { kind: 'shed' };

// where something thrown from there is by now, after bouncing once, and how far it has turned
function tumbled(from: Point, vx: number, vy: number, time: number, floor: number): { x: number; y: number; lies: boolean; flown: number } {
  const { gravity, bounce } = GOODS, falls = (vy + Math.sqrt(vy * vy + 2 * gravity * Math.max(0, from.y - floor))) / gravity;
  if (time < falls) return { x: from.x + vx * time, y: from.y + vy * time - gravity * time * time / 2, lies: false, flown: time };
  const up = bounce * (gravity * falls - vy), hop = 2 * up / gravity, t = Math.min(hop, time - falls);
  // and then it rolls a little
  const rolls = time > falls + hop ? (1 - Math.exp(-3 * (time - falls - hop))) / 3 : 0;
  return { x: from.x + vx * falls + vx * bounce * (t + rolls), y: floor + Math.max(0, up * t - gravity * t * t / 2), lies: time > falls + hop, flown: falls + t };
}

const SHEDDING: Record<Shed, (brush: Brush, event: Shedding, time: number, floor: number) => void> = {
  // thrown out, soon slowed down by the air, then rocking to the floor, where they lie flat
  paper: (brush, { x, y, width, height, direction, serial }, time, floor) => {
    const slowed = (1 - Math.exp(-PAPER.drag * time)) / PAPER.drag;
    for (let i = 0; i < PAPER.sheets; i++) {
      const r = (salt: number): number => mixed(i + serial * 17, salt), phase = r(1) * 6.3, rocks = 2.6 + r(2) * 1.6, falls = PAPER.sinks * (0.75 + r(3) * 0.6);
      const start = y + (r(4) - 0.4) * height * 0.8, high = start + (0.8 + r(5) * 2.6) * slowed - falls * Math.max(0, time - 0.15), landed = high <= floor + 0.015;
      const aloft = landed ? Math.min(time, 0.15 + (start + (0.8 + r(5) * 2.6) / PAPER.drag - floor) / falls) : time;
      const at = x + (r(6) - 0.5) * width * 0.8 + (direction * (0.6 + r(7) * 2.4) + (r(8) - 0.5) * 2.6) * (1 - Math.exp(-PAPER.drag * aloft)) / PAPER.drag + Math.sin(aloft * rocks + phase) * 0.13;
      const tilt = Math.cos(aloft * rocks + phase) * 0.7, seen = landed ? 0.1 : 0.25 + 0.75 * Math.abs(Math.sin(aloft * rocks * 0.8 + phase)), c = Math.cos(landed ? 0 : tilt), s = Math.sin(landed ? 0 : tilt), low = Math.max(high, floor + 0.015);
      const corner = (across: number, up: number): readonly [number, number] => [at + across * PAPER.half * c - up * PAPER.tall * seen * s, low + across * PAPER.half * s + up * PAPER.tall * seen * c];
      brush.shape([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], WHITE, 0x555555, 1);
    }
  },
  sparks: (brush, { x, y, width, height, direction, serial }, time, floor) => {
    for (let i = 0; i < SPARKS.count; i++) {
      const r = (salt: number): number => mixed(i + serial * 13, salt), lives = SHEDDING_SECONDS.sparks * (0.4 + r(1) * 0.6);
      if (time > lives) continue;
      const vx = direction * (0.5 + r(2) * 3.5) + (r(3) - 0.5) * 3, vy = 0.5 + r(4) * 3.4, from = { x: x + (r(5) - 0.5) * width * 0.4, y: y + (r(6) - 0.5) * height * 0.3 };
      const at = (t: number): readonly [number, number] => [from.x + vx * t, Math.max(floor + 0.01, from.y + vy * t - SPARKS.gravity * t * t / 2)];
      brush.line([at(Math.max(0, time - SPARKS.long)), at(time)], time < lives * 0.35 ? 0xf6d24a : time < lives * 0.7 ? 0xf09a2a : 0xc85a20, 2.5);
    }
  },
  water: (brush, { x, y, width, height, direction, serial }, time, floor) => {
    for (let i = 0; i < WATER_DROPS.count; i++) {
      const r = (salt: number): number => mixed(i + serial * 11, salt), vx = direction * (0.3 + r(1) * 2.4) + (r(2) - 0.5) * 3, vy = 1 + r(3) * 3.6, from = { x: x + (r(4) - 0.5) * width * 0.5, y: y + (r(5) - 0.5) * height * 0.3 };
      const at = (t: number): readonly [number, number] => [from.x + vx * t, from.y + vy * t - WATER_DROPS.gravity * t * t / 2];
      if (at(time)[1] > floor) brush.line([at(Math.max(0, time - WATER_DROPS.long)), at(time)], i % 3 ? 0x7db7dc : 0xb5d8ea, 3);
    }
  },
  // off the roll, waving behind the end that was thrown, down onto the floor
  ribbons: (brush, { x, y, direction, serial }, time, floor) => {
    for (let i = 0; i < RIBBONS.count; i++) {
      const r = (salt: number): number => mixed(i + serial * 19, salt), vx = direction * (1.2 + r(1) * 2.4) + (r(2) - 0.5) * 1.6, vy = 1.2 + r(3) * 2.2, wide = 0.05;
      const along = Array.from({ length: RIBBONS.pieces }, (_, piece): readonly [number, number] => {
        const t = Math.max(0, time - piece * 0.035), slowed = (1 - Math.exp(-2.2 * t)) / 2.2, wave = Math.sin(t * 7 + piece * 0.7 + r(4) * 6) * 0.07 * Math.min(1, t * 2);
        return [x + vx * slowed - direction * piece * RIBBONS.long * 0.25 * Math.min(1, time), Math.max(floor + 0.015 + piece % 2 * 0.012, y + vy * slowed - 0.75 * t + wave)];
      });
      for (let piece = 1; piece < along.length; piece++) {
        const [ax, ay] = along[piece - 1]!, [bx, by] = along[piece]!;
        brush.shape([[ax, ay - wide / 2], [bx, by - wide / 2], [bx, by + wide / 2], [ax, ay + wide / 2]], WHITE, 0x777777, 1);
      }
    }
  },
  // tins, boxes and fruit, off the shelves and across the floor
  goods: (brush, { x, y, width, height, direction, serial }, time, floor) => {
    for (let i = 0; i < GOODS.count; i++) {
      const r = (salt: number): number => mixed(i + serial * 23, salt), size = GOODS.size * (0.7 + r(1) * 0.7), colour = GOODS.colours[Math.floor(r(2) * GOODS.colours.length)]!;
      const at = tumbled({ x: x + (r(3) - 0.5) * width * 0.8, y: y + (r(4) - 0.4) * height * 0.7 }, direction * (0.4 + r(5) * 2.4) + (r(6) - 0.5) * 1.8, 0.6 + r(7) * 2.2, time, floor + size);
      if (i % 3 === 0) {
        brush.round(at.x, at.y, size, colour);
        continue;
      }
      const angle = at.lies ? 0 : at.flown * (r(8) - 0.5) * 18, c = Math.cos(angle), s = Math.sin(angle), wide = size * (i % 3 === 1 ? 0.75 : 1.15), corner = (across: number, up: number): readonly [number, number] => [at.x + across * wide * c - up * size * s, at.y + across * wide * s + up * size * c];
      brush.shape([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], colour).shape([corner(-1, -0.3), corner(1, -0.3), corner(1, 0.35), corner(-1, 0.35)], WHITE, null);
    }
  },
  coins: (brush, { x, y, width, direction, serial }, time, floor) => {
    for (let i = 0; i < COINS.count; i++) {
      const r = (salt: number): number => mixed(i + serial * 29, salt), at = tumbled({ x: x + (r(1) - 0.5) * width * 0.4, y }, direction * r(2) * 2.2 + (r(3) - 0.5) * 2.6, 1 + r(4) * 3, time, floor + 0.012);
      brush.round(at.x, at.y, COINS.size, i % 3 ? 0xf0c840 : 0xc3ccd2, 0x7a6420, at.lies ? COINS.size * 0.4 : COINS.size * (0.3 + 0.7 * Math.abs(Math.sin(at.flown * 25 + i))));
    }
  },
  steam: (brush, { x, y, width, direction, serial }, time) => {
    for (let i = 0; i < STEAM.puffs; i++) {
      const age = time - i * 0.05;
      if (age <= 0) continue;
      const slowed = (1 - Math.exp(-3 * age)) / 3, r = mixed(i + serial, 2) - 0.5, from = (mixed(serial, 3) - 0.5) * width * 0.6;
      brush.round(x + from + (direction * STEAM.speed + r) * slowed, y - 0.05 + (r * 1.4 - 0.5) * slowed + age * 0.35, 0.06 + 0.24 * age, i % 2 ? 0xc3ced4 : 0xd6dfe3, null);
    }
  },
};

export function shedding(event: SimEvent, time: number, floor: number): Paint[] {
  if (event.kind !== 'shed') return [];
  const left = SHEDDING_SECONDS[event.what] - time, brush = new Brush({ x: 0, y: 0 });
  if (left <= 0) return [];
  SHEDDING[event.what](brush, event, time, floor);
  const opacity = event.what === 'steam' ? 0.8 * left / SHEDDING_SECONDS.steam : Math.min(1, left / PAPER.fades);
  return event.what === 'sparks' || event.what === 'water' ? brush.paints : brush.paints.map(paint => ({ ...paint, opacity }));
}
