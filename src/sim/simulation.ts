import { Box, Circle, Edge, RevoluteJoint, Vec2, World, type Body, type Contact, type Vec2Value } from 'planck';
import { ATTACKS, type Blow, type Spot } from './attacks.ts';
import type { Ledge } from './climbs.ts';
import { chainedBlow, finishingBlow } from './combos.ts';
import { madeOf, materialOf, type SimEvent } from './events.ts';
import { Fighter } from './fighter.ts';
import { FIGURE_CATEGORY, FIGURE_GROUP, GROUND_CATEGORY, insideSomething, LITTER_CATEGORY, overlaps, type Point, LIMB } from './ragdoll.ts';
import { Door, isGun, Item, ITEMS, type ItemKind } from './items.ts';
import { CRATE, DOORWAY_HEIGHT, Level, LEVEL_START, SLAB, type Platform, type Post, type Stretch } from './level.ts';
import { Signpost } from './signpost.ts';
import { HEAD_RADIUS, LIMB_RADIUS } from './skeleton.ts';
import { markedAt, GRAVITY, MAX_HEALTH, NO_INPUT, Stickman, type Mark, type Input, type Strike, type Surroundings } from './stickman.ts';

export const STEP = 1 / 120;
// enough to hold an ankle together when a fast foot meets the floor
const VELOCITY_ITERATIONS = 40;
const POSITION_ITERATIONS = 20;
export const ARENA_HALF_WIDTH = 20;
export const HIDEOUT_HALF_WIDTH = 6.5;
// how far the way out goes on behind the doorways
const HIDEOUT_OUTSIDE = 2.5;
const BALCONY: Platform = { from: -HIDEOUT_HALF_WIDTH, to: -HIDEOUT_HALF_WIDTH + 1.9, y: 2.5, thickness: SLAB };
const HIDEOUT_COUNT_SECONDS = 1.2;
// how far ahead the level is made up, how close to somebody he has to be for them to turn up, and when what he leaves behind is gone
const AHEAD = 30;
const POST_DISTANCE = 10.5;
const LEFT_BEHIND = 34;
const DEEP = 12;
// at once
const MOST_IN_LEVEL = 4;
const MAX_FALLEN_IN_LEVEL = 7;
// further up or down than this somebody is on another floor
const OTHER_FLOOR = 1.2;
const DROPPED_IN_LEVEL = 2.4;
const AT_REST_SPEED = 0.05;

export type Prop =
  | { kind: 'crate'; body: Body; size: number; strength: number; pushed: number; ledges: Ledge[]; serial: number }
  | { kind: 'ball'; body: Body; radius: number }
  | { kind: 'bag'; body: Body; width: number; height: number; hook: { x: number; y: number } };

export const WALL_TOP = 5;

const BULLET_RANGE = 60;
const SIGHT_RANGE = 12;
const AIM_HELP = 0.25;
const AIM_HELP_SLOPE = 0.18;
const BULLET_IMPULSE = 10;
export const CASING = { length: 0.05, height: 0.02 };
const MAX_CASINGS = 24;
const PRESSED_HIT_SECONDS = 0.08;
// m/s, slower than this a blade only rests against him
const CUTTING_SPEED = 3;
// faster than walking into things
const WIND_UP_HIT_SPEED = 2;
const THUD_SPEED = 0.7;
const THUD_GAP_SECONDS = 0.1;

const SWORD_DAMAGE = 3;
const BODY_SLAM_SPEED = 2;
const BOWLING_SPEED = 2.2;
// drives him back on his feet
const RAPID_BLOW: Blow = { damage: 7, launch: [1.2, 0], spin: 0, knockdown: false };
const WARY_DISTANCE = 3.5;
// a wall this close behind him is one to be pinned against
const PIN_DISTANCE = 0.8;
const PINNING = { launch: [2.5, 0.8] as [number, number], spin: 0, pins: true };
// things swinging or flying into him, kg m/s: a stagger, or off his feet
const STAGGER_MOMENTUM = 30;
const FLOOR_MOMENTUM = 55;
const NECK_HEIGHT = 1.375;
const NEXT_ENEMY_SECONDS = 3;
const NEXT_ENEMY_DISTANCE = 8;
const MAX_FALLEN = 4;
const DROPPED_FROM = 4;
// how often the next one brings a pistol
const GUNMAN_CHANCE = 0.15;
// or a sword
const SWORDSMAN_CHANCE = 0.15;

// approach is each one's own share of the closing speed
interface Touch { a: Body; b: Body; speed: number; approach: [a: number, b: number]; normal: Vec2; at: Vec2 }

// how much of a push points up
const LIFTING_SLOPE = 0.3;
const THROWN_SWORD: Blow = { damage: 40, launch: [3, 1.6], spin: 3, knockdown: true };
const THROWN_GUN: Blow = { damage: 8, launch: [0.8, 0.3], spin: 1.5, knockdown: false };
// a crate takes one heavy blow, two light ones or a few bullets. somebody thrown at it goes through
const CRATE_STRENGTH = 12;
// how far from the point of a raised blade he may come down
const IMPALING = 0.3;
// between the middles of two people, metres, and how hard they are kept there
const PERSONAL_SPACE = 0.24;
const PARTING = { gain: 160, damping: 20 };
// from his hips to the point of the sword, and how fast that goes
const WHIRL_REACH = 1.35;
const WHIRL_SPEED = 9;
// somebody this near his gun may be past the end of it
const ARMS_LENGTH = 0.5;
// one to climb onto takes two heavy ones, or two cuts
const CARGO_STRENGTH = 24;
const CRATE_BULLET = 5;
const THROUGH_CRATE_SPEED = 4;
const THROWN_REACH = 0.28;
// slower than this it is only falling
const THROWN_SPEED = 3;

// the seed picks which moves come out
// an enemy sends in another when he dies. the hideout has a doorway at either end, and everybody who falls there stays
// level is the endless way to the right
export interface SimulationOptions { level?: boolean; seed?: number; props?: boolean; hideout?: boolean; enemy?: { x: number; fights?: boolean } }
export interface Entrance { x: number; y?: number; alert?: boolean; fights?: boolean; runs?: boolean; health?: number; armed?: ItemKind; caution?: number }
interface Member { figure: Stickman; mind: Fighter | null; deadSeconds: number }

// The whole game without a browser: fixed steps, no clock, no randomness. Same inputs, same result.
export class Simulation implements Surroundings {
  readonly world = new World({ gravity: new Vec2(0, -GRAVITY), allowSleep: true });
  // another one once he has been cut to pieces
  stickman: Stickman;
  crew: Member[] = [];
  // dead enemies, oldest first
  readonly fallen: Stickman[] = [];
  // enemies met so far
  met = 0;
  readonly props: Prop[] = [];
  readonly items: Item[] = [];
  readonly doors: Door[] = [];
  readonly ledges: Ledge[] = [];
  readonly casings: Body[] = [];
  // everything that happened in the latest step
  events: SimEvent[] = [];
  steps = 0;
  private readonly replaces: { fights: boolean } | null;
  private readonly mostFallen: number;
  readonly halfWidth: number;
  private readonly crowded: boolean;
  readonly level: Level | null = null;
  // the hideout has one, over the door on the left
  readonly balcony: Platform | null = null;
  // what an enemy may pick up. the fight that directs itself has plans for its weapons
  readonly loot: readonly Item[];
  // points the way in a level
  readonly signpost: Signpost | null = null;
  private posts: Post[] = [];
  private readonly ground: Body;
  private readonly frozen = new Set<Stickman>();
  private readonly seed: number;
  private deadSeconds = 0;
  private touches: Touch[] = [];
  private readonly lastThud = new Map<Body, number>();

  constructor({ level = false, props = !level, hideout = false, enemy, seed = 1 }: SimulationOptions = {}) {
    this.seed = seed;
    const ground = this.ground = this.world.createBody();
    madeOf(ground, 'concrete');
    const w = level ? Infinity : hideout ? HIDEOUT_HALF_WIDTH + HIDEOUT_OUTSIDE : ARENA_HALF_WIDTH;
    this.halfWidth = w;
    if (level) {
      this.level = new Level(seed);
      this.addEnd(ground, LEVEL_START, -1);
    } else {
      ground.createFixture(new Box(w + 5, 1, new Vec2(0, -1)), { friction: 1, filterCategoryBits: GROUND_CATEGORY });
      for (const side of [-1, 1]) this.addEnd(ground, side * w, side);
    }
    this.stickman = new Stickman(this.world, { x: 0, y: NECK_HEIGHT }, { seed });
    this.crowded = hideout || level;
    this.loot = hideout ? [] : this.items;
    if (level) {
      this.explore(0);
      this.signpost = new Signpost(this);
    }
    if (hideout) {
      this.addHideout(ground);
      this.balcony = BALCONY;
      this.build({ grounds: [], platforms: [BALCONY], ledges: [{ x: BALCONY.to, y: BALCONY.y, side: -1, wall: false }], things: [], posts: [] });
    }
    if (this.crowded) this.stickman.ragdoll.joinCrowd();
    if (props && !hideout) this.addProps(ground);
    this.mostFallen = hideout ? Infinity : level ? MAX_FALLEN_IN_LEVEL : MAX_FALLEN;
    this.replaces = enemy ? { fights: enemy.fights ?? true } : null;
    if (enemy) this.sendIn({ alert: false, ...enemy });
    this.world.on('begin-contact', contact => this.noteTouch(contact));
    // people are held apart by their bodies. arms and legs that got tangled would tear, or lift one of them
    this.world.on('pre-solve', contact => {
      const [a, b] = [contact.getFixtureA(), contact.getFixtureB()];
      if ((a.getUserData() === LIMB && b.getUserData() === LIMB) || this.lifts(contact)) contact.setEnabled(false);
    });
  }

  // two people on their feet only push each other sideways. one who gets up or jumps right next to the other would take him along
  private lifts(contact: Contact): boolean {
    const [a, b] = [contact.getFixtureA(), contact.getFixtureB()];
    if (a.getFilterCategoryBits() !== FIGURE_CATEGORY || b.getFilterCategoryBits() !== FIGURE_CATEGORY) return false;
    if (![a, b].every(fixture => this.figures().some(({ ragdoll, afoot }) => afoot && ragdoll.has(fixture.getBody())))) return false;
    contact.setFriction(0);
    return Math.abs(contact.getWorldManifold(null)?.normal.y ?? 0) >= LIFTING_SLOPE;
  }

  // the end of the world, also for a limb that only feels the floor
  private addEnd(ground: Body, x: number, side: number): void {
    ground.createFixture(new Box(1, 25, new Vec2(x + side, 25)), { friction: 0, filterCategoryBits: GROUND_CATEGORY });
  }

  get time(): number {
    return this.steps * STEP;
  }

  step(input: Input): void {
    this.events = [];
    this.touches = [];
    this.stickman.update(input, STEP, this);
    const turns = this.turns();
    for (const { figure, mind } of this.crew) figure.update(mind?.think(figure, this.stickman, this, STEP, turns.has(figure)) ?? NO_INPUT, STEP, this);
    this.replaceDead();
    if (this.level) this.explore(this.stickman.ragdoll.centre().x);
    if (this.events.some(e => e.kind === 'door' && !e.open)) for (const figure of this.figures()) figure.ragdoll.giveWay();
    this.keepCount();
    for (const door of this.doors) door.step(STEP);
    this.stepItems();
    this.keepApart();
    this.world.step(STEP, VELOCITY_ITERATIONS, POSITION_ITERATIONS);
    this.steps++;
    for (const figure of this.figures()) figure.ragdoll.untangle();
    for (const item of this.items) item.skim();
    for (const touch of this.touches) this.feel(touch);
    this.hitTouching();
    this.landThrows();
    this.breakCrates();
    this.signpost?.update(this, STEP);
  }

  // from 0 to 1, for the nth of something
  private luck(n: number): number {
    return (this.seed * 7919 + n * 104729) * 48271 % 2147483647 / 2147483647;
  }

  private lay(kind: ItemKind, x: number, y = 0): Item {
    const item = new Item(this.world, kind, x, this.luck(this.items.length), y);
    this.items.push(item);
    return item;
  }

  private stepItems(): void {
    for (const item of this.items) item.step(STEP);
    for (const item of this.items.filter(({ fading }) => fading === 1)) this.clear(item);
  }

  private clear(item: Item): void {
    this.world.destroyBody(item.body);
    this.items.splice(this.items.indexOf(item), 1);
  }

  private damage(body: Body, damage: number, direction: number): void {
    const crate = this.props.find(prop => prop.body === body);
    if (crate?.kind !== 'crate') return;
    crate.strength -= damage;
    crate.pushed = direction;
  }

  // once nothing in the step needs them any more
  private breakCrates(): void {
    for (const crate of this.props.filter(prop => prop.kind === 'crate' && prop.strength <= 0)) {
      if (crate.kind !== 'crate') continue;
      const { body, size, pushed } = crate, { x, y } = body.getPosition();
      this.emit({ kind: 'smash', x, y, size, angle: body.getAngle(), direction: pushed, strength: body.getLinearVelocity().length() });
      this.remove(crate);
    }
  }

  private remove(prop: Prop): void {
    this.lastThud.delete(prop.body);
    if (prop.kind === 'crate') for (const ledge of prop.ledges) this.ledges.splice(this.ledges.indexOf(ledge), 1);
    this.world.destroyBody(prop.body);
    this.props.splice(this.props.indexOf(prop), 1);
  }

  // an empty gun in the face
  private landThrows(): void {
    for (const item of this.items) {
      if (!item.thrower) continue;
      const { x, y } = item.position(), velocity = item.body.getLinearVelocity().clone();
      const victim = this.figures().find(({ ragdoll, dead, action }) => {
        const head = ragdoll.bodies.head.getPosition();
        return ragdoll !== item.thrower && !dead && action !== 'down' && Math.hypot(head.x - x, head.y - y) < THROWN_REACH;
      });
      if (victim) {
        victim.hurt(item.kind === 'sword' ? THROWN_SWORD : THROWN_GUN, Math.sign(velocity.x) || 1, this, y);
        item.body.setLinearVelocity(new Vec2(-0.2 * velocity.x, 2));
        this.emit({ kind: 'hit', attack: 'lightPunch', weapon: item.kind, material: 'flesh', thrown: false, spot: 'head', x, y, strength: velocity.length() });
      }
      if (victim || velocity.length() < THROWN_SPEED) item.thrower = null;
    }
  }

  // everybody still in the fight
  figures(): Stickman[] {
    return [this.stickman, ...this.crew.map(({ figure }) => figure)];
  }

  // the first of them still in the fight
  get enemy(): Stickman | null {
    return this.crew[0]?.figure ?? null;
  }

  sendIn({ x, y = NECK_HEIGHT, alert = true, fights = true, runs = false, health = MAX_HEALTH, armed, caution }: Entrance): Stickman {
    this.met++;
    const figure = new Stickman(this.world, { x, y }, { number: this.met, group: FIGURE_GROUP - this.met, guard: true, seed: this.seed });
    if (x > this.stickman.ragdoll.centre().x) figure.ragdoll.turn();
    figure.health = health;
    if (this.crowded) figure.ragdoll.joinCrowd();
    if (armed) {
      figure.take(this.lay(armed, x, y - NECK_HEIGHT));
    }
    this.crew.push({ figure, mind: fights ? new Fighter(alert, runs, caution) : null, deadSeconds: 0 });
    return figure;
  }

  // the nearest man on either side fights, the others wait for an opening
  private turns(): Set<Stickman> {
    // nobody spoils a good kill
    if (this.stickman.attack?.duel || this.stickman.doomed) return new Set();
    const { x } = this.stickman.ragdoll.centre();
    const gap = (figure: Stickman): number => figure.ragdoll.centre().x - x;
    const ready = this.crew.map(({ figure }) => figure).filter(figure => !figure.helpless && !figure.clinging && this.sameFloor(figure, this.stickman)).sort((a, b) => Math.abs(gap(a)) - Math.abs(gap(b)));
    return new Set([-1, 1].flatMap(side => ready.find(figure => gap(figure) * side >= 0) ?? []));
  }

  private keepCount(): void {
    this.stickman.wary = false;
    if (this.crew.length === 0) return;
    const { x } = this.stickman.ragdoll.centre(), gaps = this.crew.map(({ figure }) => Math.abs(figure.ragdoll.centre().x - x));
    this.stickman.flurry.pass(STEP, Math.min(...gaps));
    this.stickman.wary = this.crew.some(({ figure }, i) => !figure.dead && gaps[i]! < WARY_DISTANCE);
    for (const [i, { figure }] of this.crew.entries()) {
      figure.flurry.pass(STEP, gaps[i]!);
      figure.wary = !this.stickman.dead && gaps[i]! < WARY_DISTANCE;
    }
  }

  // he gets another go, they send somebody else
  private replaceDead(): void {
    this.deadSeconds = this.stickman.dead && !this.stickman.doomed ? this.deadSeconds + STEP : 0;
    if (this.deadSeconds > NEXT_ENEMY_SECONDS) this.bringBack();
    for (const member of this.crew) member.deadSeconds = member.figure.dead && member.figure.action !== 'held' ? member.deadSeconds + STEP : 0;
    for (const figure of this.fallen) {
      if (this.frozen.has(figure) || figure.ragdoll.stirring(AT_REST_SPEED)) continue;
      figure.ragdoll.freeze();
      this.frozen.add(figure);
    }
    for (const { figure } of this.crew.filter(({ deadSeconds }) => deadSeconds > (this.replaces ? NEXT_ENEMY_SECONDS : HIDEOUT_COUNT_SECONDS))) {
      figure.ragdoll.lie();
      this.crew = this.crew.filter(member => member.figure !== figure);
      this.fallen.push(figure);
      if (this.fallen.length > this.mostFallen) {
        this.bury(this.fallen.shift()!);
      }
      if (!this.replaces) continue;
      const { x } = this.stickman.ragdoll.centre();
      const luck = this.luck(this.met), armed = !this.replaces.fights ? null : luck < GUNMAN_CHANCE ? 'gun' : luck > 1 - SWORDSMAN_CHANCE ? 'sword' : null;
      this.sendIn({ x: this.clearSpot(x > 0 ? x - NEXT_ENEMY_DISTANCE : x + NEXT_ENEMY_DISTANCE), ...this.replaces, ...(armed && { armed }) });
    }
  }

  private bury({ ragdoll }: Stickman): void {
    for (const item of this.items) item.leave(ragdoll);
    ragdoll.destroy();
  }

  // somebody in one piece gets up again. otherwise he drops in anew, next to what is left of him
  private bringBack(): void {
    const { stickman } = this;
    if (stickman.ragdoll.lost.length === 0) return stickman.revive();
    this.fallen.push(stickman);
    this.stickman = new Stickman(this.world, this.comingBackAt(stickman.ragdoll.centre()), { seed: this.seed + this.met });
    if (this.crowded) this.stickman.ragdoll.joinCrowd();
  }

  private comingBackAt({ x, y }: Point): Point {
    if (!this.level) return { x: this.clearSpot(x), y: DROPPED_FROM };
    // the nearest place with nothing over it
    const spots = Array.from({ length: 16 }, (_, i) => x + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 0.4), floor = (at: number): number => this.floorAt(at, y + 0.5);
    const at = spots.find(spot => [-0.3, 0, 0.3].every(aside => this.roomAbove(spot + aside, floor(spot)) === Infinity)) ?? x;
    return { x: at, y: floor(at) + DROPPED_IN_LEVEL };
  }

  // to whatever is over it, or as high as anybody needs
  private roomAbove(x: number, floor: number): number {
    let room = Infinity;
    this.world.rayCast(new Vec2(x, floor + 0.05), new Vec2(x, floor + DROPPED_IN_LEVEL + 0.4), (fixture, at) => {
      if (!fixture.getBody().isStatic() || fixture.isSensor()) return -1;
      room = at.y - floor;
      return 0;
    });
    return room;
  }

  private headroom({ ragdoll }: Stickman): number {
    return Math.min(...[-0.6, 0, 0.6].map(aside => this.roomAbove(ragdoll.centre().x + aside, ragdoll.floor().height)));
  }

  private clearSpot(x: number): number {
    const probe = this.world.createBody({ position: new Vec2(x, 0.9) });
    probe.createFixture(new Box(0.5, 0.85), { isSensor: true });
    for (let i = 0; i < 20 && insideSomething(this.world, probe); i++) probe.setPosition(new Vec2(probe.getPosition().x + (x > 0 ? 0.3 : -0.3), 0.9));
    const clear = probe.getPosition().x;
    this.world.destroyBody(probe);
    return clear;
  }

  readonly emit = (event: SimEvent): void => {
    this.events.push(event);
  };

  readonly inSights = (shooter: Stickman, facing: number = shooter.ragdoll.facing): Stickman | null => {
    const { x, y } = shooter.ragdoll.centre(), ahead = (figure: Stickman): number => facing * (figure.ragdoll.centre().x - x), away = ({ ragdoll }: Stickman): number => Math.hypot(ragdoll.centre().x - x, ragdoll.centre().y - y);
    const foes = shooter === this.stickman ? this.crew.map(({ figure }) => figure) : [this.stickman];
    return foes.filter(figure => !figure.dead && figure.action !== 'down' && ahead(figure) > 0 && ahead(figure) < SIGHT_RANGE && this.within(shooter, figure)).sort((a, b) => away(a) - away(b))[0] ?? null;
  };

  // on the same floor, or with a gun in his hand and nothing in between
  private within(shooter: Stickman, figure: Stickman): boolean {
    return this.sameFloor(shooter, figure) || (shooter.action === 'air' && figure.ragdoll.centre().y < shooter.ragdoll.centre().y) || (isGun(shooter.holding?.kind) && this.sees(shooter, figure));
  }

  sameFloor(one: Stickman, other: Stickman): boolean {
    return !this.level || Math.abs(one.ragdoll.centre().y - other.ragdoll.centre().y) < OTHER_FLOOR;
  }

  sees(one: Stickman, other: Stickman): boolean {
    const from = one.ragdoll.end('torso', 'start'), to = other.ragdoll.end('torso', 'start');
    let clear = true;
    this.world.rayCast(new Vec2(from.x, from.y), new Vec2(to.x, to.y), fixture => {
      if (fixture.isSensor() || fixture.getBody().isDynamic()) return -1;
      clear = false;
      return 0;
    });
    return clear;
  }

  downed(shooter: Stickman): Stickman | null {
    const { ragdoll } = shooter;
    const { x } = ragdoll.end('torso', 'start'), ahead = (figure: Stickman): number => ragdoll.facing * (figure.aimPoint('chest').x - x);
    return this.crew.map(({ figure }) => figure).filter(figure => figure.floored && !figure.dead && ahead(figure) > 0 && ahead(figure) < SIGHT_RANGE && (!this.level || this.sees(shooter, figure))).sort((a, b) => ahead(a) - ahead(b))[0] ?? null;
  }

  fire(gun: Item, mark: Mark | null): Stickman | null {
    const { pellets, spread, power, recoil } = ITEMS[gun.kind].fires!;
    const shooter = this.figures().find(({ holding }) => holding === gun), enemy = shooter !== undefined && shooter !== this.stickman, dodgeable = enemy && !shooter.attack?.duel;
    const close = mark !== null && Math.hypot(markedAt(mark).x - gun.position().x, markedAt(mark).y - gun.position().y) < ARMS_LENGTH ? ARMS_LENGTH : 0;
    const aim = mark !== null && this.inLine(gun, markedAt(mark), close);
    if (aim && !close) gun.aimAt(markedAt(mark));
    const muzzle = Vec2.clone(gun.muzzle()), from = Vec2.clone(gun.breech(close)), { x, y } = gun.direction();
    const hits = Array.from({ length: pellets }, (_, i) => {
      // uneven, or they would look like a rake
      const angle = pellets > 1 ? spread * Math.PI / 180 * (2 * i / (pellets - 1) - 1 + 0.3 * Math.sin(i * 2.7 + this.steps)) : 0;
      const direction = new Vec2(x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle));
      return this.trace(from, muzzle, direction, aim ? mark.figure : null, enemy, dodgeable);
    });
    this.emit({ kind: 'shot', weapon: gun.kind, x: muzzle.x, y: muzzle.y, to: point(hits[0]!.to), others: hits.slice(1).map(({ to }) => point(to)), strength: 1 });
    const struck = new Map<Stickman, { spot: Spot; body: Body }[]>();
    for (const { to, body, direction } of hits) {
      if (!body) continue;
      const victim = this.figures().find(figure => figure.ragdoll.has(body)), spot = victim && (dodgeable ? 'chest' : spotOf(victim, body, aim ? mark.spot : null));
      if (victim) struck.set(victim, [...struck.get(victim) ?? [], { spot: spot!, body }]);
      else {
        body.applyLinearImpulse(direction.mul(BULLET_IMPULSE * power), to, true);
        this.damage(body, CRATE_BULLET * power, Math.sign(direction.x) || 1);
      }
      // the walls go on above what is drawn
      if (to.y < WALL_TOP || this.level) this.emit({ kind: 'impact', x: to.x, y: to.y, strength: 1, material: materialOf(body) ?? 'concrete', ...(spot && { spot }) });
    }
    for (const [victim, wounds] of struck) {
      // the worst of them decides
      const { spot, body } = wounds.find(wound => wound.spot === 'head') ?? wounds[0]!;
      victim.shot(spot, body, gun.facing, this, power * wounds.length);
    }
    gun.body.applyAngularImpulse(gun.facing * recoil, true);
    this.ejectCasing(gun.position(), gun.facing);
    return struck.keys().next().value ?? null;
  }

  // how far one bullet gets, and what stops it
  private trace(from: Vec2, muzzle: Vec2, direction: Vec2, meant: Stickman | null, enemy: boolean, dodgeable: boolean): { to: Vec2; body: Body | null; direction: Vec2 } {
    let to = from.clone().add(direction.clone().mul(BULLET_RANGE)), body: Body | null = null;
    this.world.rayCast(from, to.clone(), (fixture, at, _normal, fraction) => {
      // the crew never hit each other
      if (enemy && this.crew.some(({ figure }) => figure.ragdoll.has(fixture.getBody()))) return -1;
      const { ragdoll } = this.stickman, his = enemy && ragdoll.has(fixture.getBody());
      // he ducked, and it only parts his hair
      if (dodgeable && fixture.getBody() === ragdoll.bodies.head) return -1;
      if ((fixture.getFilterGroupIndex() === FIGURE_GROUP && !his) || (fixture.getFilterCategoryBits() === LITTER_CATEGORY && !meant?.ragdoll.has(fixture.getBody())) || fixture.isSensor()) return -1;
      // raised fists don't stop a bullet meant for what is behind them, nor the knees of somebody on his back
      if (meant?.ragdoll.isArm(fixture.getBody()) || (meant?.floored && meant.ragdoll.legOf(fixture.getBody()))) return -1;
      to = at.clone();
      body = fixture.getBody();
      return fraction;
    });
    if (Vec2.dot(to.clone().sub(muzzle), direction) < 0) to = muzzle.clone();
    return { to, body, direction };
  }

  // a shaking hand still hits what it is all but pointing at
  private inLine(gun: Item, at: Point, close = 0): boolean {
    const from = gun.breech(close), barrel = Vec2.clone(gun.direction()), wanted = new Vec2(at.x - from.x, at.y - from.y), ahead = Vec2.dot(wanted, barrel);
    return ahead > 0 && Math.abs(Vec2.cross(wanted, barrel)) < Math.max(AIM_HELP, ahead * AIM_HELP_SLOPE);
  }

  // the spread comes from counting, so replays stay identical
  private ejectCasing({ x, y }: Point, facing: number): void {
    const n = this.steps % 5;
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y + 0.1), bullet: true, angularDamping: 1 });
    body.createFixture(new Box(CASING.length / 2, CASING.height / 2), { density: 300, friction: 0.5, restitution: 0.45, filterGroupIndex: FIGURE_GROUP, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY });
    body.setLinearVelocity(new Vec2(-facing * (0.8 + n * 0.15), 2.4 + n * 0.12));
    body.setAngularVelocity(facing * (15 + n * 4));
    madeOf(body, 'brass');
    this.casings.push(body);
    if (this.casings.length > MAX_CASINGS) {
      const oldest = this.casings.shift()!;
      this.lastThud.delete(oldest);
      this.world.destroyBody(oldest);
    }
  }

  private noteTouch(contact: Contact): void {
    if (contact.getFixtureA().isSensor() || contact.getFixtureB().isSensor()) return;
    const manifold = contact.getWorldManifold(null);
    const at = manifold?.points[0];
    if (!manifold || !at) return;
    const a = contact.getFixtureA().getBody(), b = contact.getFixtureB().getBody();
    const normal = Vec2.clone(manifold.normal), point = Vec2.clone(at);
    const approach: Touch['approach'] = [Vec2.dot(a.getLinearVelocityFromWorldPoint(point), normal), -Vec2.dot(b.getLinearVelocityFromWorldPoint(point), normal)];
    this.touches.push({ a, b, normal, at: point, approach, speed: approach[0] + approach[1] });
  }

  private feel(touch: Touch): void {
    const { a, b, speed, normal, at } = touch;
    for (const figure of this.figures()) {
      const strikers = figure.strikers();
      const striker = [a, b].find(body => strikers.has(body));
      if (!striker || speed <= (figure.attack!.phase === 'windUp' ? WIND_UP_HIT_SPEED : 0)) continue;
      this.hit(figure, strikers.get(striker)!, striker, striker === a ? b : a, { x: at.x, y: at.y }, speed, normal);
      return;
    }
    if (this.bowlOver(touch) || this.runInto(touch)) return;
    const slammed = this.figures().find(f => f.action === 'down' && (f.ragdoll.isTrunk(a) || f.ragdoll.isTrunk(b)));
    if (slammed) {
      if (speed > BODY_SLAM_SPEED) this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material: 'flesh' });
      if (speed > THROUGH_CRATE_SPEED) for (const body of [a, b]) this.damage(body, CRATE_STRENGTH, Math.sign(slammed.ragdoll.velocity().x) || 1);
      return;
    }
    if (speed < THUD_SPEED || [...this.figures(), ...this.fallen].some(f => [a, b].some(body => f.ragdoll.has(body) || f.holding?.body === body))) return;
    for (const body of [a, b]) {
      const material = materialOf(body);
      if (!body.isDynamic() || !material || this.time - (this.lastThud.get(body) ?? -1) < THUD_GAP_SECONDS) continue;
      this.lastThud.set(body, this.time);
      this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material });
    }
  }

  // a swinging bag or a flying crate hits back with whatever it carries
  private runInto({ a, b, approach, normal, at }: Touch): boolean {
    const victim = this.figures().find(figure => figure.ragdoll.has(a) || figure.ragdoll.has(b));
    if (!victim || victim.action === 'down' || victim.action === 'rise') return false;
    const [thing, speed, direction] = victim.ragdoll.has(a) ? [b, approach[1], -normal.x] : [a, approach[0], normal.x];
    const momentum = thing.getMass() * speed;
    if (!this.props.some(prop => prop.body === thing) || momentum < STAGGER_MOMENTUM) return false;
    const push = momentum / victim.ragdoll.mass, knockdown = momentum >= FLOOR_MOMENTUM;
    victim.hurt({ damage: Math.min(20, momentum / 8), launch: [1.6 * push, knockdown ? 1 + push : 0], spin: 2.5 * push, knockdown }, Math.sign(direction) || 1, this);
    this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material: materialOf(thing) ?? 'flesh' });
    return true;
  }

  // a strike that starts out already touching its target never begins a contact
  private hitTouching(): void {
    for (const figure of this.figures()) {
      const reached = figure.reached();
      if (reached) this.hit(figure, reached.strike, reached.limb, reached.figure.ragdoll.bodies.torso, reached.at, 0, new Vec2(1, 0));
      this.chop(figure);
      if (figure.attack?.phase === 'strike') this.cut(figure);
      if (figure.attack?.phase === 'strike' && figure.attack.time >= PRESSED_HIT_SECONDS) this.pressHit(figure);
    }
  }

  // a crate does not stop a blade
  private chop(attacker: Stickman): void {
    const sweep = attacker.sweeping();
    if (sweep) for (const { kind, body } of this.props) {
      const { blade, strike } = sweep;
      if (kind !== 'crate' || strike.struck.has(body) || !overlaps(blade, body)) continue;
      const at = body.getPosition(), speed = blade.getLinearVelocityFromWorldPoint(at).length();
      if (speed < CUTTING_SPEED) continue;
      strike.struck.add(body);
      this.damage(body, CRATE_STRENGTH, Math.sign(body.getPosition().x - attacker.ragdoll.centre().x) || 1);
      this.emit({ kind: 'hit', attack: strike.kind, weapon: 'sword', material: 'wood', thrown: false, x: at.x, y: at.y, strength: speed });
    }
  }

  // nobody walks or is pulled through anybody else on his feet
  private keepApart(): void {
    const hero = this.stickman, { x } = hero.ragdoll.centre();
    if (!hero.solid) return;
    for (const { figure } of this.crew) {
      const off = figure.ragdoll.centre().x - x, side = Math.sign(off) || hero.ragdoll.facing, short = PERSONAL_SPACE - Math.abs(off);
      if (short <= 0 || !figure.solid) continue;
      const closing = Math.max(0, side * (hero.ragdoll.velocity().x - figure.ragdoll.velocity().x)), push = side * (short * PARTING.gain + closing * PARTING.damping);
      hero.ragdoll.push(-hero.ragdoll.mass * push, 0);
      figure.ragdoll.push(figure.ragdoll.mass * push, 0);
    }
  }

  // a blade on its way round gets whoever is on the side it is on, as far as it reaches
  private whirl(attacker: Stickman): void {
    const whirling = attacker.whirling();
    if (!whirling) return;
    const { side, strike, blade } = whirling, from = attacker.ragdoll.end('torso', 'end').x, { y } = blade.getPosition(), { mows } = strike.move;
    const within = (x: number): boolean => side * (x - from) > 0 && side * (x - from) < WHIRL_REACH;
    for (const victim of this.figures()) {
      const { ragdoll, action, dead } = victim, { x } = ragdoll.centre();
      if (victim === attacker || dead || action === 'down' || action === 'held' || !within(x) || y > ragdoll.end('head', 'end').y + HEAD_RADIUS || (!mows && y < ragdoll.floor().height)) continue;
      this.hit(attacker, strike, blade, ragdoll.bodies.torso, { x, y: Math.max(y, ragdoll.floor().height + LIMB_RADIUS) }, WHIRL_SPEED, new Vec2(1, 0));
    }
    for (const { kind, body, size = 0 } of this.props as (Prop & { size?: number })[]) {
      const at = body.getPosition();
      if (kind !== 'crate' || strike.struck.has(body) || !within(at.x) || Math.abs(at.y - y) > size / 2) continue;
      strike.struck.add(body);
      this.damage(body, CRATE_STRENGTH, side);
      this.emit({ kind: 'hit', attack: strike.kind, weapon: 'sword', material: 'wood', thrown: false, x: at.x, y: at.y, strength: WHIRL_SPEED });
    }
  }

  // whoever comes down on a raised blade
  private impale(attacker: Stickman): void {
    const tip = attacker.awaiting();
    if (!tip) return;
    const victim = this.figures().find(({ ragdoll, action, dead }) => {
      const hips = ragdoll.end('torso', 'end'), neck = ragdoll.end('torso', 'start');
      return ragdoll !== attacker.ragdoll && !dead && action === 'air' && ragdoll.velocity().y < 0 && Math.min(hips.y, neck.y) < tip.y + LIMB_RADIUS && Math.max(hips.y, neck.y) > tip.y - LIMB_RADIUS && Math.min(Math.abs(hips.x - tip.x), Math.abs(neck.x - tip.x)) < IMPALING;
    });
    if (victim) attacker.catchOnBlade(victim, this);
  }

  private cut(attacker: Stickman): void {
    this.impale(attacker);
    this.whirl(attacker);
    for (const [blade, strike] of attacker.strikers()) for (const victim of this.figures()) {
      if (!(strike.weapon === 'sword' || strike.move.melee) || strike.landed || victim === attacker || victim.dead || victim.action === 'down' || victim.action === 'held') continue;
      const { aimedBehind, ragdoll: { facing } } = attacker;
      if (aimedBehind !== null && aimedBehind !== (facing * (victim.ragdoll.centre().x - attacker.ragdoll.centre().x) < 0)) continue;
      // somebody too close for the blade gets the hilt
      const edges = strike.move.melee && attacker.attack!.time < PRESSED_HIT_SECONDS ? [blade] : [blade, attacker.ragdoll.bodies.nearForearm];
      const bone = edges.flatMap(edge => victim.ragdoll.all().filter(body => (!strike.move.mows || victim.ragdoll.legOf(body)) && overlaps(edge, body)))[0];
      if (!bone) continue;
      const at = bone.getPosition(), speed = blade.getLinearVelocityFromWorldPoint(at).length();
      // drawing it back over his head cuts nobody
      const { x, y } = blade.getLinearVelocity(), forward = strike.move.round || x * attacker.ragdoll.facing > 0 || -y > Math.abs(x);
      if ((forward && speed > CUTTING_SPEED) || attacker.attack!.time >= PRESSED_HIT_SECONDS) this.hit(attacker, strike, blade, bone, { x: at.x, y: at.y }, speed, new Vec2(1, 0));
    }
  }

  private pressHit(figure: Stickman): void {
    for (const [body, strike] of figure.strikers()) {
      if (strike.landed) continue;
      for (let edge = body.getContactList(); edge; edge = edge.next ?? null) {
        const manifold = edge.contact.isTouching() ? edge.contact.getWorldManifold(null) : null;
        const at = manifold?.points[0];
        if (manifold && at && edge.other) this.hit(figure, strike, body, edge.other, { x: at.x, y: at.y }, 0, manifold.normal);
        if (strike.landed) break;
      }
    }
  }

  private backstage({ ragdoll }: Stickman): boolean {
    return this.crowded && !this.level && Math.abs(ragdoll.centre().x) > HIDEOUT_HALF_WIDTH;
  }

  // somebody flying takes the next man with him
  private bowlOver({ a, b, at }: Touch): boolean {
    const [one, other] = [a, b].map(body => this.crew.find(({ figure }) => figure.ragdoll.has(body))?.figure);
    if (!one || !other || one === other) return false;
    const flying = [one, other].find(f => f.action === 'down' && !f.ragdoll.lying && Math.abs(f.ragdoll.velocity().x) > BOWLING_SPEED);
    const standing = flying === one ? other : one;
    if (!flying || standing.action === 'down' || standing.action === 'rise') return false;
    // not while he waits behind the door for his entrance
    if (this.backstage(standing)) return false;
    const { x } = flying.ragdoll.velocity();
    standing.hurt({ damage: 8, launch: [Math.abs(x) * 0.5, 1.6], spin: 2, knockdown: true }, Math.sign(x), this);
    this.emit({ kind: 'thud', x: at.x, y: at.y, strength: Math.abs(x), material: 'flesh' });
    return true;
  }

  private hit(attacker: Stickman, strike: Strike, limb: Body, target: Body, at: { x: number; y: number }, speed: number, normal: Vec2Value): void {
    const { kind: attack, weapon, chain, move } = strike;
    const material = materialOf(target);
    // the floor under a kick is not a target
    if (!material || (!target.isDynamic() && Math.abs(normal.x) < 0.5)) return;
    const victim = this.figures().find(figure => figure.ragdoll.has(target));
    // what he has just cut off is not another one
    if (!victim && material === 'flesh') return;
    // the crew never hit each other
    if (victim && victim !== this.stickman && attacker !== this.stickman) return;
    if (strike.struck.has(victim ?? target)) return;
    const facing = victim && move.round ? Math.sign(victim.ragdoll.centre().x - attacker.ragdoll.centre().x) || 1 : attacker.ragdoll.facing;
    // a foot on its way up brushes his shins
    if (victim && attacker.attack!.phase === 'windUp') return;
    const { power: [forward, up] } = ATTACKS[attack];
    const blow = move.blow ?? (chain ? chainedBlow(attack) : move.rapid ? RAPID_BLOW  : ATTACKS[attack].blow), finish = move.finish ?? (chain?.last ? finishingBlow(attack) : ATTACKS[attack].finish);
    const damage = blow.damage * (weapon === 'sword' ? SWORD_DAMAGE : 1);
    const thrown = victim !== undefined && !victim.dead && victim.action !== 'down' && !blow.topples && ((move.rapid ? attacker.lastKick : this.throws(attacker, strike)) || damage >= victim.health);
    const pins = thrown && !weapon && !finish.topples && this.wallBehind(victim, facing);
    strike.struck.add(victim ?? target);
    attacker.land(strike, limb, victim?.ragdoll.bodies.torso ?? target, move.floored === undefined && victim ? victim.bodyAt(at.y) : at, pins);
    if (victim && move.floored !== undefined) victim.trodden(blow, facing);
    else if (victim) {
      const dealt = thrown ? { ...finish, ...(pins && PINNING), damage: Math.max(finish.damage, damage) } : { ...blow, damage };
      const cuts = weapon === 'sword' && attack === 'heavyPunch' && !victim.dead && !attacker.aimedBehind;
      // he keeps his arms and legs, for as long as he lives
      const piece = !cuts ? null : move.mows ? (victim === this.stickman ? null : victim.legUnder(at)) : dealt.damage >= victim.health ? 'head' : victim === this.stickman ? null : victim.limbUnder(body => overlaps(limb, body), at);
      const duel = attacker.duelWith(victim, strike, dealt.damage >= victim.health, this.headroom(victim));
      if (duel) attacker.engage(duel, victim, dealt, limb.getPosition().y, this);
      else {
        victim.hurt(dealt, facing, this, at.y);
        if (piece) victim.sever(piece, facing, this);
      }
    }
    else {
      target.applyLinearImpulse(new Vec2(facing * forward, up), new Vec2(at.x, at.y), true);
      this.damage(target, damage, facing);
    }
    this.emit({ kind: 'hit', attack, weapon, material, thrown: thrown || blow.topples === true, ...(chain?.last && thrown && { combo: chain.combo.name }), ...(victim && move.spot && { spot: move.spot }), ...at, strength: Math.max(0, speed) });
    const door = this.doors.find(d => d.body === target);
    if (!door || ATTACKS[attack].limb !== 'leg') return;
    door.kickOpen();
    this.emit({ kind: 'door', open: true, kicked: true, x: door.x, y: at.y, strength: Math.max(0, speed) });
  }

  // the first blow of a combo is one like any other
  private throws({ flurry, attack: under }: Stickman, { kind, chain, move }: Strike): boolean {
    if (move.throws && !(move.twice && under!.fired === 0)) return true;
    if (!chain || chain.step === 0) return flurry.land(kind);
    flurry.chain(kind, chain.last);
    return chain.last;
  }

  wallBehind(victim: Stickman, direction: number): boolean {
    const from = victim.ragdoll.centre();
    let wall = false;
    this.world.rayCast(new Vec2(from.x, from.y), new Vec2(from.x + direction * PIN_DISTANCE, from.y), fixture => {
      if (fixture.isSensor() || fixture.getBody().isDynamic()) return -1;
      wall = true;
      return 0;
    });
    return wall;
  }

  // the same for a foot, which can stand on a box too
  treadAt(x: number, y: number): number {
    return this.floorAt(x, y, true);
  }

  floorAt(x: number, y: number, boxes = false): number {
    let floor = -Infinity;
    this.world.rayCast(new Vec2(x, y), new Vec2(x, y - SIGHT_RANGE), (fixture, at, _normal, fraction) => {
      if (fixture.isSensor() || (fixture.getFilterCategoryBits() !== GROUND_CATEGORY && !(boxes && this.props.some(({ kind, body }) => kind === 'crate' && body === fixture.getBody())))) return -1;
      floor = at.y;
      return fraction;
    });
    return floor;
  }

  // makes up what comes next, wakes whoever waits there, and forgets what is far behind
  private explore(x: number): void {
    const stretch = this.level!.grow(x + AHEAD);
    if (stretch) this.build(stretch);
    const due = this.posts.filter(post => post.x - x < POST_DISTANCE).slice(0, Math.max(0, MOST_IN_LEVEL - this.crew.length));
    if (due.length > 0) {
      this.posts = this.posts.filter(post => !due.includes(post));
      for (const { y, ...post } of due) this.sendIn({ ...post, y: y + NECK_HEIGHT, alert: false });
    }
    const gone = (at: number): boolean => at < x - LEFT_BEHIND;
    for (const item of this.items.filter(({ held, body }) => !held && gone(body.getPosition().x))) this.clear(item);
    for (const prop of this.props.filter(({ body }) => gone(body.getPosition().x))) this.remove(prop);
    for (const { figure } of this.crew.filter(({ figure: { ragdoll } }) => gone(ragdoll.centre().x))) {
      figure.holding?.release();
      this.crew = this.crew.filter(member => member.figure !== figure);
      this.bury(figure);
    }
  }

  private build({ grounds, platforms, ledges, things, posts }: Stretch): void {
    this.posts.push(...posts);
    this.ledges.push(...ledges);
    const solid = { friction: 1, filterCategoryBits: GROUND_CATEGORY };
    for (const { from, to, y } of grounds) this.ground.createFixture(new Box((to - from) / 2, DEEP / 2, new Vec2((from + to) / 2, y - DEEP / 2)), solid);
    for (const { from, to, y, thickness } of platforms) this.ground.createFixture(new Box((to - from) / 2, thickness / 2, new Vec2((from + to) / 2, y - thickness / 2)), solid);
    // nobody sticks to the side of anything
    for (const { x, y, side, wall } of ledges) this.ground.createFixture(new Edge(new Vec2(x - side * 0.005, y - 0.02), new Vec2(x - side * 0.005, y - (wall ? DEEP / 2 : SLAB))), { ...solid, friction: 0 });
    for (const thing of things) {
      const { kind, x, y } = thing;
      if (kind === 'crate' && thing.size > CRATE) this.addCargo(x, y, thing.size);
      else if (kind === 'crate') this.addCrate(x, y + thing.size / 2, thing.size);
      else if (kind === 'ball') this.addBall(x, y + 0.25);
      else if (kind === 'bag') this.addBag(this.ground, x, y);
      else if (kind === 'door') this.addDoor(this.ground, x, y, DOORWAY_HEIGHT + 0.9);
      else this.lay(kind, x, y);
    }
  }

  private addProps(ground: Body): void {
    for (const [kind, x] of [['sword', -1.3], ['gun', 1.3], ['shotgun', 4], ['rifle', -2.4]] as const) this.lay(kind, x);
    this.addDoor(ground, -3.5);
    this.addBag(ground, 2.8);
    for (const [x, y] of [[5, 0.25], [5.6, 0.25], [5.3, 0.75]] as const) this.addCrate(x, y, 0.5);
    this.addCrate(-7, 0.25, 0.5);
    this.addBall(-5.5, 0.25);
  }

  private addBall(x: number, y: number): void {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y), angularDamping: 0.8 });
    madeOf(body, 'rubber');
    body.createFixture(new Circle(0.25), { density: 15, friction: 0.6, restitution: 0.6 });
    this.props.push({ kind: 'ball', body, radius: 0.25 });
  }

  private addHideout(ground: Body): void {
    for (const [kind, x] of [['gun', -2.4], ['shotgun', 3.4], ['rifle', -3.6]] as const) this.lay(kind, x);
    for (const x of [-HIDEOUT_HALF_WIDTH, HIDEOUT_HALF_WIDTH]) this.addDoor(ground, x);
    for (const door of this.doors) door.kickOpen();
  }

  private addDoor(ground: Body, x: number, y = 0, top = WALL_TOP): void {
    this.doors.push(new Door(this.world, x, y, top));
    const wall = (top - Door.height) / 2;
    ground.createFixture(new Box(Door.thickness / 2, wall, new Vec2(x, y + Door.height + wall)), { friction: 0 });
  }

  private addCrate(x: number, y: number, size: number): void {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y) });
    madeOf(body, 'wood');
    body.createFixture(new Box(size / 2, size / 2), { density: 40, friction: 0.5 });
    this.props.push({ kind: 'crate', body, size, strength: CRATE_STRENGTH, pushed: 1, ledges: [], serial: serialOf(x, y) });
  }

  // too heavy to move, and part of the floor for as long as it is in one piece
  private addCargo(x: number, y: number, size: number): void {
    const body = this.world.createBody({ type: 'static', position: new Vec2(x, y + size / 2) }), solid = { friction: 1, filterCategoryBits: GROUND_CATEGORY };
    madeOf(body, 'wood');
    body.createFixture(new Box(size / 2, size / 2), solid);
    const ledges = ([1, -1] as const).map((side): Ledge => ({ x: x - side * size / 2, y: y + size, side, wall: true }));
    for (const { side } of ledges) body.createFixture(new Edge(new Vec2(-side * (size / 2 + 0.005), size / 2 - 0.02), new Vec2(-side * (size / 2 + 0.005), -size / 2)), { ...solid, friction: 0 });
    this.ledges.push(...ledges);
    this.props.push({ kind: 'crate', body, size, strength: CARGO_STRENGTH, pushed: 1, ledges, serial: serialOf(x, y) });
  }

  private addBag(ground: Body, x: number, y = 0): void {
    const width = 0.4, height = 1.4, hook = { x, y: y + 3.2 };
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y + 1.15), angularDamping: 0.6 });
    madeOf(body, 'leather');
    body.createFixture(new Box(width / 2, height / 2), { density: 36, friction: 0.4 });
    this.world.createJoint(new RevoluteJoint({}, ground, body, new Vec2(hook.x, hook.y)));
    this.props.push({ kind: 'bag', body, width, height, hook });
  }
}

const point = ({ x, y }: Vec2Value): Point => ({ x, y });

// a head is a head, whatever he was aiming at. the hips and the thighs are much the same place
// tells one crate from another, the same in the same place
const serialOf = (x: number, y: number): number => Math.abs(Math.round(x * 100) * 31 + Math.round(y * 100) * 17) % 997;

function spotOf({ ragdoll }: Stickman, struck: Body, aimedAt: Spot | null): Spot {
  if (struck === ragdoll.bodies.head) return 'head';
  if (aimedAt === 'groin') return 'groin';
  return ragdoll.legOf(struck) ? 'leg' : 'chest';
}
