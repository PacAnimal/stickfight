import type { Item } from './items.ts';
import type { Point } from './ragdoll.ts';

// What stands about or hangs on a wall, behind everybody. Nobody can bump into it, but blows and bullets that come near it break it.
// what there is in a shopping mall and nowhere else
export type ShopKind = 'storeShelf' | 'freezer' | 'checkout' | 'clothesRack' | 'mannequin' | 'shoeWall' | 'tvWall' | 'perfume' | 'seat' | 'palm' | 'directory' | 'photoBooth' | 'arcade' | 'claw' | 'gumball' | 'atm' | 'burgerBar' | 'menu' | 'cafeTable' | 'fountain' | 'rocket' | 'neon' | 'banner' | 'toyShelf' | 'pallet';
export type DecorKind = ShopKind | 'stand' | 'plant' | 'cooler' | 'picture' | 'clock' | 'aquarium' | 'extinguisher' | 'shelf' | 'screen'
  | 'bookcase' | 'globe' | 'desk' | 'vending' | 'armchair' | 'rack' | 'console' | 'machine' | 'barrels' | 'bench' | 'stove' | 'fridge' | 'tallClock' | 'statue' | 'pipes' | 'fusebox' | 'cupboard'
  | 'bunk' | 'locker' | 'sandbags' | 'car' | 'tank' | 'pump' | 'transformer' | 'warning' | 'junction' | 'printer' | 'hoop' | 'cubicle' | 'sink' | 'mirror' | 'urinal' | 'shower' | 'gunCabinet' | 'grenadeCabinet' | 'medicineCabinet';
// what comes out of it every time it is hit
export type Shed = 'paper' | 'sparks' | 'steam' | 'water' | 'ribbons' | 'goods' | 'coins';
interface DecorSpec { width: number; height: number; strength: number; hangs?: number; sheds?: Shed; steel?: true }
// hangs is how high up the wall its lower edge is. strength is how much it takes, where a light blow is 1 and a heavy one 2.
// Only a point or a bullet gets into steel, everything else just rattles it, and what is inside breaks loose (a Canister)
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
  car: { width: 3.4, height: 1.35, strength: 12, sheds: 'sparks' },
  tank: { width: 0.95, height: 2.3, strength: 3 },
  pump: { width: 1.1, height: 1.25, strength: 4, sheds: 'steam' },
  transformer: { width: 1, height: 1.7, strength: 4, sheds: 'sparks' },
  cubicle: { width: 1.16, height: 2.05, strength: 6, sheds: 'ribbons' },
  sink: { width: 0.62, height: 0.98, strength: 2, sheds: 'water' },
  mirror: { width: 0.6, height: 0.72, strength: 1, hangs: 1.3 },
  urinal: { width: 0.44, height: 0.74, strength: 2, hangs: 0.42, sheds: 'water' },
  shower: { width: 1.04, height: 2.2, strength: 4, sheds: 'water' },
  printer: { width: 1, height: 1, strength: 4, sheds: 'paper' },
  hoop: { width: 1.05, height: 0.78, strength: 4, hangs: 2.12 },
  warning: { width: 0.6, height: 0.52, strength: 1, hangs: 1.5 },
  picture: { width: 0.72, height: 0.56, strength: 2, hangs: 1.25 },
  clock: { width: 0.42, height: 0.42, strength: 1, hangs: 1.75 },
  screen: { width: 0.95, height: 0.56, strength: 2, hangs: 1.35, sheds: 'sparks' },
  pipes: { width: 1.2, height: 0.53, strength: 2, hangs: 1.9, sheds: 'steam' },
  fusebox: { width: 0.5, height: 0.65, strength: 2, hangs: 1.2, sheds: 'sparks' },
  junction: { width: 0.36, height: 0.36, strength: 1, hangs: 1.45, sheds: 'sparks' },
  cupboard: { width: 0.9, height: 0.6, strength: 2, hangs: 1.5 },
  gunCabinet: { width: 1.16, height: 0.44, strength: 1, hangs: 1.15 },
  grenadeCabinet: { width: 0.56, height: 0.36, strength: 1, hangs: 1.2 },
  medicineCabinet: { width: 0.5, height: 0.46, strength: 2, hangs: 1.25 },
  extinguisher: { width: 0.3, height: 0.72, strength: 1, hangs: 0.8, steel: true },
  storeShelf: { width: 1.3, height: 2, strength: 4, sheds: 'goods' },
  freezer: { width: 1.4, height: 2.05, strength: 4, sheds: 'goods' },
  checkout: { width: 1.7, height: 1.4, strength: 4, sheds: 'coins' },
  clothesRack: { width: 1.3, height: 1.5, strength: 2 },
  mannequin: { width: 0.56, height: 1.8, strength: 3 },
  shoeWall: { width: 1.2, height: 1.9, strength: 3, sheds: 'goods' },
  tvWall: { width: 1.7, height: 1.3, strength: 4, hangs: 0.8, sheds: 'sparks' },
  perfume: { width: 1.2, height: 1.36, strength: 2 },
  seat: { width: 1.4, height: 0.85, strength: 3 },
  palm: { width: 1.2, height: 2.7, strength: 3 },
  directory: { width: 0.8, height: 1.9, strength: 2, sheds: 'sparks' },
  photoBooth: { width: 1.3, height: 2, strength: 4, sheds: 'paper' },
  arcade: { width: 0.74, height: 1.85, strength: 3, sheds: 'coins' },
  claw: { width: 0.9, height: 1.95, strength: 3, sheds: 'goods' },
  gumball: { width: 0.44, height: 1.3, strength: 1, sheds: 'goods' },
  atm: { width: 0.8, height: 1.9, strength: 4, sheds: 'paper' },
  burgerBar: { width: 1.9, height: 1.3, strength: 4 },
  menu: { width: 1.7, height: 0.56, strength: 1, hangs: 2.1, sheds: 'sparks' },
  cafeTable: { width: 1.3, height: 1, strength: 2 },
  fountain: { width: 2.4, height: 1.6, strength: 6, sheds: 'water' },
  rocket: { width: 1.2, height: 1.5, strength: 3, sheds: 'sparks' },
  neon: { width: 1.1, height: 0.5, strength: 1, hangs: 2.3, sheds: 'sparks' },
  banner: { width: 0.7, height: 1.3, strength: 1, hangs: 1.9 },
  toyShelf: { width: 1.2, height: 1.9, strength: 3, sheds: 'goods' },
  pallet: { width: 1.2, height: 1.5, strength: 3, sheds: 'goods' },
};

// What can break off something before the rest of it does, from its middle and its foot, as it faces right. only a blade or a bullet gets through a tyre
export type PartKind = 'carWindow' | 'tyre' | 'lamp';
export type PartName = 'frontWindow' | 'rearWindow' | 'quarterWindow' | 'frontTyre' | 'rearTyre' | 'headlight' | 'tailLight';
export interface Part { name: PartName; kind: PartKind; x: number; y: number; width: number; height: number }
export const PARTS: Partial<Record<DecorKind, Part[]>> = {
  car: [
    { name: 'frontWindow', kind: 'carWindow', x: 0.2, y: 1.05, width: 0.66, height: 0.38 }, { name: 'rearWindow', kind: 'carWindow', x: -0.46, y: 1.05, width: 0.5, height: 0.38 }, { name: 'quarterWindow', kind: 'carWindow', x: -0.89, y: 1.02, width: 0.26, height: 0.3 },
    { name: 'frontTyre', kind: 'tyre', x: 1.05, y: 0.29, width: 0.54, height: 0.54 }, { name: 'rearTyre', kind: 'tyre', x: -1.05, y: 0.29, width: 0.54, height: 0.54 },
    { name: 'headlight', kind: 'lamp', x: 1.61, y: 0.65, width: 0.14, height: 0.14 }, { name: 'tailLight', kind: 'lamp', x: -1.6, y: 0.7, width: 0.12, height: 0.14 },
  ],
};
const EDGED: PartKind = 'tyre';

// What falls off it on the way, in that order, and stays on the floor. From left to right and from its foot up, as it faces right. open is a cover, with something dark behind it
export interface Piece { left: number; low: number; right: number; high: number; open?: true }
const off = (left: number, low: number, right: number, high: number): Piece => ({ left, low, right, high });
const cover = (left: number, low: number, right: number, high: number): Piece => ({ left, low, right, high, open: true });
export const PIECES: Partial<Record<DecorKind, Piece[]>> = {
  plant: [off(0.05, 0.8, 0.5, 1.25)],
  cooler: [cover(-0.1, 0.5, 0.1, 0.72)],
  aquarium: [off(-0.46, 1.12, 0.46, 1.23)],
  shelf: [off(-0.46, 1.45, 0.1, 1.76), cover(-0.1, 0.08, 0.41, 0.4)],
  bookcase: [off(-0.59, 2.05, 0.59, 2.21), cover(-0.5, 1.1, -0.05, 1.55), cover(0.05, 0.1, 0.5, 0.55)],
  desk: [cover(0.18, 0.5, 0.5, 0.66), off(-0.25, 0.77, 0.25, 1.15)],
  vending: [cover(-0.35, 1.66, 0.35, 1.79), cover(-0.32, 0.12, 0.15, 0.36), cover(-0.35, 1.02, 0.18, 1.6)],
  armchair: [off(0.26, 0.3, 0.47, 0.69), off(-0.33, 0.72, 0.1, 0.96)],
  rack: [cover(-0.28, 1.48, 0.28, 1.62), cover(-0.28, 0.8, 0.28, 0.94), cover(-0.28, 1.14, 0.28, 1.28)],
  console: [cover(-0.28, 0.1, 0.28, 0.62)],
  machine: [off(-0.56, 1.26, -0.04, 1.61), cover(-0.56, 0.82, -0.2, 1.2), off(0.13, 1.13, 0.61, 1.41)],
  barrels: [off(-0.3, 0.73, 0.3, 1.45), cover(0.08, 0.2, 0.38, 0.5)],
  bench: [cover(-0.53, 0.07, -0.02, 0.8)],
  stove: [cover(-0.27, 0.12, 0.27, 0.56), off(-0.3, 0.92, 0.18, 1.2)],
  fridge: [cover(-0.33, 1.22, 0.33, 1.8), cover(-0.33, 0.07, 0.33, 1.18)],
  tallClock: [off(-0.25, 1.83, 0.25, 2.01), cover(-0.12, 0.48, 0.12, 1.27)],
  statue: [off(-0.2, 1.21, 0.2, 1.62)],
  bunk: [off(-0.94, 1.5, -0.84, 1.71), off(0.2, 1.29, 0.85, 1.5), off(-0.86, 0.44, -0.46, 0.75)],
  locker: [cover(0.15, 0.04, 0.45, 1.9)],
  car: [off(1.4, 0.25, 1.75, 0.5), cover(-0.17, 0.38, 0.66, 0.85), cover(0.95, 0.6, 1.5, 0.84), cover(-0.66, 0.38, -0.17, 0.85)],
  tank: [off(-0.47, 2.08, 0.47, 2.31), cover(-0.3, 0.05, 0.3, 0.3)],
  pump: [off(-0.32, 0.73, 0.02, 1.07), cover(-0.4, 0.15, -0.05, 0.69), off(0.15, 0.78, 0.49, 1.12)],
  transformer: [off(-0.41, 1.26, -0.19, 1.72), cover(-0.42, 0.14, 0.05, 1.11), off(0.19, 1.26, 0.41, 1.72)],
  picture: [off(0.12, 0.28, 0.37, 0.57)],
  screen: [off(-0.48, -0.01, -0.12, 0.26)],
  pipes: [off(0.3, 0.3, 0.61, 0.55)],
  fusebox: [cover(-0.2, 0.05, 0.2, 0.6)],
  cupboard: [cover(0.02, 0.04, 0.42, 0.56)],
  cubicle: [off(-0.02, 0.2, 0.48, 1.86), off(-0.58, 1.86, 0.58, 2.06)],
  shower: [off(-0.02, 0.06, 0.5, 1.96)],
  storeShelf: [off(-0.65, 1.86, 0.65, 2.01), cover(-0.58, 1.02, -0.05, 1.38), cover(0.05, 0.14, 0.58, 0.5)],
  freezer: [cover(-0.62, 0.3, -0.04, 1.75), off(-0.7, 1.84, 0.7, 2.06)],
  checkout: [off(0.32, 0.9, 0.72, 1.41), cover(-0.75, 0.1, -0.1, 0.72)],
  clothesRack: [off(-0.5, 0.6, -0.1, 1.4)],
  mannequin: [off(-0.12, 1.5, 0.12, 1.81), off(0.12, 0.82, 0.29, 1.44)],
  shoeWall: [off(-0.6, 1.2, 0, 1.44), off(0, 0.55, 0.6, 0.79)],
  tvWall: [off(-0.83, 0.66, -0.29, 1.28), off(0.29, 0.02, 0.83, 0.64)],
  seat: [off(-0.7, 0.5, 0.7, 0.86)],
  // the fronds one side at a time, then the top of the trunk with what is left of them
  palm: [off(-0.7, 1.6, 0.05, 2.75), off(0.05, 1.6, 0.7, 2.75), off(-0.1, 1.1, 0.2, 2.75)],
  photoBooth: [off(-0.65, 1.78, 0.65, 2.01), off(-0.1, 0.5, 0.3, 1.76)],
  arcade: [cover(-0.3, 0.1, 0.3, 0.62), off(-0.37, 1.62, 0.37, 1.86)],
  claw: [cover(-0.38, 0.08, 0.38, 0.6)],
  atm: [cover(-0.3, 0.1, 0.3, 0.72), off(-0.4, 1.66, 0.4, 1.91)],
  burgerBar: [off(0.4, 0.9, 0.85, 1.31), cover(-0.85, 0.1, -0.1, 0.72)],
  cafeTable: [off(-0.65, 0, -0.33, 0.9)],
  fountain: [off(-0.42, 1.12, 0.42, 1.3)],
  rocket: [off(-0.24, 1.22, 0.24, 1.51)],
  toyShelf: [off(-0.6, 1.76, 0.6, 1.91), cover(-0.54, 0.65, 0, 1.12)],
  pallet: [off(-0.55, 0.98, 0.05, 1.5)],
  printer: [cover(-0.42, 0.34, 0.42, 0.54), cover(-0.45, 0.88, 0.45, 0.99)],
};
// how often it prints a sheet, and how far away that is heard
export const PRINTER = { seconds: 3.4, heard: 8 };
// a broken fuse box spits sparks, now and then, for good: seconds between, how much that varies, and how far off it is bothered with
export const SHORTED = { seconds: 1.6, varies: 1.4, heard: 14 };
export interface Fallen { piece: Piece; direction: 1 | -1; seconds: number }
// flat on the floor by then
const LANDED_SECONDS = 2;

// this many of them are off when that much of it is worn away
export const piecesOff = (worn: number, count: number): number => Math.min(count, Math.floor(worn * (count + 1) + 1e-6));

// Now and then a blow sets fire to it, there, that wide. inside is only one that lands there
export const FLAMMABLE: Partial<Record<DecorKind, { x: number; y: number; width: number; inside?: true }>> = {
  car: { x: 1.12, y: 0.72, width: 0.75, inside: true }, rack: { x: 0, y: 1.2, width: 0.45 }, console: { x: 0, y: 0.95, width: 0.45 }, machine: { x: -0.2, y: 1.1, width: 0.6 },
  transformer: { x: 0, y: 1.2, width: 0.65 }, stove: { x: -0.05, y: 0.9, width: 0.45 }, vending: { x: 0, y: 1.3, width: 0.5 }, arcade: { x: 0, y: 1.2, width: 0.5 }, clothesRack: { x: 0, y: 0.8, width: 0.9 }, burgerBar: { x: -0.4, y: 0.95, width: 0.6 }, pallet: { x: 0, y: 0.9, width: 0.8 }, printer: { x: 0, y: 0.85, width: 0.7 },
};
const FLAMES_HIGH = 0.25;
export const FIRE = { chance: 0.12, seconds: 14, crackles: 1.7, heard: 9, shines: 1.9 };

export class Fire {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly serial: number;
  age = 0;

  constructor({ x, y }: Point, width: number, serial: number) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.serial = serial;
  }

  get out(): boolean {
    return this.age >= FIRE.seconds;
  }

  // whether it is time to be heard again
  step(dt: number): boolean {
    const before = Math.floor(this.age / FIRE.crackles);
    this.age += dt;
    return Math.floor(this.age / FIRE.crackles) > before;
  }
}

// the lamps in the room are out once it breaks, and flicker when it takes a knock
export const POWERS: DecorKind = 'fusebox';
// these are on the mains, and go on spraying once they are broken: how high up the pipe is
export const LEAKS: Partial<Record<DecorKind, number>> = { cubicle: 0.35, sink: 0.6, urinal: 0.95, shower: 2, fountain: 0.7 };
export const LEAKING_SECONDS = 12;
// a blow this near it is near enough, metres
const NEARBY = 0.28;
const SETTLED_SECONDS = 14;
// one thrown body counts once
const AGAIN_SECONDS = 0.35;

// whether a blow or a bullet got to a box that big
export type Touches = (middle: Point, halfWidth: number, halfHeight: number) => boolean;

export class Decor {
  readonly kind: DecorKind;
  readonly x: number;
  // its lower edge, and the floor below it
  readonly y: number;
  readonly floor: number;
  // tells one from another of the same kind
  readonly serial: number;
  broken = false;
  get steel(): boolean {
    return DECOR[this.kind].steel === true;
  }

  // which way it was hit the last time, and how long ago
  direction: 1 | -1 = 1;
  sinceHit = Infinity;
  hits = 0;
  // since a ball went through the net
  swish = Infinity;
  // behind the glass of a cabinet, until somebody takes it or breaks that
  holds: Item | null = null;
  grenades = 0;
  // bottles of painkillers, and whether somebody has had the door open
  pills = 0;
  open = false;
  // a fuse box the whole building hangs on
  main = false;
  // seconds until a broken fuse box sparks again
  shorted = 0;
  readonly gone = new Set<PartName>();
  readonly fallen: Fallen[] = [];
  fire: Fire | null = null;
  // from 0 to 1
  charred = 0;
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

  get facing(): 1 | -1 {
    return this.kind !== 'car' || this.serial % 2 ? 1 : -1;
  }

  // whatever breaks off where it was touched, each of them where it is
  lose(touches: Touches, sharp: boolean): Part[] {
    if (this.broken) return [];
    const placed = (PARTS[this.kind] ?? []).map(part => ({ ...part, x: this.x + part.x * this.facing, y: this.y + part.y }));
    const lost = placed.filter(part => !this.gone.has(part.name) && (sharp || part.kind !== EDGED) && touches(part, part.width / 2, part.height / 2));
    for (const { name } of lost) this.gone.add(name);
    return lost;
  }

  // whether a blow there sets fire to it, if it is one of those that do
  catches(touches: Touches): boolean {
    const spot = FLAMMABLE[this.kind];
    if (!spot || this.fire || this.charred > 0 || this.broken) return false;
    return !spot.inside || touches({ x: this.x + spot.x * this.facing, y: this.y + spot.y }, spot.width / 2, FLAMES_HIGH);
  }

  ignite(): void {
    const spot = FLAMMABLE[this.kind]!;
    this.fire = new Fire({ x: this.x + spot.x * this.facing, y: this.y + spot.y }, spot.width, this.serial);
  }

  step(dt: number): void {
    fall(this.fallen, dt);
    if (this.fire) this.charred = Math.min(1, this.fire.age / FIRE.seconds);
    if (this.sinceHit < SETTLED_SECONDS) this.sinceHit += dt;
    if (this.swish < SETTLED_SECONDS) this.swish += dt;
  }

  near({ x, y }: Point, margin = NEARBY): boolean {
    const { width, height } = DECOR[this.kind];
    return !this.broken && Math.abs(x - this.x) < width / 2 + margin && y > this.y - margin && y < this.y + height + margin;
  }

  // so small that a near miss will do
  crossed(from: Point, to: Point): boolean {
    const { width, height } = DECOR[this.kind], spare = this.steel ? 0.12 : 0;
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
    const pieces = PIECES[this.kind] ?? [];
    for (const piece of pieces.slice(this.fallen.length, piecesOff(1 - this.strength / DECOR[this.kind].strength, pieces.length))) this.fallen.push({ piece: this.facing > 0 ? piece : { ...piece, left: -piece.right, right: -piece.left }, direction: this.direction, seconds: 0 });
    return this.broken = this.strength <= 0;
  }
}

export const fall = (pieces: Fallen[], dt: number): void => pieces.forEach(piece => { if (piece.seconds < LANDED_SECONDS) piece.seconds += dt; });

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
  // somebody shot the fuse box
  dead = false;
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
    if (this.broken || this.dead || this.onFor < 0) return false;
    return this.onFor > FLICKERING_SECONDS || Math.floor(this.onFor * 24) % 3 === 0;
  }

  get bulb(): Point {
    return { x: this.x + Math.sin(this.angle) * LAMP.cord, y: this.y - Math.cos(this.angle) * LAMP.cord };
  }

  flicker(): void {
    if (this.lit) this.onFor = 0;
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
    if (this.onFor >= 0 || this.broken || this.dead || Math.abs(x - this.x) > COMES_ON || y < this.floor || y > this.y) return false;
    this.onFor = 0;
    this.push(0.9);
    return true;
  }
}
