import { armedShare, arsenal, isOut } from './arsenal.ts';
import type { Ledge } from './climbs.ts';
import { GRENADE } from './grenade.ts';
import { BUNKER, DEEPER, SKIPPED, ZONES, type Zone } from './complex.ts';
import { type Ambush, LIFT, type Lift } from './elevator.ts';
import { type Belt, ESCALATOR, heightOn } from './escalator.ts';
import type { Run } from './piping.ts';
import { feedOf, Services } from './services.ts';
import { HEALTH_KIT } from './healthKit.ts';
import { PAINKILLERS } from './painkillers.ts';
import type { ItemKind } from './items.ts';
import type { Ladder } from './ladders.ts';
import type { Point } from './ragdoll.ts';
import { ROOMS, type SHOPS, type Theme } from './rooms.ts';
import { DECOR, POWERS, type DecorKind } from './scenery.ts';
import { difficultyOf, hardnessOf } from './temper.ts';

// a stretch of floor, all the way down
// a step belongs to some stairs
export interface Ground { from: number; to: number; y: number; step?: true }
// a slab hanging in the air, y is its top
export interface Platform { from: number; to: number; y: number; thickness: number }
// loose is a door that comes off its hinges
export type Thing = { kind: 'crate'; x: number; y: number; size: number } | { kind: 'ball' | 'pane' | 'window' | 'cart'; x: number; y: number } | { kind: 'door'; x: number; y: number; loose: boolean; height?: number; barred?: 1 | -1 } | { kind: ItemKind; x: number; y: number; lean?: number };
// somebody who turns up once the player is close enough
export interface Post { x: number; y: number; armed?: ItemKind; runs?: boolean; health: number }
// low is where it starts, up which way it goes from there
// inside, there is a floor under them
export interface Stairs { from: number; to: number; low: number; high: number; up: 1 | -1; steps: number; inside?: true }
interface Span { from: number; to: number }
// Down from one floor of the complex to the next: where it begins and where he ends up, and what it takes up of either floor. a shaft is a ladder through a lot of rock
export interface Way { kind: 'ladder' | 'shaft' | 'hole' | 'stairs'; x: number; y: number; foot: number; low: number; above: Span; below: Span }
// one after another, up from the floor below
export const treads = ({ from, to, low, high, up, steps }: Stairs): { left: number; right: number; low: number; high: number }[] => Array.from({ length: steps }, (_, i) => {
  const run = (to - from) / steps, left = up > 0 ? from + i * run : to - (i + 1) * run;
  return { left, right: left + run, low, high: low + (i + 1) * (high - low) / steps };
});
// a thin wall, y is where it stands
export interface Wall { x: number; y: number; top: number }
// what a room looks like behind him. in a dark one there is only what the lamps show
// block is the building it is in, or the zone of the complex
export interface Interior { from: number; to: number; y: number; top: number; dark: boolean; style: number; theme: Theme; block?: number }
// main is the fuse box the whole of a building hangs on
export interface Fitting { kind: DecorKind | 'lamp' | 'healthKit'; x: number; y: number; dark?: boolean; holds?: ItemKind; grenades?: number; pills?: number; main?: true }
// a place on the way where it is not just straight ahead
export interface Turn { x: number; y: number; go: 'up' | 'down' }
// rock, or the wall at the end of it all. edge is the side of it that shows, if any
export interface Solid { from: number; to: number; low: number; high: number; edge?: number }
export interface Stretch { solids: Solid[]; walls: Wall[]; interiors: Interior[]; fittings: Fitting[]; grounds: Ground[]; platforms: Platform[]; ledges: Ledge[]; ladders: Ladder[]; stairs: Stairs[]; lifts: Lift[]; belts: Belt[]; things: Thing[]; posts: Post[] }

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
// from his soles to the top of his head, and a little more
export const STANDING_ROOM = 1.9;
export const DOORWAY_HEIGHT = 2.1;
const CEILING = 3;
// how high up a window starts, and how high it is
export const WINDOW = { sill: 0.95, high: 1.25 };
// how many of them have a sill, and somebody with a gun behind them, at first and later on
const SILLS = 0.7;
const LOOKOUTS: [number, number] = [0.6, 0.75];
// and how many of those have a sniper rifle
const MARKSMEN: [number, number] = [0, 0.4];
// how much likelier than others somebody at a window is to have a gun
const ARMED_AT_WINDOWS = 2;
export const STOREY = CEILING + SLAB;
const STEP = { rise: 0.18, run: 0.3 };
// a wall with a ladder on it
const HIGH_WALL: [least: number, most: number] = [3.5, 5.6];
// how much room there is round a ladder, and round a door
const ROUND_LADDER = 0.75;
const OPENED: Fitting['kind'][] = ['gunCabinet', 'grenadeCabinet', 'medicineCabinet', 'healthKit'];
const ONE_PER_ROOM: DecorKind[] = ['clock', 'tallClock', 'globe', 'statue', 'fusebox', 'vending', 'warning', 'extinguisher', 'printer'];
// where somebody plays basketball
const COURTS: Theme[] = ['lounge', 'barracks', 'carpark', 'bare'];
const COURT_CHANCE = 0.3;
const BY_LADDER = 0.35, BY_WALL = 0.3;
// Rooms with something for the wounded, and with a gun in a cabinet. off is for those he does not have to go through, deepOff the same under the gate, where there are fewer
const PATCHED_UP = { on: 0.1, off: 0.38, deepOff: 0.5 };
// and with painkillers, which are nearly always there where people wash
const MEDICATED = { on: 0.12, off: 0.3, deepOff: 0.4, washing: 0.9 };
const WASHING: Theme[] = ['washroom', 'showers'];
const ARMOURED = { on: 0.06, off: 0.32, deepOff: 0.45 };
const WITH_GRENADES = 0.35;
const LOCKED_UP: ItemKind[] = ['gun', 'shotgun', 'rifle', 'assault'];
const INDOORS = 0.9;
const ELBOW_ROOM = 0.4;
// Where nobody is put: this near a crate, or between one and something else with less room than that. and how far he is moved at most, looking every so often
const WAITING = { beside: 0.45, room: 1.3, doorway: 0.5, apart: 0.5, farthest: 8, every: 0.1 };
// how many of them run at him, more of them the harder it is
const RUNNERS = { least: 0.2, more: 0.65 };
// walls lower than this are not worth climbing
const LOWEST_LEDGE = 0.7;
const HIGHEST = 9, DEEPEST = -9;
// what lies about, and what they carry. bats lean on walls, and sniper rifles only come with a sniper
const LOOSE: ItemKind[] = ['sword', ...LOCKED_UP], CARRIED: ItemKind[] = ['extinguisher', 'bat', ...LOOSE, 'sniper'];
const ON_ROOFS: ItemKind[] = LOCKED_UP, AT_WINDOWS: ItemKind[] = ['gun', 'rifle', 'assault'];
// how often a whole floor of them has nothing but fists, with an automatic rifle lying where he comes in
const UNPREPARED = 0.2;
// how far he has to go before it is as hard as it gets, metres
const TOUGHEST_AT = 260;
// How hard it is without a street, at the bottom of the bunker, where he comes up again and by the gate. camp, bunker and deepest are how far that takes, metres
const HARDNESS = { street: 0.34, bunkered: 0.56, base: 0.573, gate: 0.63, camp: 36, bunker: 24, deepest: 45 };
// the first houses are a whole difficulty apart, up to this many, and each one after that adds a little
const HOUSES = { whole: 3, each: 0.1 };
// what an enemy can take, at first and in the end. most of it comes late
const HEALTH = { least: 36, more: 62 };
// and how far along that is when the first building stands there
const OUTDOORS = 0.3;
// how often a floor of the complex is a high one, and how high
const HALLS = 0.4;
const HALL: [number, number] = [5.6, 7.4];
// high enough to walk under, low enough to jump at
const OVERHEAD: [number, number] = [2.15, 2.6];
// what hangs in there: how high up the first one is, and the next from there, how wide they are, and the room above and beside them
const GALLERY: { first: [number, number]; next: [number, number]; least: number; most: number; head: number; clear: number } = { first: OVERHEAD, next: [2.15, 2.5], least: 1.8, most: 3.8, head: 2.3, clear: 0.7 };
// ordinary buildings before the gate, how often there is another right next to one, and how often there is a way across
const BUILDINGS = { least: 8, most: 14 }, AT_BASE = { least: 2, most: 4 };
const BASE_THEMES: Theme[] = ['barracks', 'barracks', 'office', 'servers', 'kitchen', 'washroom', 'showers', 'bunker', 'works'];
// floors of the bunker, the corridor at the end of it, and the wall he goes under
const BUNKER_FLOORS = { least: 4, most: 6 };
const CORRIDOR = { least: 6.5, beyond: 1.5, rock: 0.5 }, BASE_WALL = 1.2;
// what a lift takes up of a wall to either side of its middle, how often there is one between two floors, and how often it works
const AMBUSHES = { ahead: 0.5, behind: 0.45 };
// a ledge in a hall that is too high to jump to, with an elevator of its own. aside is from the elevator to the nearest end of it
const LOFT = { chance: 0.6, least: 3.3, over: LIFT.front + 0.3, wide: [4, 5.6], aside: 1.5, guarded: 0.5, kit: 0.5 } as const;
const LIFT_ROOM = 1.25, LIFTS = 0.4, WORKING = 0.4;
const NEIGHBOUR = 0.55, LINKED = 0.8;
// The shopping mall. steps are from one floor to the next, under is how far the floor above goes on over the foot of an escalator, against how often one runs the wrong way.
// hall, near, court, far and market are how long the parts of the way through it are, in that order
const MALL = {
  floors: 3, steps: 20, under: 2.4, against: 0.25, glazed: 0.45, shop: 8.5,
  plaza: [13, 16], hall: [15, 18], near: [17, 21], court: [22, 27], far: [16, 20], market: [22, 27],
} as const;
type Shop = (typeof SHOPS)[number];
const FENCE = 4;
// how far the rock goes on where nobody ever gets
const BEHIND = 30;
// somebody for every so many metres of room down there
const CROWD = 4.5, MOST_IN_ROOM = 8;
// how often there are stairs, a shaft instead of a ladder on the whole floor, and a hole instead of any one ladder
const BY_STAIRS = 0.35, BY_SHAFT = 0.2, BY_HOLE = 0.45;
const SHAFT = { half: 0.75, deep: [4, 7.5] as [least: number, most: number] };
const HOLE = { half: 0.7, deepest: 5.3 };
// from the top of the stairs to anything else, and what there has to be of the floor besides them
const TOP_OF_STAIRS = 1.3, BESIDE_STAIRS = 8;

// holes are ladders down from its lowest floor, doors lead to the house next to it
// barred is the way in when the front door is not one
// lift is where one comes up, right by the wall on the left
interface Lot { from: number; to: number; storeys: number; lift?: number; holes: number[]; doors: { x: number; storey: number }[]; barred?: 'sewer' | 'window' }
// how often they have barricaded themselves in, at first and later on
const BARRICADED: [number, number] = [0.3, 0.45];
const SEWER: { under: [number, number]; basement: [number, number]; along: [number, number] } = { under: [14, 22], basement: [4.2, 4.9], along: [20, 32] };
// what he takes off from across the street, and how far he has to fly
const PERCH: { wide: [number, number]; gap: [number, number] } = { wide: [3.6, 4.6], gap: [2, 2.4] };
// The complex, as far as it has been dug. y is the lowest floor there is, with ways down through it to one that is not there yet. left is how many more floors like that
interface Site { from: number; to: number; y: number; ways: Way[]; zones: Zone[]; zone: Zone; slab: number; left: number; depth: number; stairs: boolean; rock: number; deepest?: number; lift?: Omit<Lift, 'low'>; below: { from: number; to: number; height: number } }

type Part = 'yard' | 'step' | 'cliff' | 'drop' | 'pit' | 'terraces' | 'balcony' | 'scaffold' | 'building' | 'stairsUp' | 'stairsDown' | 'ladderUp' | 'ladderDown' | 'cellar' | 'sewer';
// after is how far along the way it turns up for the first time, from 0 to 1
const PARTS: { part: Part; weight: number; rises?: number; after?: number }[] = [
  { part: 'yard', weight: 3 }, { part: 'step', weight: 2, rises: 1 }, { part: 'cliff', weight: 3, rises: 1, after: 0.02 }, { part: 'drop', weight: 4, rises: -1 }, { part: 'terraces', weight: 4 },
  { part: 'pit', weight: 2, after: 0.05 }, { part: 'balcony', weight: 2, after: 0.06 }, { part: 'scaffold', weight: 2, after: 0.15 }, { part: 'building', weight: 8, after: OUTDOORS }, { part: 'cellar', weight: 3, after: 0.38 }, { part: 'sewer', weight: 3, after: OUTDOORS },
  { part: 'stairsUp', weight: 4, rises: 1, after: 0.04 }, { part: 'stairsDown', weight: 4, rises: -1, after: 0.04 }, { part: 'ladderUp', weight: 2, rises: 1, after: 0.08 }, { part: 'ladderDown', weight: 2, rises: -1, after: 0.08 },
];

// One building on an empty street and nobody in it, for the demo. start is where he stands
export interface Backdrop { from: number; to: number; storeys: number; themes: Theme[]; start: Point; street: number }

// where it starts: at the beginning, at the bunker, or at the military base behind it
export type Stage = 'street' | 'bunker' | 'base';

// Makes up the way to the right as he goes. The same seed is the same level.
export class Level {
  readonly grounds: Ground[] = [];
  readonly platforms: Platform[] = [];
  readonly walls: Wall[] = [];
  readonly solids: Solid[] = [];
  readonly ladders: Ladder[] = [];
  readonly flights: Stairs[] = [];
  readonly interiors: Interior[] = [];
  // the way on, wherever it goes up or down
  // only to look at
  readonly runs: Run[] = [];
  readonly turns: Turn[] = [];
  // all of them in the complex
  readonly ways: Way[] = [];
  readonly lifts: Lift[] = [];
  readonly belts: Belt[] = [];
  // where he has to go through a shopping mall, and how much longer that makes the way
  mall: Span | null = null;
  private detour = 0;
  // where each house along the street begins
  readonly fronts: number[] = [];
  // y is the ground above it, bottom its lowest floor
  bunker: { from: number; to: number; y: number; bottom: number } | null = null;
  base: number | null = null;
  // floors over a cellar, which he walks across
  private readonly lids: Platform[] = [];
  readonly backdrop: Backdrop | null;
  private dice: number;
  private unprepared = false;
  private readonly other: Record<'windows' | 'medicine' | 'marksmen' | 'arms' | 'lifts' | 'mall' | 'services', number>;
  private x = LEVEL_START;
  private y = 0;
  private last: Part = 'yard';
  private readonly parts: Record<Part, () => void> = {
    yard: () => this.yard(), step: () => this.step(), cliff: () => this.cliff(), drop: () => this.drop(), pit: () => this.pit(), terraces: () => this.terraces(), balcony: () => this.balcony(), scaffold: () => this.scaffold(), building: () => this.building(), cellar: () => this.cellar(), sewer: () => this.sewer(),
    stairsUp: () => this.stairs(1), stairsDown: () => this.stairs(-1), ladderUp: () => this.highWall(1), ladderDown: () => this.highWall(-1),
  };
  private open: Ground = { from: LEVEL_START, to: LEVEL_START, y: 0 };
  private nearby: Thing[] = [];
  private cargo: { from: number; to: number; y: number; top: number }[] = [];
  private stretch = blank();
  private wanted: number;
  private readonly streets: number;
  private stage: Stage;
  private built = 0;
  private since = 0;
  // how far along a house in a row of them is
  private at: number | null = null;
  private site: Site | null = null;
  // what the building he is at runs on, and how many rooms have it so far
  private services: Services | null = null;
  private served = 0;
  // which building or zone it is, and those that have their main fuse box
  private wing = 0;
  private readonly mains = new Set<number>();

  // so many buildings before the bunker, or before the gate when it starts at the base, or as many as the seed says
  constructor(seed: number, buildings?: number, stage: Stage = 'street', backdrop?: Backdrop) {
    this.backdrop = backdrop ?? null;
    const { least, most } = stage === 'base' ? AT_BASE : BUILDINGS;
    this.stage = stage;
    this.wanted = stage === 'bunker' ? 0 : buildings ?? least + (seed * 7919 + 3) % (most - least + 1);
    this.streets = stage === 'street' ? this.wanted : 0;
    if (stage === 'base') this.base = LEVEL_START;
    this.dice = (seed * 16807 + 1234577) % 2147483646 + 1;
    this.other = { windows: (seed * 69621 + 7654321) % 2147483646 + 1, medicine: (seed * 48271 + 1928374) % 2147483646 + 1, marksmen: (seed * 39373 + 5647382) % 2147483646 + 1, arms: (seed * 16807 + 7418529) % 2147483646 + 1, services: (seed * 48271 + 8642097) % 2147483646 + 1, lifts: (seed * 30011 + 3692581) % 2147483646 + 1, mall: (seed * 52361 + 9182736) % 2147483646 + 1 };
    if (backdrop) this.setUp(backdrop);
    else {
      this.floor(14.5);
      this.crate(5.4);
      this.crate(7.4, CARGO.low);
      this.post(9.5);
    }
  }

  // with the lights on, and nothing to climb over
  private setUp({ from, to, storeys, themes, street }: Backdrop): void {
    this.floor(street - LEVEL_START);
    this.raise({ from, to, storeys, holes: [], doors: [] }, 0, true, true, themes);
    this.serve();
    const { stretch } = this;
    for (const lit of [...this.interiors, ...stretch.fittings]) lit.dark = false;
    this.stretch = { ...stretch, posts: [], grounds: [this.open], things: stretch.things.filter(({ kind }) => kind !== 'crate' && kind !== 'ball') };
    this.grounds.push(this.open);
  }

  // everything new up to there
  grow(to: number, down = Infinity): Stretch | null {
    if (this.backdrop) {
      const { stretch } = this;
      this.stretch = blank();
      return stretch.grounds.length > 0 ? stretch : null;
    }
    // the last floor may still go on
    while (this.open.from < to && !this.site) {
      this.services = null;
      this.wing++;
      this.add();
      this.serve();
    }
    if (this.site) {
      while (this.site.y > down) this.dig(this.site);
      const { stretch } = this;
      this.stretch = blank();
      this.solids.push(...stretch.solids);
      return stretch.platforms.length > 0 ? this.settled(stretch) : null;
    }
    const { stretch } = this;
    if (stretch.grounds.length === 0) return null;
    this.solids.push(...stretch.solids);
    // whatever stands on the open floor waits for it
    const waits = ({ x }: { x: number }): boolean => x > this.open.from, ready = (at: { x: number }): boolean => !waits(at);
    this.stretch = { ...blank(), things: stretch.things.filter(waits), posts: stretch.posts.filter(waits) };
    return this.settled({ ...stretch, things: stretch.things.filter(ready), posts: stretch.posts.filter(ready) });
  }

  // nobody waits on top of a crate, inside one, or squeezed in behind it. whoever has nowhere else to stand does not come
  private settled(stretch: Stretch): Stretch {
    // also those on either side of where this stretch ends
    const things = [...this.nearby, ...stretch.things, ...this.stretch.things], crates = things.filter(thing => thing.kind === 'crate'), doors = things.filter(({ kind }) => kind === 'door' || kind === 'pane' || kind === 'window'), posts: Post[] = [];
    const over = ({ x, size }: { x: number; size: number }, at: number): number => Math.abs(at - x) - size / 2;
    for (const post of stretch.posts) {
      let { y } = post;
      for (let under; (under = crates.find(crate => Math.abs(crate.y + crate.size - y) < 0.02 && over(crate, post.x) < ELBOW_ROOM)); y = under.y);
      const boxes = crates.filter(crate => crate.y < y + STANDING_ROOM && crate.y + crate.size > y + 0.05);
      const walls = [...this.walls.filter(wall => wall.y < y + 1 && wall.top > y + 0.5), ...doors.filter(door => Math.abs(door.y - y) < 0.5)].map(({ x }) => ({ from: x, to: x }));
      const blocks = [...walls, ...this.solids.filter(({ low, high }) => low < y + 1 && high > y + 0.3), ...this.grounds.filter(ground => ground.y > y + 0.3), ...[...this.flights, ...this.belts].filter(({ low, high }) => low < y + STANDING_ROOM && high > y + 0.1)];
      const floors = [...this.grounds, ...this.platforms].filter(floor => Math.abs(floor.y - y) < 0.02), roofs = this.platforms.filter(slab => slab.y > y + 0.1 && slab.y - slab.thickness < y + STANDING_ROOM);
      const room = (x: number, way: 1 | -1, among: Span[]): number => Math.min(...among.map(({ from, to }) => way > 0 ? from - x : x - to).filter(off => off > -0.01));
      const fits = (x: number): boolean => {
        if (boxes.some(box => over(box, x) < WAITING.beside) || roofs.some(({ from, to }) => x > from - 0.2 && x < to + 0.2)) return false;
        const sides = boxes.map(({ x: middle, size }) => ({ from: middle - size / 2, to: middle + size / 2 }));
        return ([1, -1] as const).every(way => room(x, way, sides) + Math.min(room(x, -way as 1 | -1, sides), room(x, -way as 1 | -1, blocks)) >= WAITING.room);
      };
      if (y === post.y && fits(post.x)) {
        posts.push(post);
        continue;
      }
      // both ways along the floor, as far as he could have walked
      const open = (x: number): boolean => floors.some(({ from, to }) => x > from + 0.3 && x < to - 0.3) && (this.site !== null || x < this.open.from) && !blocks.some(({ from, to }) => x > from - WAITING.doorway && x < to + WAITING.doorway);
      const free = (x: number): boolean => open(x) && fits(x) && !posts.some(other => Math.abs(other.y - y) < 1 && Math.abs(other.x - x) < WAITING.apart);
      const inside = (x: number): boolean => blocks.some(({ from, to }) => (from < x) !== (from < post.x) || (x > from && x < to));
      const spots = ([1, -1] as const).flatMap(way => {
        for (let off = 0; off < WAITING.farthest; off += WAITING.every) {
          const x = post.x + way * off;
          if (inside(x) || !floors.some(({ from, to }) => x > from && x < to)) return [];
          if (free(x)) return [x];
        }
        return [];
      });
      if (spots.length > 0) posts.push({ ...post, x: spots.reduce((best, x) => (Math.abs(x - post.x) < Math.abs(best - post.x) ? x : best)), y });
    }
    this.nearby = things.slice(-60);
    return { ...stretch, posts };
  }

  // where the way on is down instead of to the right
  get complex(): { from: number; to: number; y: number } | null {
    return this.site && !this.site.deepest ? { from: this.site.from, to: this.site.to, y: this.open.y } : null;
  }

  // how high the way on is there
  pathAt(x: number): number {
    const belt = this.belts.find(({ main, from, to }) => main && x >= from && x <= to);
    if (belt) return heightOn(belt, x)!;
    return (this.lids.find(({ from, to }) => x > from && x < to) ?? [this.open, ...this.grounds].find(({ from, to }) => x >= from && x < to))?.y ?? this.y;
  }

  private roll(): number {
    this.dice = this.dice * 48271 % 2147483647;
    return this.dice / 2147483647;
  }

  // with luck of its own, so that everything else stays where it is
  private apart<T>(luck: keyof Level['other'], does: () => T): T {
    const { dice } = this;
    this.dice = this.other[luck];
    const outcome = does();
    this.other[luck] = this.dice;
    this.dice = dice;
    return outcome;
  }

  private between(least: number, most: number): number {
    return least + (most - least) * this.roll();
  }

  private oneOf<T>(choices: readonly T[]): T {
    return choices[Math.floor(this.roll() * choices.length)]!;
  }

  // from 0 at the start of the game to 1 where it is as hard as it gets, in tenths of a difficulty
  hardness(at: Point): number {
    return hardnessOf(difficultyOf(this.hardnessAt(at)));
  }

  private hardnessAt({ x, y }: Point): number {
    const { complex, base } = this, between = (from: number, to: number, part: number): number => from + (to - from) * Math.min(1, Math.max(0, part));
    if (complex && x > complex.from) return between(HARDNESS.gate, 1, (complex.y - y) / HARDNESS.deepest);
    if (this.inBunker({ x, y })) return between(this.outside(x), HARDNESS.bunkered, (this.bunker!.y - y) / HARDNESS.bunker);
    if (base !== null && x >= base) return this.stage === 'base' && this.wanted === 0 ? HARDNESS.gate : between(HARDNESS.base, HARDNESS.gate, (x - base) / (this.wanted * HARDNESS.camp));
    return this.outside(x);
  }

  // along the street, by how many houses he has got to
  private outside(x: number): number {
    if (this.streets === 0) return HARDNESS.street;
    const houses = this.fronts.filter(front => x >= front).length;
    return hardnessOf(Math.max(1, Math.min(houses, HOUSES.whole)) + HOUSES.each * Math.max(0, houses - HOUSES.whole));
  }

  // where the way on is down and not to the right, for somebody whose floor that is
  downhill(x: number, floor: number): Span | null {
    const { complex, bunker, base } = this;
    if (complex && x > complex.from) return { from: complex.from, to: Infinity };
    if (!bunker || x < bunker.from) return null;
    const to = floor < bunker.y - 1 ? bunker.to : base!;
    return x < to ? { from: bunker.from, to } : null;
  }

  // the inside of the wall round the base, which nobody looks back past once he has come up behind it
  behind({ x, y }: Point): number | null {
    const { bunker, base } = this;
    return bunker && base !== null && x > base && y > bunker.y - 1 ? base : null;
  }

  inBunker({ x, y }: Point): boolean {
    return this.bunker !== null && x > this.bunker.from && x < this.bunker.to && y < this.bunker.y - 1;
  }

  // from 0 to 1, for what is made next
  private get toughness(): number {
    return this.site || this.stage !== 'street' || this.wanted === 0 ? 1 : Math.min(1, Math.max(0, (this.at ?? this.x) - this.detour) / TOUGHEST_AT);
  }

  // the same, only from the first building on
  private get indoors(): number {
    return Math.max(0, this.toughness - OUTDOORS) / (1 - OUTDOORS);
  }

  // from the one in the first building to the other when it is as hard as it gets
  private ramp(early: number, late: number): number {
    return early + (late - early) * this.indoors;
  }

  private weighted<T extends { weight: number }>(choices: readonly T[]): T {
    let left = this.roll() * choices.reduce((sum, { weight }) => sum + weight, 0);
    return choices.find(({ weight }) => (left -= weight) < 0) ?? choices.at(-1)!;
  }

  private theme(): Theme {
    const { indoors: toughness } = this;
    if (this.stage === 'base') return this.oneOf(BASE_THEMES);
    return this.weighted((Object.keys(ROOMS) as Theme[]).filter(theme => toughness >= ROOMS[theme].after && toughness < (ROOMS[theme].until ?? Infinity)).map(theme => ({ theme, weight: ROOMS[theme].weight }))).theme;
  }

  private add(): void {
    if (this.stage === 'street' && this.fronts.length >= HOUSES.whole && !this.mall) return this.shopping();
    if (this.built >= this.wanted) return this.stage === 'base' ? this.gate() : this.descend();
    if (this.stage === 'base') {
      this.last = this.last === 'building' ? 'yard' : 'building';
      return this.last === 'building' ? this.building() : this.camp();
    }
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

  // one of those, if any of them is out yet
  private weapon(among: readonly ItemKind[], x: number, y = this.y): void {
    const kind = this.apart('arms', () => this.choose(among, { x, y }));
    if (kind) this.thing(kind, x, y);
  }

  private choose(among: readonly ItemKind[], at: Point): ItemKind | undefined {
    const choices = arsenal(this.hardness(at), among);
    return choices.length > 0 ? this.weighted(choices).kind : undefined;
  }

  private crate(x: number, size = CRATE, y = this.y): void {
    this.stretch.things.push({ kind: 'crate', x, y, size });
    if (size > CRATE) this.block(x, y, size);
  }

  private block(x: number, y: number, size: number): void {
    this.cargo = [...this.cargo.slice(-9), { from: x - size / 2, to: x + size / 2, y, top: y + size }];
  }

  private door(x: number, y: number, height?: number, barred = false): void {
    this.stretch.things.push({ kind: 'door', x, y, loose: this.roll() < 0.4, ...(height && { height }), ...(barred && { barred: 1 as const }) });
  }

  private flight(stairs: Stairs): void {
    this.flights.push(stairs);
    this.stretch.stairs.push(stairs);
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
    if (this.roll() < 0.5) this.weapon(LOOSE, x, y);
    else this.crate(x, CRATE, y + CARGO.low);
  }

  private post(x: number, y = this.y, weapon?: ItemKind): void {
    this.stretch.posts.push({ ...this.soldier(x, y, weapon), ...this.clear(x, y) });
  }

  private soldier(x: number, y: number, weapon?: ItemKind): Post {
    const hardness = this.hardness({ x, y });
    const armed = weapon ?? this.apart('arms', () => this.roll() < armedShare(hardness) && !this.unprepared ? this.choose(CARRIED, { x, y }) : undefined);
    return { x, y, health: Math.round(HEALTH.least + HEALTH.more * hardness * Math.sqrt(hardness) + this.between(0, 15)), runs: this.roll() < RUNNERS.least + RUNNERS.more * hardness, ...(armed && { armed }) };
  }

  // two of them, or three later on
  private ambush(when: Ambush['when'], x: number, y: number): Pick<Lift, 'ambush'> {
    if (this.roll() > AMBUSHES[when]) return {};
    const several = 2 + Number(this.roll() < this.hardness({ x, y }) - 0.4);
    return { ambush: { when, crew: Array.from({ length: several }, () => this.soldier(x, y)) } };
  }

  // one, or two of them later on
  private guards(from: number, to: number, y = this.y): void {
    const several = 1 + Number(this.roll() < 0.3 + 0.5 * this.toughness) + Number(this.roll() < 0.5 * this.toughness);
    for (let i = 0; i < several; i++) this.post(from + (to - from) * (i + 0.5 + this.between(-0.2, 0.2)) / several, y);
  }

  // nobody at all, or the whole platoon
  private crowd(from: number, to: number, y: number, spans: Span[]): void {
    const several = Math.min(MOST_IN_ROOM, Math.round((to - from) / CROWD * (this.unprepared ? 2 : this.between(0, 2))));
    for (let i = 0; i < several; i++) {
      const x = this.beside(from + (to - from) * (i + 0.5 + this.between(-0.3, 0.3)) / several, from, to, spans, ELBOW_ROOM);
      if (x !== null) this.post(x, y);
    }
  }

  private litter(from: number, to: number, roofed = false, y = this.y): void {
    const gun = this.roll() < 0.4 ? this.between(from, to) : null, x = this.between(from, to - 0.6), kind = this.oneOf(['cargo', 'cargo', 'crates', 'crate', roofed ? 'none' : 'crate', roofed ? 'crate' : 'cargo', 'none', 'none'] as const);
    if (kind === 'crates') for (const [dx, dy] of [[0, 0], [0.55, 0], [0.28, 0.5]] as const) this.crate(x + dx, CRATE, y + dy);
    else if (kind === 'crate') this.crate(x, CRATE, y);
    else if (kind === 'cargo') this.stack(from, to, roofed, y);
    if (gun !== null) this.weapon(LOOSE, gun, y);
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
    if (this.roll() < 0.5) this.weapon(LOOSE, (from + to) / 2);
    if (to - from > 3.6) this.post((from + to) / 2);
    this.y = y;
    this.floor(4);
  }

  // slabs to climb about on, none of them further up than a jump and a pull. the way on is under them
  private terraces(): void {
    const { from } = this.floor(this.between(11, 14)), last = from + this.between(8.5, 10);
    let left = from + this.between(2, 3), up = this.between(...OVERHEAD);
    for (let i = this.toughness < 0.1 ? 2 : 3; i > 0 && left < last - 2; i--) {
      const right = Math.min(last, left + this.between(2.2, 3.6)), y = this.y + up;
      this.slab(left, right, y);
      const luck = this.roll();
      if (luck < 0.4) this.post((left + right) / 2, y);
      else if (luck < 0.65) this.weapon(LOOSE, (left + right) / 2, y);
      // over the end of the last one on the way up, clear of it on the way down
      const down = up > 3;
      left = right + (down ? this.between(0.3, 1) : -this.between(0.3, 0.9));
      up = down ? this.between(...OVERHEAD) : up + this.between(...GALLERY.next);
    }
    this.guards(from + 4, last);
  }

  // somebody up there, and somebody below
  private balcony(): void {
    const { from, to } = this.floor(this.between(10, 13)), left = from + this.between(2.5, 4), right = left + this.between(3.5, 5), y = this.y + this.between(2.4, 2.8);
    this.slab(left, right, y);
    if (this.roll() < 0.5) this.ladderOutside(left, this.y, y, -1);
    this.guards(left + 0.6, right - 0.6, y);
    this.post(Math.min(to - 0.8, right + 1.5));
    if (this.roll() < 0.6) this.weapon(LOOSE, (left + right) / 2, y);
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
    this.weapon(ON_ROOFS, from + 9, second);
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
      this.flight({ from, to: this.x, low: Math.min(y, end), high: Math.max(y, end), up, steps });
      const { from: left, to } = this.floor(this.between(2.6, 5));
      if (this.roll() < 0.75) this.post(this.between(left + 0.6, to - 0.6));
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
    this.furnish(from, to, this.y, [spot(ladder)], this.theme(), this.roll() < 0.8, true);
    this.weapon(LOOSE, ladder < (from + to) / 2 ? to - 1.1 : from + 1.1);
    this.y = y;
    this.floor(3, { covered: true });
    if (this.roll() < 0.6) this.post(ladder < (from + to) / 2 ? to - 1 : from + 1);
  }

  // Later on they are higher, darker and fuller. Up to three in a row, often with a way across from one to the next above the street or under it.
  private building(): void {
    this.floor(3);
    const { indoors: toughness, y } = this, lots: Lot[] = [];
    let at = this.x;
    const barred = this.barricade();
    if (barred) at += barred.street;
    for (let more = true; more;) {
      const storeys = this.oneOf(toughness < 0.15 ? [1, 2] : toughness < 0.3 ? [1, 2, 2] : toughness < 0.6 ? [1, 2, 2, 3] : [2, 3, 3]), width = this.between(storeys > 1 ? 11 : 9, 18);
      lots.push({ from: at, to: at + width, storeys: barred?.by === 'window' ? Math.max(2, storeys) : storeys, holes: [], doors: [], ...(barred && lots.length === 0 && { barred: barred.by }) });
      more = ++this.built < this.wanted && lots.length < 3 && this.roll() < NEIGHBOUR;
      at += width + (more ? this.between(4.5, 8) : 0);
    }
    if (this.stage === 'street') this.fronts.push(...lots.map(({ from }) => from));
    const links = lots.slice(1).map((right, i) => ({ left: lots[i]!, right, way: this.roll() < LINKED ? (lots[i]!.storeys > 1 && right.storeys > 1 && this.roll() < 0.65 ? 'bridge' : 'tunnel') : 'street' }));
    if (barred?.by === 'sewer') this.sewerInto(lots[0]!);
    if (barred?.by === 'window') this.perch(lots[0]!.from);
    for (const { left, right, way } of links) {
      if (way === 'tunnel') this.tunnel(left, right);
      if (way === 'bridge') this.bridge(left, right);
    }
    this.floor(lots.at(-1)!.to - this.x, { covered: true });
    for (const [i, lot] of lots.entries()) this.raise(lot, y, i === 0, i === lots.length - 1);
    for (const { left, right } of links) if (this.roll() < 0.7) this.guards(left.to + 1.2, right.from - 1.2);
    this.floor(3);
  }

  // whether they have, what way is left, and how much street that takes
  private barricade(): { by: 'sewer' | 'window'; street: number } | null {
    let found: { by: 'sewer' | 'window'; street: number } | null = null;
    this.apart('windows', () => {
      if (this.roll() < this.ramp(...BARRICADED)) found = this.roll() < 0.5 ? { by: 'sewer', street: this.between(...SEWER.under) } : { by: 'window', street: this.between(8, 10) };
    });
    return found;
  }

  // down a manhole, along under the street, and up through the basement. that is the way on, the street only leads to the door
  private sewerInto(house: Lot): void {
    this.apart('windows', () => {
      const { y } = this, end = house.from + this.between(...SEWER.basement), { from, ladders: [down, up], lid } = this.sewers(end, house.from);
      this.lids.push({ ...lid, from: house.from });
      this.door(house.from, y - STOREY);
      this.furnish(house.from, end, y - STOREY, [spot(up)], 'works', false, true);
      house.holes.push(up);
      this.turns.push({ x: down, y, go: 'down' }, { x: up, y: y - STOREY, go: 'up' });
      this.guards(from + 3, house.from - 1.5, y - STOREY);
    });
  }

  // from here to there, under a lid, with a ladder at either end. the last bit may be something else
  private sewers(end: number, until = end): { from: number; ladders: [number, number]; lid: Platform } {
    this.floor(1, { covered: true });
    const { x: from, y } = this, ladders: [number, number] = [from + 0.9, end - 0.9];
    this.y = y - STOREY;
    this.floor(end - from, { covered: true });
    const lid = this.slab(from - 0.05, end + 0.05, y, false);
    for (const x of ladders) this.ladder(x, this.y, y);
    this.furnish(from, until, this.y, ladders.map(spot), 'sewer', this.roll() < this.ramp(0.2, 0.7), true);
    this.y = y;
    return { from, ladders, lid };
  }

  // for whoever would rather not walk along the street, or is curious
  private sewer(): void {
    this.floor(2);
    const { y } = this, { from, ladders, lid } = this.sewers(this.x + this.between(...SEWER.along));
    this.lids.push(lid);
    this.guards(from + 3, lid.to - 3, y - STOREY);
    this.weapon(LOOSE, (from + lid.to) / 2 + this.between(-3, 3), y - STOREY);
    this.guards(ladders[0] + 3, ladders[1] - 2);
    this.floor(3, { covered: true });
  }

  // somewhere to jump from, as high as the floor behind the window
  private perch(house: number): void {
    this.apart('windows', () => {
      const right = house - this.between(...PERCH.gap), left = right - this.between(...PERCH.wide), y = this.y + STOREY;
      this.slab(left, right, y);
      this.ladderOutside(left, this.y, y, -1);
      this.turns.push({ x: left - LANDING / 2, y: this.y, go: 'up' });
    });
  }

  // down a ladder in one house and up another in the next
  private tunnel(left: Lot, right: Lot): void {
    const { y } = this, start = left.to - this.between(2.2, 3.2), end = right.from + this.between(2.2, 3.2), ladders = [start + 0.9, end - 0.9];
    this.floor(start - this.x, { covered: true });
    this.y = y - STOREY;
    this.floor(end - start, { covered: true });
    this.lids.push(this.slab(start - 0.05, end + 0.05, y, false));
    for (const x of ladders) this.ladder(x, this.y, y);
    this.furnish(start, end, this.y, ladders.map(spot), 'tunnel', this.roll() < this.ramp(0, 0.7), true);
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
    this.furnish(left.to, right.from, y, [], 'walkway', false, true);
  }

  // as near to there as it can be with that much room to everything else
  private beside(x: number, from: number, to: number, others: Span[], room: number): number | null {
    for (let off = 0; off < to - from; off += 0.1) for (const at of [x - off, x + off]) if (at >= from && at <= to && others.every(other => at <= other.from - room || at >= other.to + room)) return at;
    return null;
  }

  // Rooms with doors between them, a ladder to every floor above, and windows up there for whoever is in a hurry.
  private raise({ from, to, storeys, holes, doors: links, barred, lift }: Lot, ground: number, first: boolean, last: boolean, themes?: readonly Theme[]): void {
    const fixed = lift === undefined ? [] : [liftSpan(lift)];
    let below = holes, open = false;
    this.at = to;
    // a house of its own, whatever is next to it
    if (!first) this.wing++;
    for (let storey = 0; storey < storeys; storey++) {
      const y = ground + storey * STOREY, top = storey === storeys - 1, pick = (): Theme => themes ? this.oneOf(themes) : this.theme(), theme = pick();
      const inner = to - from > 14 ? [this.between(0.28, 0.4), this.between(0.62, 0.74)] : to - from > 9.5 ? [this.between(0.4, 0.6)] : [];
      // nobody opens a door onto a ladder
      const doors = inner.map(share => this.beside(from + share * (to - from), from + 2, to - 2, [...below.map(spot), ...fixed], ROUND_LADDER)).filter(x => x !== null), bounds = [from, ...doors, to];
      const wanted = !top || !(first || last) || this.roll() < 0.5, ladder = wanted ? this.beside(this.between(from + INDOORS, to - INDOORS), from + INDOORS, to - INDOORS, [...[...below.flatMap(x => [x - ROUND_LADDER, x, x + ROUND_LADDER]), ...doors].map(spot), ...fixed], INDOORS) : null;
      const manned: number[] = [];
      for (const x of doors) this.door(x, y);
      for (const x of lift === undefined ? [from, to] : [to]) {
        // a barricade only with another way in, and on from there
        if (storey === 0 || links.some(link => link.x === x && link.storey === storey)) this.door(x, y, undefined, barred && storey === 0 && x === from && (barred === 'sewer' || ladder !== null));
        else if (barred === 'window' && storey === 1 && x === from) this.window(x, y);
        else {
          const glazed = x === to || this.roll() < 0.5;
          this.apart('windows', () => { if (this.front(x, y, glazed)) manned.push(x + (x === to ? -1 : 1) * INDOORS); });
        }
      }
      for (const [i, right] of bounds.slice(1).entries()) {
        const here = this.roll() < 0.35 ? pick() : theme;
        this.furnish(bounds[i]!, right, y, [...[...below, ...(ladder === null ? [] : [ladder])].map(spot), ...fixed], here, this.roll() < ROOMS[here].dark * Math.min(1, this.ramp(-0.2, 2.6)), storey > 0);
      }
      // on top of whatever stands there by now
      this.apart('windows', () => { for (const x of manned) {
        const usual = this.roll() < ARMED_AT_WINDOWS * armedShare(this.hardness({ x, y })) ? this.choose(AT_WINDOWS, { x, y }) : undefined;
        this.post(x, y, this.apart('marksmen', () => this.roll() < this.ramp(...MARKSMEN) && isOut('sniper', this.hardness({ x, y }))) ? 'sniper' : usual);
      } });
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
    if (this.roll() < 0.6) this.weapon(ON_ROOFS, this.between((from + to) / 2, to - 1), roof);
    this.at = null;
  }

  // the outside of an upper floor, and whether somebody keeps an eye on the street from there
  private front(x: number, y: number, glazed: boolean): boolean {
    if (this.roll() < SILLS) this.window(x, y);
    else if (glazed) this.thing('pane', x, y);
    else {
      this.wall(x, y);
      return false;
    }
    return this.roll() < this.ramp(...LOOKOUTS);
  }

  // Nobody gets past it. The escalators lead up to the food court on the top floor and down again on the other side, and are walls to whoever is behind them, so the rest of every floor is only reached by ladder, by elevator or over the edge.
  private shopping(): void {
    const { y: ground, x: start } = this, plaza = this.apart('mall', () => this.between(...MALL.plaza));
    this.floor(plaza);
    this.apart('mall', () => {
      const run = MALL.steps * ESCALATOR.run, rise = MALL.steps * ESCALATOR.rise, floors = [0, 1, 2].map(floor => ground + floor * rise) as [number, number, number], [y0, y1, y2] = floors;
      const a = this.x, up1 = a + this.between(...MALL.hall), up2 = up1 + run + this.between(...MALL.near), down2 = up2 + run + this.between(...MALL.court), down1 = down2 + run + this.between(...MALL.far), b = down1 + run + this.between(...MALL.market);
      this.mall = { from: a, to: b };
      this.floor(b - a, { covered: true });
      for (const [from, low, up] of [[up1, y0, 1], [up2, y1, 1], [down2, y1, -1], [down1, y0, -1]] as const) this.belt({ from, to: from + run, low, high: low + rise, up, climbs: (up > 0) !== this.roll() < MALL.against, main: true });
      // the way on, which is not on the ground
      for (const [from, to, y] of [[up1 + run, up2, y1], [up2 + run, down2, y2], [down2 + run, down1, y1]] as const) this.lids.push({ from, to, y, thickness: SLAB });
      for (const [y, up, down] of [[y1, up1, down1], [y2, up2, down2]] as const) {
        this.slab(a - 0.05, up + MALL.under, y, true, { left: false, right: true });
        this.slab(up + run, down, y, false);
        this.slab(down + run - MALL.under, b + 0.05, y, true, { left: true, right: false });
      }
      this.slab(a - 0.3, b + 0.3, y2 + rise, false);
      this.stores(floors, { a, b, up1, up2, down1, down2, run });
    });
    this.floor(6);
    this.detour = this.x - start;
  }

  // everything between its walls. what goes up or down comes first, so that nothing is put in front of it
  private stores([y0, y1, y2]: [number, number, number], { a, b, up1, up2, down1, down2, run }: Record<'a' | 'b' | 'up1' | 'up2' | 'down1' | 'down2' | 'run', number>): void {
    const height = y1 - y0 - SLAB, lift = (x: number, low: number, high: number, works = true): Span => {
      this.elevator({ x, low, high, works, ...this.apart('lifts', () => this.ambush(works ? 'ahead' : 'behind', x, works ? low : high)) });
      return liftSpan(x);
    };
    const rung = (x: number, low: number, high: number): Span => {
      this.ladder(x, low, high);
      return spot(x);
    };
    const over = (from: number, up: 1 | -1): Span => up > 0 ? { from: from + MALL.under, to: from + run } : { from, to: from + run - MALL.under }, belt = (from: number): Span => ({ from, to: from + run });
    const middle = up2 + run, ends = down2 + run;
    // up to the galleries at either end, down to what the customers never see, and back up from there
    const west = lift(a + 9.5, y0, y1), westUp = rung(a + 1.6, y0, y1), loft = rung(up1 - 3, y1, y2), store = rung(up1 + run + 2.2, y0, y1), back = lift(ends + 4.5, y0, y1), hatch = rung(middle + this.between(2.5, 4), y1, y2), dead = lift(down2 - 4, y1, y2, false), east = lift(b - 6.5, y1, y2), market = rung(b - 3, y0, y1), attic = rung(ends + this.between(1.5, 2.5), y1, y2);
    const fountain = { from: a + 4.2, to: a + 6.8 };
    this.stretch.fittings.push({ kind: 'fountain', x: a + 5.5, y: y0 });
    this.arcades(a, up1 + run, y0, height, [west, westUp, fountain, belt(up1)], ['concourse']);
    this.arcades(up1 + run, down1, y0, height, [store, back], ['stockroom', 'carpark', 'stockroom', 'works'], { off: true });
    this.arcades(down1, b, y0, height, [belt(down1), market], ['supermarket'], { carts: 5 });
    this.arcades(a, up1 + run, y1, height, [west, westUp, loft, over(up1, 1)], ['concourse', 'fashion'], { off: true });
    this.arcades(up1 + run, middle, y1, height, [store, belt(up2)], ['fashion', 'electronics', 'fashion']);
    this.arcades(middle, down2, y1, height, [hatch, dead], ['stockroom', 'servers'], { off: true });
    this.arcades(down2, down1 + run, y1, height, [belt(down2), back, attic, over(down1, -1)], ['toys', 'electronics', 'toys']);
    this.arcades(down1 + run, b, y1, height, [east, market], ['fashion', 'toys'], { off: true });
    this.arcades(a, middle, y2, height, [loft, over(up2, 1)], ['electronics', 'office', 'concourse'], { off: true });
    this.arcades(middle, down2, y2, height, [hatch, dead], ['foodcourt', 'arcade', 'foodcourt']);
    this.arcades(down2, b, y2, height, [over(down2, -1), attic, east], ['concourse', 'toys', 'arcade'], { off: true });
    // the way in and out, and glass all the way up over it
    for (const x of [a, b]) {
      this.door(x, y0, height);
      for (const y of [y1, y2]) this.glass(x, y, height);
    }
    for (const [from, to] of [[a - 8, a - 2], [b + 1, b + 4]] as const) for (let i = this.oneOf([1, 2]); i > 0; i--) this.thing('cart', this.between(from, to), y0);
    this.stretch.fittings.push({ kind: 'seat', x: a - 9.5, y: y0 }, { kind: 'palm', x: a - 11.3, y: y0 }, { kind: 'directory', x: a - 1.6, y: y0 });
    this.guards(a - 9, a - 2, y0);
  }

  // one shop after another on one floor. the first one has whatever goes through it to itself, if that takes up all of it
  private arcades(from: number, to: number, y: number, height: number, spans: Span[], shops: readonly (Shop | Theme)[], { off = false, carts = 1 }: { off?: boolean; carts?: number } = {}): void {
    const here = spans.filter(span => span.to >= from && span.from <= to), fronts: number[] = [];
    for (let x = from + MALL.shop; x < to - MALL.shop / 2; x += this.between(MALL.shop - 1, MALL.shop + 3)) {
      const front = this.beside(x, from + 4, to - 4, here, INDOORS);
      if (front !== null && front - (fronts.at(-1) ?? from) > 4) fronts.push(front);
    }
    for (const x of fronts) {
      const luck = this.roll();
      if (luck < MALL.glazed) this.glass(x, y, height);
      else if (luck < 0.75 || off) this.door(x, y, height);
    }
    const bounds = [from, ...fronts, to], first = Math.floor(this.roll() * shops.length);
    for (const [i, right] of bounds.slice(1).entries()) {
      const left = bounds[i]!, theme = shops[(first + i) % shops.length]!, taken = here.filter(span => span.to > left && span.from < right), dark = off && this.roll() < ROOMS[theme].dark;
      this.room({ from: left, to: right, y, top: y + height, dark, style: Math.floor(this.roll() * 997), theme });
      this.lamps(left, right, y + height, dark);
      const ball = this.decorate(left, right, y, taken, theme, height, off);
      if (ball !== null) this.thing('ball', ball, y);
      // what is free from one end to the other
      const walls = [spot(left), ...[...taken].sort((a, b) => a.from - b.from), spot(right)], [low, high] = walls.slice(1).map((next, n) => [walls[n]!.to + INDOORS, next.from - INDOORS] as const).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0]!;
      if (high - low < 1) continue;
      this.guards(low, high, y);
      if (off && this.roll() < 0.5) this.weapon(LOOSE, this.between(low, high), y);
    }
    for (let i = 0; i < carts; i++) {
      const x = off && this.roll() < 0.6 ? null : this.beside(this.between(from + 1, to - 1), from + 1, to - 1, [...here, ...fronts.map(spot)], 0.7);
      if (x !== null) this.thing('cart', x, y);
    }
  }

  // a shop window from the floor, with a wall over it
  private glass(x: number, y: number, height: number): void {
    this.thing('pane', x, y);
    this.wall(x, y + CEILING, y + height);
  }

  private belt(belt: Belt): void {
    this.belts.push(belt);
    this.stretch.belts.push(belt);
  }

  // sandbags and a tower between the buildings of the base
  private camp(): void {
    const { from, to } = this.floor(this.between(13, 18)), { y } = this, tower = from + this.between(4, 6);
    this.slab(tower, tower + 3, y + 2.7);
    this.ladder(tower + 0.8, y, y + 2.7);
    this.post(tower + 2, y + 2.7, this.choose(['rifle', 'shotgun'], { x: tower + 2, y }));
    this.stretch.fittings.push({ kind: 'sandbags', x: tower + 5, y });
    this.guards(tower + 1, to - 1);
  }

  // Down through a bunker nobody has tidied up in years, along a corridor, and up in a lift on the other side of the wall round the base.
  private descend(): void {
    this.floor(5);
    this.guards(this.x - 3, this.x - 1);
    this.stretch.fittings.push({ kind: 'warning', x: this.x - 1.6, y: this.y });
    const { x: left, y } = this, right = left + this.between(34, 44), house = { from: left + this.between(3, 6), to: 0 };
    house.to = house.from + this.between(13, 17);
    this.grounds.push(this.open);
    this.stretch.grounds.push(this.open);
    const ways = [way('ladder', this.between(house.from + 2.5, house.to - 2.5))], start = right + BASE_WALL, lift = start + 2, rock = lift + CORRIDOR.beyond + CORRIDOR.rock;
    this.bunker = { from: left, to: rock, y, bottom: y };
    const site: Site = this.site = { from: left, to: right, y, ways, zones: Array.from({ length: BUNKER_FLOORS.most + 1 }, () => BUNKER), slab: BUNKER.slab, depth: 0, rock, deepest: Math.round(this.between(BUNKER_FLOORS.least - 0.49, BUNKER_FLOORS.most + 0.49)), ...this.nextFloor(ways, left, right, BUNKER) };
    this.raise({ ...house, storeys: 1, holes: [ways[0]!.x], doors: [] }, y, true, true, ['bunker']);
    this.guards(house.to + 2, right - 2);
    this.lay(site, left, right);
    this.stretch.solids.push({ from: right, to: start, low: y, high: y + START_WALL, edge: right });
    while (site.depth < site.deepest!) this.dig(site);
    this.bunker.bottom = site.y;
    this.elevator({ x: lift, low: site.y, high: y, works: true, main: true, ...this.apart('lifts', () => this.ambush('ahead', lift, site.y)) });
    this.turns.push({ x: lift, y: site.y, go: 'up' });
    this.lids.push({ from: left, to: rock, y, thickness: SLAB });
    this.site = null;
    this.stage = 'base';
    this.base = start;
    this.built = 0;
    this.wanted = Math.round(this.between(AT_BASE.least, AT_BASE.most));
    this.last = 'building';
    this.x = rock;
    this.open = { from: rock, to: rock, y };
    const end = start + this.between(12, 16);
    this.floor(end - rock, { covered: true });
    this.raise({ from: start, to: end, storeys: 1, holes: [], doors: [], lift }, y, false, true, ['barracks', 'bunker', 'office']);
    this.floor(3);
  }

  private elevator(lift: Lift): void {
    this.lifts.push(lift);
    this.stretch.lifts.push(lift);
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
    this.post(inside + 4.5, y + 2.7, this.choose(['sniper', 'rifle'], { x: inside + 4.5, y }));
    this.guards(inside + 3, left - 1);
    this.guards(inside + 6, left - 1);
    this.stretch.fittings.push({ kind: 'sandbags', x: inside + 7.5, y });
    this.grounds.push(this.open);
    this.stretch.grounds.push(this.open);
    const right = left + this.between(42, 56), house = { from: left + this.between(3, 8), to: 0 };
    house.to = house.from + this.between(14, 19);
    const hatch = this.between(house.to + 4, right - 4), hole = this.between(house.from + 2.5, house.to - 2.5), ways = (this.roll() < 0.6 ? [hole, hatch] : [this.oneOf([hole, hatch])]).map(x => way('ladder', x));
    this.site = { from: left, to: right, y, ways, zones: ZONES.filter((_, i) => i === 0 || this.roll() > SKIPPED), slab: ZONES[0]!.slab, depth: 0, rock: right + BEHIND, ...this.nextFloor(ways, left, right, ZONES[0]!) };
    this.open = { from: left, to: right, y };
    this.x = right;
    this.raise({ ...house, storeys: this.oneOf([1, 2, 2]), holes: ways.map(({ x }) => x).filter(x => x < house.to), doors: [] }, y, true, true, ['barracks', 'barracks', 'bunker']);
    this.guards(house.to + 2, right - 2);
    this.guards(house.to + 2, right - 2);
    this.lay(this.site, left, right);
    this.stretch.solids.push({ from: right, to: right + BEHIND, low: y, high: y + START_WALL, edge: right });
  }

  // Something to climb up on in a high room, one above the other from the walls and between them, clear of every way down.
  private galleries(from: number, to: number, y: number, height: number, spans: Span[]): void {
    const free = [...spans, spot(to)].sort((a, b) => a.from - b.from).reduce<{ at: number; gaps: Span[] }>(({ at, gaps }, span) => ({ at: Math.max(at, span.to), gaps: span.from - at > GALLERY.least + 2 * GALLERY.clear ? [...gaps, { from: at, to: span.from }] : gaps }), { at: from, gaps: [] }).gaps;
    for (const gap of free) {
      let up = this.between(...GALLERY.first), side = this.oneOf([-1, 1]);
      const first = gap.from + GALLERY.clear, last = gap.to - GALLERY.clear;
      for (; up < height - GALLERY.head; up += this.between(...GALLERY.next), side = -side) {
        const wide = Math.min(last - first, this.between(GALLERY.least, GALLERY.most)), left = side < 0 ? first : last - wide;
        this.slab(left, left + wide, y + up);
        this.clearUnder(left, left + wide, y, y + up - SLAB);
        const middle = left + wide / 2;
        if (this.roll() < 0.45) this.post(middle, y + up);
        else if (this.roll() < 0.6) this.weapon(LOOSE, middle, y + up);
      }
    }
  }

  // somewhere with nothing going up or down through it
  private planLoft(from: number, to: number, height: number, spans: Span[]): Loft | null {
    const most = height - LOFT.over, wide = this.between(...LOFT.wide), half = wide / 2;
    if (most < LOFT.least || this.roll() > LOFT.chance || to - from < wide + 2 * BY_WALL) return null;
    const least = from + half + BY_WALL, furthest = to - half - BY_WALL, middle = this.beside(this.between(least, furthest), least, furthest, spans, half + GALLERY.clear);
    if (middle === null) return null;
    return { from: middle - half, to: middle + half, up: this.between(LOFT.least, most), x: middle + this.oneOf([-1, 1]) * (half - LOFT.aside) };
  }

  // with something up there that is worth the ride
  private buildLoft({ from, to, up, x }: Loft, y: number): void {
    const high = y + up, far = x > (from + to) / 2 ? from + 0.8 : to - 0.8;
    this.slab(from, to, high);
    this.clearUnder(from, to, y, high - SLAB);
    this.elevator({ x, low: y, high, works: true, loft: true });
    if (this.roll() < LOFT.kit) this.stretch.fittings.push({ kind: 'healthKit', x: far, y: high });
    else this.weapon(LOOSE, far, high);
    if (this.roll() < LOFT.guarded) this.post(far, high);
  }

  // no crate that somebody could climb, but not stand on. whatever was on it goes to the floor
  private clearUnder(from: number, to: number, y: number, high: number, room = STANDING_ROOM): void {
    const tight = this.cargo.filter(crate => crate.y === y && crate.to > from && crate.from < to && high - crate.top < room);
    if (tight.length === 0) return;
    const under = (x: number): boolean => tight.some(crate => x > crate.from - ELBOW_ROOM && x < crate.to + ELBOW_ROOM), lowered = <T extends { x: number; y: number }>(one: T): T => (one.y > y && one.y < high && under(one.x) ? { ...one, y } : one);
    this.cargo = this.cargo.filter(crate => !tight.includes(crate));
    this.stretch.things = this.stretch.things.filter(thing => !(thing.kind === 'crate' && thing.size > CRATE && thing.y === y && under(thing.x))).map(lowered);
    this.stretch.posts = this.stretch.posts.map(lowered);
  }

  // where the floor below goes, so that every way down ends in it
  private nextFloor(all: Way[], left: number, right: number, zone: Zone): Pick<Site, 'below' | 'zone' | 'left' | 'stairs'> {
    const ways = all.map(({ x }) => x), least = Math.max(20, Math.max(...ways) - Math.min(...ways) + 5), stairs = this.roll() < BY_STAIRS, width = Math.min(right - left - 2, least + this.between(0, stairs ? 5 : 18));
    const furthest = [Math.max(left + 1, Math.max(...ways) + 2 - width), Math.min(right - 1 - width, Math.min(...ways) - 2)] as const;
    // stairs go down at one end of it, and need all the room beyond
    const from = stairs ? this.oneOf(furthest) : this.between(...furthest);
    return { below: { from, to: from + width, height: this.tall(zone) }, zone, stairs, left: Math.round(this.between(...zone.floors)) };
  }

  // the floor he walks on, with what is under it hanging below, and the ways down through it
  private lay({ from: left, rock, y, ways, below, slab: thickness }: Site, from: number, to: number): void {
    const slab = { from: Math.min(from, below.from - 0.05), to: Math.max(to, below.to + 0.05) }, low = y - thickness - below.height;
    const gaps = ways.filter(({ kind }) => kind !== 'ladder').map(({ above }) => above).sort((a, b) => a.from - b.from);
    const lay = (part: Platform): void => {
      this.platforms.push(part);
      this.stretch.platforms.push(part);
    };
    for (const [i, end] of [...gaps, { from: slab.to }].entries()) lay({ from: gaps[i - 1]?.to ?? slab.from, to: end.from, y, thickness });
    for (const gap of gaps) this.room({ ...gap, y: y - thickness, top: y, dark: false, style: Math.floor(gap.from * 7) % 997, theme: 'shaft' });
    // no higher than the floor, or he would trip over it
    this.stretch.solids.push({ from: left - 1, to: slab.from, low: y - thickness, high: y }, { from: slab.to, to: rock, low: y - thickness, high: y });
    for (const one of ways) {
      const { kind, x, above } = one;
      if (kind === 'ladder' || kind === 'shaft') this.ladder(x, low, y);
      // a lid to stand on at the top
      if (kind === 'shaft') lay({ ...above, y, thickness: THIN });
      if (kind === 'hole') this.stretch.ledges.push({ x: above.from, y, side: -1, wall: false }, { x: above.to, y, side: 1, wall: false });
      if (kind === 'stairs') this.flight({ ...above, low, high: y, up: x > above.from ? 1 : -1, steps: stepsDown(y - low), inside: true });
      this.turns.push({ x, y, go: 'down' });
      this.ways.push({ ...one, y, low });
    }
  }

  // At the end of the floor, with the next one beginning under the top of them. Nothing else leads down from there.
  private stairwell({ from: left, to: right, below: { from, to } }: Site, taken: Span[], drop: number): { way: Way; from: number; to: number } | null {
    const long = stepsDown(drop) * STEP.run, least = long + BESIDE_STAIRS;
    for (const side of this.roll() < 0.5 ? [1, -1] : [-1, 1]) {
      const above = side > 0 ? { from: to - long, to } : { from, to: from + long }, x = side > 0 ? above.from : above.to, foot = side > 0 ? above.to : above.from;
      if (to - from - long < 4 || taken.some(span => span.from < above.to + TOP_OF_STAIRS && span.to > above.from - TOP_OF_STAIRS)) continue;
      const room = side > 0 ? right - 1 - above.from : above.to - left - 1, width = this.between(least, Math.min(room, least + 18)), floor = side > 0 ? { from: above.from, to: above.from + width } : { from: above.to - width, to: above.to };
      if (room >= least) return { way: { kind: 'stairs', x, foot: foot + side * 0.6, y: 0, low: 0, above, below: { from: Math.min(above.from, foot + side), to: Math.max(above.to, foot + side) } }, ...floor };
    }
    return null;
  }

  // now and then a hall that goes up through what would have been two floors
  private tall(zone: Zone): number {
    return this.roll() < HALLS ? this.between(...HALL) : this.between(...zone.height);
  }

  // one more floor of the complex, under the last one
  private dig(site: Site): void {
    const { from: left, to: right, ways: landings, below: { from, to, height }, zone } = site, top = site.y - site.slab, y = top - height;
    site.depth++;
    // at the bottom of the bunker the only way on is along the corridor
    const ends = site.depth === site.deepest, nearly = site.depth + 1 === site.deepest, end = ends ? site.rock - CORRIDOR.rock : to;
    for (const [a, b, edge] of [[left - 1, from, from], [end, site.rock, end]] as const) this.stretch.solids.push({ from: a, to: b, low: y, high: top, edge });
    const last = --site.left <= 0, zones = last ? site.zones.slice(1) : site.zones, next = !last ? zone : zones[0] ?? this.oneOf(DEEPER), deep = this.roll() < BY_SHAFT && !site.deepest, slab = deep ? this.between(...SHAFT.deep) : next.slab, tall = nearly ? CEILING : site.stairs ? this.between(...next.height) : this.tall(next);
    const { lift } = site, entries = [...landings.map(({ below }) => below), ...(lift ? [liftSpan(lift.x)] : [])], stairs = !deep && !ends && !nearly && site.stairs ? this.stairwell(site, entries, slab + tall) : null, ways = stairs ? [stairs.way] : [];
    if (lift) this.elevator({ ...lift, low: y });
    for (let i = stairs || ends ? 0 : this.roll() < 0.6 ? 2 : 1; i > 0; i--) {
      // rather at the other end than next to where he came down
      const others = [...landings.map(({ foot }) => foot), ...ways.map(({ x }) => x)], kind = deep ? 'shaft' : slab + tall < HOLE.deepest && this.roll() < BY_HOLE ? 'hole' : 'ladder', half = kind === 'hole' ? HOLE.half : 0;
      const x = [0, 1, 2].map(() => this.between(from + 1.5, to - 1.5)).sort((a, b) => nearest(b, others) - nearest(a, others))[0]!, there = this.beside(x, from + 1.5 + half, to - 1.5 - half, [...entries.map(({ from: a, to: b }) => ({ from: a - 1, to: b + 1 })), ...ways.map(({ above }) => ({ from: above.from - 3, to: above.to + 3 }))], INDOORS + half);
      if (there !== null) ways.push(way(kind, there));
    }
    const planned = ends ? null : this.nextFloor(ways, left, right, next), under = planned && { ...planned.below, ...(stairs && { from: stairs.from, to: stairs.to }), height: tall };
    const spans = [...entries, ...ways.map(({ above }) => above)], inner: number[] = [];
    // one more way between these two floors, if it works. never to the last one, which has its own
    site.lift = undefined;
    if (under && !nearly) this.apart('lifts', () => {
      const least = Math.max(from, under.from) + LIFT_ROOM + BY_WALL, most = Math.min(to, under.to) - LIFT_ROOM - BY_WALL;
      const x = this.roll() < LIFTS && most > least ? this.beside(this.between(least, most), least, most, [...spans, ...ways.map(({ below }) => below)], LIFT_ROOM + 0.5) : null;
      if (x === null) return;
      const works = this.roll() < WORKING;
      site.lift = { x, high: y, works, ...this.ambush(works ? 'ahead' : 'behind', x, y) };
      spans.push(liftSpan(x));
    });
    const loft = this.apart('lifts', () => this.planLoft(from, to, height, [...spans, ...ways.map(({ below }) => below)]));
    if (loft) spans.push(liftSpan(loft.x));
    const divided = loft ? [...spans, loft] : spans;
    for (let x = from + this.between(...zone.rooms); x < to - 5; x += this.between(...zone.rooms)) {
      const door = this.beside(x, from + 3, to - 3, divided, INDOORS);
      if (door !== null && door - (inner.at(-1) ?? from) > 3) inner.push(door);
    }
    for (const x of inner) this.door(x, y, height);
    const bounds = [from, ...inner, to], theme = this.oneOf(zone.themes);
    // from wherever he comes down to the nearest way on
    const routes = landings.flatMap(({ foot }) => ends ? [[foot, to]] : ways.length === 0 ? [] : [[foot, ways.map(({ x }) => x).sort((a, b) => Math.abs(a - foot) - Math.abs(b - foot))[0]!].sort((a, b) => a - b)]);
    this.unprepared = this.apart('arms', () => this.roll()) < UNPREPARED && isOut('assault', this.hardness({ x: from, y }));
    for (const [i, end] of bounds.slice(1).entries()) this.furnish(bounds[i]!, end, y, spans, this.roll() < 0.4 ? this.oneOf(zone.themes) : theme, this.roll() < zone.dark, !routes.some(([a, b]) => a! < end && b! > bounds[i]!), height);
    if (loft) this.apart('lifts', () => this.buildLoft(loft, y));
    if (height > HALL[0]) for (const [i, end] of bounds.slice(1).entries()) this.galleries(bounds[i]!, end, y, height, divided.filter(span => span.to > bounds[i]! && span.from < end));
    for (const { foot } of this.unprepared ? landings : []) {
      const x = this.beside(foot + 0.7, from + 0.8, to - 0.8, spans, ELBOW_ROOM);
      if (x !== null) this.thing('assault', x, y);
    }
    this.unprepared = false;
    if (!planned) {
      this.corridor(site, from, to, y);
      return this.serve();
    }
    this.serve();
    if (next !== zone) {
      this.wing++;
      this.apart('services', () => this.services?.renew());
    }
    Object.assign(site, { y, ways, zones, below: under, zone: next, slab, stairs: planned.stairs, left: last ? planned.left : site.left });
    this.lay(site, from - 0.05, to + 0.05);
  }

  // from the last door in the bunker to the lift, with nothing but rock under it
  private corridor(site: Site, from: number, to: number, y: number): void {
    const end = site.rock - CORRIDOR.rock, floor = { from: from - 0.05, to: end + 0.05, y, thickness: site.slab };
    this.door(to, y);
    this.furnish(to, end, y, [liftSpan(end - CORRIDOR.beyond)], 'bunker', false, false);
    this.platforms.push(floor);
    this.stretch.platforms.push(floor);
    this.stretch.solids.push({ from: site.from - 1, to: floor.from, low: y - site.slab, high: y }, { from: floor.to, to: site.rock, low: y - site.slab, high: y }, { from: site.from - 1, to: site.rock, low: y - BEHIND, high: y - site.slab });
    site.y = y;
  }

  // pipes and cables for every room since the last time. a building with nothing that needs them goes without
  private serve(): void {
    const rooms = this.interiors.slice(this.served).filter(({ theme }) => theme !== 'shaft');
    this.served = this.interiors.length;
    this.wire(rooms);
    this.apart('services', () => {
      const inside = ({ x, y }: Point): boolean => rooms.some(room => x > room.from && x < room.to && y >= room.y && y < room.top);
      const consumers = this.stretch.fittings.filter(fitting => feedOf(fitting.kind as DecorKind) && inside(fitting)).map(({ kind, x, y }) => ({ kind: kind as DecorKind, x, top: y + (DECOR[kind as DecorKind].hangs ?? 0) + DECOR[kind as DecorKind].height }));
      const piped = this.site !== null || rooms.some(({ theme }) => ROOMS[theme].piped) || consumers.some(({ kind }) => feedOf(kind) === 'water');
      if (!this.services && !piped && consumers.length === 0) return;
      this.services ??= new Services(choices => this.oneOf(choices), piped, this.site ? 4 : 1 + Math.floor(this.roll() * 2));
      this.runs.push(...this.services.serve(rooms, floor => this.blocked(floor), consumers));
    });
  }

  // the first fuse box in a building is the one all of it hangs on
  private wire(rooms: readonly Interior[]): void {
    for (const fitting of this.stretch.fittings.filter(({ kind }) => kind === POWERS)) {
      const block = rooms.find(({ from, to, y }) => fitting.x > from && fitting.x < to && fitting.y === y)?.block;
      if (block === undefined || this.mains.has(block)) continue;
      this.mains.add(block);
      fitting.main = true;
    }
  }

  // whatever goes up and down there, or through the walls
  private blocked({ y, top }: { y: number; top: number }): Span[] {
    const here = (low: number, high: number): boolean => low < top && high > y;
    return [
      ...this.ladders.filter(({ from, to }) => here(from, to + 0.1)).map(({ x }) => spot(x)), ...this.lifts.filter(({ low, high }) => here(low, high + 0.1)).map(({ x }) => liftSpan(x)), ...[...this.flights, ...this.belts].filter(({ low, high }) => here(low, high)),
      ...this.interiors.filter(room => room.theme === 'shaft' && room.top >= y - 0.05 && room.y < top), ...this.interiors.filter(room => room.y === y && room.theme !== 'shaft').flatMap(({ from, to }) => [spot(from), spot(to)]),
    ];
  }

  private window(x: number, y: number): void {
    this.wall(x, y, y + WINDOW.sill);
    this.wall(x, y + WINDOW.sill + WINDOW.high, y + CEILING);
    this.thing('window', x, y);
  }

  private wall(x: number, y: number, top = y + CEILING): void {
    const wall = { x, y, top };
    this.walls.push(wall);
    this.stretch.walls.push(wall);
  }

  private room(interior: Interior): void {
    interior.block = this.wing;
    this.interiors.push(interior);
    this.stretch.interiors.push(interior);
  }

  private lamps(from: number, to: number, y: number, dark: boolean): void {
    const lamps = Math.max(1, Math.round((to - from) / 3.4));
    for (let i = 0; i < lamps; i++) this.stretch.fittings.push({ kind: 'lamp', x: from + (i + 0.5) * (to - from) / lamps, y, dark });
  }

  // lamps, things against the wall and on it, something in the way, and somebody who works there
  private furnish(from: number, to: number, y: number, spans: Span[], theme: Theme, dark: boolean, off: boolean, height = CEILING): void {
    const interior = { from, to, y, top: y + height, dark, style: Math.floor(this.roll() * 997), theme };
    this.room(interior);
    this.lamps(from, to, y + height, dark);
    const ball = this.decorate(from, to, y, spans, theme, height, off);
    const walls = [spot(from), ...spans.filter(span => span.to > from && span.from < to), spot(to)].sort((a, b) => a.from - b.from), [left, right] = walls.slice(1).map((next, i) => [walls[i]!.to + INDOORS, next.from - INDOORS] as const).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0]!;
    if (right - left > 2.2 && this.roll() < 0.7) this.litter(left, right, true, y);
    // whatever he opens is not behind a crate he cannot move
    for (const { kind, x } of this.stretch.fittings.filter(one => one.y === y && one.x > from && one.x < to && OPENED.includes(one.kind))) {
      const half = (kind === 'healthKit' ? HEALTH_KIT.width : DECOR[kind as DecorKind].width) / 2 + CRATE / 2;
      this.clearUnder(x - half, x + half, y, y + CEILING, CEILING);
    }
    if (ball !== null) this.thing('ball', ball, y);
    // somebody plays baseball
    const bat = this.clear(this.between(left, Math.max(left, right)), y);
    if (bat.y === y && right - left > 1 && this.roll() < 0.45 && isOut('bat', this.hardness(bat))) this.stretch.things.push({ kind: 'bat', ...bat, lean: this.oneOf([-13, -9, 9, 13]) });
    if (this.site && this.site.depth > 0) this.crowd(from + INDOORS, to - INDOORS, y, spans);
    else if (right > left && this.roll() < 0.8) this.guards(left, right, y);
  }

  // on whatever is free of the wall, with nothing under it later
  private hangKit(from: number, to: number, y: number, taken: { from: number; to: number; high: number }[]): void {
    const half = HEALTH_KIT.width / 2 + 0.06;
    for (let tries = 0; tries < 6; tries++) {
      const x = this.between(from, to);
      if (taken.some(other => other.high > HEALTH_KIT.low && x + half > other.from && x - half < other.to)) continue;
      taken.push({ from: x - half, to: x + half, high: CEILING });
      return void this.stretch.fittings.push({ kind: 'healthKit', x, y });
    }
  }

  // what stands along the wall, closer together the further he gets, and what hangs above it. where the ball lies, if there is one
  private decorate(from: number, to: number, y: number, spans: Span[], theme: Theme, height: number, off: boolean): number | null {
    const { stands, hangs, rows, repeats } = ROOMS[theme], hardness = this.hardness({ x: (from + to) / 2, y }), taken = spans.map(span => ({ from: span.from - BY_LADDER, to: span.to + BY_LADDER, high: CEILING })), had = new Set<DecorKind>();
    const put = (kind: DecorKind, x: number, inside: Pick<Fitting, 'holds' | 'grenades' | 'pills'> = {}): boolean => {
      const { width, height, hangs: low = 0 } = DECOR[kind], left = x - width / 2, right = x + width / 2;
      if (left < from + BY_WALL || right > to - BY_WALL || taken.some(other => right > other.from && left < other.to && other.high > low)) return false;
      taken.push({ from: left, to: right, high: low ? CEILING : height });
      this.stretch.fittings.push({ kind, x, y, ...inside });
      had.add(kind);
      return true;
    };
    // never the same twice in a row
    const pick = (kinds: DecorKind[]): DecorKind | null => {
      const left = kinds.filter(kind => (repeats || kind !== last) && !(had.has(kind) && ONE_PER_ROOM.includes(kind)));
      return last = left.length > 0 ? this.oneOf(left) : null;
    };
    let last: DecorKind | null = null;
    let ball: number | null = null;
    if (COURTS.includes(theme) && to - from > 5 && height >= CEILING && this.roll() < COURT_CHANCE) {
      const x = this.between(from + 1.5, to - 1.5);
      if (put('hoop', x)) {
        // right under it, if it would fall through the floor anywhere else
        const lies = Math.max(from + 0.6, Math.min(to - 0.6, x + this.oneOf([-1, 1]) * this.between(1, 2.5)));
        ball = spans.some(span => lies > span.from - 0.3 && lies < span.to + 0.3) ? x : lies;
      }
    }
    const chance = !off ? 'on' : this.site ? 'deepOff' : 'off';
    // before the furniture, or there is no wall left for it, except where a whole row has to fit
    const reward = (): void => {
      if (this.roll() < ARMOURED[chance] && isOut('gun', hardness)) {
        const [cabinet, inside] = this.roll() < WITH_GRENADES ? ['grenadeCabinet', { grenades: 1 + Math.floor(this.roll() * GRENADE.most) }] as const : ['gunCabinet', { holds: this.choose(LOCKED_UP, { x: (from + to) / 2, y })! }] as const;
        for (let tries = 0; tries < 20 && !put(cabinet, this.between(from + 0.8, to - 0.8), inside); tries++);
      }
      if (this.roll() < PATCHED_UP[chance]) this.hangKit(from + BY_WALL + 0.2, to - BY_WALL - 0.2, y, taken);
    };
    if (!rows) reward();
    // whatever else there is room for, that is what it is
    for (let tries = 0; repeats && tries < 8 && !put(stands[0]!, this.between(from + 1, to - 1)); tries++);
    for (let x = from + this.between(BY_WALL, 0.8); x < to - 0.5;) {
      const kind = rows && this.roll() < 0.8 ? rows : pick(stands), width = kind ? DECOR[kind].width : 0;
      const stood = kind !== null && put(kind, x + width / 2);
      if (stood && kind === 'sink') put('mirror', x + width / 2);
      if (stood) x += width + (kind === rows ? 0.03 : repeats ? this.between(0.06, 0.4) : this.between(this.ramp(1.6, 0.08), this.ramp(3, 0.5)));
      else x += 0.25;
    }
    if (rows) reward();
    for (let x = from + this.between(0.5, 1.1); x < to - 0.4; x += this.between(this.ramp(2.2, 0.4), this.ramp(3.4, 0.9))) {
      const kind = pick(isOut('extinguisher', hardness) ? hangs : hangs.filter(one => one !== 'extinguisher'));
      if (kind) put(kind, x);
    }
    // last, so that it changes nothing else
    this.apart('medicine', () => {
      if (this.roll() >= (WASHING.includes(theme) ? MEDICATED.washing : MEDICATED[chance])) return;
      const pills = this.roll() < PAINKILLERS.twoChance ? 2 : 1, mirrors = this.stretch.fittings.filter(one => one.kind === 'mirror' && one.y === y && one.x > from && one.x < to);
      // over a sink, where there is one
      if (mirrors.length > 0) Object.assign(this.oneOf(mirrors), { kind: 'medicineCabinet', pills });
      else for (let tries = 0; tries < 40 && !put('medicineCabinet', this.between(from + 0.6, to - 0.6), { pills }); tries++);
    });
    return ball;
  }
}

const spot = (x: number): Span => ({ from: x, to: x });
interface Loft extends Span { up: number; x: number }
const liftSpan = (x: number): Span => ({ from: x - LIFT_ROOM, to: x + LIFT_ROOM });
const stepsDown = (drop: number): number => Math.round(drop / STEP.rise);
// straight down. y and low come once it is laid
const way = (kind: 'ladder' | 'shaft' | 'hole', x: number): Way => {
  const half = { ladder: 0, shaft: SHAFT.half, hole: HOLE.half }[kind];
  return { kind, x, foot: x, y: 0, low: 0, above: { from: x - half, to: x + half }, below: { from: x - half / 2, to: x + half / 2 } };
};
const nearest = (x: number, others: number[]): number => Math.min(...others.map(other => Math.abs(other - x)));
export const blank = (): Stretch => ({ solids: [], walls: [], interiors: [], fittings: [], grounds: [], platforms: [], ledges: [], ladders: [], stairs: [], lifts: [], belts: [], things: [], posts: [] });
