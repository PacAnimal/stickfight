import type { Ledge } from './climbs.ts';
import type { ItemKind } from './items.ts';

// a stretch of floor, all the way down
export interface Ground { from: number; to: number; y: number }
// a slab hanging in the air, y is its top
export interface Platform { from: number; to: number; y: number; thickness: number }
export type Thing = { kind: 'crate'; x: number; y: number; size: number } | { kind: 'ball' | 'bag' | 'door'; x: number; y: number } | { kind: ItemKind; x: number; y: number };
// somebody who turns up once the player is close enough
export interface Post { x: number; y: number; armed?: ItemKind; runs?: boolean; health: number }
export interface Stretch { grounds: Ground[]; platforms: Platform[]; ledges: Ledge[]; things: Thing[]; posts: Post[] }

// a wall behind him, and nothing but trouble ahead
export const LEVEL_START = -2.5;
export const START_WALL = 7;
export const SLAB = 0.24;
export const CRATE = 0.5;
// what there is to climb onto, one hop or a proper climb. always on a floor that leads on without them, since they can be smashed
const CARGO = { low: 1, high: 1.9 };
export const DOORWAY_HEIGHT = 2.1;
const CEILING = 3;
const ELBOW_ROOM = 0.4;
// walls lower than this are not worth climbing
const LOWEST_LEDGE = 0.7;
const HIGHEST = 7, DEEPEST = -7;
const GUNS: ItemKind[] = ['gun', 'gun', 'shotgun', 'rifle', 'sword', 'sword'];
// how far he has to go before it is as hard as it gets, metres
const TOUGHEST_AT = 260;

type Part = 'yard' | 'step' | 'cliff' | 'drop' | 'pit' | 'balcony' | 'scaffold' | 'room';
const PARTS: { part: Part; weight: number; rises?: number }[] = [
  { part: 'yard', weight: 3 }, { part: 'step', weight: 2, rises: 1 }, { part: 'cliff', weight: 3, rises: 1 }, { part: 'drop', weight: 4, rises: -1 },
  { part: 'pit', weight: 2 }, { part: 'balcony', weight: 3 }, { part: 'scaffold', weight: 2 }, { part: 'room', weight: 2 },
];

// Makes up the way to the right as he goes. The same seed is the same level.
export class Level {
  readonly grounds: Ground[] = [];
  readonly platforms: Platform[] = [];
  private dice: number;
  private x = LEVEL_START;
  private y = 0;
  private last: Part = 'yard';
  private readonly parts: Record<Part, () => void> = {
    yard: () => this.yard(), step: () => this.step(), cliff: () => this.cliff(), drop: () => this.drop(), pit: () => this.pit(), balcony: () => this.balcony(), scaffold: () => this.scaffold(), room: () => this.room(),
  };
  private open: Ground = { from: LEVEL_START, to: LEVEL_START, y: 0 };
  private cargo: { from: number; to: number; y: number; top: number }[] = [];
  private stretch: Stretch = { grounds: [], platforms: [], ledges: [], things: [], posts: [] };

  constructor(seed: number) {
    this.dice = (seed * 16807 + 1234577) % 2147483646 + 1;
    this.floor(14.5);
    this.thing('sword', 2.4);
    this.crate(5.4);
    this.crate(7.4, CARGO.low);
    this.post(9.5);
  }

  // everything new up to there
  grow(to: number): Stretch | null {
    // the last floor may still go on
    while (this.open.from < to) this.add();
    const { stretch } = this;
    if (stretch.grounds.length === 0) return null;
    // whatever stands on the open floor waits for it
    const waits = ({ x }: { x: number }): boolean => x > this.open.from, ready = (at: { x: number }): boolean => !waits(at);
    this.stretch = { grounds: [], platforms: [], ledges: [], things: stretch.things.filter(waits), posts: stretch.posts.filter(waits) };
    return { ...stretch, things: stretch.things.filter(ready), posts: stretch.posts.filter(ready) };
  }

  private roll(): number {
    this.dice = this.dice * 48271 % 2147483647;
    return this.dice / 2147483647;
  }

  private between(least: number, most: number): number {
    return least + (most - least) * this.roll();
  }

  private oneOf<T>(choices: readonly T[]): T {
    return choices[Math.floor(this.roll() * choices.length)]!;
  }

  // from 0 to 1
  private get toughness(): number {
    return Math.min(1, Math.max(0, this.x) / TOUGHEST_AT);
  }

  private add(): void {
    const fitting = PARTS.filter(({ part, rises = 0 }) => part !== this.last && !(rises > 0 && this.y > HIGHEST) && !(rises < 0 && this.y < DEEPEST));
    let left = this.roll() * fitting.reduce((sum, { weight }) => sum + weight, 0);
    this.last = fitting.find(({ weight }) => (left -= weight) < 0)!.part;
    this.parts[this.last]();
  }

  // from here on, at the height he is at. a change of height leaves an edge
  private floor(length: number): { from: number; to: number } {
    const { open, x: from, y } = this, to = this.x += length;
    if (open.y === y) open.to = to;
    else {
      this.grounds.push(open);
      this.stretch.grounds.push(open);
      if (Math.abs(open.y - y) >= LOWEST_LEDGE) this.stretch.ledges.push({ x: from, y: Math.max(open.y, y), side: y > open.y ? 1 : -1, wall: true });
      this.open = { from, to, y };
    }
    return { from, to };
  }

  private slab(from: number, to: number, y: number): void {
    const slab = { from, to, y, thickness: SLAB };
    this.platforms.push(slab);
    this.stretch.platforms.push(slab);
    this.stretch.ledges.push({ x: from, y, side: 1, wall: false }, { x: to, y, side: -1, wall: false });
  }

  private thing(kind: Exclude<Thing['kind'], 'crate'>, x: number, y = this.y): void {
    this.stretch.things.push({ kind, ...this.clear(x, y) });
  }

  private crate(x: number, size = CRATE, y = this.y): void {
    this.stretch.things.push({ kind: 'crate', x, y, size });
    if (size > CRATE) this.cargo = [...this.cargo.slice(-4), { from: x - size / 2, to: x + size / 2, y, top: y + size }];
  }

  // on top of a big crate rather than inside it
  private clear(x: number, y: number): { x: number; y: number } {
    const under = this.cargo.filter(crate => crate.y === y && x > crate.from - ELBOW_ROOM && x < crate.to + ELBOW_ROOM).sort((a, b) => b.top - a.top)[0];
    return under ? { x: Math.min(under.to - ELBOW_ROOM, Math.max(under.from + ELBOW_ROOM, x)), y: under.top } : { x, y };
  }

  // one big crate, or a low one to get up on the high one
  private stack(from: number, to: number, roofed: boolean): void {
    const high = !roofed && this.roll() < 0.5, side = this.oneOf([-1, 1] as const), room = (towards: number): number => CARGO.low / 2 + (high && side === towards ? CARGO.high : 0);
    const x = this.between(from + room(-1), to - room(1));
    this.crate(x, CARGO.low);
    if (high) this.crate(x + side * (CARGO.low + CARGO.high) / 2, CARGO.high);
    if (this.roll() < 0.5) this.thing(this.oneOf(GUNS), x);
    else this.crate(x, CRATE, this.y + CARGO.low);
  }

  private post(x: number, y = this.y): void {
    const armed = this.roll() < 0.12 + 0.16 * this.toughness ? this.oneOf(['gun', 'sword', 'sword'] as const) : undefined;
    this.stretch.posts.push({ ...this.clear(x, y), health: Math.round(45 + 45 * this.toughness + this.between(0, 15)), runs: this.roll() < 0.4, ...(armed && { armed }) });
  }

  // one, or two of them later on
  private guards(from: number, to: number, y = this.y): void {
    const several = 1 + Number(this.roll() < 0.3 + 0.5 * this.toughness) + Number(this.roll() < 0.5 * this.toughness);
    for (let i = 0; i < several; i++) this.post(from + (to - from) * (i + 0.5 + this.between(-0.2, 0.2)) / several, y);
  }

  // a bag needs something to hang from
  private litter(from: number, to: number, roofed = false): void {
    const { y } = this, gun = this.roll() < 0.4 ? this.between(from, to) : null, x = this.between(from, to - 0.6), kind = this.oneOf(['cargo', 'cargo', 'crates', 'crate', 'ball', roofed ? 'bag' : 'cargo', 'none'] as const);
    if (kind === 'crates') for (const [dx, dy] of [[0, 0], [0.55, 0], [0.28, 0.5]] as const) this.crate(x + dx, CRATE, y + dy);
    else if (kind === 'crate') this.crate(x);
    else if (kind === 'cargo') this.stack(from, to, roofed);
    else if (kind !== 'none') this.thing(kind, x);
    if (gun !== null) this.thing(this.oneOf(GUNS), gun);
  }

  private yard(): void {
    const { from, to } = this.floor(this.between(8, 13));
    this.litter(from + 1.5, to - 1.5);
    this.guards(from + 3, to - 1);
  }

  // up onto something no higher than his chest, once or twice
  private step(): void {
    for (let i = this.oneOf([1, 1, 2]); i > 0; i--) {
      this.y += this.between(0.95, 1.35);
      this.floor(this.between(3.5, 6));
    }
    this.guards(this.x - 3, this.x - 1);
  }

  private cliff(): void {
    this.floor(2.5);
    this.y += this.between(2, 2.9);
    const { from, to } = this.floor(this.between(7, 10));
    this.litter(from + 2, to - 1);
    this.guards(from + 2, to - 1);
  }

  private drop(): void {
    this.y -= this.between(1.6, 3);
    const { from, to } = this.floor(this.between(7, 10));
    this.litter(from + 3, to - 1);
    this.guards(from + 3, to - 1);
  }

  // over it at a run, or down into it and up again
  private pit(): void {
    this.floor(3);
    const { y } = this, deep = this.between(1.9, 2.7), { from, to } = (this.y = y - deep, this.floor(this.between(2.6, 5.2)));
    if (this.roll() < 0.5) this.thing(this.oneOf(GUNS), (from + to) / 2);
    if (to - from > 3.6) this.post((from + to) / 2);
    this.y = y;
    this.floor(4);
  }

  // somebody up there, and somebody below
  private balcony(): void {
    const { from, to } = this.floor(this.between(10, 13)), left = from + this.between(2.5, 4), right = left + this.between(3.5, 5), y = this.y + this.between(2.4, 2.8);
    this.slab(left, right, y);
    this.guards(left + 0.6, right - 0.6, y);
    this.post(Math.min(to - 0.8, right + 1.5));
    if (this.roll() < 0.6) this.thing(this.oneOf(GUNS), (left + right) / 2, y);
  }

  private scaffold(): void {
    const { from } = this.floor(this.between(13, 15)), first = this.y + this.between(2.3, 2.6), second = first + this.between(2.2, 2.6);
    this.slab(from + 2.5, from + 7, first);
    this.slab(from + 5.5, from + 10.5, second);
    this.post(from + 4, first);
    this.post(from + 8.5, second);
    this.post(from + 9.5);
    this.thing(this.oneOf(['rifle', 'shotgun', 'gun'] as const), from + 9, second);
  }

  // a door at either end and a roof over it
  private room(): void {
    this.floor(2.5);
    const { from, to } = this.floor(this.between(8, 11));
    for (const x of [from, to]) this.thing('door', x);
    this.slab(from - 0.3, to + 0.3, this.y + CEILING + SLAB);
    this.litter(from + 1.5, to - 2, true);
    this.guards(from + 2.5, to - 1.5);
    this.floor(2.5);
  }
}
