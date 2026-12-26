import type { AttackKind } from './attacks.ts';
import type { Ledge } from './climbs.ts';
import { isGun, type Door, type Item } from './items.ts';
import type { Point } from './ragdoll.ts';
import { MAX_HEALTH, NO_INPUT, type Input, type Stickman } from './stickman.ts';

const NOTICE_DISTANCE = 2.4;
const REACH = 1.1;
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
const FLOORED_SECONDS = 0.5;
export const STOMPING_DISTANCE = 0.5;
// what is left of somebody a sword in the chest would kill
const AS_GOOD_AS_DEAD = 50;
const CROUCH_SECONDS = 0.1;
// where they wait for their turn, and where they stop running
const CIRCLING_DISTANCE = 1.9;
const RUN_UP = 2.6;
// with a pistol: how far off he stops, how long he points it before he fires, and how much of that he no longer follows
const SHOOTING_DISTANCE = 4.2;
const AIMING_SECONDS = 0.95;
const COMMITTED_SECONDS = 0.28;
const RELOADED_REST = 1.5;

// what stands in his way, and how to get past it
export interface Terrain { loot: readonly Item[]; doors: readonly Door[]; ledges: readonly Ledge[]; floorAt(x: number, y: number): number }
// how far he goes for a weapon, how long he looks at it first, and when he gives up on it
const TEMPTING_DISTANCE = 4;
const TEMPTED_SECONDS = 0.7;
const FETCHING_SECONDS = 4;
const STOOPING_DISTANCE = 0.5;
const SWAGGERING = { nearest: 3, farthest: 6 };
// somebody this close would hit him while he bends down
const UNSAFE_DISTANCE = 1.3;
// somebody this much higher or lower is on another floor
const OTHER_FLOOR = 0.7;
const LOOKING_ROUND = 9;
// with the whole street to look down, not just a room
const LOOKOUT_DISTANCE = 7;
// walking this long without getting anywhere, something is in the way: over it, or a boot in it
const HELD_UP_SECONDS = 0.5;
const GETTING_NOWHERE = 0.25;
// where he stands to go up or jump down, and how close that has to be
const RUN_UP_TO_WALL = 0.5;
const AT_THE_EDGE = 0.5;
// leaves somebody who is on his way up room to get there
const ROOM_AT_THE_TOP = 1.7;
// how often he comes down with his foot first
const DEATH_FROM_ABOVE = 3;
const DIVING_DISTANCE = 1.9;

// Plays an enemy by pressing the same keys a person has.
export class Fighter {
  // the first one waits to be found, later ones come looking
  private alert: boolean;
  private rest: number;
  private blows = 0;
  private falls = 0;
  private floored = 0;
  // once every time he is down
  private stomped = false;
  private swaggered = false;
  // seconds he has pointed his pistol at him, and where to
  private aimed = 0;
  private sights: Point | null = null;
  // up was held a step ago, and only a new press is a jump
  private jumped = false;
  private descents = 0;
  private heldUp = 0;
  private shoves = 0;
  private fetching: { item: Item; time: number } | null = null;
  // could not get to these
  private readonly beyond = new WeakSet<Item>();

  private readonly runs: boolean;
  // how long he hesitates between blows, 1 is a fair fight
  private readonly caution: number;

  constructor(alert: boolean, runs = false, caution = 1) {
    this.alert = alert;
    this.runs = runs;
    this.caution = caution;
    this.rest = FIRST_REST * caution;
  }

  think(self: Stickman, foe: Stickman, terrain: Terrain, dt: number, turn = true): Input {
    const input = this.unblock(self, this.decide(self, foe, terrain, dt, turn), terrain, dt);
    this.jumped = input.up;
    if (self.sights !== this.sights) self.aim(this.sights);
    return input;
  }

  private unblock(self: Stickman, input: Input, { ledges }: Terrain, dt: number): Input {
    const walks = ledges.length > 0 && self.action === 'walk' && input.left !== input.right && !input.up;
    this.heldUp = walks && Math.abs(self.ragdoll.velocity().x) < GETTING_NOWHERE ? this.heldUp + dt : 0;
    if (this.heldUp < HELD_UP_SECONDS) return input;
    this.heldUp = 0;
    return this.shoves++ % 2 === 0 ? { ...input, heavyKick: true } : { ...input, up: true };
  }

  private decide(self: Stickman, foe: Stickman, terrain: Terrain, dt: number, turn: boolean): Input {
    const { doors } = terrain;
    const aimed = this.aimed;
    this.aimed = 0;
    if (!self.attack) this.sights = null;
    const { x } = self.ragdoll.centre(), gap = foe.ragdoll.centre().x - x, side = Math.sign(gap);
    const shut = doors.find(d => !d.open && (d.x - x) * side > 0 && Math.abs(d.x - x) < Math.abs(gap));
    this.alert ||= self.health < MAX_HEALTH || (!shut && Math.abs(gap) < (terrain.ledges.length > 0 ? LOOKOUT_DISTANCE : NOTICE_DISTANCE));
    if (self.action === 'down') return this.getUp(self, dt);
    if (foe.action !== 'down') this.stomped = false;
    if (this.alert && turn && !shut && !self.helpless && self.above(foe) && !foe.dead && !this.stomped) return this.stomp(self, foe, gap);
    if (!this.alert || self.helpless || foe.helpless) {
      this.rest = Math.max(this.rest, FIRST_REST * this.caution);
      return NO_INPUT;
    }
    this.rest -= dt;
    const errand = this.fetch(self, foe, terrain, dt);
    if (errand) return errand;
    const swagger = this.swagger(self, foe, Math.abs(gap));
    if (swagger) return swagger;
    const way = terrain.ledges.length > 0 && !shut ? this.travel(self, foe, terrain) : null;
    if (way) return way;
    const input = { ...NO_INPUT };
    if (isGun(self.holding?.kind) && !self.holding!.spent && !shut && self.ragdoll.facing === side && Math.abs(gap) < SHOOTING_DISTANCE) return this.gunplay(self, foe, Math.abs(gap), aimed, dt, turn);
    if (self.running !== (this.runs && Math.abs(gap) > RUN_UP)) input.run = true;
    if (shut && Math.abs(shut.x - x) < DOOR_DISTANCE) input.interact = true;
    else if (Math.abs(gap) > (turn ? REACH : CIRCLING_DISTANCE) || (self.ragdoll.facing !== side && Math.abs(gap) > ON_TOP)) input[side > 0 ? 'right' : 'left'] = true;
    else if (turn && this.rest <= 0) {
      const { attack, rest } = COMBO[this.blows++ % COMBO.length]!;
      input[self.armless ? KICK_INSTEAD[attack] : attack] = true;
      this.rest = rest * this.caution;
    }
    return input;
  }

  // all that fancy swordplay, once, in front of somebody with a gun
  private swagger(self: Stickman, { holding }: Stickman, distance: number): Input | null {
    if (self.holding?.kind !== 'sword' || !isGun(holding?.kind) || holding!.spent) return null;
    if (self.taunting) return NO_INPUT;
    if (this.swaggered || distance < SWAGGERING.nearest || distance > SWAGGERING.farthest) return null;
    this.swaggered = self.action === 'idle';
    return { ...NO_INPUT, taunt: this.swaggered };
  }

  // goes for a weapon nearby, unless he has one, or somebody is in the way or about to hit him
  private fetch(self: Stickman, foe: Stickman, { loot }: Terrain, dt: number): Input | null {
    const { x, y } = self.ragdoll.end('torso', 'end'), gap = foe.ragdoll.centre().x - x, floor = self.ragdoll.floor().height;
    const off = (item: Item): number => item.position().x - x;
    const wanted = (item: Item): boolean => !item.held && !item.spent && !this.beyond.has(item) && Math.abs(off(item)) < TEMPTING_DISTANCE && item.position().y < y && item.position().y > floor - 0.1 && !(off(item) * gap > 0 && Math.abs(off(item)) > Math.abs(gap) - UNSAFE_DISTANCE / 2);
    const free = !self.holding && !self.armless && !self.clinging && self.action !== 'air' && (self.stooping || Math.abs(gap) > UNSAFE_DISTANCE);
    const item = !free ? undefined : this.fetching && wanted(this.fetching.item) ? this.fetching.item : loot.filter(wanted).sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0];
    if (!item) {
      this.fetching = null;
      return null;
    }
    if (this.fetching?.item !== item) this.fetching = { item, time: 0 };
    this.fetching.time += dt;
    if (this.fetching.time < TEMPTED_SECONDS) return null;
    if (this.fetching.time > FETCHING_SECONDS) this.beyond.add(item);
    if (self.stooping) return { ...NO_INPUT, down: true };
    if (Math.abs(off(item)) > STOOPING_DISTANCE) return { ...NO_INPUT, [off(item) > 0 ? 'right' : 'left']: true };
    return { ...NO_INPUT, down: true, interact: self.action === 'duck' && self.crouchedFor > CROUCH_SECONDS };
  }

  // up and down to whatever floor he is on. null once they are on the same one
  private travel(self: Stickman, foe: Stickman, terrain: Terrain): Input | null {
    if (self.clinging) return { ...NO_INPUT, up: true };
    const { x, y } = self.ragdoll.end('torso', 'end'), at = foe.ragdoll.end('torso', 'end'), mine = terrain.floorAt(x, y), his = terrain.floorAt(at.x, at.y), side = at.x > x ? 1 : -1;
    const towards = (goal: number): Input => ({ ...NO_INPUT, [goal > x ? 'right' : 'left']: true });
    if (self.action === 'air') return this.dive(self, foe);
    const near = terrain.ledges.filter(ledge => Math.abs(ledge.x - x) < LOOKING_ROUND), top = near.find(ledge => Math.abs(ledge.x - at.x) < 0.8 && Math.abs(ledge.y - mine) < 0.2);
    if (foe.clinging && top) return Math.abs(at.x - x) < ROOM_AT_THE_TOP ? { ...NO_INPUT, [side > 0 ? 'left' : 'right']: true } : NO_INPUT;
    // straight into a wall
    const wall = near.find(({ x: edge, y: height, side: faces, wall: solid }) => solid && faces === side && side * (edge - x) > 0 && side * (at.x - edge) > 0 && height - mine > OTHER_FLOOR);
    const above = his - mine > OTHER_FLOOR, below = mine - his > OTHER_FLOOR;
    const up = wall ?? (above ? near.filter(ledge => Math.abs(ledge.y - his) < 0.2 || (ledge.y < his && ledge.y - mine > OTHER_FLOOR && !ledge.wall)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] : undefined);
    if (up) {
      const start = up.x - up.side * RUN_UP_TO_WALL, off = up.side * (up.x - x);
      if (off < 0.1 || off > RUN_UP_TO_WALL + 0.15) return towards(start);
      if (self.ragdoll.facing !== up.side) return towards(up.x);
      return { ...NO_INPUT, up: !this.jumped };
    }
    if (!below) return null;
    const edge = near.filter(ledge => Math.abs(ledge.y - mine) < 0.2 && ledge.side * (x - ledge.x) > -0.1).sort((a, b) => Math.abs(a.x - x) + Math.abs(a.x - at.x) - Math.abs(b.x - x) - Math.abs(b.x - at.x))[0];
    if (!edge) return null;
    const out = -edge.side;
    return { ...towards(edge.x + out), up: out * (edge.x - x) < AT_THE_EDGE && self.ragdoll.facing === out && !this.jumped };
  }

  // feet first now and then, if there is somebody to land on
  private dive({ ragdoll, attack }: Stickman, foe: Stickman): Input {
    const { x, y } = ragdoll.centre(), at = foe.ragdoll.centre(), ahead = ragdoll.facing * (at.x - x);
    if (attack || ahead < 0 || ahead > DIVING_DISTANCE || y - at.y < 0.3 || this.rest > 0) return NO_INPUT;
    this.rest = FIRST_REST * this.caution;
    return { ...NO_INPUT, heavyKick: this.descents++ % DEATH_FROM_ABOVE === 0 };
  }

  // points it at him for everybody to see, and hits with it when he gets too close
  private gunplay(self: Stickman, foe: Stickman, distance: number, aimed: number, dt: number, turn: boolean): Input {
    if (!turn || this.rest > 0 || self.attack) return NO_INPUT;
    if (distance < REACH) {
      this.rest = this.caution;
      return { ...NO_INPUT, heavyPunch: true };
    }
    this.aimed = aimed + dt;
    // high enough to duck under
    this.sights = aimed > AIMING_SECONDS - COMMITTED_SECONDS ? self.sights : foe.ragdoll.end('torso', 'start');
    if (this.aimed < AIMING_SECONDS) return NO_INPUT;
    this.aimed = 0;
    this.rest = RELOADED_REST * this.caution;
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
