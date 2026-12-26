import type { Ledge } from './climbs.ts';
import { DEEPER, SKIPPED, ZONES, type Zone } from './complex.ts';
import type { ItemKind } from './items.ts';
import type { Ladder } from './ladders.ts';
import { ROOMS, type Theme } from './rooms.ts';
import { DECOR, type DecorKind } from './scenery.ts';

// a stretch of floor, all the way down
// a step belongs to some stairs
export interface Ground { from: number; to: number; y: number; step?: true }
// a slab hanging in the air, y is its top
export interface Platform { from: number; to: number; y: number; thickness: number }
// loose is a door that comes off its hinges
export type Thing = { kind: 'crate'; x: number; y: number; size: number } | { kind: 'ball' | 'printer' | 'pane'; x: number; y: number } | { kind: 'door'; x: number; y: number; loose: boolean; height?: number } | { kind: ItemKind; x: number; y: number; lean?: number };
// somebody who turns up once the player is close enough
export interface Post { x: number; y: number; armed?: ItemKind; runs?: boolean; health: number }
// low is where it starts, up which way it goes from there
export interface Stairs { from: number; to: number; low: number; high: number; up: 1 | -1; steps: number }
// a thin wall, y is where it stands
export interface Wall { x: number; y: number; top: number }
// what a room looks like behind him. in a dark one there is only what the lamps show
export interface Interior { from: number; to: number; y: number; top: number; dark: boolean; style: number; theme: Theme }
export interface Fitting { kind: DecorKind | 'lamp'; x: number; y: number; dark?: boolean }
// a place on the way where it is not just straight ahead
export interface Turn { x: number; y: number; go: 'up' | 'down' }
// rock, or the wall at the end of it all. edge is the side of it that shows, if any
export interface Solid { from: number; to: number; low: number; high: number; edge?: number }
export interface Stretch { solids: Solid[]; walls: Wall[]; interiors: Interior[]; fittings: Fitting[]; grounds: Ground[]; platforms: Platform[]; ledges: Ledge[]; ladders: Ladder[]; stairs: Stairs[]; things: Thing[]; posts: Post[] }

// a wall behind him, and nothing but trouble ahead
export const LEVEL_START = -2.5;
export const START_WALL = 7;
export const SLAB = 0.24;
// what sticks out at the top of a ladder, and how far
export const THIN = 0.08;
const LANDING = 1.2;
export const CRATE = 0.5;
// what there is to climb onto, one hop or a proper climb. always on a floor that leads on without them, since they can be smashed
const CARGO = { low: 1, high: 1.9 };
export const DOORWAY_HEIGHT = 2.1;
const CEILING = 3;
export const STOREY = CEILING + SLAB;
const STEP = { rise: 0.18, run: 0.3 };
// a wall with a ladder on it
const HIGH_WALL: [least: number, most: number] = [3.5, 5.6];
// how much room there is round a ladder, and round a door
const ROUND_LADDER = 0.75;
const ONE_PER_ROOM: DecorKind[] = ['clock', 'tallClock', 'globe', 'statue', 'fusebox', 'vending', 'warning', 'extinguisher'];
const BY_LADDER = 0.35, BY_WALL = 0.3;
const INDOORS = 0.9;
const ELBOW_ROOM = 0.4;
// walls lower than this are not worth climbing
const LOWEST_LEDGE = 0.7;
const HIGHEST = 9, DEEPEST = -9;
const GUNS: ItemKind[] = ['gun', 'gun', 'shotgun', 'rifle', 'sword', 'sword'];
// how far he has to go before it is as hard as it gets, metres
const TOUGHEST_AT = 260;
// ordinary buildings before the gate, how often there is another right next to one, and how often there is a way across
const BUILDINGS = { least: 8, most: 14 };
const NEIGHBOUR = 0.55, LINKED = 0.8;
const FENCE = 4;
// how far the rock goes on where nobody ever gets
const BEHIND = 30;
// somebody for every so many metres of room down there
const CROWD = 4.5, MOST_IN_ROOM = 8;

// holes are ladders down from its lowest floor, doors lead to the house next to it
interface Lot { from: number; to: number; storeys: number; holes: number[]; doors: { x: number; storey: number }[] }
// The complex, as far as it has been dug. y is the lowest floor there is, with ways down through it to one that is not there yet. left is how many more floors like that
interface Site { from: number; to: number; y: number; ways: number[]; zones: Zone[]; zone: Zone; slab: number; left: number; depth: number; below: { from: number; to: number; height: number } }

type Part = 'yard' | 'step' | 'cliff' | 'drop' | 'pit' | 'balcony' | 'scaffold' | 'building' | 'stairsUp' | 'stairsDown' | 'ladderUp' | 'ladderDown' | 'cellar';
// after is how far along the way it turns up for the first time, from 0 to 1
const PARTS: { part: Part; weight: number; rises?: number; after?: number }[] = [
  { part: 'yard', weight: 3 }, { part: 'step', weight: 2, rises: 1 }, { part: 'cliff', weight: 3, rises: 1, after: 0.02 }, { part: 'drop', weight: 4, rises: -1 },
  { part: 'pit', weight: 2, after: 0.05 }, { part: 'balcony', weight: 2, after: 0.06 }, { part: 'scaffold', weight: 2, after: 0.15 }, { part: 'building', weight: 8 }, { part: 'cellar', weight: 3, after: 0.12 },
  { part: 'stairsUp', weight: 4, rises: 1, after: 0.04 }, { part: 'stairsDown', weight: 4, rises: -1, after: 0.04 }, { part: 'ladderUp', weight: 2, rises: 1, after: 0.08 }, { part: 'ladderDown', weight: 2, rises: -1, after: 0.08 },
];

// Makes up the way to the right as he goes. The same seed is the same level.
export class Level {
  readonly grounds: Ground[] = [];
  readonly platforms: Platform[] = [];
  readonly walls: Wall[] = [];
  readonly solids: Solid[] = [];
  readonly ladders: Ladder[] = [];
  readonly interiors: Interior[] = [];
  // the way on, wherever it goes up or down
  readonly turns: Turn[] = [];
  // floors over a cellar, which he walks across
  private readonly lids: Platform[] = [];
  private dice: number;
  private x = LEVEL_START;
  private y = 0;
  private last: Part = 'yard';
  private readonly parts: Record<Part, () => void> = {
    yard: () => this.yard(), step: () => this.step(), cliff: () => this.cliff(), drop: () => this.drop(), pit: () => this.pit(), balcony: () => this.balcony(), scaffold: () => this.scaffold(), building: () => this.building(), cellar: () => this.cellar(),
    stairsUp: () => this.stairs(1), stairsDown: () => this.stairs(-1), ladderUp: () => this.highWall(1), ladderDown: () => this.highWall(-1),
  };
  private open: Ground = { from: LEVEL_START, to: LEVEL_START, y: 0 };
  private cargo: { from: number; to: number; y: number; top: number }[] = [];
  private stretch = blank();
  private readonly wanted: number;
  private built = 0;
  private since = 0;
  // how far along a house in a row of them is
  private at: number | null = null;
  private site: Site | null = null;

  // so many buildings before the gate, or as many as the seed says
  constructor(seed: number, buildings = BUILDINGS.least + (seed * 7919 + 3) % (BUILDINGS.most - BUILDINGS.least + 1)) {
    this.wanted = buildings;
    this.dice = (seed * 16807 + 1234577) % 2147483646 + 1;
    this.floor(14.5);
    this.thing('sword', 2.4);
    this.crate(5.4);
    this.crate(7.4, CARGO.low);
    this.post(9.5);
  }

  // everything new up to there
  grow(to: number, down = Infinity): Stretch | null {
    // the last floor may still go on
    while (this.open.from < to && !this.site) this.add();
    if (this.site) {
      while (this.site.y > down) this.dig(this.site);
      const { stretch } = this;
      this.stretch = blank();
      this.solids.push(...stretch.solids);
      return stretch.platforms.length > 0 ? stretch : null;
    }
    const { stretch } = this;
    if (stretch.grounds.length === 0) return null;
    // whatever stands on the open floor waits for it
    const waits = ({ x }: { x: number }): boolean => x > this.open.from, ready = (at: { x: number }): boolean => !waits(at);
    this.stretch = { ...blank(), things: stretch.things.filter(waits), posts: stretch.posts.filter(waits) };
    return { ...stretch, things: stretch.things.filter(ready), posts: stretch.posts.filter(ready) };
  }

  // where the way on is down instead of to the right
  get complex(): { from: number; to: number; y: number } | null {
    return this.site && { from: this.site.from, to: this.site.to, y: this.open.y };
  }

  // how high the way on is there
  pathAt(x: number): number {
    return (this.lids.find(({ from, to }) => x > from && x < to) ?? [this.open, ...this.grounds].find(({ from, to }) => x >= from && x < to))?.y ?? this.y;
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
    return this.site || this.wanted === 0 ? 1 : Math.min(1, Math.max(0, this.at ?? this.x) / TOUGHEST_AT);
  }

  // from the one at the start to the other when it is as hard as it gets
  private ramp(early: number, late: number): number {
    return early + (late - early) * this.toughness;
  }

  private weighted<T extends { weight: number }>(choices: readonly T[]): T {
    let left = this.roll() * choices.reduce((sum, { weight }) => sum + weight, 0);
    return choices.find(({ weight }) => (left -= weight) < 0) ?? choices.at(-1)!;
  }

  private theme(): Theme {
    const { toughness } = this;
    return this.weighted((Object.keys(ROOMS) as Theme[]).filter(theme => toughness >= ROOMS[theme].after && toughness < (ROOMS[theme].until ?? Infinity)).map(theme => ({ theme, weight: ROOMS[theme].weight }))).theme;
  }

  private add(): void {
    if (this.built >= this.wanted) return this.gate();
    const fitting = PARTS.map(entry => entry.part === 'building' ? { ...entry, weight: entry.weight * (1 + 2 * this.since) } : entry).filter(({ part, rises = 0, after = 0 }) => part !== this.last && this.toughness >= after && !(rises > 0 && this.y > HIGHEST) && !(rises < 0 && this.y < DEEPEST));
    this.last = this.weighted(fitting).part;
    this.since = this.last === 'building' ? 0 : this.since + 1;
    this.parts[this.last]();
  }

  // from here on, at the height he is at. a change of height leaves an edge
  private floor(length: number, { covered = false, step }: { covered?: boolean; step?: true } = {}): { from: number; to: number } {
    const { open, x: from, y } = this, to = this.x += length;
    if (open.y === y && open.step === step) open.to = to;
    else {
      this.grounds.push(open);
      this.stretch.grounds.push(open);
      if (Math.abs(open.y - y) >= LOWEST_LEDGE && !covered) {
        this.stretch.ledges.push({ x: from, y: Math.max(open.y, y), side: y > open.y ? 1 : -1, wall: true });
        this.turns.push({ x: from, y: open.y, go: y > open.y ? 'up' : 'down' });
      }
      this.open = { from, to, y, ...(step && { step }) };
    }
    return { from, to };
  }

  private slab(from: number, to: number, y: number, edges = true, ends = { left: true, right: true }): Platform {
    const slab = { from, to, y, thickness: SLAB };
    this.platforms.push(slab);
    this.stretch.platforms.push(slab);
    if (edges && ends.left) this.stretch.ledges.push({ x: from, y, side: 1, wall: false });
    if (edges && ends.right) this.stretch.ledges.push({ x: to, y, side: -1, wall: false });
    return slab;
  }

  private thing(kind: Exclude<Thing['kind'], 'crate' | 'door'>, x: number, y = this.y): void {
    this.stretch.things.push({ kind, ...this.clear(x, y) });
  }

  private crate(x: number, size = CRATE, y = this.y): void {
    this.stretch.things.push({ kind: 'crate', x, y, size });
    if (size > CRATE) this.block(x, y, size);
  }

  private block(x: number, y: number, size: number): void {
    this.cargo = [...this.cargo.slice(-9), { from: x - size / 2, to: x + size / 2, y, top: y + size }];
  }

  private door(x: number, y: number, height?: number): void {
    this.stretch.things.push({ kind: 'door', x, y, loose: this.roll() < 0.4, ...(height && { height }) });
  }

  private ladder(x: number, from: number, to: number): void {
    this.ladders.push({ x, from, to });
    this.stretch.ladders.push({ x, from, to });
  }

  // up the outside of something, to a thin floor that sticks out from the top of it. side is the way it sticks out
  private ladderOutside(x: number, from: number, to: number, side: 1 | -1): void {
    const landing = { from: x - (side < 0 ? LANDING : 0), to: x + (side > 0 ? LANDING : 0), y: to, thickness: THIN };
    this.platforms.push(landing);
    this.stretch.platforms.push(landing);
    // that is the edge now
    const at = this.stretch.ledges.findIndex(ledge => ledge.x === x && ledge.y === to);
    if (at >= 0) this.stretch.ledges.splice(at, 1);
    this.stretch.ledges.push({ x: x + side * LANDING, y: to, side: side < 0 ? 1 : -1, wall: false });
    this.ladder(x + side * LANDING / 2, from, to);
  }

  // on top of a big crate rather than inside it
  private clear(x: number, y: number): { x: number; y: number } {
    const under = this.cargo.filter(crate => crate.y === y && x > crate.from - ELBOW_ROOM && x < crate.to + ELBOW_ROOM).sort((a, b) => b.top - a.top)[0];
    return under ? { x: Math.min(under.to - ELBOW_ROOM, Math.max(under.from + ELBOW_ROOM, x)), y: under.top } : { x, y };
  }

  // one big crate, or a low one to get up on the high one
  private stack(from: number, to: number, roofed: boolean, y: number): void {
    const high = !roofed && this.roll() < 0.5, side = this.oneOf([-1, 1] as const), room = (towards: number): number => CARGO.low / 2 + (high && side === towards ? CARGO.high : 0);
    const x = this.between(from + room(-1), to - room(1));
    this.crate(x, CARGO.low, y);
    if (high) this.crate(x + side * (CARGO.low + CARGO.high) / 2, CARGO.high, y);
    if (this.roll() < 0.5) this.thing(this.oneOf(GUNS), x, y);
    else this.crate(x, CRATE, y + CARGO.low);
  }

  private post(x: number, y = this.y, weapon?: ItemKind): void {
    const armed = weapon ?? (this.site ? (this.roll() < 0.4 ? this.oneOf(['gun', 'gun', 'rifle', 'shotgun', 'bat'] as const) : undefined) : this.roll() < 0.12 + 0.16 * this.toughness ? this.oneOf(['gun', 'sword', 'sword', 'bat'] as const) : undefined);
    this.stretch.posts.push({ ...this.clear(x, y), health: Math.round(45 + 45 * this.toughness + Math.min(40, 3 * (this.site?.depth ?? 0)) + this.between(0, 15)), runs: this.roll() < 0.4, ...(armed && { armed }) });
  }

  // one, or two of them later on
  private guards(from: number, to: number, y = this.y): void {
    const several = 1 + Number(this.roll() < 0.3 + 0.5 * this.toughness) + Number(this.roll() < 0.5 * this.toughness);
    for (let i = 0; i < several; i++) this.post(from + (to - from) * (i + 0.5 + this.between(-0.2, 0.2)) / several, y);
  }

  // nobody at all, or the whole platoon
  private crowd(from: number, to: number, y: number): void {
    const several = Math.min(MOST_IN_ROOM, Math.round((to - from) / CROWD * this.between(0, 2)));
    for (let i = 0; i < several; i++) this.post(from + (to - from) * (i + 0.5 + this.between(-0.3, 0.3)) / several, y);
  }

  // printers belong indoors
  private litter(from: number, to: number, roofed = false, y = this.y): void {
    const gun = this.roll() < 0.4 ? this.between(from, to) : null, x = this.between(from, to - 0.6), kind = this.oneOf(['cargo', 'cargo', 'crates', 'crate', 'ball', roofed ? 'crate' : 'cargo', roofed ? 'printer' : 'none', roofed ? 'printer' : 'none'] as const);
    if (kind === 'crates') for (const [dx, dy] of [[0, 0], [0.55, 0], [0.28, 0.5]] as const) this.crate(x + dx, CRATE, y + dy);
    else if (kind === 'crate') this.crate(x, CRATE, y);
    else if (kind === 'cargo') this.stack(from, to, roofed, y);
    else if (kind === 'printer') {
      const at = this.between(from + 0.5, to - 0.5);
      this.thing('printer', at, y);
      this.block(at, y, CARGO.low);
    }
    else if (kind !== 'none') this.thing(kind, x, y);
    if (gun !== null) this.thing(this.oneOf(GUNS), gun, y);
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
    if (this.roll() < 0.5) this.ladderOutside(left, this.y, y, -1);
    this.guards(left + 0.6, right - 0.6, y);
    this.post(Math.min(to - 0.8, right + 1.5));
    if (this.roll() < 0.6) this.thing(this.oneOf(GUNS), (left + right) / 2, y);
  }

  private scaffold(): void {
    const { from } = this.floor(this.between(13, 15)), first = this.y + this.between(2.3, 2.6), second = first + this.between(2.2, 2.6);
    this.slab(from + 2.5, from + 7, first);
    this.slab(from + 5.5, from + 10.5, second);
    if (this.roll() < 0.6) this.ladder(from + 3.4, this.y, first);
    if (this.roll() < 0.6) this.ladder(from + 6.4, first, second);
    this.post(from + 4, first);
    this.post(from + 8.5, second);
    this.post(from + 9.5);
    this.thing(this.oneOf(['rifle', 'shotgun', 'gun'] as const), from + 9, second);
  }

  // one or two flights, with somebody waiting on the way
  private stairs(up: 1 | -1): void {
    this.floor(2);
    for (let flights = this.oneOf([1, 1, 2]); flights > 0; flights--) {
      const steps = Math.round(this.between(8, 17)), { x: from, y } = this, end = y + up * steps * STEP.rise;
      for (let i = 0; i < steps; i++) {
        this.y = y + STEP.rise * (up > 0 ? i + 1 : -i);
        this.floor(STEP.run, { step: true });
      }
      this.y = end;
      this.stretch.stairs.push({ from, to: this.x, low: Math.min(y, end), high: Math.max(y, end), up, steps });
      const { from: left, to } = this.floor(this.between(2.6, 5));
      if (this.roll() < 0.75) this.post(this.between(left + 0.6, to - 0.6), this.y, this.roll() < 0.6 ? 'sword' : undefined);
    }
  }

  // too high to jump at
  private highWall(up: 1 | -1): void {
    this.floor(2.5);
    const { x, y } = this;
    this.y += up * this.between(...HIGH_WALL);
    const { from, to } = this.floor(this.between(6, 9));
    this.ladderOutside(x, Math.min(y, this.y), Math.max(y, this.y), up > 0 ? -1 : 1);
    this.litter(from + 2.4, to - 1);
    this.guards(from + 2.4, to - 1);
  }

  // under the way on, for whoever is curious
  private cellar(): void {
    this.floor(2.5);
    const { y } = this;
    this.y = y - STOREY;
    const { from, to } = this.floor(this.between(7, 12), { covered: true }), ladder = this.between(from + 1.2, to - 1.2);
    this.lids.push(this.slab(from - 0.05, to + 0.05, y, false));
    this.ladder(ladder, this.y, y);
    this.furnish(from, to, this.y, [ladder], this.theme(), this.roll() < 0.8);
    this.thing(this.oneOf(GUNS), ladder < (from + to) / 2 ? to - 1.1 : from + 1.1);
    this.y = y;
    this.floor(3, { covered: true });
    if (this.roll() < 0.6) this.post(ladder < (from + to) / 2 ? to - 1 : from + 1);
  }

  // Later on they are higher, darker and fuller. Up to three in a row, often with a way across from one to the next above the street or under it.
  private building(): void {
    this.floor(3);
    const { toughness, y } = this, lots: Lot[] = [];
    let at = this.x;
    for (let more = true; more;) {
      const storeys = this.oneOf(toughness < 0.15 ? [1] : toughness < 0.3 ? [1, 2, 2] : toughness < 0.6 ? [1, 2, 2, 3] : [2, 3, 3]), width = this.between(storeys > 1 ? 11 : 9, 18);
      lots.push({ from: at, to: at + width, storeys, holes: [], doors: [] });
      more = ++this.built < this.wanted && lots.length < 3 && this.roll() < NEIGHBOUR;
      at += width + (more ? this.between(4.5, 8) : 0);
    }
    const links = lots.slice(1).map((right, i) => ({ left: lots[i]!, right, way: this.roll() < LINKED ? (lots[i]!.storeys > 1 && right.storeys > 1 && this.roll() < 0.65 ? 'bridge' : 'tunnel') : 'street' }));
    for (const { left, right, way } of links) {
      if (way === 'tunnel') this.tunnel(left, right);
      if (way === 'bridge') this.bridge(left, right);
    }
    this.floor(lots.at(-1)!.to - this.x, { covered: true });
    for (const [i, lot] of lots.entries()) this.raise(lot, y, i === 0, i === lots.length - 1);
    for (const { left, right } of links) if (this.roll() < 0.7) this.guards(left.to + 1.2, right.from - 1.2);
    this.floor(3);
  }

  // down a ladder in one house and up another in the next
  private tunnel(left: Lot, right: Lot): void {
    const { y } = this, start = left.to - this.between(2.2, 3.2), end = right.from + this.between(2.2, 3.2), ladders = [start + 0.9, end - 0.9];
    this.floor(start - this.x, { covered: true });
    this.y = y - STOREY;
    this.floor(end - start, { covered: true });
    this.lids.push(this.slab(start - 0.05, end + 0.05, y, false));
    for (const x of ladders) this.ladder(x, this.y, y);
    this.furnish(start, end, this.y, ladders, 'tunnel', this.roll() < this.ramp(0, 0.7));
    this.y = y;
    left.holes.push(ladders[0]!);
    right.holes.push(ladders[1]!);
  }

  // glazed, from one upper floor to the other
  private bridge(left: Lot, right: Lot): void {
    const storey = 1 + Math.floor(this.roll() * (Math.min(left.storeys, right.storeys) - 1)), y = this.y + storey * STOREY, out = ({ storeys }: Lot, floor: number): number => storeys === floor ? 0.3 : 0.05;
    for (const floor of [storey, storey + 1]) this.slab(left.to + out(left, floor), right.from - out(right, floor), this.y + floor * STOREY, false);
    left.doors.push({ x: left.to, storey });
    right.doors.push({ x: right.from, storey });
    this.furnish(left.to, right.from, y, [], 'walkway', false);
  }

  // as near to there as it can be with that much room to everything else
  private beside(x: number, from: number, to: number, others: number[], room: number): number | null {
    for (let off = 0; off < to - from; off += 0.1) for (const at of [x - off, x + off]) if (at >= from && at <= to && others.every(other => Math.abs(other - at) >= room)) return at;
    return null;
  }

  // Rooms with doors between them, a ladder to every floor above, and windows up there for whoever is in a hurry.
  private raise({ from, to, storeys, holes, doors: links }: Lot, ground: number, first: boolean, last: boolean, themes?: readonly Theme[]): void {
    let below = holes, open = false;
    this.at = to;
    for (let storey = 0; storey < storeys; storey++) {
      const y = ground + storey * STOREY, top = storey === storeys - 1, pick = (): Theme => themes ? this.oneOf(themes) : this.theme(), theme = pick();
      const inner = to - from > 14 ? [this.between(0.28, 0.4), this.between(0.62, 0.74)] : to - from > 9.5 ? [this.between(0.4, 0.6)] : [];
      // nobody opens a door onto a ladder
      const doors = inner.map(share => this.beside(from + share * (to - from), from + 2, to - 2, below, ROUND_LADDER)).filter(x => x !== null), bounds = [from, ...doors, to];
      const wanted = !top || !(first || last) || this.roll() < 0.5, ladder = wanted ? this.beside(this.between(from + INDOORS, to - INDOORS), from + INDOORS, to - INDOORS, [...below.flatMap(x => [x - ROUND_LADDER, x, x + ROUND_LADDER]), ...doors], INDOORS) : null;
      for (const x of doors) this.door(x, y);
      for (const x of [from, to]) {
        if (storey === 0 || links.some(link => link.x === x && link.storey === storey)) this.door(x, y);
        else if (x === to || this.roll() < 0.5) this.thing('pane', x, y);
        else this.wall(x, y);
      }
      for (const [i, right] of bounds.slice(1).entries()) {
        const here = this.roll() < 0.35 ? pick() : theme;
        this.furnish(bounds[i]!, right, y, [...below, ...(ladder === null ? [] : [ladder])], here, this.roll() < ROOMS[here].dark * Math.min(1, this.ramp(-0.2, 2.6)));
      }
      const linked = (x: number): boolean => links.some(link => link.x === x && link.storey === storey);
      this.slab(from - (top ? 0.3 : 0.05), to + (top ? 0.3 : 0.05), y + STOREY, top, { left: !linked(from), right: !linked(to) });
      if (ladder !== null) this.ladder(ladder, y, y + STOREY);
      open = ladder !== null;
      below = ladder === null ? [] : [ladder];
    }
    const roof = ground + storeys * STOREY;
    if (first && this.roll() < this.ramp(0.2, 0.65)) this.ladderOutside(from - 0.3, ground, roof, -1);
    else if (!open) this.ladderOutside(first ? from - 0.3 : to + 0.3, ground, roof, first ? -1 : 1);
    if (this.roll() < 0.6) this.guards(from + 2, to - 1, roof);
    if (this.roll() < 0.6) this.thing(this.oneOf(['rifle', 'shotgun', 'gun'] as const), this.between((from + to) / 2, to - 1), roof);
    this.at = null;
  }

  // The front gate, a yard full of soldiers and their barracks. The way to the right ends here, at a wall nobody gets over.
  private gate(): void {
    this.floor(7);
    this.guards(this.x - 4, this.x - 1.5);
    this.door(this.x, this.y, FENCE);
    this.slab(this.x - 1.2, this.x + 1.2, this.y + FENCE + SLAB, false);
    this.stretch.fittings.push({ kind: 'warning', x: this.x - 1.6, y: this.y });
    const { from: inside, to: left } = this.floor(this.between(11, 15)), { y } = this;
    this.slab(inside + 2.5, inside + 5.5, y + 2.7);
    this.ladder(inside + 3.3, y, y + 2.7);
    this.post(inside + 4.5, y + 2.7, 'rifle');
    this.guards(inside + 3, left - 1);
    this.guards(inside + 6, left - 1);
    this.stretch.fittings.push({ kind: 'sandbags', x: inside + 7.5, y });
    this.grounds.push(this.open);
    this.stretch.grounds.push(this.open);
    const right = left + this.between(42, 56), house = { from: left + this.between(3, 8), to: 0 };
    house.to = house.from + this.between(14, 19);
    const hatch = this.between(house.to + 4, right - 4), hole = this.between(house.from + 2.5, house.to - 2.5), ways = this.roll() < 0.6 ? [hole, hatch] : [this.oneOf([hole, hatch])];
    this.site = { from: left, to: right, y, ways, zones: ZONES.filter((_, i) => i === 0 || this.roll() > SKIPPED), slab: ZONES[0]!.slab, depth: 0, ...this.nextFloor(ways, left, right, ZONES[0]!) };
    this.open = { from: left, to: right, y };
    this.x = right;
    this.raise({ ...house, storeys: this.oneOf([1, 2, 2]), holes: ways.filter(x => x < house.to), doors: [] }, y, true, true, ['barracks', 'barracks', 'bunker']);
    this.guards(house.to + 2, right - 2);
    this.guards(house.to + 2, right - 2);
    this.lay(this.site, left, right);
    this.stretch.solids.push({ from: right, to: right + BEHIND, low: y, high: y + START_WALL, edge: right });
  }

  // where the floor below goes, so that every way down ends in it
  private nextFloor(ways: number[], left: number, right: number, zone: Zone): Pick<Site, 'below' | 'zone' | 'left'> {
    const least = Math.max(20, Math.max(...ways) - Math.min(...ways) + 5), width = Math.min(right - left - 2, least + this.between(0, 18));
    const from = this.between(Math.max(left + 1, Math.max(...ways) + 2 - width), Math.min(right - 1 - width, Math.min(...ways) - 2));
    return { below: { from, to: from + width, height: this.between(...zone.height) }, zone, left: Math.round(this.between(...zone.floors)) };
  }

  // the floor he walks on, with what is under it hanging below, and the ways down through it
  private lay({ from: left, to: right, y, ways, below, slab: thickness }: Site, from: number, to: number): void {
    const slab = { from: Math.min(from, below.from - 0.05), to: Math.max(to, below.to + 0.05), y, thickness };
    this.platforms.push(slab);
    this.stretch.platforms.push(slab);
    // no higher than the floor, or he would trip over it
    this.stretch.solids.push({ from: left - 1, to: slab.from, low: y - thickness, high: y }, { from: slab.to, to: right + BEHIND, low: y - thickness, high: y });
    for (const x of ways) {
      this.ladder(x, y - thickness - below.height, y);
      this.turns.push({ x, y, go: 'down' });
    }
  }

  // one more floor of the complex, under the last one
  private dig(site: Site): void {
    const { from: left, to: right, ways: entries, below: { from, to, height }, zone } = site, top = site.y - site.slab, y = top - height;
    site.depth++;
    for (const [a, b, edge] of [[left - 1, from, from], [to, right + BEHIND, to]] as const) this.stretch.solids.push({ from: a, to: b, low: y, high: top, edge });
    const inner: number[] = [];
    for (let x = from + this.between(...zone.rooms); x < to - 5; x += this.between(...zone.rooms)) {
      const door = this.beside(x, from + 3, to - 3, entries, INDOORS);
      if (door !== null && door - (inner.at(-1) ?? from) > 3) inner.push(door);
    }
    const away = [...entries.flatMap(x => [x - 1, x, x + 1]), ...inner], ways: number[] = [];
    for (let i = this.roll() < 0.6 ? 2 : 1; i > 0; i--) {
      // rather at the other end than next to where he came down
      const x = [0, 1, 2].map(() => this.between(from + 1.5, to - 1.5)).sort((a, b) => nearest(b, [...entries, ...ways]) - nearest(a, [...entries, ...ways]))[0]!, way = this.beside(x, from + 1.5, to - 1.5, [...away, ...ways.flatMap(other => [other - 3, other, other + 3])], INDOORS);
      if (way !== null) ways.push(way);
    }
    for (const x of inner) this.door(x, y, height);
    const bounds = [from, ...inner, to], theme = this.oneOf(zone.themes);
    for (const [i, end] of bounds.slice(1).entries()) this.furnish(bounds[i]!, end, y, [...entries, ...ways], this.roll() < 0.4 ? this.oneOf(zone.themes) : theme, this.roll() < zone.dark, height);
    const last = --site.left <= 0, zones = last ? site.zones.slice(1) : site.zones, next = !last ? zone : zones[0] ?? this.oneOf(DEEPER), { below, left: floors } = this.nextFloor(ways, left, right, next);
    Object.assign(site, { y, ways, zones, below, zone: next, slab: next.slab, left: last ? floors : site.left });
    this.lay(site, from - 0.05, to + 0.05);
  }

  private wall(x: number, y: number): void {
    const wall = { x, y, top: y + CEILING };
    this.walls.push(wall);
    this.stretch.walls.push(wall);
  }

  // lamps, things against the wall and on it, something in the way, and somebody who works there
  private furnish(from: number, to: number, y: number, ladders: number[], theme: Theme, dark: boolean, height = CEILING): void {
    const interior = { from, to, y, top: y + height, dark, style: Math.floor(this.roll() * 997), theme }, lamps = Math.max(1, Math.round((to - from) / 3.4)), { fittings } = this.stretch;
    this.interiors.push(interior);
    this.stretch.interiors.push(interior);
    for (let i = 0; i < lamps; i++) fittings.push({ kind: 'lamp', x: from + (i + 0.5) * (to - from) / lamps, y: y + height, dark });
    this.decorate(from, to, y, ladders, theme);
    const walls = [from, ...ladders.filter(x => x > from && x < to), to].sort((a, b) => a - b), [left, right] = walls.slice(1).map((end, i) => [walls[i]! + INDOORS, end - INDOORS] as const).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0]!;
    if (right - left > 2.2 && this.roll() < 0.7) this.litter(left, right, true, y);
    // somebody plays baseball
    const bat = this.clear(this.between(left, Math.max(left, right)), y);
    if (bat.y === y && right - left > 1 && this.roll() < 0.45) this.stretch.things.push({ kind: 'bat', ...bat, lean: this.oneOf([-13, -9, 9, 13]) });
    if (this.site && this.site.depth > 0) this.crowd(from + INDOORS, to - INDOORS, y);
    else if (right > left && this.roll() < 0.8) this.guards(left, right, y);
  }

  // what stands along the wall, closer together the further he gets, and what hangs above it
  private decorate(from: number, to: number, y: number, ladders: number[], theme: Theme): void {
    const { stands, hangs, rows } = ROOMS[theme], taken = ladders.map(x => ({ from: x - BY_LADDER, to: x + BY_LADDER, high: CEILING })), had = new Set<DecorKind>();
    const put = (kind: DecorKind, x: number): boolean => {
      const { width, height, hangs: low = 0 } = DECOR[kind], left = x - width / 2, right = x + width / 2;
      if (left < from + BY_WALL || right > to - BY_WALL || taken.some(other => right > other.from && left < other.to && other.high > low)) return false;
      taken.push({ from: left, to: right, high: low ? CEILING : height });
      this.stretch.fittings.push({ kind, x, y });
      had.add(kind);
      return true;
    };
    // never the same twice in a row
    const pick = (kinds: DecorKind[]): DecorKind | null => {
      const left = kinds.filter(kind => kind !== last && !(had.has(kind) && ONE_PER_ROOM.includes(kind)));
      return last = left.length > 0 ? this.oneOf(left) : null;
    };
    let last: DecorKind | null = null;
    for (let x = from + this.between(BY_WALL, 0.8); x < to - 0.5;) {
      const kind = rows && this.roll() < 0.8 ? rows : pick(stands), width = kind ? DECOR[kind].width : 0;
      if (kind && put(kind, x + width / 2)) x += width + (kind === rows ? 0.03 : this.between(this.ramp(1.6, 0.08), this.ramp(3, 0.5)));
      else x += 0.25;
    }
    for (let x = from + this.between(0.5, 1.1); x < to - 0.4; x += this.between(this.ramp(2.2, 0.4), this.ramp(3.4, 0.9))) {
      const kind = pick(hangs);
      if (kind) put(kind, x);
    }
  }
}

const nearest = (x: number, others: number[]): number => Math.min(...others.map(other => Math.abs(other - x)));
const blank = (): Stretch => ({ solids: [], walls: [], interiors: [], fittings: [], grounds: [], platforms: [], ledges: [], ladders: [], stairs: [], things: [], posts: [] });
