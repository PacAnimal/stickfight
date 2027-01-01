import type { Cart } from './cart.ts';
import { heightOn, type Escalator } from './escalator.ts';
import type { SimEvent } from './events.ts';
import type { Decor } from './scenery.ts';
import { GRENADE, type Grenade } from './grenade.ts';
import type { AttackKind } from './attacks.ts';
import { descentsWith } from './descents.ts';
import type { Ledge } from './climbs.ts';
import { ITEMS, isGun, type Door, type Item, type ItemKind } from './items.ts';
import type { Ladder } from './ladders.ts';
import type { Point } from './ragdoll.ts';
import { ORDINARY, type Temper } from './temper.ts';
import { NO_INPUT, type Input, type Opening, type Stickman } from './stickman.ts';

const NOTICE_DISTANCE = 2.4;
const REACH = 1.1;
// rounds at a time from an automatic one
const BURST = 3;
const DOOR_DISTANCE = 0.8;
// too close to tell which way to turn
export const ON_TOP = 0.2;
// two quick ones, a kick, then the big one
const COMBO: { attack: AttackKind; rest: number }[] = [
  { attack: 'lightPunch', rest: 0.55 }, { attack: 'lightPunch', rest: 0.8 }, { attack: 'lightKick', rest: 1 }, { attack: 'heavyPunch', rest: 0.9 }, { attack: 'heavyKick', rest: 1.8 },
];
// with an arm gone
const KICK_INSTEAD: Record<AttackKind, AttackKind> = { lightPunch: 'lightKick', heavyPunch: 'heavyKick', lightKick: 'lightKick', heavyKick: 'heavyKick' };
const FIRST_REST = 0.5;
// lets him find his feet
const GETS_UP_REST = 0.9;
// with the other blade out of the way
const RIPOSTE_REST = 0.35;
const FLOORED_SECONDS = 0.35;
export const STOMPING_DISTANCE = 0.5;
// what is left of somebody a sword in the chest would kill
const AS_GOOD_AS_DEAD = 50;
const CROUCH_SECONDS = 0.1;
// where they wait for their turn, and where they stop running
const CIRCLING_DISTANCE = 1.9;
// room for each of those in front of him, or they shove one another along
const ELBOW_ROOM = 0.5;
const RUN_UP = 2.6;
// nobody hesitates longer than this, or the fight stops
const MOST_REST = 1.5;
// waiting for his turn he stands still for so long, and then steps back for so long
const PROWLING = { stands: { least: 0.3, most: 1.1 }, steps: { least: 0.2, most: 0.45 }, room: 0.7 };
// with a pistol: how far off he stops, how long he points it before he fires, and how much of that he no longer follows
const SHOOTING_DISTANCE = 4.2;
const AIMING_SECONDS = 0.95;
const COMMITTED_SECONDS = 0.28;
const RELOADED_REST = 1.5;
// Through a scope: from how far off, how much longer he takes over it, and never less than this however hard the game has got. The laser is on all that time, and for the last bit of it he no longer follows
const SCOPED = { distance: 8, takes: 1.9, least: 1.05, holds: 0.45 };

// what stands in his way, and how to get past it
export interface Terrain { ahead(one: Stickman): number; fleeing(figure: Stickman, from: number): -1 | 1 | null; windows: readonly Opening[]; emit(event: SimEvent): void; loot: readonly Item[]; decor: readonly Decor[]; grenades: readonly Grenade[]; doors: readonly Door[]; ledges: readonly Ledge[]; ladders: readonly Ladder[]; carts: readonly Cart[]; escalators: readonly Escalator[]; sees(one: Stickman, other: Stickman): boolean; lookout(one: Stickman, other: Stickman): { x: number; glazed: boolean } | null; open(from: Point, to: Point): boolean; floorAt(x: number, y: number): number }
// how far off he sees an escalator, and how many of them kick a cart at him, from how far away
const ESCALATORS = 24, CARTING = { chance: 0.75, nearest: 1.6, farthest: 8, reach: 0.95 };
// how long he looks at a weapon before he goes for it, and when he gives up on it
const TEMPTED_SECONDS = 0.7;
const FETCHING_SECONDS = 4;
const STOOPING_DISTANCE = 0.5;
// once down he does not get up again for this little
const SWAY = 0.25;
// what each weapon is worth to him with somebody far away, and with him close
const WORTH: Record<'far' | 'near', Record<ItemKind, number>> = { far: { sniper: 5, assault: 4, rifle: 3, gun: 2, shotgun: 1, sword: 0, bat: 0, extinguisher: 0 }, near: { shotgun: 1, bat: 1, sniper: 0, assault: 0, rifle: 0, gun: 0, sword: 0, extinguisher: 0 } };
const FAR = 3.2;
// too near to throw something heavy
const LOBBING = 1.2;
// some hardly ever swap, others nearly always do, and some need longer to make up their minds
const WILLING = { least: 0.25, most: 0.9 };
const DECIDING_SECONDS = { least: 0.15, most: 0.9 };
// lets go of the old one just before he gets to the new one
const SWAPPING_DISTANCE = 1;
const SWAGGERING = { nearest: 3, farthest: 6 };
// somebody this close would hit him while he bends down
const UNSAFE_DISTANCE = 1.3;
// somebody this much higher or lower is on another floor
const OTHER_FLOOR = 0.7;
// how far off the floor at the end of an escalator he still counts as off it
const STEP_OFF = 0.35;
// how far from the top of one he stops
const WAITS_ABOVE = 0.5;
// how far up or down he goes on his way to something, over a crate or a step
const ON_THE_WAY = 1.6;
const LOOKING_ROUND = 9;
const AGAINST_THE_WALL = 0.9;
// walking this long without getting anywhere, something is in the way: over it, or a boot in it
// walking and getting no further than this, metres, for this long
const HELD_UP = { seconds: 0.5, metres: 0.12 };
// how long he gets over failing to get over it
const BALKED_SECONDS = 1.6;
// where he stands to go up or jump down, and how close that has to be
const RUN_UP_TO_WALL = 0.5;
const AT_THE_EDGE = 0.5;
// leaves somebody who is on his way up room to get there
const ROOM_AT_THE_TOP = 1.7;
// how often he does something to him on the way down, and how long before he gets there he starts
const DEATH_FROM_ABOVE = 0.9;
const DIVING_SECONDS = 0.42;
// how far from the edge he has to be to be jumped at, or stepped down on
const HUNTING = { jumps: 4, steps: 1.6 };
// from another floor: how far he shoots, and how many times before he comes himself
const SNIPING_DISTANCE = 8;
// and from a window, where he also sees further
const WATCHING_DISTANCE = 9, WATCHES_FURTHER = 2;
const SNIPED = { least: 1, most: 3.99 };
// from a window he keeps at it longer
const SNIPED_INDOORS = { least: 3, most: 6.99 };
// how long he keeps making for a window he has lost sight through
const MAKING_FOR = 1;
// he has to be this near a window to break it with his gun
const WINDOW_REACH = 0.75;
const AT_SILL = 0.42;
const STEADY = 0.25;
// how many would rather jump out of one than take the ladder, from how far in, and how far away he may be
const JUMPERS = 0.75;
const JUMPING_OUT = { from: 1.3, nearest: 0.6, farthest: 9 };
// how far from a window a ladder may be, how level with it he has to be, and how far across he jumps at one
const JUMPING_IN = { ladder: 1.7, level: 0.45, across: 3 };
// what he needs over an edge to get past it, and to jump off it, metres
const OVER_THE_EDGE = { out: 0.6, standing: 1.65, jumping: 2.6 };
const HIGHEST_SILL = 1.3;
// no wall higher than this can be jumped at
const HIGHEST_JUMP = 3.1;
const AT_LADDER = 0.18, UNDER_LADDER = 0.7;
const ON_THE_BRINK = 1.5;
// a hole in the floor that he can get across
const HOLE_ACROSS = 1.8;
// how far back he goes to get up speed for it, how fast that has to be, and the most steps he spends on it
const TAKE_OFF = { from: 1.5, speed: 1.9, steps: 240 };
// steps low enough to walk up, and how closely he looks
const WALKABLE = { step: 0.5, every: 0.28, farthest: 9 };
// how many put a boot in a door that is not the last one between them
const DOOR_KICKERS = 0.12;
const DIVING_DISTANCE = 2.8;
// breaking into a cabinet: how far off, how much nearer to it than the other one he has to be, how near makes him fight instead, and how long he keeps at it
// how many of them take a fire extinguisher off the wall when they have nothing else
const GRABBING = 0.6;
const RAIDING = { within: 8, lead: 2.5, fights: 1.8, reach: 0.5, gives: 9 };
const BOMBING = { nearest: 3.2, cooks: { least: 0.5, most: 1.5 }, rests: 2.5 };
// up a ladder before he goes there himself: how many do, how near the top of it the other one has to be, and when it is safe up there
const CLEARING = { chance: 0.85, within: 6, cooks: { least: 0.7, most: 1.3 }, settles: 0.4 };
// noticing a grenade on the floor: how many run, and how many throw themselves down when so much is left of the fuse
const SCARED = { within: 3.6, after: 0.35, runs: 0.6, dives: 0.6, left: { least: 0.45, most: 0.8 } };

// Plays an enemy by pressing the same keys a person has.
export class Fighter {
  // the first one waits to be found, later ones come looking
  alert: boolean;
  private rest: number;
  private blows = 0;
  // seconds until he moves again, and below zero he is on his way
  private prowl = { stands: 0, steps: 0 };
  private falls = 0;
  private floored = 0;
  // once every time he is down
  private stomped = false;
  // has had him in plain view
  private met = false;
  private swaggered = false;
  private readonly minds = new WeakMap<Cart, boolean>();
  // seconds he has pointed his pistol at him, and where to
  private aimed = 0;
  private sights: Point | null = null;
  // up was held a step ago, and only a new press is a jump
  private jumped = false;
  private backing = 0;
  private pressed = false;
  // the key for what he does on this way down, if anything
  private descent: AttackKind | null | undefined;
  private sniped = 0;
  private patience = 0;
  private posted = false;
  private making: { x: number; glazed: boolean; time: number } | null = null;
  private readonly turnedFrom = new WeakSet<Item>();
  // whether he is one of them, once it comes up
  private jumper: boolean | null = null;
  // on his way in through a window
  private enters = false;
  private heldUp = { x: 0, seconds: 0 };
  private shoves = 0;
  // seconds before he has another go at whatever he failed to get over, on purpose
  private balked = 0;
  private fetching: { item: Item; time: number; tempted: number } | null = null;
  private dice: number;
  private readonly willing: number;
  // once he has made up his mind about a weapon it stays that way
  private readonly opinions = { far: new WeakMap<Item, boolean>(), near: new WeakMap<Item, boolean>() };
  // could not get to these, or did not want them any more
  private readonly beyond = new WeakSet<Item>();

  // whether he is the kind who breaks into a cabinet, once it comes up
  private raider: boolean | null = null;
  private nervous = false;
  private ducks = 0;
  private raiding = 0;
  // what he set out for, which he sees through once he has
  private raidingFor: Decor | null = null;
  private scared = 0;
  private cooks = 0;

  // the lower, the likelier he is to kick doors in
  private readonly manners: number;
  private readonly grabs: boolean;
  // the ladder he is on his way up: whether he clears the way first, and how long until that has gone off
  private clearing: { ladder: Ladder; throws: boolean; wait: number } | null = null;
  // for the ladder he is on
  private slides: boolean | null = null;
  private readonly runs: boolean;
  private readonly temper: Temper;

  // luck is from 0 to 1, and makes him somebody of his own
  constructor(alert: boolean, runs = false, temper = ORDINARY, luck = 0.5) {
    this.dice = 1 + Math.floor(luck * 2147483645);
    this.willing = this.between(WILLING);
    this.alert = alert;
    this.runs = runs;
    this.manners = this.roll();
    this.grabs = luck * 7 % 1 < GRABBING;
    this.temper = temper;
    this.rest = FIRST_REST * temper.caution;
  }

  // heard something
  startle(): void {
    this.alert = true;
  }

  private roll(): number {
    this.dice = this.dice * 16807 % 2147483647;
    return this.dice / 2147483647;
  }

  private between({ least, most }: { least: number; most: number }): number {
    return least + this.roll() * (most - least);
  }

  // would rather have that one than the one in his hand
  private prefers(item: Item, held: Item, distance: number): boolean {
    const range = distance > FAR ? 'far' : 'near', opinions = this.opinions[range];
    if (WORTH[range][item.kind] <= WORTH[range][held.kind]) return false;
    if (!opinions.has(item)) opinions.set(item, this.roll() < this.willing);
    return opinions.get(item)!;
  }

  think(self: Stickman, foe: Stickman, terrain: Terrain, dt: number, turn = true): Input {
    const input = this.unblock(self, foe, this.through(self, foe, this.decide(self, foe, terrain, dt, turn), terrain), terrain, dt);
    // so soon after picking something up it would only make him drop it again
    if (input.interact && !input.down && !self.rung && self.handles) input.interact = false;
    this.jumped = input.up;
    this.pressed = input.interact;
    self.hunting = Boolean(this.descent) || this.enters;
    if (self.sights !== this.sights) self.aim(this.sights);
    return input;
  }

  private unblock(self: Stickman, foe: Stickman, input: Input, terrain: Terrain, dt: number): Input {
    const walks = terrain.ledges.length > 0 && self.action === 'walk' && input.left !== input.right && !input.up, { x } = self.ragdoll.centre(), way = input.right ? 1 : -1;
    if (this.balked > 0) return (this.balked -= dt) > 0 && walks ? { ...input, left: false, right: false } : input;
    // after him across the floor and into something too high to jump, so he waits for him to come round
    const after = Math.abs(self.feet().y - foe.feet().y) < OTHER_FLOOR && (foe.ragdoll.centre().x - x) * way > 0;
    if (walks && after && this.stuck(self, way, terrain)) return { ...input, left: false, right: false };
    // only getting further on counts, however he sways back and forth against a wall. somebody in front is no wall
    const { height } = self.ragdoll.floor(), walled = !terrain.open({ x, y: height + 0.4 }, { x: x + way * AGAINST_THE_WALL, y: height + 0.4 });
    if (!walks || (walled ? (x - this.heldUp.x) * way : Math.abs(x - this.heldUp.x)) > HELD_UP.metres) this.heldUp = { x, seconds: 0 };
    else this.heldUp = { x: walled ? (way > 0 ? Math.max(x, this.heldUp.x) : Math.min(x, this.heldUp.x)) : this.heldUp.x, seconds: this.heldUp.seconds + dt };
    if (this.heldUp.seconds < HELD_UP.seconds) return input;
    this.heldUp = { x, seconds: 0 };
    // some jump at it from too close, fall back and need a moment
    if (this.roll() < this.temper.balks) {
      this.balked = BALKED_SECONDS;
      return { ...input, left: false, right: false, up: true };
    }
    return this.shoves++ % 2 === 0 ? { ...input, heavyKick: true } : { ...input, up: true };
  }

  // the shut doors between them, nearest first
  private shutDoors(self: Stickman, foe: Stickman, { doors }: Terrain): Door[] {
    const { x } = self.ragdoll.centre(), height = self.ragdoll.stands(), gap = foe.ragdoll.centre().x - x, side = Math.sign(gap);
    return doors.filter(d => !d.open && Math.abs(d.y - height) < 1 && (d.x - x) * side > 0 && Math.abs(d.x - x) < Math.abs(gap)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
  }

  // whatever he is after, he opens the doors on his way there. the last one gets a boot
  private through(self: Stickman, foe: Stickman, input: Input, terrain: Terrain): Input {
    const way = Number(input.right) - Number(input.left);
    if (way === 0 || input.up || self.ragdoll.facing !== way || self.clinging || self.action === 'air') return input;
    const { x } = self.ragdoll.centre(), { height } = self.ragdoll.floor(), door = terrain.doors.find(d => !d.open && !d.barred && Math.abs(d.y - height) < 1 && (d.x - x) * way > 0 && Math.abs(d.x - x) < DOOR_DISTANCE);
    if (!door) return input;
    const [first, next] = this.shutDoors(self, foe, terrain);
    return terrain.ledges.length > 0 && this.manners < (first === door && !next ? this.temper.kicksIn : DOOR_KICKERS) ? { ...NO_INPUT, heavyKick: !self.attack } : { ...NO_INPUT, interact: !this.pressed };
  }

  private decide(self: Stickman, foe: Stickman, terrain: Terrain, dt: number, turn: boolean): Input {
    const aimed = this.aimed;
    this.aimed = 0;
    if (!self.attack) this.sights = null;
    const { x } = self.ragdoll.centre(), gap = foe.ragdoll.centre().x - x, side = Math.sign(gap);
    const { caution, notices } = this.temper, indoors = terrain.ledges.length > 0, [shut] = this.shutDoors(self, foe, terrain), elsewhere = Math.abs(self.ragdoll.stands() - foe.feet().y) > OTHER_FLOOR;
    const scoped = self.holding?.kind === 'sniper' && !self.holding.spent;
    if (!self.rung) this.slides = null;
    if (this.clearing) this.clearing.wait -= dt;
    // a window he has made for stays his for a moment, however he and the man outside bob about
    // only one he could fire from, or he walks back and forth between it and the way down
    const seen = elsewhere && isGun(self.holding?.kind) && !self.holding!.spent && Math.abs(gap) < WATCHING_DISTANCE ? terrain.lookout(self, foe) : null;
    if (seen) this.making = { ...seen, time: 0 };
    else if (!elsewhere || !isGun(self.holding?.kind) || self.holding!.spent || terrain.sees(self, foe) || (this.making && (this.making.time += dt) > MAKING_FOR)) this.making = null;
    const window = seen ?? this.making;
    this.alert ||= self.health < self.fullHealth || (!shut && Math.abs(gap) < (window ? notices + WATCHES_FURTHER : scoped ? Math.max(notices, SCOPED.distance) : indoors ? notices : NOTICE_DISTANCE) && (!indoors || window !== null || terrain.sees(self, foe)));
    if (this.alert && !this.met && !shut && terrain.sees(self, foe)) {
      this.met = true;
      this.rest = Math.max(this.rest, this.temper.stares);
    }
    if (self.action === 'down') return this.getUp(self, dt);
    if (foe.action !== 'down') this.stomped = false;
    if (this.alert && turn && !shut && !self.helpless && self.above(foe) && !foe.dead && !this.stomped) return this.stomp(self, foe, gap);
    // nobody hits a man who is down, but they close in, and are ready when he gets up
    const spared = foe.helpless;
    if (!this.alert || self.helpless || spared) this.rest = Math.max(this.rest, (spared ? GETS_UP_REST : FIRST_REST) * caution);
    if (!this.alert || self.helpless || foe.dead || self.attack?.duel) return NO_INPUT;
    turn &&= !spared;
    this.rest -= dt;
    if (self.parried) this.rest = Math.min(this.rest, RIPOSTE_REST * caution);
    self.parried = false;
    const scare = this.scatter(self, terrain, dt);
    if (scare) return scare;
    const bomb = spared && !self.lobs ? null : this.bomb(self, foe, terrain, gap, shut !== undefined);
    if (bomb) return bomb;
    const raid = this.raid(self, foe, terrain, dt);
    if (raid) return raid;
    const errand = this.fetch(self, foe, terrain, dt);
    if (errand) return errand;
    const swagger = this.swagger(self, foe, Math.abs(gap));
    if (swagger) return swagger;
    const leans = window && !shut ? this.breakOut(self, window.x - x, window.glazed) : null;
    if (leans) return leans;
    const snipes = shut ? null : this.snipe(self, foe, terrain, gap, aimed, dt, turn);
    if (snipes) return snipes;
    const out = shut ? null : this.jumpOut(self, foe, terrain, gap);
    if (out) return out;
    const hangs = this.fromLadder(self, foe, terrain, gap, aimed, dt, turn);
    if (hangs) return hangs;
    const way = indoors && (!shut || shut.barred || elsewhere) ? this.travel(self, foe, terrain) : null;
    if (way) return way;
    const input = { ...NO_INPUT };
    // with no way to him from here he waits where he is, rather than walk into the wall
    if (indoors && elsewhere && !self.clinging && this.stuck(self, side, terrain)) return input;
    // over a barricade, through where the glass was
    const clear = !shut || (shut.barred && terrain.sees(self, foe));
    if (shut?.barred && !clear) return input;
    if (isGun(self.holding?.kind) && !self.holding!.spent && clear && self.ragdoll.facing === side && Math.abs(gap) < (scoped ? SCOPED.distance : SHOOTING_DISTANCE)) return this.gunplay(self, foe, terrain, Math.abs(gap), aimed, dt, turn);
    if (shut?.barred) return input;
    if (self.holding?.kind === 'extinguisher' && turn && !shut && this.rest <= 0 && self.ragdoll.facing === side && !self.attack && Math.abs(gap) > LOBBING && Math.abs(gap) < this.temper.throws.heavy) return { ...input, heavyPunch: true };
    if (!shut && !self.attack && this.cart(self, x, gap, side, terrain)) return { ...input, heavyKick: true };
    if (self.running !== (this.runs && Math.abs(gap) > RUN_UP)) input.run = true;
    if (shut || Math.abs(gap) > (turn ? REACH : CIRCLING_DISTANCE + ELBOW_ROOM * Math.max(0, terrain.ahead(self) - 1)) || (self.ragdoll.facing !== side && Math.abs(gap) > ON_TOP)) input[side > 0 ? 'right' : 'left'] = !(indoors && this.upstream(self, foe, terrain));
    else if (turn && this.rest <= 0) {
      const { attack, rest } = COMBO[this.blows++ % COMBO.length]!;
      input[self.armless ? KICK_INSTEAD[attack] : attack] = true;
      this.rest = Math.min(MOST_REST, rest * caution);
    }
    // not on moving stairs, where a step back against them gets him nowhere, nor over or under him, where it only turns him round and round
    else if (!turn && !elsewhere && !self.attack && this.prowls(dt) && !terrain.escalators.some(({ belt }) => heightOn(belt, x) !== null) && Math.abs(terrain.floorAt(x - side * PROWLING.room, self.ragdoll.centre().y) - self.ragdoll.floor().height) < WALKABLE.step) input[side > 0 ? 'left' : 'right'] = true;
    return input;
  }

  // a wall right ahead that nobody could climb, which a door he can open is not
  private stuck(self: Stickman, side: number, terrain: Terrain): boolean {
    const { x } = self.ragdoll.centre(), { height } = self.ragdoll.floor(), ahead = x + side * AGAINST_THE_WALL;
    if (terrain.doors.some(door => !door.open && !door.barred && Math.abs(door.y - height) < 1 && (door.x - x) * side > 0 && (door.x - x) * side < AGAINST_THE_WALL)) return false;
    return [0.4, HIGHEST_JUMP - 0.3].every(up => !terrain.open({ x, y: height + up }, { x: ahead, y: height + up }));
  }


  // back and forth, just out of reach
  private prowls(dt: number): boolean {
    const { prowl } = this;
    if (prowl.stands <= 0 && prowl.steps <= 0) this.prowl = { stands: this.between(PROWLING.stands), steps: this.between(PROWLING.steps) };
    else if (prowl.stands > 0) prowl.stands -= dt;
    else prowl.steps -= dt;
    return this.prowl.stands <= 0 && this.prowl.steps > 0;
  }

  // away from one that is about to go off, once he has seen it, and down on the floor before it does. some never do
  private scatter(self: Stickman, terrain: Terrain, dt: number): Input | null {
    const { grenades } = terrain;
    const { x, y } = self.ragdoll.centre(), danger = self.lobs || self.clinging ? undefined : grenades.map(({ live, by, body, left }) => ({ live, by, left, at: body.getPosition() })).find(({ live, by, at }) => live && !by && Math.abs(at.x - x) < SCARED.within && Math.abs(at.y - y) < 1.5);
    this.scared = danger ? this.scared + dt : 0;
    if (!danger || this.scared < SCARED.after) return null;
    if (this.scared - dt < SCARED.after) {
      this.nervous = this.roll() < SCARED.runs;
      this.ducks = this.roll() < SCARED.dives ? this.between(SCARED.left) : 0;
    }
    if (danger.left < this.ducks) {
      this.ducks = 0;
      self.hitTheDeck(danger.at.x > x ? -1 : 1, terrain);
      return NO_INPUT;
    }
    const way = this.nervous ? terrain.fleeing(self, danger.at.x) : null;
    return way ? { ...NO_INPUT, [way > 0 ? 'right' : 'left']: true, run: !self.running } : null;
  }

  // holds on to it for a while before he throws it
  private bomb(self: Stickman, foe: Stickman, terrain: Terrain, gap: number, shut: boolean): Input | null {
    if (self.lobs) return { ...NO_INPUT, grenade: (self.cooking ?? Infinity) < this.cooks, up: this.clearing !== null && this.clearing.wait > 0 };
    if (self.grenades === 0 || self.clinging || shut || this.rest > 0 || self.attack || foe.dead || self.ragdoll.facing !== Math.sign(gap) || Math.abs(gap) < BOMBING.nearest || Math.abs(gap) > this.temper.throws.grenade || !terrain.sees(self, foe)) return null;
    this.cooks = this.between(BOMBING.cooks);
    this.rest = this.cooks + BOMBING.rests * this.temper.caution;
    return { ...NO_INPUT, grenade: true };
  }

  // with empty hands and time for it, through the glass of a cabinet. a gun falls out and he picks it up like any other
  private raid(self: Stickman, foe: Stickman, terrain: Terrain, dt: number): Input | null {
    const { x, y } = self.ragdoll.end('torso', 'end'), theirs = foe.ragdoll.centre().x, floor = self.ragdoll.stands();
    if (self.holding || self.armless || self.grenades > 0 || this.raiding > RAIDING.gives || self.action === 'air' || Math.abs(theirs - x) < RAIDING.fights) return null;
    const cabinet = terrain.decor.filter(one => (((one.holds?.shelved || one.grenades > 0) && this.raider !== false) || (one.kind === 'extinguisher' && !one.broken && this.grabs)) && Math.abs(one.floor - floor) < (this.raidingFor === one ? ON_THE_WAY : OTHER_FLOOR) && Math.abs(one.x - x) < RAIDING.within && (this.raidingFor === one || (Math.abs(theirs - one.x) - Math.abs(one.x - x) > RAIDING.lead || (this.raiding > 0 && !this.raidingFor)) && terrain.open({ x, y }, one.middle))).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (cabinet) this.raidingFor = cabinet;
    if (cabinet?.kind === 'extinguisher') {
      this.raiding += dt;
      return Math.abs(cabinet.x - x) > RAIDING.reach ? { ...NO_INPUT, [cabinet.x > x ? 'right' : 'left']: true } : { ...NO_INPUT, interact: !this.pressed };
    }
    if (!cabinet) return null;
    this.raider ??= this.roll() < this.temper.raids;
    if (!this.raider) return null;
    this.raiding += dt;
    const off = cabinet.x - x, side = Math.sign(off) || 1, towards = { ...NO_INPUT, [side > 0 ? 'right' : 'left']: true };
    if (self.attack) return NO_INPUT;
    if (cabinet.broken) return Math.abs(off) > RAIDING.reach ? towards : { ...NO_INPUT, interact: !this.pressed };
    // room for his arm
    if (Math.abs(off) < RAIDING.reach / 2) return { ...NO_INPUT, [side > 0 ? 'left' : 'right']: true };
    return Math.abs(off) > RAIDING.reach || self.ragdoll.facing !== side ? towards : { ...NO_INPUT, lightPunch: true };
  }

  // all that fancy swordplay, once, in front of somebody with a gun
  private swagger(self: Stickman, { holding }: Stickman, distance: number): Input | null {
    if (self.holding?.kind !== 'sword' || !isGun(holding?.kind) || holding!.spent) return null;
    if (self.taunting) return NO_INPUT;
    if (this.swaggered || distance < SWAGGERING.nearest || distance > SWAGGERING.farthest) return null;
    this.swaggered = self.action === 'idle';
    return { ...NO_INPUT, taunt: this.swaggered };
  }

  // goes for a weapon nearby, if he has none or likes it better, unless somebody is in the way or about to hit him
  private fetch(self: Stickman, foe: Stickman, { loot }: Terrain, dt: number): Input | null {
    const { x, y } = self.ragdoll.end('torso', 'end'), gap = foe.ragdoll.centre().x - x, floor = self.ragdoll.stands();
    const off = (item: Item): number => item.position().x - x;
    const { holding } = self, wanted = (item: Item): boolean => (!holding || this.prefers(item, holding, Math.abs(gap))) && !item.held && !item.shelved && !item.thrower && !item.spent && !this.beyond.has(item) && Math.abs(off(item)) < this.temper.fetches && item.position().y < y && item.position().y > floor - WALKABLE.step && !(off(item) * gap > 0 && Math.abs(off(item)) > Math.abs(gap) - UNSAFE_DISTANCE / 2);
    const free = !(holding && self.attack) && !self.armless && !self.clinging && self.action !== 'air' && (self.stooping || Math.abs(gap) > UNSAFE_DISTANCE);
    const item = !free ? undefined : this.fetching && wanted(this.fetching.item) ? this.fetching.item : loot.filter(wanted).sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0];
    if (!item) {
      // the second time he turns back from it he gives it up, rather than keep going back and forth
      const left = this.fetching && this.fetching.time > this.fetching.tempted ? this.fetching.item : null;
      if (left) (this.turnedFrom.has(left) ? this.beyond : this.turnedFrom).add(left);
      this.fetching = null;
      return null;
    }
    if (this.fetching?.item !== item) this.fetching = { item, time: 0, tempted: holding ? this.between(DECIDING_SECONDS) : this.raider ? 0 : TEMPTED_SECONDS };
    this.fetching.time += dt;
    if (this.fetching.time < this.fetching.tempted) return null;
    if (this.fetching.time > FETCHING_SECONDS) this.beyond.add(item);
    if (self.stooping) return { ...NO_INPUT, down: true };
    if (holding && Math.abs(off(item)) < SWAPPING_DISTANCE) {
      this.beyond.add(holding);
      return { ...NO_INPUT, down: true, interact: true };
    }
    if (Math.abs(off(item)) > STOOPING_DISTANCE + (self.action === 'duck' ? SWAY : 0)) return { ...NO_INPUT, [off(item) > 0 ? 'right' : 'left']: true };
    return { ...NO_INPUT, down: true, interact: self.action === 'duck' && self.crouchedFor > CROUCH_SECONDS };
  }

  // up and down to whatever floor he is on. null once they are on the same one
  // the far end of one that goes to his floor, or some of the way there, from this one or from the middle of it
  private escalator(x: number, mine: number, his: number, above: boolean, { escalators }: Terrain): number | null {
    const from = above ? 'low' : 'high', ends = above ? 'high' : 'low';
    const [nearest] = escalators.map(({ belt }) => belt).filter(belt => {
      const height = heightOn(belt, x), off = x < belt.from ? belt.from - x : x - belt.to;
      if (Math.abs(belt[ends] - his) > Math.abs(belt[from] - his)) return false;
      return height !== null && Math.abs(height - mine) < OTHER_FLOOR || off > 0 && off < ESCALATORS && Math.abs(belt[from] - mine) < 0.2 && (belt.up > 0) === (above === x < belt.from);
    }).sort((a, b) => Math.abs((a.from + a.to) / 2 - x) - Math.abs((b.from + b.to) / 2 - x));
    return nearest ? ((nearest.up > 0) === above ? nearest.to + 0.4 : nearest.from - 0.4) : null;
  }

  // at the top of an escalator that runs up, which is the only way on from there and takes him back as fast as he walks
  private upstream(self: Stickman, foe: Stickman, terrain: Terrain): boolean {
    const { x, y } = self.ragdoll.end('torso', 'end'), at = foe.ragdoll.end('torso', 'end'), mine = terrain.floorAt(x, y), his = terrain.floorAt(at.x, at.y);
    return terrain.escalators.some(({ belt }) => {
      const [upper, lower] = belt.up > 0 ? [belt.to, belt.from] : [belt.from, belt.to], level = (height: number): boolean => Math.abs(height - belt.high) < STEP_OFF;
      const near = belt.up * (x - lower) > 0 && belt.up * (x - upper) < WAITS_ABOVE;
      return belt.climbs && near && level(mine) && level(his) && belt.up * (at.x - upper) < 0 && !walks(upper + belt.up * 0.4, at.x, y, his, terrain);
    });
  }

  // the end of the escalator he stands on, if that is where he is
  private ridingOn(x: number, mine: number, his: number, at: number, y: number, terrain: Terrain): number | null {
    const belt = terrain.escalators.map(({ belt }) => belt).find(one => x > one.from && x < one.to && heightOn(one, x) !== null && Math.abs(heightOn(one, x)! - mine) < 0.3);
    if (!belt) return null;
    const upper = belt.up > 0 ? belt.to : belt.from, lower = belt.up > 0 ? belt.from : belt.to, past = (end: number): number => end + Math.sign(end - (belt.from + belt.to) / 2) * 0.4;
    // as good as level with him already he steps off at the top, unless there is no way to him from there and it goes back down
    if (Math.abs(his - mine) < STEP_OFF) return walks(past(upper), at, y, his, terrain) || belt.climbs ? null : past(lower);
    return past(his > mine ? upper : lower);
  }

  // one that stands between them. each of them makes up his mind once about every cart
  private cart(self: Stickman, x: number, gap: number, side: number, terrain: Terrain): boolean {
    if (Math.abs(gap) < CARTING.nearest || Math.abs(gap) > CARTING.farthest || self.ragdoll.facing !== side || self.legless) return false;
    const { y } = self.ragdoll.centre(), cart = terrain.carts.find(({ body }) => { const at = body.getPosition(); return (at.x - x) * side > 0.2 && (at.x - x) * side < CARTING.reach && Math.abs(at.y - y) < 0.8; });
    if (!cart) return false;
    if (!this.minds.has(cart)) this.minds.set(cart, this.roll() < CARTING.chance);
    return this.minds.get(cart)!;
  }

  private travel(self: Stickman, foe: Stickman, terrain: Terrain): Input | null {
    const { x, y } = self.ragdoll.end('torso', 'end'), at = foe.ragdoll.end('torso', 'end'), mine = terrain.floorAt(x, y), his = terrain.floorAt(at.x, at.y), side = at.x > x ? 1 : -1;
    // over a wall between them, however low he is on the other side of it
    const between = self.edge?.wall && self.edge.side === side && side * (at.x - self.edge.x) > 0;
    if (self.clinging && !self.rung) return his < y - OTHER_FLOOR && !between ? { ...NO_INPUT, down: true } : { ...NO_INPUT, up: true };
    const towards = (goal: number): Input => ({ ...NO_INPUT, [goal > x ? 'right' : 'left']: true });
    // measured from the edge he jumps off, or he loses sight of it as he backs up for a run
    const brink = terrain.ledges.filter(ledge => side * (ledge.x - x) > -0.1 && side * (at.x - ledge.x) > 0 && Math.abs(ledge.x - x) < LOOKING_ROUND && Math.abs(ledge.y - mine) < 0.2).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    const entry = self.rung ? this.wayIn(self.rung.ladder.x, at.x, his, JUMPING_IN.ladder, terrain) : this.wayIn(brink?.x ?? x, at.x, his, JUMPING_IN.across, terrain);
    if (self.rung) {
      const middle = entry && (entry.low + entry.high) / 2;
      if (middle !== null) return Math.abs(middle - self.ragdoll.centre().y) < JUMPING_IN.level ? towards(entry!.x) : { ...NO_INPUT, [middle > self.ragdoll.centre().y ? 'up' : 'down']: true };
      if (Math.abs(self.rung.ladder.to - his) < Math.abs(self.rung.ladder.from - his)) return { ...NO_INPUT, up: true };
      this.slides ??= this.roll() < this.temper.slides;
      return { ...NO_INPUT, down: true, interact: this.slides && self.rung.sliding === 0 && !this.pressed };
    }
    if (self.action !== 'air') this.enters = false;
    const across = brink !== undefined && entry !== null && side * (entry.x - brink.x) > 0;
    if (entry && (across || !entry.whole) && Math.abs(mine - his) < OTHER_FLOOR + 0.3 && (this.jumper ??= this.roll() < JUMPERS)) {
      const off = Math.abs(entry.x - x);
      this.enters = true;
      if (off < JUMPING_OUT.from) return { ...towards(entry.x), up: self.ragdoll.facing === side && !this.jumped };
      if (across) return this.leap(self, side, side * (brink.x - x));
      return towards(entry.x);
    }
    if (self.action === 'air') return entry && self.ragdoll.facing === side ? towards(entry.x) : this.dive(self, foe);
    // with his toes over the edge
    if (y - mine > ON_THE_BRINK && (self.action === 'idle' || self.action === 'walk')) return towards(x + self.ragdoll.facing);
    const near = terrain.ledges.filter(ledge => Math.abs(ledge.x - x) < LOOKING_ROUND), top = near.find(ledge => Math.abs(ledge.x - at.x) < 0.8 && Math.abs(ledge.y - mine) < 0.2);
    if (foe.clinging && top) return Math.abs(at.x - x) < ROOM_AT_THE_TOP ? { ...NO_INPUT, [side > 0 ? 'left' : 'right']: true } : NO_INPUT;
    // straight into a wall
    const wall = near.find(({ x: edge, y: height, side: faces, wall: solid }) => solid && faces === side && side * (edge - x) > 0 && side * (at.x - edge) > 0 && height - mine > OTHER_FLOOR && height - mine < HIGHEST_JUMP);
    const above = his - mine > OTHER_FLOOR, below = mine - his > OTHER_FLOOR;
    // up there he can walk to a way further up, wherever he is now, or he would only come down again
    const leadsOn = ({ x: edge, y: height, side: faces }: Ledge): boolean => {
      const gets = (to: number): boolean => walks(edge + faces * 0.1, to, height + 1, height, terrain);
      return his - height < OTHER_FLOOR || terrain.ledges.some(next => next.y - height > OTHER_FLOOR && next.y - height < HIGHEST_JUMP && gets(next.x - next.side * RUN_UP_TO_WALL))
        || terrain.ladders.some(({ x: stands, from, to }) => Math.abs(from - height) < 0.2 && to > height && gets(stands));
    };
    // on one already, the rest of the way, or near the top he turns back down it
    const riding = !above && !below ? this.ridingOn(x, mine, his, at.x, y, terrain) : null;
    if (riding !== null) return towards(riding);
    const hole = (ledge: Ledge): boolean => Math.abs(ledge.y - mine) < 0.2 && Math.abs(terrain.floorAt(ledge.x - ledge.side * HOLE_ACROSS, y) - ledge.y) < 0.2;
    if ((above || below) && !walks(x, at.x, y, his, terrain)) {
      const ladder = terrain.ladders.filter(({ x: stands, from, to }) => Math.abs(stands - x) < LOOKING_ROUND && Math.abs((above ? from : to) - mine) < 0.2 && (above ? to - his < OTHER_FLOOR || this.wayIn(stands, at.x, his, JUMPING_IN.ladder, terrain) !== null : his - from < OTHER_FLOOR)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      const moving = this.escalator(x, mine, his, above, terrain);
      if (moving !== null && Math.abs(moving - x) < Math.abs((ladder?.x ?? Infinity) - x) + 4) return towards(moving);
      // waits for him at the end of it
      if (ladder && foe.rung?.ladder === ladder) return null;
      const jump = near.some(ledge => Math.abs(ledge.x - x) < Math.abs((ladder?.x ?? Infinity) - x) && (above ? ledge.y - his < OTHER_FLOOR && ledge.y - mine > OTHER_FLOOR && ledge.y - mine < HIGHEST_JUMP && leadsOn(ledge) : Math.abs(ledge.y - mine) < 0.2));
      if (ladder && !jump) return (above && Math.abs(ladder.x - at.x) < CLEARING.within ? this.clearTheWay(self, ladder, x) : null) ?? (Math.abs(ladder.x - x) > AT_LADDER ? towards(ladder.x) : { ...NO_INPUT, interact: !this.pressed });
    }
    const up = wall ?? (above ? near.filter(ledge => ledge.y - mine < HIGHEST_JUMP && (Math.abs(ledge.y - his) < 0.2 || (ledge.y < his && ledge.y - mine > OTHER_FLOOR && !ledge.wall && leadsOn(ledge)))).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] : undefined);
    if (up) {
      const start = up.x - up.side * RUN_UP_TO_WALL, off = up.side * (up.x - x);
      if (off < 0.1 || off > RUN_UP_TO_WALL + 0.15) return towards(start);
      if (self.ragdoll.facing !== up.side) return towards(up.x);
      return { ...NO_INPUT, up: !this.jumped };
    }
    if (!below) {
      const gap = near.find(ledge => ledge.side === -side && side * (ledge.x - x) > -0.1 && side * (ledge.x - x) < TAKE_OFF.from && side * (at.x - ledge.x) > 0 && hole(ledge));
      return gap ? this.leap(self, side, side * (gap.x - x)) : null;
    }
    const clear = (ledge: Ledge, high: number): boolean => terrain.open({ x: ledge.x + ledge.side * 0.1, y: mine + 0.9 }, { x: ledge.x - ledge.side * OVER_THE_EDGE.out, y: mine + high });
    const edge = near.filter(ledge => Math.abs(ledge.y - mine) < 0.2 && ledge.side * (x - ledge.x) > -0.1).sort((a, b) => Number(clear(b, OVER_THE_EDGE.standing)) - Number(clear(a, OVER_THE_EDGE.standing)) || Math.abs(a.x - x) + Math.abs(a.x - at.x) - Math.abs(b.x - x) - Math.abs(b.x - at.x))[0];
    if (!edge) return null;
    const out = -edge.side, beyond = out * (at.x - edge.x), jumps = !(beyond > -0.2 && beyond < HUNTING.steps);
    if (out * (edge.x - x) > AT_THE_EDGE) this.descent = undefined;
    else if (this.descent === undefined) this.descent = beyond > -0.2 && beyond < (isGun(self.holding?.kind) && !self.holding!.spent ? SNIPING_DISTANCE : HUNTING.jumps) ? this.plans(self) : null;
    return { ...towards(edge.x + out), up: jumps && !hole(edge) && clear(edge, OVER_THE_EDGE.jumping) && out * (edge.x - x) < AT_THE_EDGE && self.ragdoll.facing === out && !this.jumped };
  }

  // a grenade up through the hole first, for whoever stands up there, and out from under it until it has gone off
  private clearTheWay(self: Stickman, ladder: Ladder, x: number): Input | null {
    if (this.clearing?.ladder !== ladder) this.clearing = { ladder, throws: self.grenades > 0 && this.roll() < CLEARING.chance, wait: 0 };
    const { clearing } = this;
    if (clearing.wait > 0) return NO_INPUT;
    if (!clearing.throws || Math.abs(ladder.x - x) > UNDER_LADDER) return null;
    if (self.attack || self.action === 'air') return NO_INPUT;
    clearing.throws = false;
    clearing.wait = GRENADE.fuse + CLEARING.settles;
    this.cooks = this.between(CLEARING.cooks);
    return { ...NO_INPUT, up: true, grenade: true };
  }

  // with one hand free he stops on the way and fires from there
  private fromLadder(self: Stickman, foe: Stickman, terrain: Terrain, gap: number, aimed: number, dt: number, turn: boolean): Input | null {
    if (!self.rung || !self.oneHander || self.rung.sliding > 0 || !turn || this.rest > 0 || Math.abs(gap) > SNIPING_DISTANCE || !terrain.sees(self, foe)) return null;
    return this.gunplay(self, foe, terrain, Math.max(REACH, Math.abs(gap)), aimed, dt, turn);
  }

  // across a hole that far ahead, at a run. from standing he would only drop into it
  private leap(self: Stickman, side: number, off: number): Input {
    const ahead = { ...NO_INPUT, [side > 0 ? 'right' : 'left']: true, run: !self.running };
    if (this.backing > 0 && off < TAKE_OFF.from - 0.1) {
      this.backing--;
      return { ...NO_INPUT, [side > 0 ? 'left' : 'right']: true };
    }
    this.backing = 0;
    if (off > AT_THE_EDGE || self.ragdoll.facing !== side) return ahead;
    if (side * self.ragdoll.velocity().x > TAKE_OFF.speed) return { ...ahead, up: !this.jumped };
    this.backing = TAKE_OFF.steps;
    return NO_INPUT;
  }

  // with a gun and a clear view he has a few goes from up there first
  private snipe(self: Stickman, foe: Stickman, terrain: Terrain, gap: number, aimed: number, dt: number, turn: boolean): Input | null {
    const high = Math.abs(self.feet().y - foe.feet().y) > OTHER_FLOOR;
    if (!high && self.action !== 'air') {
      this.sniped = 0;
      this.posted = false;
    }
    if (!high || !isGun(self.holding?.kind) || self.holding!.spent || self.clinging || self.action === 'air' || Math.abs(gap) > (this.posted ? WATCHING_DISTANCE : SNIPING_DISTANCE) || !terrain.sees(self, foe)) return null;
    if (this.sniped === 0) this.patience = Math.floor(this.between(this.posted ? SNIPED_INDOORS : SNIPED));
    if (this.sniped > 0 && this.sniped >= this.patience) return null;
    if (Math.abs(gap) > ON_TOP && self.ragdoll.facing !== Math.sign(gap)) return { ...NO_INPUT, [gap > 0 ? 'right' : 'left']: true };
    const input = this.gunplay(self, foe, terrain, Math.max(REACH, Math.abs(gap)), aimed, dt, turn);
    if (input.lightPunch) this.sniped++;
    return input;
  }

  // through the window and down to him, glass or no glass
  private jumpOut(self: Stickman, foe: Stickman, terrain: Terrain, gap: number): Input | null {
    if (!self.grounded || self.clinging || self.attack || self.feet().y - foe.feet().y < 2 * OTHER_FLOOR || Math.abs(gap) > JUMPING_OUT.farthest) return null;
    const { x, y } = self.ragdoll.centre(), side = Math.sign(gap);
    const window = terrain.windows.find(({ x: at, low, high }) => (at - x) * side > 0 && (at - x) * side < Math.abs(gap) && low < y + 0.5 && high > y && terrain.open({ x, y: low + 0.3 }, { x: at - side * 0.15, y: low + 0.3 }));
    if (!window || !(this.jumper ??= this.roll() < JUMPERS)) return null;
    const off = Math.abs(window.x - x), ahead = side > 0 ? 'right' : 'left';
    // room to get off the ground
    if (off < JUMPING_OUT.nearest) return { ...NO_INPUT, [side > 0 ? 'left' : 'right']: true };
    return { ...NO_INPUT, [ahead]: true, up: off < JUMPING_OUT.from && self.ragdoll.facing === side && !this.jumped };
  }

  // a window between there and him, on his floor, near enough to jump at
  private wayIn(from: number, to: number, floor: number, reach: number, { windows }: Terrain): Opening | null {
    const side = Math.sign(to - from);
    return windows.filter(({ x, low }) => side * (x - from) > 0.1 && side * (x - from) < reach && side * (to - x) > 0 && low - floor > -0.2 && low - floor < HIGHEST_SILL).sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from))[0] ?? null;
  }

  // up to the window, and out with the glass
  private breakOut(self: Stickman, off: number, glazed: boolean): Input | null {
    this.posted = true;
    if (self.attack) return NO_INPUT;
    if (Math.abs(off) > (glazed ? WINDOW_REACH : AT_SILL) || self.ragdoll.facing !== Math.sign(off)) return { ...NO_INPUT, [off > 0 ? 'right' : 'left']: true };
    // or the swing takes him along with it
    if (Math.abs(self.ragdoll.velocity().x) > STEADY) return NO_INPUT;
    return glazed ? { ...NO_INPUT, heavyPunch: true } : null;
  }

  private plans({ holding, armless }: Stickman): AttackKind | null {
    const ways = descentsWith(holding && !holding.spent ? holding.kind : null).filter(({ key }) => !armless || key === 'heavyKick');
    return ways.length > 0 && this.roll() < DEATH_FROM_ABOVE ? ways[Math.floor(this.roll() * ways.length)]!.key : null;
  }

  // on him from above, if there is somebody to land on. a gun goes off as soon as he is over the edge
  private dive(self: Stickman, foe: Stickman): Input {
    const { ragdoll, attack } = self, { x } = ragdoll.centre(), at = foe.ragdoll.centre(), ahead = ragdoll.facing * (at.x - x);
    if (attack || ahead < 0 || foe.dead || !this.descent) return NO_INPUT;
    const shoots = this.descent === 'lightPunch';
    this.sights = shoots ? foe.ragdoll.end('torso', 'start') : null;
    if (!shoots && (ahead > DIVING_DISTANCE || self.dropTo(foe) > DIVING_SECONDS)) return NO_INPUT;
    const key = this.descent;
    this.descent = null;
    this.rest = Math.max(this.rest, FIRST_REST * this.temper.caution);
    return { ...NO_INPUT, [key]: true };
  }

  // points it at him for everybody to see, and hits with it when he gets too close
  private gunplay(self: Stickman, foe: Stickman, terrain: Terrain, distance: number, aimed: number, dt: number, turn: boolean): Input {
    const { caution, aims } = this.temper, scoped = self.holding!.kind === 'sniper', takes = scoped ? Math.max(SCOPED.least, SCOPED.takes * aims) : AIMING_SECONDS * aims;
    // keeps the trigger down for a few rounds, if it is that kind of gun
    if (self.attack && ITEMS[self.holding!.kind].fires!.auto && self.attack.kind === 'lightPunch' && self.attack.fired < BURST) return { ...NO_INPUT, lightPunch: true };
    if (!turn || this.rest > 0 || self.attack) return NO_INPUT;
    if (distance < REACH) {
      this.rest = caution;
      return { ...NO_INPUT, heavyPunch: true };
    }
    this.aimed = aimed + dt;
    if (scoped && aimed === 0) terrain.emit({ kind: 'laser', ...self.holding!.position(), strength: 0 });
    // high enough to duck under
    this.sights = aimed > takes - (scoped ? SCOPED.holds : COMMITTED_SECONDS) ? self.sights : foe.ragdoll.end('torso', 'start');
    if (this.aimed < takes) return NO_INPUT;
    this.aimed = 0;
    this.rest = RELOADED_REST * caution;
    return { ...NO_INPUT, lightPunch: true };
  }

  // goes up to him, and puts his foot down. or his sword, if that is the end of it
  private stomp(self: Stickman, foe: Stickman, gap: number): Input {
    const input = { ...NO_INPUT }, side = Math.sign(gap);
    if (Math.abs(gap) > STOMPING_DISTANCE || (self.ragdoll.facing !== side && Math.abs(gap) > ON_TOP)) input[side > 0 ? 'right' : 'left'] = true;
    else if ((self.holding?.kind === 'sword' || self.holding?.kind === 'shotgun') && foe.health <= AS_GOOD_AS_DEAD) {
      input.down = true;
      input.heavyPunch = this.stomped = self.action === 'duck' && self.crouchedFor > CROUCH_SECONDS;
    }
    else input.heavyKick = this.stomped = true;
    return input;
  }

  // lies there a moment, then a different way each time
  private getUp({ ragdoll }: Stickman, dt: number): Input {
    this.floored = ragdoll.lying ? this.floored + dt : 0;
    if (this.floored < FLOORED_SECONDS) return NO_INPUT;
    this.floored = 0;
    return { ...NO_INPUT, [(['right', 'up', 'left'] as const)[this.falls++ % 3]!]: true };
  }
}

// stairs, or a floor that only looks like another one
export function walks(from: number, to: number, y: number, his: number, terrain: Pick<Terrain, 'floorAt'>): boolean {
  const steps = Math.ceil(Math.abs(to - from) / WALKABLE.every);
  if (Math.abs(to - from) > WALKABLE.farthest) return false;
  let last = terrain.floorAt(from, y);
  for (let i = 1, above = y - last; i <= steps; i++) {
    const next = terrain.floorAt(from + (to - from) * i / steps, last + above);
    if (Math.abs(next - last) > WALKABLE.step) return false;
    last = next;
  }
  // straight over him or under him is not there
  return Math.abs(last - his) < WALKABLE.step;
}
