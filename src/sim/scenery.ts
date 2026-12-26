import type { Point } from './ragdoll.ts';

// What stands about or hangs on a wall, behind everybody. Nobody can bump into it, but blows and bullets that come near it break it.
export type DecorKind = 'stand' | 'plant' | 'cooler' | 'picture' | 'clock' | 'aquarium' | 'extinguisher' | 'shelf' | 'screen'
  | 'bookcase' | 'globe' | 'desk' | 'vending' | 'armchair' | 'rack' | 'console' | 'machine' | 'barrels' | 'bench' | 'stove' | 'fridge' | 'tallClock' | 'statue' | 'pipes' | 'fusebox' | 'cupboard'
  | 'bunk' | 'locker' | 'sandbags' | 'car' | 'tank' | 'pump' | 'transformer' | 'warning';
// what comes out of it every time it is hit
export type Shed = 'paper' | 'sparks' | 'steam';
interface DecorSpec { width: number; height: number; strength: number; hangs?: number; sheds?: Shed }
// hangs is how high up the wall its lower edge is. strength is how much it takes, where a light blow is 1 and a heavy one 2
export const DECOR: Record<DecorKind, DecorSpec> = {
  stand: { width: 0.44, height: 1.34, strength: 1 },
  plant: { width: 0.6, height: 1.25, strength: 2 },
  cooler: { width: 0.38, height: 1.3, strength: 2 },
  aquarium: { width: 0.95, height: 1.22, strength: 2 },
  shelf: { width: 0.9, height: 1.75, strength: 3, sheds: 'paper' },
  bookcase: { width: 1.16, height: 2.2, strength: 5, sheds: 'paper' },
  globe: { width: 0.56, height: 1.13, strength: 1 },
  desk: { width: 1.2, height: 1.14, strength: 3, sheds: 'paper' },
  vending: { width: 0.8, height: 1.85, strength: 4 },
  armchair: { width: 0.9, height: 0.95, strength: 3 },
  rack: { width: 0.7, height: 2.1, strength: 4, sheds: 'sparks' },
  console: { width: 0.8, height: 1.2, strength: 2, sheds: 'sparks' },
  machine: { width: 1.3, height: 1.6, strength: 5, sheds: 'sparks' },
  barrels: { width: 0.9, height: 1.42, strength: 3 },
  bench: { width: 1.2, height: 1.24, strength: 2 },
  stove: { width: 0.7, height: 1.16, strength: 3 },
  fridge: { width: 0.7, height: 1.82, strength: 4 },
  tallClock: { width: 0.48, height: 2, strength: 3 },
  statue: { width: 0.5, height: 1.58, strength: 2 },
  bunk: { width: 1.9, height: 1.7, strength: 4 },
  locker: { width: 0.9, height: 1.9, strength: 4 },
  sandbags: { width: 1.3, height: 0.8, strength: 4 },
  car: { width: 3.4, height: 1.35, strength: 6, sheds: 'sparks' },
  tank: { width: 0.95, height: 2.3, strength: 3 },
  pump: { width: 1.1, height: 1.25, strength: 4, sheds: 'steam' },
  transformer: { width: 1, height: 1.7, strength: 4, sheds: 'sparks' },
  warning: { width: 0.6, height: 0.52, strength: 1, hangs: 1.5 },
  picture: { width: 0.72, height: 0.56, strength: 2, hangs: 1.25 },
  clock: { width: 0.42, height: 0.42, strength: 1, hangs: 1.75 },
  screen: { width: 0.95, height: 0.56, strength: 2, hangs: 1.35, sheds: 'sparks' },
  pipes: { width: 1.2, height: 0.53, strength: 2, hangs: 1.9, sheds: 'steam' },
  fusebox: { width: 0.5, height: 0.65, strength: 2, hangs: 1.2, sheds: 'sparks' },
  cupboard: { width: 0.9, height: 0.6, strength: 2, hangs: 1.5 },
  extinguisher: { width: 0.3, height: 0.72, strength: 1, hangs: 0.8 },
};

// only a blade or a bullet goes through steel, everything else just rattles it
export const PUNCTURED: DecorKind = 'extinguisher';
// a blow this near it is near enough, metres
const NEARBY = 0.28;
const SETTLED_SECONDS = 6;
// one thrown body counts once
const AGAIN_SECONDS = 0.35;

export class Decor {
  readonly kind: DecorKind;
  readonly x: number;
  // its lower edge, and the floor below it
  readonly y: number;
  readonly floor: number;
  // tells one from another of the same kind
  readonly serial: number;
  broken = false;
  // which way it was hit the last time, and how long ago
  direction: 1 | -1 = 1;
  sinceHit = Infinity;
  hits = 0;
  private strength: number;
  private readonly felt = new WeakSet<object>();

  constructor(kind: DecorKind, x: number, floor: number, serial: number) {
    this.kind = kind;
    this.x = x;
    this.floor = floor;
    this.y = floor + (DECOR[kind].hangs ?? 0);
    this.serial = serial;
    this.strength = DECOR[kind].strength;
  }

  get middle(): Point {
    return { x: this.x, y: this.y + DECOR[this.kind].height / 2 };
  }

  step(dt: number): void {
    if (this.sinceHit < SETTLED_SECONDS) this.sinceHit += dt;
  }

  near({ x, y }: Point, margin = NEARBY): boolean {
    const { width, height } = DECOR[this.kind];
    return !this.broken && Math.abs(x - this.x) < width / 2 + margin && y > this.y - margin && y < this.y + height + margin;
  }

  // so small that a near miss will do
  crossed(from: Point, to: Point): boolean {
    const { width, height } = DECOR[this.kind], spare = this.kind === PUNCTURED ? 0.12 : 0;
    return !this.broken && crosses(from, to, this.middle, width / 2 + spare, height / 2 + spare);
  }

  // whether that was the end of it. what is one and the same blow only counts once
  take(power: number, direction: number, blow?: object): boolean {
    if (this.broken || (blow ? this.felt.has(blow) : this.sinceHit < AGAIN_SECONDS)) return false;
    if (blow) this.felt.add(blow);
    this.strength -= power;
    this.direction = direction < 0 ? -1 : 1;
    this.sinceHit = 0;
    this.hits++;
    return this.broken = this.strength <= 0;
  }
}

// whether a straight line goes through a box
export function crosses(from: Point, to: Point, { x, y }: Point, halfWidth: number, halfHeight: number): boolean {
  let enters = 0, leaves = 1;
  for (const [start, end, middle, half] of [[from.x, to.x, x, halfWidth], [from.y, to.y, y, halfHeight]] as const) {
    const way = end - start;
    if (Math.abs(way) < 1e-9) {
      if (Math.abs(start - middle) > half) return false;
      continue;
    }
    const a = (middle - half - start) / way, b = (middle + half - start) / way;
    enters = Math.max(enters, Math.min(a, b));
    leaves = Math.min(leaves, Math.max(a, b));
  }
  return enters <= leaves;
}

export const LAMP = { cord: 0.42, bulb: 0.13, shade: 0.17, spread: 0.62 };
// how near he is when it goes on, and how long it cannot make up its mind
const COMES_ON = 2.3;
const FLICKERING_SECONDS = 0.45;
const SWINGING = { gravity: 26, damping: 0.55, most: 1.2 };
// knocks until the bulb goes, and how hard one of them can be
const KNOCKS = 3, HARDEST_KNOCK = 5.2;

// Hangs from the ceiling, and swings. In a dark room it comes on as he gets there.
export class Lamp {
  readonly x: number;
  // the ceiling, and the floor it shines on
  readonly y: number;
  readonly floor: number;
  // which kind it is, only for its looks
  readonly style: number;
  broken = false;
  angle = 0;
  private spin = 0;
  private knocks = 0;
  private readonly felt = new WeakSet<object>();
  private onFor: number;

  constructor(x: number, y: number, floor: number, on: boolean, style = 0) {
    this.style = style;
    this.x = x;
    this.y = y;
    this.floor = floor;
    this.onFor = on ? Infinity : -1;
  }

  get lit(): boolean {
    if (this.broken || this.onFor < 0) return false;
    return this.onFor > FLICKERING_SECONDS || Math.floor(this.onFor * 24) % 3 === 0;
  }

  get bulb(): Point {
    return { x: this.x + Math.sin(this.angle) * LAMP.cord, y: this.y - Math.cos(this.angle) * LAMP.cord };
  }

  push(spin: number): void {
    this.spin += spin;
  }

  // hit by something moving that fast sideways. whether that was one too many, or null if it is still the same blow
  knock(speed: number, blow: object): boolean | null {
    if (this.felt.has(blow)) return null;
    this.felt.add(blow);
    this.push(Math.max(-HARDEST_KNOCK, Math.min(HARDEST_KNOCK, speed / LAMP.cord)));
    return !this.broken && ++this.knocks >= KNOCKS;
  }

  // whether it came on just now
  step(dt: number, { x, y }: Point): boolean {
    this.spin += (-SWINGING.gravity * Math.sin(this.angle) - SWINGING.damping * this.spin) * dt;
    this.angle = Math.max(-SWINGING.most, Math.min(SWINGING.most, this.angle + this.spin * dt));
    if (this.onFor >= 0) this.onFor += dt;
    if (this.onFor >= 0 || this.broken || Math.abs(x - this.x) > COMES_ON || y < this.floor || y > this.y) return false;
    this.onFor = 0;
    this.push(0.9);
    return true;
  }
}
