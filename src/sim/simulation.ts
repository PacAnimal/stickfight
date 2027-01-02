import { Keepsake } from './keepsake.ts';
import { AABB, Box, Edge, Polygon, Vec2, World, type Body, type Contact, type Fixture, type Vec2Value } from 'planck';
import { FLOOR_KICK, ATTACKS, type Blow, type Spot } from './attacks.ts';
import type { Ledge } from './climbs.ts';
import { chainedBlow, finishingBlow } from './combos.ts';
import { madeOf, materialOf, type Material, type SimEvent, type Surface } from './events.ts';
import { Fighter } from './fighter.ts';
import { mostAwake, ORDINARY, temperAt, type Temper } from './temper.ts';
import { BALL, basketball, meetRing, RING, shotAt } from './basketball.ts';
import { Grenade } from './grenade.ts';
import { CANISTER, Canister } from './canister.ts';
import { FIGURE_CATEGORY, FIGURE_GROUP, GRAVITY, OTHER_FLOOR, GROUND_CATEGORY, insideSomething, LITTER_CATEGORY, overlaps, place, type Point, LIMB, type Ragdoll } from './ragdoll.ts';
import { isClub, Door, isGun, Item, ITEMS, type ItemKind, type Runway } from './items.ts';
import { Cart, CART } from './cart.ts';
import { Escalator, heightOn, STEPS } from './escalator.ts';
import { CRATE, DOORWAY_HEIGHT, Level, LEVEL_START, SLAB, STANDING_ROOM, treads, WINDOW, type Backdrop, type Interior, type Platform, type Post, type Stage, type Stairs, type Stretch } from './level.ts';
import { HEALTH_KIT, HealthKit } from './healthKit.ts';
import { holeIn, isWired } from './piping.ts';
import { AMBUSH, Elevator, type ElevatorSound } from './elevator.ts';
import type { Ladder } from './ladders.ts';
import { crosses, Decor, DECOR, type Fire, FIRE, LAMP, Lamp, piecesOff, POWERS, PRINTER, SHORTED, type Touches } from './scenery.ts';
import { acousticsOf, loudnessOf, spread, type Glass } from './noise.ts';
import { ROOMS } from './rooms.ts';
import { Signpost } from './signpost.ts';
import { Tutorial } from './tutorial.ts';
import { HEAD_RADIUS, LIMB_RADIUS, SKELETON } from './skeleton.ts';
import { markedAt, MAX_HEALTH, NO_INPUT, CIGARETTE_SECONDS, Stickman, TAKING_REACH, type Mark, type Input, type Opening, type Strike, type Surroundings } from './stickman.ts';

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
const POST_DISTANCE = 10.5, POST_HEIGHT = 8;
const AHEAD_BELOW = 14;
const LEFT_BEHIND = 34;
const DEEP = 12;
const MAX_FALLEN_IN_LEVEL = 7;
// further up or down than this somebody is on another floor
const DROPPED_IN_LEVEL = 2.4;
const AT_REST_SPEED = 0.05;

export type Prop =
  | { kind: 'crate'; body: Body; size: number; strength: number; pushed: number; ledges: Ledge[]; serial: number; full: number }
  // a window from floor to ceiling
  | { kind: 'pane'; body: Body; width: number; size: number; strength: number; pushed: number; ledges: Ledge[]; serial: number }
  | { kind: 'ball'; body: Body; radius: number; before: Point; felt: WeakSet<object> };

// how near a blow has to be, and how fast the ball leaves, metres a second
const BALL_PLAYED = { within: 2, near: 0.16, low: 0.5, from: -0.1, to: 0.75, light: { speed: 5, up: 4.5 }, heavy: { speed: 9, up: 4 }, dribbled: 1.25 };
export const WALL_TOP = 5;

const BULLET_RANGE = 60;
const SIGHT_RANGE = 12;
const MOST_DROPPED = 8;
// a grenade: how far it reaches, how near it kills whoever it is and tears bits off him, and what it does to a room, metres. throws is m/s
const BLAST = { reach: 3.8, tears: 1.2, wrecks: 1.9, lamps: 7, throws: 8 };
// how a gun hangs in a cabinet, degrees from straight down
const LEVEL = 90;
// what a crate next to him takes when he comes down on a crowd. one under him is matchwood
const QUAKE_DAMAGE = 30;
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
// one man against a whole complex. a bullet in the head and a finishing move are as deadly as ever
const HERO_FEELS = 0.6;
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
export const NECK_HEIGHT = 1.375;
const NEXT_ENEMY_SECONDS = 3;
// how long he lies there before he can be called back, and lights up before he moves
const PASSING_SECONDS = 1.5;
export const KINDLING_SECONDS = 0.6;
const NEXT_ENEMY_DISTANCE = 8;
const MAX_FALLEN = 4;
const DROPPED_FROM = 4;
// how often the next one brings a pistol
// how far from where his head starts a bullet in it lands
const HEADSHOT_REACH = 0.5;
// How high over the floor and how fast somebody falls before he cries out, when that is over, and how long after he died he still does
const PLUMMET = { high: 2, over: 1, speed: 1.5, dead: 1 };
const GUNMAN_CHANCE = 0.15;
// or a sword
const SWORDSMAN_CHANCE = 0.15;

// What it does to somebody knocked off his feet to end up against something: nothing below a safe speed, then in step with how high a fall of that speed is.
// how near a window he stands to look out of it
const AT_WINDOW = 0.45;
const CRASHING = { floor: { safe: 5, harm: 0.7 }, wall: { safe: 3.2, harm: 0.8 }, again: 0.3 };

// approach is each one's own share of the closing speed
interface Touch { a: Body; b: Body; speed: number; approach: [a: number, b: number]; normal: Vec2; at: Vec2 }

const pairOf = (...two: [Stickman, Stickman]): string => two.map(({ number }) => number).sort((a, b) => a - b).join();

// how much of a push points up
const LIFTING_SLOPE = 0.3;
// a crate takes one heavy blow, two light ones or a few bullets. somebody thrown at it goes through
const CRATE_STRENGTH = 12;
// how far from the point of a raised blade he may come down
const IMPALING = 0.3;
// how far to either side of him something low is in the way, metres, and how high it has to be to count
const SWUNG = { behind: 0.7, ahead: 1.6, over: 1.7 };
const HEADROOM = { aside: 0.6, over: 0.05 };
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
const PANE = { width: 0.05, height: DOORWAY_HEIGHT + 0.9, strength: 1, reach: 0.4, speed: 3.2 };
// from his middle, on top of what he holds
const REACHING_GLASS = 0.6;
// what a door does to whoever it swings into, or falls on
const ROCKETED: Blow = { damage: 18, launch: [3.6, 2.4], spin: 2.4, knockdown: true };
// how near a cart somebody has to be to have anything to do with it, and to hear it
const CART_NEAR = 1.4, CART_HEARD = 10;
const RAMMED: Blow = { damage: 16, launch: [2.6, 2.2], spin: 2.6, knockdown: true };
const FOAMING_STEPS = 3;
const HUMMING_STEPS = 230;
// how near a fire it has to pass to put it out
const DOUSING = 1.3;
const CRATE_STAGES = 2;
const DOOR_SWUNG: Blow = { damage: 12, launch: [2.6, 1.2], spin: 1.6, knockdown: true };
// how near a load of shot has to be to take a door with it
const BLASTING_REACH = 5;
const DOOR_FELL: Blow = { damage: 22, launch: [1.4, 0.3], spin: 2.4, knockdown: true };
// how often somebody who runs in under a door he took down himself gets it on his head
const OWN_DOOR_CHANCE = 0.15;
const DOOR_FLEW: Blow = { damage: 40, launch: [4.6, 1.8], spin: 3.4, knockdown: true };
const LONGEST_FLIGHT = 7, RUNWAY_STEP = 0.2;
// how fast somebody has to fly through something behind him, and how hard that and a bullet is on it
const WRECKING = { speed: 2.4, body: 2, bullet: 2, thrown: 3, heavy: 2, light: 1 };
// how fast they come apart, m/s, and what a blade from above is worth
const CLASH = { near: 0.13, level: 0.9, lower: 1.7 };
const HIGH_GROUND = { least: 0.3, damage: 1.25 };
const LAMP_SWUNG = { by: 1.6, within: 3.5 };
// somebody on another floor who has heard nothing stands still until he is needed
// where it sits on the gun, from the middle of it
export const LASER = { along: 0.4, under: -0.01 };
// this near on his own floor nobody sleeps on, however many are awake
const ASLEEP = { height: 1.9, seen: 5, away: 9, meets: 6 };
// how near a blow has to be
const KNOCKED_DOWN = 0.3;
// what a grenade does to a first aid kit near it, in newton seconds
const KIT_BLOWN = { across: 1.2, up: 1.6 };
// counts more to go up a floor than along it
const UPSTAIRS = 1.4;
const distanceTo = (one: Point, other: Point): number => Math.abs(one.x - other.x) + UPSTAIRS * Math.abs(one.y - other.y);
// a noise this near him, or a cart he set going, is his unless somebody else made it. one this near a louder one is only heard as that
const OWN_NOISE = 1.5, ECHO = 1;
// so that it does not depend on what else luck decides about him
const BOMBERS = 5000;
const HOME_RUN_CHANCE = 0.45;
// slower than this it is only falling
const THROWN_SPEED = 3;

// the seed picks which moves come out
// an enemy sends in another when he dies. the hideout has a doorway at either end, and everybody who falls there stays
// level is the endless way to the right and then down, from that stage of it on, after that many buildings
export interface SimulationOptions { level?: boolean; buildings?: number; stage?: Stage; backdrop?: Backdrop; seed?: number; props?: boolean; hideout?: boolean; enemy?: { x: number; fights?: boolean } }
interface Hit { to: Vec2; body: Body | null; direction: Vec2; through: { door: Door; at: Vec2 }[] }
export interface Entrance { x: number; y?: number; alert?: boolean; fights?: boolean; runs?: boolean; health?: number; armed?: ItemKind; caution?: number; hard?: number }
export interface Rect { left: number; right: number; low: number; high: number }
// metres from him, somebody at it there keeps his turn
const HAS_BEGUN = 2;
// with this many of them in the middle of a blow nobody else begins one
const MOST_AT_IT = 3;
interface Member { figure: Stickman; mind: Fighter | null; temper: Temper; deadSeconds: number; asleep: boolean; post: Post | null }

const TOUCH = 0.1;
const touching = (at: Point): Touches => (middle, halfWidth, halfHeight) => Math.abs(at.x - middle.x) < halfWidth + TOUCH && Math.abs(at.y - middle.y) < halfHeight + TOUCH;
const within = ({ from, to, y: floor, top }: Interior, { x, y }: Point): boolean => x > from && x < to && y > floor - 0.2 && y < top;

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
  // extinguishers on the loose
  readonly canisters: Canister[] = [];
  // in a hand, in the air or on the floor
  readonly grenades: Grenade[] = [];
  readonly dropped: Keepsake[] = [];
  readonly items: Item[] = [];
  readonly doors: Door[] = [];
  readonly decor: Decor[] = [];
  readonly kits: HealthKit[] = [];
  readonly lamps: Lamp[] = [];
  readonly ledges: Ledge[] = [];
  readonly ladders: Ladder[] = [];
  readonly elevators: Elevator[] = [];
  readonly escalators: Escalator[] = [];
  readonly carts: Cart[] = [];
  readonly windows: Opening[] = [];
  readonly casings: Body[] = [];
  // everything that happened in the latest step
  events: SimEvent[] = [];
  // the loudest he was in it, metres (`loudnessOf`)
  noise = 0;
  // who made what, while he does it, and all of that this step
  private making: Stickman | null = null;
  private readonly made = new Map<SimEvent, Stickman>();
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
  readonly tutorial: Tutorial | null = null;
  private posts: Post[] = [];
  readonly ground: Body;
  private readonly frozen = new Set<Stickman>();
  // which two are squeezing past each other, and in which step they last did
  private readonly squeezing = new Map<string, number>();
  private readonly seed: number;
  private deadSeconds = 0;
  private readonly died = new WeakMap<Stickman, number>();
  private readonly plummeting = new WeakSet<Stickman>();
  private readonly lastCrash = new WeakMap<Stickman, number>();
  private called = false;
  private kindled = 0;
  private pressed: Input = NO_INPUT;
  private touches: Touch[] = [];
  private readonly lastThud = new Map<Body, number>();

  constructor({ level = false, buildings, stage, backdrop, props = !level, hideout = false, enemy, seed = 1 }: SimulationOptions = {}) {
    this.seed = seed;
    const ground = this.ground = this.world.createBody();
    madeOf(ground, 'concrete');
    const w = level ? Infinity : hideout ? HIDEOUT_HALF_WIDTH + HIDEOUT_OUTSIDE : ARENA_HALF_WIDTH;
    this.halfWidth = w;
    if (level) {
      this.level = new Level(seed, buildings, stage, backdrop);
      this.addEnd(ground, LEVEL_START, -1);
    } else {
      ground.createFixture(new Box(w + 5, 1, new Vec2(0, -1)), { friction: 1, filterCategoryBits: GROUND_CATEGORY });
      for (const side of [-1, 1]) this.addEnd(ground, side * w, side);
    }
    const { x, y } = backdrop?.start ?? { x: 0, y: 0 };
    this.stickman = new Stickman(this.world, { x, y: y + NECK_HEIGHT }, { seed });
    this.crowded = hideout || level;
    this.loot = hideout ? [] : this.items;
    if (level) {
      this.stickman.feels = HERO_FEELS;
      this.explore(x);
      this.signpost = new Signpost(this);
      if (!backdrop) this.tutorial = new Tutorial(this);
    }
    if (hideout) {
      this.addHideout(ground);
      this.balcony = BALCONY;
      this.build({ platforms: [BALCONY], ledges: [{ x: BALCONY.to, y: BALCONY.y, side: -1, wall: false }] });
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
      if ((a.getUserData() === LIMB && b.getUserData() === LIMB) || this.entangled(contact) || this.lifts(contact) || this.pries(contact) || this.rollsOver(contact) || this.throughGlass(contact) || this.clearsStep(contact)) contact.setEnabled(false);
    });
  }

  // somebody up to his elbow in somebody else
  private entangled(contact: Contact): boolean {
    const [a, b] = [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()];
    return this.figures().some(({ attack, ragdoll }) => {
      const duel = attack?.duel, foe = duel?.foe.ragdoll;
      return duel?.plan.gory && foe && ((ragdoll.has(a) && foe.has(b)) || (ragdoll.has(b) && foe.has(a)));
    });
  }

  // a foot on its way to somebody further up or down the stairs does not catch on a step
  private clearsStep(contact: Contact): boolean {
    const [a, b] = [contact.getFixtureA(), contact.getFixtureB()], step = a.getUserData() === STEPS ? a : b.getUserData() === STEPS ? b : null;
    if (!step) return false;
    const limb = (step === a ? b : a).getBody();
    return this.figures().some(({ ragdoll, kicksOver }) => kicksOver && KICKING_LEG.some(bone => ragdoll.bodies[bone] === limb));
  }

  // wheels take the slope, not the steps
  // a grenade goes through where the glass of a door was
  private throughGlass(contact: Contact): boolean {
    const [a, b] = [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()];
    const door = this.doors.find(({ body }) => body === a || body === b), grenade = door && this.grenades.find(({ body }) => body === a || body === b);
    return grenade !== undefined && door!.shattered && door!.inGlass(grenade.body.getPosition().y - door!.y);
  }

  // getting up under a crate somebody stands on, he does not throw it and him into the air
  private pries(contact: Contact): boolean {
    const [a, b] = [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()];
    const crate = this.props.find((prop): prop is Extract<Prop, { kind: 'crate' }> => prop.kind === 'crate' && (prop.body === a || prop.body === b));
    // what stands still stays as solid as the floor
    if (!crate || !crate.body.isDynamic()) return false;
    const other = crate.body === a ? b : a, rising = this.figures().find(({ action, ragdoll }) => action === 'rise' && ragdoll.has(other));
    if (!rising) return false;
    // somebody stands on it if one of his feet touches its top
    const { x, y } = crate.body.getPosition(), half = crate.size / 2;
    const onTop = (ragdoll: Ragdoll): boolean => (['nearFoot', 'farFoot'] as const).some(foot => {
      const at = ragdoll.end(foot, 'end');
      return Math.abs(at.x - x) < half + 0.1 && Math.abs(at.y - (y + half)) < 0.12;
    });
    return this.figures().some(figure => figure !== rising && figure.afoot && onTop(figure.ragdoll));
  }

  private rollsOver(contact: Contact): boolean {
    const [a, b] = [contact.getFixtureA(), contact.getFixtureB()], steps = a.getUserData() === STEPS ? b : b.getUserData() === STEPS ? a : null;
    return steps !== null && this.carts.some(({ body }) => body === steps.getBody());
  }

  // two people on their feet only push each other sideways. one who gets up or jumps right next to the other would take him along
  private lifts(contact: Contact): boolean {
    const [a, b] = [contact.getFixtureA(), contact.getFixtureB()];
    if (a.getFilterCategoryBits() !== FIGURE_CATEGORY || b.getFilterCategoryBits() !== FIGURE_CATEGORY) return false;
    // one of them sliding along the floor goes under the other
    const on = (fixture: Fixture): Stickman | undefined => this.figures().find(({ ragdoll }) => ragdoll.has(fixture.getBody()));
    if ([a, b].some(fixture => on(fixture)?.action === 'slide') && [a, b].every(fixture => on(fixture)?.afoot || on(fixture)?.action === 'slide')) return true;
    // whoever skids to turn round passes the arms of the other enemies, and they his
    const arm = (fixture: Fixture): boolean => this.figures().some(({ ragdoll }) => ARMS.some(bone => ragdoll.bodies[bone] === fixture.getBody()));
    if ((arm(a) || arm(b)) && this.crew.some(({ figure: { action, ragdoll } }) => action === 'skid' && [a, b].some(fixture => ragdoll.has(fixture.getBody()))) && ![a, b].some(fixture => this.stickman.ragdoll.has(fixture.getBody()))) return true;
    const [one, other] = [on(a), on(b)], him = one === this.stickman || other === this.stickman;
    if (!one?.afoot || !other?.afoot) return !him && one !== undefined && other !== undefined && this.squeezes(one, other);
    // whoever walks squeezes past the other enemies, or he takes them along
    if (!him && (one.action === 'walk' || other.action === 'walk')) {
      this.squeezing.set(pairOf(one, other), this.steps);
      return true;
    }
    contact.setFriction(0);
    return Math.abs(contact.getWorldManifold(null)?.normal.y ?? 0) >= LIFTING_SLOPE;
  }

  // off the ground in the middle of another enemy, he gets clear of him before they feel each other
  private squeezes(one: Stickman, other: Stickman): boolean {
    const pair = pairOf(one, other);
    const passes = one.takingOff || other.takingOff || (this.squeezing.get(pair) ?? -Infinity) >= this.steps - 1;
    if (passes) this.squeezing.set(pair, this.steps);
    return passes;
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
    this.made.clear();
    this.touches = [];
    if (this.departed && (Object.keys(input) as (keyof Input)[]).some(key => input[key] && !this.pressed[key])) this.called = true;
    this.pressed = input;
    this.by(this.stickman, () => this.stickman.update(input, STEP, this));
    const turns = this.turns();
    for (const { figure, mind, asleep } of this.crew) if (!asleep) this.by(figure, () => figure.update(mind?.think(figure, this.stickman, this, STEP, turns.has(figure)) ?? NO_INPUT, STEP, this));
    this.replaceDead();
    if (this.level) this.explore(this.stickman.ragdoll.centre().x);
    if (this.events.some(e => e.kind === 'door' && !e.open)) for (const figure of this.figures()) figure.ragdoll.giveWay();
    this.keepCount();
    this.stepDoors();
    this.stepRooms();
    this.stepCanisters();
    this.stepCarts();
    this.stepItems();
    this.keepApart();
    const flying = new Map(this.figures().filter(({ dead, action }) => !dead && (action === 'down' || action === 'pinned')).map(figure => [figure, point(figure.ragdoll.velocity())]));
    this.world.step(STEP, VELOCITY_ITERATIONS, POSITION_ITERATIONS);
    this.steps++;
    this.stepElevators();
    this.stepEscalators();
    this.stickman.ragdoll.untangle();
    for (const { figure, asleep } of this.crew) if (!asleep) figure.ragdoll.untangle();
    for (const item of this.items) if (item.body.isActive()) item.skim();
    for (const touch of this.touches) {
      this.crash(touch, flying);
      this.feel(touch);
    }
    this.hitTouching();
    this.landThrows();
    this.puncture();
    this.wreck();
    this.stepBalls();
    this.stepKits();
    this.stepCabinets();
    this.stepGrenades();
    this.stepKeepsakes();
    this.breakCrates();
    this.signpost?.update(this, STEP);
    this.cryOut();
    this.noise = Math.max(0, ...this.events.filter(event => this.madeBy(event) === this.stickman).map(loudnessOf));
    this.tutorial?.update(this, STEP);
    if (this.level) this.listen();
  }

  // whatever is emitted meanwhile is his doing
  private by<T>(maker: Stickman | null, does: () => T): T {
    const was = this.making;
    this.making = maker;
    try {
      return does();
    } finally {
      this.making = was;
    }
  }

  private madeBy(event: SimEvent): Stickman | null {
    const maker = this.made.get(event);
    if (maker) return maker;
    const { ragdoll } = this.stickman, near = ({ x, y }: Point): boolean => Math.hypot(x - event.x, y - event.y) < OWN_NOISE;
    return near(ragdoll.centre()) || this.carts.some(cart => cart.sentBy === ragdoll && near(cart.body.getPosition())) ? this.stickman : null;
  }

  // what is heard of those who die, and of those who are knocked off something
  private cryOut(): void {
    for (const figure of this.figures()) {
      const { ragdoll, dead, action } = figure, { x, y } = ragdoll.centre(), at = { ...point(ragdoll.end('head', 'start')), strength: 0 };
      if (!dead) this.died.delete(figure);
      else if (!this.died.has(figure)) {
        this.died.set(figure, this.time);
        this.emit({ kind: 'death', how: ragdoll.lost.includes('head') ? 'beheaded' : this.events.some(event => event.kind === 'impact' && event.spot === 'head' && Math.hypot(event.x - at.x, event.y - at.y) < HEADSHOT_REACH) ? 'headshot' : 'other', ...at });
      }
      const knocked = (action === 'down' || action === 'hurt') && this.time - (this.died.get(figure) ?? this.time) < PLUMMET.dead && !ragdoll.lost.includes('head'), high = y - this.floorAt(x, y);
      if (high < PLUMMET.over) this.plummeting.delete(figure);
      else if (knocked && high > PLUMMET.high && ragdoll.velocity().y < -PLUMMET.speed && !this.plummeting.has(figure)) {
        this.plummeting.add(figure);
        this.emit({ kind: 'plummet', ...at });
      }
    }
  }

  // from 0 to 1, for the nth of something
  private luck(n: number): number {
    return (this.seed * 7919 + n * 104729) * 48271 % 2147483647 / 2147483647;
  }

  lay(kind: ItemKind, x: number, y = 0): Item {
    const item = new Item(this.world, kind, x, this.luck(this.items.length), y);
    this.items.push(item);
    return item;
  }

  ballBy({ ragdoll }: Stickman): boolean {
    const { x } = ragdoll.centre(), floor = ragdoll.floor().height;
    return this.props.some(({ kind, body }) => kind === 'ball' && Math.abs(body.getPosition().y - floor) < BALL_PLAYED.low && inFront((body.getPosition().x - x) * ragdoll.facing));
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
    if (!crate || !breaks(crate)) return;
    crate.strength -= damage;
    crate.pushed = direction;
    if (crate.kind === 'crate' && crate.strength > 0) this.chip(crate, damage);
  }

  private chip({ body, size, serial, pushed, strength, full }: Crate, damage: number): void {
    const { x, y } = body.getPosition(), direction = pushed < 0 ? -1 : 1, off = piecesOff(1 - strength / full, CRATE_STAGES) > piecesOff(1 - (strength + damage) / full, CRATE_STAGES);
    this.emit({ kind: 'chip', what: 'crate', off, x, y, width: size, height: size, direction, serial: serial + this.steps, strength: damage });
  }

  // once nothing in the step needs them any more
  private breakCrates(): void {
    for (const crate of this.props.filter(breaks).filter(({ strength }) => strength <= 0)) {
      const { body, size, pushed, serial } = crate, { x, y } = body.getPosition();
      if (crate.kind === 'pane') this.emit({ kind: 'wreck', what: 'pane', x, y, width: crate.width, height: size, direction: pushed, serial, strength: 3 });
      else this.emit({ kind: 'smash', x, y, size, angle: body.getAngle(), direction: pushed, strength: body.getLinearVelocity().length() });
      this.remove(crate);
    }
  }

  private remove(prop: Prop): void {
    this.lastThud.delete(prop.body);
    if (breaks(prop)) for (const ledge of prop.ledges) this.ledges.splice(this.ledges.indexOf(ledge), 1);
    this.world.destroyBody(prop.body);
    this.props.splice(this.props.indexOf(prop), 1);
  }

  // an empty gun in the face
  private landThrows(): void {
    for (const item of this.items) {
      if (!item.thrower) continue;
      const { x, y } = item.position(), velocity = item.body.getLinearVelocity().clone();
      const { thrown: { blow, reach, jumps, heavy }, bounce } = ITEMS[item.kind];
      const victim = this.figures().find(({ ragdoll, dead, action }) => {
        const near = (at: Point): boolean => Math.hypot(at.x - x, at.y - y) < reach;
        // the crew never hit each other
        if (ragdoll !== this.stickman.ragdoll && item.thrower !== this.stickman.ragdoll) return false;
        return ragdoll !== item.thrower && !dead && action !== 'down' && (near(ragdoll.bodies.head.getPosition()) || (heavy && near(ragdoll.spine(0.35))));
      });
      if (victim) {
        victim.hurt(blow, Math.sign(velocity.x) || 1, this, y);
        // back off his head, and something heavy drops where it hit
        item.body.setLinearVelocity(new Vec2(-bounce * velocity.x, jumps));
        this.emit({ kind: 'hit', attack: 'lightPunch', weapon: item.kind, material: 'flesh', thrown: heavy === true, spot: 'head', x, y, strength: velocity.length() });
      }
      const door = heavy && !victim && this.doors.find(it => !it.open && Math.abs(it.x - x) < reach && y > it.y && y < it.y + Door.height);
      if (door) this.batter(door, this.figures().find(({ ragdoll }) => ragdoll === item.thrower) ?? null, velocity.x < 0 ? -1 : 1, { y, strength: velocity.length() }, 2);
      if (victim || door || velocity.length() < THROWN_SPEED) item.thrower = null;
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

  sendIn({ x, y = NECK_HEIGHT, alert = true, fights = true, runs = false, health = MAX_HEALTH, armed, caution = 1, hard }: Entrance): Stickman {
    this.met++;
    const figure = new Stickman(this.world, { x, y }, { number: this.met, group: FIGURE_GROUP - this.met, guard: true, seed: this.seed });
    if (x > this.stickman.ragdoll.centre().x) figure.ragdoll.turn();
    figure.health = figure.fullHealth = health;
    if (this.crowded) figure.ragdoll.joinCrowd();
    if (armed) {
      figure.take(this.lay(armed, x, y - NECK_HEIGHT));
    }
    const temper = hard === undefined ? { ...ORDINARY, caution } : temperAt(hard);
    if (this.luck(this.met + BOMBERS) < temper.bombs) figure.grenades = 1;
    this.crew.push({ figure, temper, mind: fights ? new Fighter(alert, runs, temper, this.luck(this.met)) : null, deadSeconds: 0, asleep: false, post: null });
    return figure;
  }

  // the nearest man on either side fights, the others wait for an opening
  private turns(): Set<Stickman> {
    // nobody spoils a good kill
    if (this.stickman.untouchable || this.stickman.attack?.duel || this.stickman.doomed || this.stickman.attack?.strikes[0]?.move.touches) return new Set();
    const { x } = this.stickman.ragdoll.centre();
    const gap = (figure: Stickman): number => figure.ragdoll.centre().x - x;
    const ready = this.crew.map(({ figure }) => figure).filter(figure => !figure.helpless && !figure.clinging && this.sameFloor(figure, this.stickman)).sort((a, b) => Math.abs(gap(a)) - Math.abs(gap(b)));
    // and whoever has a gun and a clear view of him from another floor, or a scope to see him through
    const lookout = this.crew.map(({ figure }) => figure).filter(figure => this.overlooks(figure)).sort((a, b) => Math.abs(gap(a)) - Math.abs(gap(b))).slice(0, 1);
    // whoever has begun finishes it, also with somebody squeezing past him
    const next = [...[-1, 1].flatMap(side => {
      const there = ready.filter(figure => gap(figure) * side >= 0);
      return there.find(figure => figure.attack && Math.abs(gap(figure)) < HAS_BEGUN) ?? there[0] ?? [];
    }), ...lookout];
    return new Set(ready.filter(figure => figure.attack).length < MOST_AT_IT ? next : next.filter(figure => figure.attack));
  }

  // how many of his own stand between them
  ahead(one: Stickman): number {
    const { x } = this.stickman.ragdoll.centre(), off = one.ragdoll.centre().x - x;
    return this.crew.filter(({ figure, asleep }) => {
      const gap = figure.ragdoll.centre().x - x;
      return figure !== one && !asleep && !figure.dead && gap * off > 0 && Math.abs(gap) < Math.abs(off) && this.sameFloor(figure, one);
    }).length;
  }

  private overlooks(figure: Stickman): boolean {
    const free = figure.rung ? figure.oneHander !== null : !figure.clinging && (figure.holding?.kind === 'sniper' || !this.sameFloor(figure, this.stickman));
    return free && isGun(figure.holding?.kind) && !figure.holding!.spent && !figure.helpless && this.sees(figure, this.stickman);
  }

  private keepCount(): void {
    this.stickman.wary = false;
    if (this.crew.length === 0) return;
    const { x } = this.stickman.ragdoll.centre(), gaps = this.crew.map(({ figure }) => this.sameFloor(figure, this.stickman) ? Math.abs(figure.ragdoll.centre().x - x) : Infinity);
    this.stickman.flurry.pass(STEP, Math.min(...gaps));
    this.stickman.wary = this.crew.some(({ figure }, i) => !figure.dead && gaps[i]! < WARY_DISTANCE);
    for (const [i, { figure }] of this.crew.entries()) {
      figure.flurry.pass(STEP, gaps[i]!);
      figure.wary = !this.stickman.dead && gaps[i]! < WARY_DISTANCE;
    }
  }

  // dead, and waiting for somebody to press a key
  get departed(): boolean {
    return this.deadSeconds > PASSING_SECONDS && !this.called;
  }

  // a key pressed since he died does it too
  resurrect(): void {
    this.called ||= this.departed;
  }

  // he gets another go when he asks for it, they send somebody else
  private replaceDead(): void {
    this.deadSeconds = this.stickman.dead && !this.stickman.doomed ? this.deadSeconds + STEP : 0;
    if (this.called) {
      if (this.kindled === 0) this.emit({ kind: 'revived', ...point(this.stickman.ragdoll.centre()), strength: 0 });
      this.kindled += STEP;
      if (this.kindled > KINDLING_SECONDS) this.bringBack();
    }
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
    this.called = false;
    this.kindled = this.deadSeconds = 0;
    if (stickman.ragdoll.lost.length === 0) return stickman.revive();
    this.fallen.push(stickman);
    this.stickman = new Stickman(this.world, this.comingBackAt(stickman.ragdoll.centre()), { seed: this.seed + this.met });
    this.stickman.running = stickman.running;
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

  // the lowest edge over whatever he swings, from behind his back to the far end of it
  ceiling({ ragdoll }: Stickman): number {
    const { x } = ragdoll.centre();
    return this.lowestOver(x - ragdoll.facing * SWUNG.behind, x + ragdoll.facing * SWUNG.ahead, ragdoll.floor().height, SWUNG.over);
  }

  // over him and to either side, also something as thin as the wall over a door
  headroom({ ragdoll }: Stickman): number {
    const { x } = ragdoll.centre();
    return this.lowestOver(x - HEADROOM.aside, x + HEADROOM.aside, ragdoll.floor().height, HEADROOM.over);
  }

  // how high over the floor the lowest thing is between there and there, of those higher than that
  private lowestOver(from: number, to: number, floor: number, over: number): number {
    const edge = new AABB();
    let lowest = Infinity;
    this.world.queryAABB(new AABB(new Vec2(Math.min(from, to), floor + over), new Vec2(Math.max(from, to), floor + DROPPED_IN_LEVEL)), fixture => {
      fixture.getShape().computeAABB(edge, fixture.getBody().getTransform(), 0);
      const { y } = edge.lowerBound;
      if (fixture.getBody().isStatic() && !fixture.isSensor() && y > floor + over) lowest = Math.min(lowest, y - floor);
      return true;
    });
    return lowest;
  }

  roomOn({ x, y, side }: Ledge): { over: number; ahead: number } {
    const steps = Array.from({ length: 6 }, (_, i) => 0.2 + i * 0.3), level = (step: number): boolean => Math.abs(this.floorAt(x + side * step, y + 0.5) - y) < 0.05, end = steps.findIndex(step => !level(step));
    let ahead = end < 0 ? Infinity : steps[end]!;
    this.world.rayCast(new Vec2(x + side * 0.05, y + 0.5), new Vec2(x + side * 2, y + 0.5), (fixture, at, _normal, fraction) => {
      if (!fixture.getBody().isStatic() || fixture.isSensor()) return -1;
      ahead = Math.min(ahead, side * (at.x - x));
      return fraction;
    });
    return { over: Math.min(...[0.2, 0.6, 1].map(step => this.roomAbove(x + side * step, y))), ahead };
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
    const heard = event.kind === 'step' || event.kind === 'land' ? { ...event, surface: this.surfaceAt(event, event.material) } : event;
    this.events.push(heard);
    if (this.making) this.made.set(heard, this.making);
  };

  // what he walks on there. only rungs are steel, and only crates are wood
  surfaceAt({ x, y }: Point, material: Material): Surface {
    if (material === 'steel') return 'rung';
    if (material === 'wood') return 'crate';
    if (!this.level) return 'floor';
    if (this.level.flights.some(({ from, to, low, high }) => x > from && x < to && y > low + 0.05 && y < high + 0.2)) return 'stairs';
    const room = this.roomAt({ x, y });
    return room ? ROOMS[room.theme].floor : 'street';
  }

  private roomAt(at: Point): Interior | undefined {
    return this.level?.interiors.find(room => within(room, at));
  }

  // what is in the picture, if anybody is drawing one
  framed: Rect | null = null;

  readonly inSights = (shooter: Stickman, facing: number = shooter.ragdoll.facing): Stickman | null => {
    const { x, y } = shooter.ragdoll.centre(), ahead = (figure: Stickman): number => facing * (figure.ragdoll.centre().x - x), away = ({ ragdoll }: Stickman): number => Math.hypot(ragdoll.centre().x - x, ragdoll.centre().y - y);
    const foes = shooter === this.stickman ? this.crew.map(({ figure }) => figure) : [this.stickman];
    return foes.filter(figure => !figure.dead && figure.action !== 'down' && this.shown(shooter, figure) && ahead(figure) > 0 && ahead(figure) < SIGHT_RANGE && this.within(shooter, figure)).sort((a, b) => away(a) - away(b))[0] ?? null;
  };

  // he aims at nobody whom the player cannot see
  private shown(shooter: Stickman, { ragdoll }: Stickman): boolean {
    const { framed } = this, { x, y } = ragdoll.centre();
    return !framed || shooter !== this.stickman || (x > framed.left && x < framed.right && y > framed.low && y < framed.high);
  }

  // on the same floor, or with a gun in his hand and nothing in between
  private within(shooter: Stickman, figure: Stickman): boolean {
    return this.sameFloor(shooter, figure) || (shooter.action === 'air' && figure.ragdoll.centre().y < shooter.ragdoll.centre().y) || (isGun(shooter.holding?.kind) && this.sees(shooter, figure));
  }

  sameFloor(one: Stickman, other: Stickman): boolean {
    return !this.level || Math.abs(one.ragdoll.centre().y - other.ragdoll.centre().y) < OTHER_FLOOR;
  }

  // a head over the edge of something is enough
  sees(one: Stickman, other: Stickman): boolean {
    if (one.riding || other.riding) return false;
    const from = one.ragdoll.end('torso', 'start');
    return this.open(from, other.ragdoll.end('torso', 'start')) || this.open(from, other.ragdoll.end('head', 'end'));
  }

  // the nearest window he would have a clear view from, and whether there is glass in it, when he has none where he is
  lookout(one: Stickman, other: Stickman): { x: number; glazed: boolean } | null {
    if (this.sees(one, other)) return null;
    const from = one.ragdoll.end('torso', 'start'), to = other.ragdoll.end('torso', 'start');
    const panes = this.panes().map(pane => ({ ...pane, glazed: true }));
    const openings = [...panes, ...this.windows.filter(({ x, low }) => !panes.some(pane => pane.x === x && Math.abs(pane.low - low) < 0.1)).map(one => ({ ...one, glazed: false }))];
    const { x, glazed } = openings.filter(({ x, low, high }) => (x - from.x) * (x - to.x) < 0 && from.y > low && from.y < high && this.open(from, { x, y: from.y }, true) && this.open({ x: x + Math.sign(from.x - x) * AT_WINDOW, y: from.y }, to, true)).sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))[0] ?? {};
    return x === undefined ? null : { x, glazed: glazed! };
  }

  // the windows from floor to ceiling that are still there
  private panes(): Glass[] {
    return this.props.flatMap(prop => prop.kind === 'pane' ? [{ x: prop.body.getPosition().x, low: prop.body.getPosition().y - prop.size / 2, high: prop.body.getPosition().y + prop.size / 2 }] : []);
  }

  // nothing solid in between, or only a door without its glass
  open(from: Point, to: Point, glass = false): boolean {
    let clear = true;
    this.world.rayCast(new Vec2(from.x, from.y), new Vec2(to.x, to.y), (fixture, at) => {
      const door = this.doors.find(({ body }) => body === fixture.getBody());
      if (glass && materialOf(fixture.getBody()) === 'glass') return -1;
      if (door ? door.open || (door.shattered && door.inGlass(at.y - door.y)) : fixture.isSensor() || fixture.getBody().isDynamic()) return -1;
      clear = false;
      return 0;
    });
    return clear;
  }

  downed(shooter: Stickman): Stickman | null {
    const { ragdoll } = shooter;
    const { x } = ragdoll.end('torso', 'start'), ahead = (figure: Stickman): number => ragdoll.facing * (figure.aimPoint('chest').x - x);
    return this.crew.map(({ figure }) => figure).filter(figure => figure.action === 'down' && !figure.dead && this.shown(shooter, figure) && ahead(figure) > 0 && ahead(figure) < SIGHT_RANGE && (!this.level || this.sees(shooter, figure))).sort((a, b) => ahead(a) - ahead(b))[0] ?? null;
  }

  fire(gun: Item, mark: Mark | null): Stickman | null {
    const { pellets, spread, power, pierces = false, harm, passes } = ITEMS[gun.kind].fires!;
    const shooter = this.figures().find(({ holding }) => holding === gun), enemy = shooter !== undefined && shooter !== this.stickman, dodgeable = enemy && !shooter.attack?.duel;
    const close = mark !== null && Math.hypot(markedAt(mark).x - gun.position().x, markedAt(mark).y - gun.position().y) < ARMS_LENGTH ? ARMS_LENGTH : 0;
    const aim = mark !== null && this.inLine(gun, markedAt(mark), close);
    if (aim && !close) gun.aimAt(markedAt(mark));
    const muzzle = Vec2.clone(gun.muzzle()), from = Vec2.clone(gun.breech(close)), { x, y } = gun.direction();
    const shots = Array.from({ length: pellets }, (_, i) => {
      // uneven, or they would look like a rake
      const angle = pellets > 1 ? spread * Math.PI / 180 * (2 * i / (pellets - 1) - 1 + 0.3 * Math.sin(i * 2.7 + this.steps)) : 0;
      const direction = new Vec2(x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle));
      return this.trace(from, muzzle, direction, aim ? mark.figure : null, enemy, dodgeable, pierces, pellets > 1);
    });
    const hits = passes === undefined || enemy ? shots : this.passing(from, muzzle, shots[0]!, pierces);
    this.emit({ kind: 'shot', weapon: gun.kind, x: muzzle.x, y: muzzle.y, to: point(passes === undefined ? hits[0]!.to : hits.at(-1)!.to), others: (passes === undefined ? hits.slice(1) : []).map(({ to }) => point(to)), strength: 1 });
    const struck = new Map<Stickman, { spot: Spot; body: Body }[]>();
    for (const { to, body, direction, through } of hits) {
      for (const { door, at } of through) {
        if (!door.inGlass(at.y - door.y)) door.holes.push(at.y - door.y);
        this.breakGlass(door, gun.facing, at.y - door.y);
        this.emit({ kind: 'impact', x: at.x, y: at.y, strength: 1, material: 'wood' });
      }
      if (!body) continue;
      const stopped = this.doors.find(it => it.body === body);
      if (stopped) this.breakGlass(stopped, gun.facing, to.y - stopped.y);
      const victim = this.figures().find(figure => figure.ragdoll.has(body)), spot = victim && (dodgeable ? 'chest' : spotOf(victim, body, aim ? mark.spot : null));
      if (victim) struck.set(victim, [...struck.get(victim) ?? [], { spot: spot!, body }]);
      else {
        body.applyLinearImpulse(direction.mul(BULLET_IMPULSE * power), to, true);
        this.damage(body, CRATE_BULLET * power, Math.sign(direction.x) || 1);
      }
      // the walls go on above what is drawn
      if (to.y < WALL_TOP || this.level) this.emit({ kind: 'impact', x: to.x, y: to.y, strength: 1, material: materialOf(body) ?? 'concrete', ...(spot && { spot }) });
    }
    const door = pellets > 1 && this.doors.find(({ body, open }) => !open && hits.some(hit => hit.body === body && Vec2.distance(hit.to, muzzle) < BLASTING_REACH));
    if (door) this.kickIn(door, shooter ?? null, gun.facing, { y: muzzle.y, strength: 8, blasted: true });
    let left = 1;
    for (const [victim, wounds] of struck) {
      // the worst of them decides
      const { spot, body } = wounds.find(wound => wound.spot === 'head') ?? wounds[0]!;
      victim.shotWith = shooter === this.stickman ? gun.kind : null;
      victim.shot(spot, body, Math.sign(gun.direction().x) || gun.facing, this, power * wounds.length, harm && (victim === this.stickman ? harm.him : left < 1 ? passes!.harm * left : harm.them));
      left *= passes?.left ?? 1;
    }
    this.ejectCasing(gun.position(), gun.facing);
    return struck.keys().next().value ?? null;
  }

  // the red dot he can run from, while somebody has him in his scope
  laser(figure: Stickman): { from: Point; to: Point } | null {
    if (!figure.scoping) return null;
    const gun = figure.holding!, along = Vec2.clone(gun.direction()), { x, y } = gun.position(), from = new Vec2(x + along.x * LASER.along + gun.facing * along.y * LASER.under, y + along.y * LASER.along - gun.facing * along.x * LASER.under);
    return { from: point(from), to: point(this.trace(from, from, along, null, true, false, false, false).to) };
  }

  // the same bullet out of everybody it goes through, until something else stops it
  private passing(from: Vec2, muzzle: Vec2, first: Hit, pierces: boolean): Hit[] {
    const hits = [first], passed: Stickman[] = [];
    for (;;) {
      const { body, direction } = hits.at(-1)!, victim = body && this.figures().find(figure => figure.ragdoll.has(body));
      if (!victim) return hits;
      passed.push(victim);
      const next = this.trace(from, muzzle, direction, null, false, false, pierces, false, passed), doors = hits.flatMap(({ through }) => through.map(({ door }) => door));
      hits.push({ ...next, through: next.through.filter(({ door }) => !doors.includes(door)) });
    }
  }

  // how far one bullet gets, and what stops it
  private trace(from: Vec2, muzzle: Vec2, direction: Vec2, meant: Stickman | null, enemy: boolean, dodgeable: boolean, pierces: boolean, blasts: boolean, passed: Stickman[] = []): Hit {
    const doors: { door: Door; at: Vec2; fraction: number }[] = [];
    let to = from.clone().add(direction.clone().mul(BULLET_RANGE)), body: Body | null = null, reached = 1;
    this.world.rayCast(from, to.clone(), (fixture, at, _normal, fraction) => {
      const door = this.doors.find(it => !it.open && it.body === fixture.getBody());
      // a shotgun close by takes the whole door
      if (door?.shattered && door.inGlass(at.y - door.y) && !(blasts && Vec2.distance(at, muzzle) < BLASTING_REACH)) return -1;
      if (door && pierces) {
        doors.push({ door, at: at.clone(), fraction });
        return -1;
      }
      if (passed.some(({ ragdoll: his }) => his.has(fixture.getBody()))) return -1;
      // the crew never hit each other
      if (enemy && this.crew.some(({ figure }) => figure.ragdoll.has(fixture.getBody()))) return -1;
      const { ragdoll } = this.stickman, his = enemy && ragdoll.has(fixture.getBody());
      if (his && this.stickman.untouchable) return -1;
      // he ducked, and it only parts his hair
      if (dodgeable && fixture.getBody() === ragdoll.bodies.head) return -1;
      if ((fixture.getFilterGroupIndex() === FIGURE_GROUP && !his) || (fixture.getFilterCategoryBits() === LITTER_CATEGORY && !meant?.ragdoll.has(fixture.getBody())) || fixture.isSensor()) return -1;
      // up close it starts behind the muzzle, where somebody else may be
      if (meant && !meant.ragdoll.has(fixture.getBody()) && Vec2.dot(at.clone().sub(muzzle), direction) < 0) return -1;
      // raised fists don't stop a bullet meant for what is behind them, nor the knees of somebody on his back
      if (meant?.ragdoll.isArm(fixture.getBody()) || (meant?.floored && meant.ragdoll.legOf(fixture.getBody()))) return -1;
      to = at.clone();
      body = fixture.getBody();
      return reached = fraction;
    });
    if (Vec2.dot(to.clone().sub(muzzle), direction) < 0) to = muzzle.clone();
    return { to, body, direction, through: doors.filter(({ fraction }) => fraction < reached) };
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

  // all of him counts, whichever part of him gets there first
  private crash({ a, b, normal, at }: Touch, flying: Map<Stickman, Point>): void {
    for (const [figure, { x, y }] of flying) {
      const side = figure.ragdoll.has(a) ? 1 : figure.ragdoll.has(b) ? -1 : 0, thing = side > 0 ? b : a;
      if (side === 0 || !thing.isStatic() || materialOf(thing) === 'glass' || this.time - (this.lastCrash.get(figure) ?? -1) < CRASHING.again) continue;
      const speed = side * (x * normal.x + y * normal.y), { safe, harm } = CRASHING[Math.abs(normal.y) > 0.5 ? 'floor' : 'wall'];
      if (speed <= safe) continue;
      this.lastCrash.set(figure, this.time);
      // his trunk is heard anyway
      if (!figure.ragdoll.isTrunk(side > 0 ? a : b)) this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material: 'flesh' });
      figure.crashed(harm * (speed * speed - safe * safe) * figure.feels);
    }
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
      const grenade = this.grenades.find(one => one.body === body);
      if (grenade) {
        grenade.land();
        this.emit({ kind: 'grenade', does: 'bounce', x: at.x, y: at.y, strength: speed });
        continue;
      }
      const item = this.items.find(thing => thing.body === body)?.kind;
      this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material, ...(item && { item }) });
    }
  }

  // a flying crate hits back with whatever it carries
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
    if (sweep) for (const { body } of this.props.filter(breaks)) {
      const { blade, strike } = sweep;
      if ( strike.struck.has(body) || !overlaps(blade, body)) continue;
      const at = body.getPosition(), speed = blade.getLinearVelocityFromWorldPoint(at).length();
      if (speed < CUTTING_SPEED) continue;
      strike.struck.add(body);
      this.damage(body, CRATE_STRENGTH, Math.sign(body.getPosition().x - attacker.ragdoll.centre().x) || 1);
      this.emit({ kind: 'hit', attack: strike.kind, weapon: 'sword', material: 'wood', thrown: false, x: at.x, y: at.y, strength: speed });
    }
  }

  // nobody walks or is pulled through anybody else on his feet
  private keepApart(): void {
    const hero = this.stickman, { x, y } = hero.ragdoll.centre();
    if (!hero.solid) return;
    for (const { figure } of this.crew) {
      const off = figure.ragdoll.centre().x - x, side = Math.sign(off) || hero.ragdoll.facing, short = PERSONAL_SPACE - Math.abs(off);
      if (short <= 0 || !figure.solid || Math.abs(figure.ragdoll.centre().y - y) > OTHER_FLOOR) continue;
      const closing = Math.max(0, side * (hero.ragdoll.velocity().x - figure.ragdoll.velocity().x)), push = side * (short * PARTING.gain + closing * PARTING.damping);
      hero.ragdoll.push(-hero.ragdoll.mass * push, 0);
      figure.ragdoll.push(figure.ragdoll.mass * push, 0);
    }
  }

  quake({ ragdoll }: Stickman, reach: number): void {
    const { x, y } = ragdoll.end('torso', 'end'), blow = {};
    for (const { body } of this.props.filter(breaks)) {
      const at = body.getPosition();
      if (Math.abs(at.x - x) < reach && Math.abs(at.y - y) < 1) this.damage(body, Math.abs(at.x - x) < reach / 2 ? Infinity : QUAKE_DAMAGE, Math.sign(at.x - x) || 1);
    }
    for (const thing of this.decor) if (Math.abs(thing.middle.x - x) < reach && Math.abs(thing.middle.y - y) < 1.2) this.strike(thing, WRECKING.light, Math.sign(thing.middle.x - x) || 1, blow);
    for (const lamp of this.lamps) if (Math.abs(lamp.bulb.x - x) < 2 * reach && Math.abs(lamp.bulb.y - y) < 4) lamp.push(Math.sign(lamp.bulb.x - x) || 1);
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
    for (const { body, size } of this.props.filter(breaks)) {
      const at = body.getPosition();
      if ( strike.struck.has(body) || !within(at.x) || Math.abs(at.y - y) > size / 2) continue;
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

  // two blades that meet stop each other, and nobody gets cut
  private crossSwords(attacker: Stickman): boolean {
    if (!attacker.swinging) return false;
    const foe = this.figures().find(figure => (figure === this.stickman) !== (attacker === this.stickman) && figure.swinging && figure.ragdoll.facing !== attacker.ragdoll.facing), at = foe && crossing(attacker.holding!.body, foe.holding!.body, ITEMS.sword.length / 2);
    if (!at) return false;
    this.clash(attacker, foe, at);
    return true;
  }

  // whoever stands lower gives way more
  private clash(attacker: Stickman, foe: Stickman, at: Point): void {
    const lower = attacker.higher > 0 ? foe : foe.higher > 0 ? attacker : null;
    for (const [one, other] of [[attacker, foe], [foe, attacker]] as const) one.rebound(other, one === lower ? CLASH.lower : CLASH.level);
    this.emit({ kind: 'clash', ...at, strength: 3 });
  }

  private cut(attacker: Stickman): void {
    if (this.crossSwords(attacker)) return;
    this.impale(attacker);
    this.whirl(attacker);
    for (const [blade, strike] of attacker.strikers()) for (const victim of this.figures()) {
      if (!(strike.weapon === 'sword' || strike.move.melee) || strike.landed || victim === attacker || victim.dead || victim.action === 'down' || victim.action === 'held') continue;
      const { aimedBehind, ragdoll: { facing } } = attacker;
      if (aimedBehind !== null && aimedBehind !== (facing * (victim.ragdoll.centre().x - attacker.ragdoll.centre().x) < 0)) continue;
      // somebody too close for the blade gets the hilt
      const edges = strike.move.melee && attacker.attack!.time < PRESSED_HIT_SECONDS ? [blade] : [blade, attacker.ragdoll.bodies.nearForearm];
      const bone = edges.flatMap(edge => victim.ragdoll.all().filter(body => (!strike.move.mows || victim.ragdoll.legOf(body)) && (!strike.move.scoops || victim.ragdoll.isGroin(body)) && overlaps(edge, body)))[0];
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
    this.by(attacker, () => this.strikeWith(attacker, strike, limb, target, at, speed, normal));
  }

  private strikeWith(attacker: Stickman, strike: Strike, limb: Body, target: Body, at: { x: number; y: number }, speed: number, normal: Vec2Value): void {
    const { kind: attack, weapon, chain, move, touch } = strike;
    const material = materialOf(target);
    // a long swing that starts above the door is still meant for the door
    const under = target === this.ground && isClub(weapon) && this.doors.find(({ open, x, y, top }) => !open && Math.abs(at.x - x) < Door.thickness && at.y > y && at.y < y + top);
    if (under) return this.hit(attacker, strike, limb, under.body, { x: at.x, y: under.y + Door.height * 0.8 }, speed, new Vec2(1, 0));
    // nor is a step in front of somebody further up or down the stairs
    if (attacker.uneven !== 0 && (target === this.ground || this.escalators.some(escalator => escalator.moves(target)))) return;
    // the floor under a kick is not a target
    if (!material || (!target.isDynamic() && Math.abs(normal.x) < 0.5)) return;
    const victim = this.figures().find(figure => figure.ragdoll.has(target));
    // what he has just cut off is not another one
    if (!victim && material === 'flesh') return;
    // the crew never hit each other
    if (victim && victim !== this.stickman && attacker !== this.stickman) return;
    if (victim?.untouchable || strike.struck.has(victim ?? target)) return;
    const facing = victim && (move.round || touch) ? Math.sign(victim.ragdoll.centre().x - attacker.ragdoll.centre().x) || 1 : attacker.ragdoll.facing;
    // a foot on its way up brushes his shins, a wall, a door or a crate, which would fly off before the kick gets there
    const door = this.doors.find(({ body }) => body === target), loose = this.loose().includes(target);
    if ((victim || door || loose || !target.isDynamic()) && (attacker.attack!.phase === 'windUp' || (victim && attacker.early(move)))) return;
    if (victim && weapon === 'sword' && !touch && !victim.dead && victim.fends(attacker)) {
      const blade = victim.holding!.position();
      return this.clash(attacker, victim, { x: (at.x + blade.x) / 2, y: (at.y + blade.y) / 2 });
    }
    const { power: [forward, up] } = ATTACKS[attack];
    const blow = touch?.blow ?? (touch && !strike.last ? chainedBlow(attack) : undefined) ?? move.blow ?? (chain ? chainedBlow(attack) : move.rapid ? RAPID_BLOW  : ATTACKS[attack].blow), finish = move.finish ?? (chain?.last ? finishingBlow(attack) : ATTACKS[attack].finish);
    const damage = blow.damage * (weapon === 'sword' ? SWORD_DAMAGE * (attacker.higher > HIGH_GROUND.least ? HIGH_GROUND.damage : 1) : 1) * (victim?.feels ?? 1);
    const thrown = victim !== undefined && !victim.dead && victim.action !== 'down' && !blow.topples && ((touch ? strike.last && !touch.blow : move.rapid ? attacker.lastKick : this.throws(attacker, strike)) || damage >= victim.health);
    const pins = thrown && !weapon && !finish.topples && this.wallBehind(victim, facing);
    strike.struck.add(victim ?? target);
    attacker.land(strike, limb, victim?.ragdoll.bodies.torso ?? target, move.floored === undefined && victim ? victim.bodyAt(at.y) : at, pins);
    if (victim && move.floored !== undefined) victim.trodden({ ...blow, damage }, facing);
    else if (victim) {
      const dealt = thrown ? { ...finish, ...(pins && PINNING), damage: Math.max(finish.damage * victim.feels, damage) } : { ...blow, damage };
      const cuts = weapon === 'sword' && attack === 'heavyPunch' && !victim.dead && !attacker.aimedBehind;
      // he keeps his arms and legs, for as long as he lives
      const piece = !cuts ? null : move.mows ? (victim === this.stickman ? null : victim.legUnder(at)) : dealt.damage >= victim.health ? 'head' : victim === this.stickman ? null : victim.limbUnder(body => overlaps(limb, body), at);
      const homer = move.homers === true && dealt.damage >= victim.health && !victim.dead && victim !== this.stickman && this.luck(this.steps) < HOME_RUN_CHANCE;
      const duel = touch || this.obstructed(attacker, victim) ? null : attacker.duelWith(victim, strike, dealt.damage >= victim.health, this.headroom(victim));
      if (duel) attacker.engage(duel, victim, dealt, limb.getPosition().y, this);
      else {
        victim.hurt(dealt, facing, this, at.y);
        // the first of two only opens him up
        if (move.halves && victim.dead && victim.ragdoll.lost.length === 0) victim.halve(this);
        else if ((piece ?? homer) && (victim.dead || !move.twice || attacker.attack!.fired > 0)) victim.sever(piece ?? 'head', facing, this, piece ? undefined : 'knocked');
      }
    }
    else {
      target.applyLinearImpulse(new Vec2(facing * forward, up), new Vec2(at.x, at.y), true);
      // a blow that is worse in the right place is only that to people
      this.damage(target, weapon ? damage : Math.min(damage, ATTACKS[attack].blow.damage), facing);
    }
    this.emit({ kind: 'hit', attack, weapon, material, thrown: thrown || blow.topples === true, ...(chain?.last && thrown && { combo: chain.combo.name }), ...(victim && (touch?.spot ?? move.spot ?? move.scoops) && { spot: touch?.spot ?? move.spot ?? 'groin' }), ...(blow.clonks && { clonks: true as const }), ...at, strength: Math.max(0, speed) });
    if (!door) return;
    const way = attacker.ragdoll.centre().x < door.x ? 1 : -1, kick = { y: at.y, strength: Math.max(0, speed) };
    if (ATTACKS[attack].limb === 'leg') this.kickIn(door, attacker, way, kick);
    else if (isClub(weapon) && !(move.twice && attacker.attack!.fired > 0)) this.batter(door, attacker, way, kick, attack === 'heavyPunch' ? 2 : 1);
  }

  // the glass goes first, then the door
  private batter(door: Door, by: Stickman | null, way: 1 | -1, blow: { y: number; strength: number }, weight: number): void {
    if (!this.breakGlass(door, way) && door.batter(weight)) this.kickIn(door, by, way, blow);
  }

  private breakGlass(door: Door, direction: number, up?: number): boolean {
    if (!door.shatter(up)) return false;
    const { low, high } = Door.glass;
    this.emit({ kind: 'wreck', what: 'pane', x: door.x, y: door.y + Door.height * (low + high) / 2, width: 0.1, height: Door.height * (high - low), direction, serial: door.serial, strength: 3 });
    return true;
  }

  // away from the boot or the gun, into whoever stands behind it
  private kickIn(door: Door, by: Stickman | null, way: 1 | -1, blow: { y: number; strength: number; blasted?: true }): void {
    if (door.barred) return this.emit({ kind: 'thud', x: door.x, y: blow.y, strength: 6, material: 'wood' });
    if (blow.blasted) this.breakGlass(door, way);
    door.kickOpen(way, this.runway(door, way), blow.blasted ? blow.y - door.y : null);
    if (door.fallen) door.felledBy = by;
    this.emit({ kind: 'door', open: true, kicked: true, direction: way, x: door.x, ...blow, ...(door.fallen && { torn: true as const }) });
    if (!door.fallen) for (const victim of this.behind(door, by)) {
      const { x } = victim.ragdoll.centre();
      if (way * (x - door.x) < 0 || way * (x - door.x) > Door.width + LIMB_RADIUS || Math.abs(victim.ragdoll.floor().height - door.y) > 1) continue;
      victim.hurt(DOOR_SWUNG, way, this);
      this.emit({ kind: 'thud', x, y: victim.ragdoll.centre().y, strength: 5, material: 'flesh' });
    }
  }

  // boards and all
  unbar(door: Door): void {
    const { x, y, barred } = door;
    if (!barred) return;
    door.barred = null;
    for (const up of [0.4, 1, 1.6]) this.emit({ kind: 'smash', x: x + barred * 0.3, y: y + up, size: 0.4, angle: up, direction: barred, strength: 5 });
  }

  // the clear way for a door that comes off
  private runway(door: Door, way: number): Runway {
    const solid = (y: number): number => {
      let clear = Infinity;
      this.world.rayCast(new Vec2(door.x, y), new Vec2(door.x + way * LONGEST_FLIGHT, y), (fixture, _at, _normal, fraction) => {
        const body = fixture.getBody();
        if (body === door.body || fixture.isSensor() || !(fixture.getFilterCategoryBits() === GROUND_CATEGORY || body === this.ground || fixture.getUserData() === STEPS || this.props.some(prop => prop.body === body) || this.doors.some(other => other.body === body))) return -1;
        clear = fraction * LONGEST_FLIGHT;
        return fraction;
      });
      return clear;
    };
    let level = 0;
    while (level < LONGEST_FLIGHT && Math.abs(this.floorAt(door.x + way * (level + RUNWAY_STEP), door.y + 0.5) - door.y) < 0.05) level += RUNWAY_STEP;
    return { wall: Math.min(...[0.15, 0.8, 1.6].map(up => solid(door.y + up))), level };
  }

  // the crew never hurt each other, not even with a door
  private behind(door: Door, by: Stickman | null): Stickman[] {
    return this.figures().filter(figure => figure !== by && figure.action !== 'down' && !figure.dead && !figure.attack?.duel && figure.action !== 'held' && (figure === this.stickman || by === this.stickman || door.fallen !== null));
  }

  private stepDoors(): void {
    for (const door of this.doors) {
      if (door.step(STEP)) this.emit({ kind: 'doorFall', x: door.middle, y: door.y, way: door.way, strength: 6 });
      if (door.fallen) for (const victim of this.behind(door, null)) {
        if (!door.falls(victim.ragdoll)) continue;
        const blow = door.fallen.hole === null ? DOOR_FELL : DOOR_FLEW, own = door.felledBy === victim;
        if (own && this.luck(this.steps) > OWN_DOOR_CHANCE) continue;
        if (own) victim.blunder(blow, door.way, this);
        else victim.hurt(blow, door.way, this);
        this.emit({ kind: 'thud', ...point(victim.ragdoll.end('head', 'end')), strength: 6, material: 'flesh' });
      }
    }
  }

  private stepRooms(): void {
    const at = this.stickman.ragdoll.centre();
    for (const thing of this.decor) thing.step(STEP);
    this.burn(at);
    for (const lamp of this.lamps) if (lamp.step(STEP, at)) this.emit({ kind: 'lampOn', ...lamp.bulb, strength: 1 });
    for (const { kind, broken, middle: { x, y }, serial } of this.decor) if (kind === 'printer' && !broken) {
      const rounds = (this.time + serial * 0.31) / PRINTER.seconds;
      if (Math.floor(rounds) !== Math.floor(rounds - STEP / PRINTER.seconds) && Math.hypot(x - at.x, y - at.y) < PRINTER.heard) this.emit({ kind: 'print', x, y, strength: 1 });
    }
    for (const thing of this.decor) if (thing.kind === POWERS && thing.broken) this.shortOut(thing, at);
  }

  // a spurt now and then, longer or shorter apart by its own luck
  private shortOut(thing: Decor, at: Point): void {
    const { middle, serial } = thing, { width, height } = DECOR[POWERS];
    if (Math.hypot(middle.x - at.x, middle.y - at.y) > SHORTED.heard || (thing.shorted -= STEP) > 0) return;
    thing.shorted = SHORTED.seconds + SHORTED.varies * (this.luck(this.steps + serial) - 0.5);
    this.emit({ kind: 'shed', what: 'sparks', ...middle, width, height, direction: this.luck(this.steps * 3 + serial) < 0.5 ? -1 : 1, serial: serial + this.steps, shorting: true, strength: 1 });
  }

  // until there is nothing left of it, or somebody puts it out
  private burn(at: Point): void {
    const crackles = (fire: Fire): void => {
      if (fire.step(STEP) && !fire.out && Math.hypot(fire.x - at.x, fire.y - at.y) < FIRE.heard) this.emit({ kind: 'fire', what: 'crackle', x: fire.x, y: fire.y, strength: 1 });
    };
    for (const thing of this.decor) if (thing.fire) {
      crackles(thing.fire);
      if (!thing.fire.out) continue;
      thing.fire = null;
      if (!thing.broken) this.strike(thing, Infinity, thing.direction, {});
    }
  }

  get fires(): Fire[] {
    return this.decor.flatMap(({ fire }) => fire ?? []);
  }

  private catchesFire(serial: number): boolean {
    return this.luck(this.steps * 7 + serial) < FIRE.chance;
  }

  // whether that was the end of it
  private strike(thing: Decor, strength: number, way: number, blow?: object, weapon?: ItemKind | null): boolean {
    const { kind, hits, middle, serial, fallen: { length: pieces } } = thing, ended = thing.take(strength, way, blow), { direction } = thing, { width, height, sheds } = DECOR[kind], by = weapon ? { by: weapon } : {};
    if (kind === POWERS && thing.hits > hits) this.power(thing);
    if (sheds && thing.hits > hits) this.emit({ kind: 'shed', what: sheds, ...middle, width, height, direction, serial: serial + hits, strength });
    if (thing.hits > hits && !ended && strength > 0) this.emit({ kind: 'chip', what: kind, ...by, off: thing.fallen.length > pieces, ...middle, width, height, direction, serial: serial + hits, strength });
    if (ended) this.emit({ kind: 'wreck', what: kind, ...by, ...middle, width, height, direction, serial, strength });
    // whatever breaks open an extinguisher sets it loose
    if (ended && thing.steel) this.canisters.push(new Canister(this.world, middle, direction, serial));
    return ended;
  }

  private stepCanisters(): void {
    for (const canister of this.canisters) {
      canister.step(STEP);
      const { x, y } = canister.body.getPosition(), { at, drift } = canister.nozzle, way = Math.sign(canister.body.getLinearVelocity().x) || 1;
      if (canister.burning && this.steps % FOAMING_STEPS === 0) this.emit({ kind: 'foam', ...at, drift, strength: 0 });
      for (const victim of this.figures()) {
        if (victim.dead || victim.action === 'down' || victim.action === 'held' || victim.attack?.duel || !canister.hits(victim.ragdoll)) continue;
        victim.hurt(ROCKETED, way, this, y);
        this.emit({ kind: 'thud', x, y, strength: 7, material: 'flesh' });
      }
      // what it was made for
      if (canister.burning) for (const thing of this.decor) if (thing.fire && Math.hypot(thing.fire.x - x, thing.fire.y - y) < DOUSING) thing.fire = null;
      if (canister.burning) for (const thing of this.decor) if (!thing.steel && thing.near({ x, y }, 0)) this.strike(thing, WRECKING.heavy, way, canister);
    }
  }

  // hands push them, blows send them off, and they go through whatever is in the way
  private stepCarts(): void {
    for (const cart of this.carts.filter(({ body }) => body.isActive())) this.by(this.figures().find(({ ragdoll }) => ragdoll === cart.sentBy) ?? null, () => this.rollCart(cart));
    for (const cart of this.carts.filter(({ strength }) => strength <= 0)) {
      this.emit({ kind: 'wreck', what: 'cart', ...point(cart.body.getPosition()), width: CART.width, height: CART.height, direction: cart.direction, serial: cart.serial, strength: 3 });
      this.world.destroyBody(cart.body);
      this.carts.splice(this.carts.indexOf(cart), 1);
    }
  }

  // whatever it meets, and whatever that makes of it
  private rollCart(cart: Cart): void {
    const at = point(cart.body.getPosition()), { ragdoll: hero } = this.stickman;
    for (const figure of this.figures()) {
      const { ragdoll, attack, action } = figure, { x: speed } = ragdoll.velocity(), off = at.x - ragdoll.end('torso', 'end').x;
      if (figure.riding || Math.abs(off) > CART_NEAR || Math.abs(ragdoll.end('torso', 'end').y - at.y) > CART.height) continue;
      // in front of him, or behind him with a blow that goes round, and always away from him
      const reaches = ({ move }: Strike): boolean => off * ragdoll.facing > 0 || Boolean(move.spins ?? move.round ?? move.whirls);
      const struck = attack?.phase === 'strike' && !attack.duel ? attack.strikes.find(strike => reaches(strike) && !cart.felt.has(strike) && figure.nears(strike, at, CART.struck)) : undefined;
      if (struck) {
        const heavy = struck.kind.startsWith('heavy') || struck.weapon !== null, away = Math.sign(off);
        cart.felt.add(struck);
        cart.shove(away * (heavy ? CART.heavy : CART.light), heavy ? 0.8 : 0, ragdoll);
        this.dent(cart, heavy ? WRECKING.heavy : WRECKING.light, away, struck.weapon);
      }
      else if (action === 'walk' && off * ragdoll.facing > 0 && Math.abs(off) < CART.ahead && speed * ragdoll.facing > 0.3 && cart.speed * ragdoll.facing < Math.abs(speed)) cart.push(speed * CART.leads, ragdoll);
      else if (!figure.dead && action !== 'down' && action !== 'held' && !attack?.duel && cart.rams(ragdoll)) {
        figure.hurt(RAMMED, cart.direction, this, at.y);
        cart.slow(CART.through);
        this.emit({ kind: 'cart', does: 'ram', ...at, strength: Math.abs(cart.speed) });
      }
    }
    if (Math.abs(cart.speed) > CART.wrecks) {
      for (const thing of this.decor) if (!cart.through.has(thing) && thing.near(at, 0)) {
        cart.through.add(thing);
        this.strike(thing, WRECKING.heavy, cart.speed);
        cart.slow(CART.slowed);
      }
      for (const { kind, body } of this.props) if (kind === 'pane' && Math.abs(body.getPosition().x - at.x) < CART.width / 2 + 0.12 && Math.abs(body.getPosition().y - at.y) < DOORWAY_HEIGHT) this.damage(body, PANE.strength, Math.sign(cart.speed));
    }
    for (const { from, to } of this.rounds()) if (crosses(from, to, at, CART.width / 2, CART.height / 2)) this.dent(cart, WRECKING.light, to.x - from.x);
    if (cart.rattle(STEP) && Math.hypot(hero.centre().x - at.x, hero.centre().y - at.y) < CART_HEARD) this.emit({ kind: 'cart', does: 'roll', ...at, strength: Math.abs(cart.speed) });
  }

  private dent(cart: Cart, damage: number, direction: number, by?: ItemKind | null): void {
    if (!cart.take(damage, direction)) this.emit({ kind: 'chip', what: 'cart', ...(by && { by }), off: false, ...point(cart.body.getPosition()), width: CART.width, height: CART.height, direction: cart.direction, serial: cart.serial + cart.hits, strength: damage });
  }

  // a blow or a bullet only knocks one down
  private stepKits(): void {
    for (const kit of this.kits) {
      const landed = kit.step();
      kit.settled((x, y) => this.floorAt(x, y, true));
      if (landed > 0) this.emit({ kind: 'thud', ...kit.at, strength: landed, material: 'steel' });
      const middle = { x: kit.at.x, y: kit.at.y + HEALTH_KIT.height / 2 };
      if (kit.hangs && (this.events.some(event => event.kind === 'hit' && kit.near(event, KNOCKED_DOWN)) || [...this.rounds()].some(({ from, to }) => crosses(from, to, middle, HEALTH_KIT.width / 2, HEALTH_KIT.height / 2)))) kit.hangs = false;
    }
  }

  unhook({ ragdoll }: Stickman): Item | null {
    const { x } = ragdoll.centre(), { height } = ragdoll.floor(), i = this.decor.findIndex(({ kind, broken, x: at, floor }) => kind === 'extinguisher' && !broken && Math.abs(at - x) < TAKING_REACH && Math.abs(floor - height) < 0.5);
    if (i < 0) return null;
    const [{ middle }] = this.decor.splice(i, 1) as [Decor], item = this.lay('extinguisher', middle.x, middle.y);
    item.prop(middle);
    return item;
  }

  cabinetBy(figure: Stickman): Decor | null {
    return this.withinReach(figure, this.decor, one => !one.broken && (one.holds !== null || one.grenades > 0))[0] ?? null;
  }

  smash(cabinet: Decor, direction: number): void {
    this.strike(cabinet, WRECKING.heavy, direction);
  }

  stash(figure: Stickman): Decor | null {
    return this.withinReach(figure, this.decor, ({ broken, grenades }) => broken && grenades > 0)[0] ?? null;
  }

  medicine(figure: Stickman): Decor | null {
    return this.withinReach(figure, this.decor, ({ pills }) => pills > 0)[0] ?? null;
  }

  // whatever he can take with his hands where he stands, nearest first
  private withinReach<T extends Decor | { body: Body }>({ ragdoll }: Stickman, things: readonly T[], wanted: (one: T) => boolean = () => true): T[] {
    const { x, y } = ragdoll.end('torso', 'end'), at = (one: T): Point => 'middle' in one ? one.middle : one.body.getPosition(), off = (one: T): number => Math.abs(at(one).x - x);
    return things.filter(one => wanted(one) && off(one) < TAKING_REACH && Math.abs(at(one).y - y) < 1).sort((a, b) => off(a) - off(b));
  }

  duds(figure: Stickman): Grenade[] {
    return this.withinReach(figure, this.grenades, one => !one.live);
  }

  pocket(grenade: Grenade): void {
    this.grenades.splice(this.grenades.indexOf(grenade), 1);
    this.lastThud.delete(grenade.body);
    this.world.destroyBody(grenade.body);
  }

  pull(by: Stickman): Grenade {
    const grenade = new Grenade(this.world, by.ragdoll.end('nearForearm', 'end'));
    grenade.pull(by);
    this.grenades.push(grenade);
    return grenade;
  }

  keepsakes(figure: Stickman): Keepsake[] {
    return this.withinReach(figure, this.dropped);
  }

  loses(kind: Keepsake['kind'], at: Point, velocity: Point, burnt?: number): void {
    this.dropped.push(new Keepsake(this.world, kind, at, velocity, burnt));
    if (this.dropped.length > MOST_DROPPED) this.puts(this.dropped[0]!);
  }

  puts(keepsake: Keepsake): void {
    this.dropped.splice(this.dropped.indexOf(keepsake), 1);
    this.world.destroyBody(keepsake.body);
  }

  private stepKeepsakes(): void {
    for (const one of this.dropped.filter(({ kind }) => kind === 'cigarette')) if ((one.burnt += STEP) > CIGARETTE_SECONDS) this.puts(one);
  }

  private stepGrenades(): void {
    for (const figure of this.figures()) if (figure.dead) for (; figure.grenades > 0; figure.grenades--) {
      const grenade = new Grenade(this.world, figure.ragdoll.centre());
      grenade.fly({ x: figure.ragdoll.velocity().x / 2 + (figure.grenades - 2) * 0.7, y: 1.2 }, 4);
      this.grenades.push(grenade);
    }
    for (const grenade of this.grenades) {
      const { by, body } = grenade;
      if (by && (by.helpless || by.dead || by.armless)) by.fumble();
      else if (by) grenade.carry(by.ragdoll.end('nearForearm', 'end'));
      const at = point(body.getPosition()), { x: speed } = body.getLinearVelocity();
      if (Math.abs(speed) > PANE.speed) this.shatterAhead(at, Math.sign(speed), PANE.reach);
      // and through the glass of a door
      if (Math.abs(speed) > PANE.speed) for (const door of this.doors) if (!door.open && (door.x - at.x) * speed > 0 && Math.abs(door.x - at.x) < PANE.reach) this.breakGlass(door, Math.sign(speed), at.y - door.y);
    }
    for (const grenade of this.grenades.filter(one => one.step(STEP))) {
      const at = point(grenade.body.getPosition());
      grenade.by?.fumble();
      this.pocket(grenade);
      this.by(grenade.thrower, () => this.explode(at));
    }
  }

  // walls and shut doors are cover, people and furniture are not
  private explode(at: Point): void {
    const from = { x: at.x, y: at.y + 0.12 }, off = ({ x, y }: Point): number => Math.hypot(x - at.x, y - at.y), way = (x: number): 1 | -1 => x < at.x ? -1 : 1;
    this.emit({ kind: 'explosion', ...at, strength: 20 });
    for (const member of this.crew) if (member.asleep && off(member.figure.ragdoll.centre()) < BLAST.reach) this.rouse(member, true);
    for (const figure of this.figures()) {
      const { ragdoll } = figure, parts = [ragdoll.centre(), ragdoll.end('head', 'end'), ragdoll.end('torso', 'end'), ragdoll.end('nearShin', 'end')].map(point).filter(part => off(part) < 0.2 || this.open(from, part));
      const nearest = Math.min(...parts.map(off));
      if (this.frozen.has(figure) || nearest > BLAST.reach) continue;
      figure.blast(Math.min(1, (BLAST.reach - nearest) / (BLAST.reach - BLAST.tears)), way(ragdoll.centre().x), this);
    }
    const reached = (body: Body): boolean => off(body.getPosition()) < BLAST.reach, wrecked = (body: Body): boolean => off(body.getPosition()) < BLAST.wrecks;
    // what breaks is worn down where it stands, and everything else loose is thrown about
    const breakable = this.props.filter(breaks).map(({ body }) => body);
    for (const body of breakable.filter(reached)) this.damage(body, wrecked(body) ? Infinity : QUAKE_DAMAGE, way(body.getPosition().x));
    for (const cart of this.carts.filter(({ body }) => reached(body))) {
      cart.shove(0);
      this.dent(cart, wrecked(cart.body) ? CART.strength : WRECKING.heavy, way(cart.body.getPosition().x));
    }
    for (const body of this.loose().filter(body => reached(body) && !breakable.includes(body))) this.toss(body, at);
    for (const escalator of this.escalators) if (!escalator.halted && this.near(escalator, at)) {
      escalator.halt();
      this.emit({ kind: 'escalator', does: 'halt', ...at, strength: 5 });
      this.emit({ kind: 'shed', what: 'sparks', ...at, width: 1.4, height: 0.4, direction: way(at.x + 1), serial: this.steps, strength: 3 });
    }
    for (const thing of this.decor) {
      const { middle, broken, serial } = thing;
      if (broken || off(middle) > BLAST.reach || !this.open(from, middle)) continue;
      const ended = this.strike(thing, off(middle) < BLAST.wrecks ? Infinity : WRECKING.heavy, way(middle.x), {});
      if (!ended && thing.catches(() => true) && this.catchesFire(serial)) thing.ignite();
    }
    for (const lamp of this.lamps) if (!lamp.broken && off(lamp.bulb) < BLAST.lamps) {
      if (off(lamp.bulb) < BLAST.reach && this.open(from, lamp.bulb)) this.popLamp(lamp, lamp.bulb.x - at.x);
      else lamp.push(2 * way(lamp.bulb.x));
    }
    for (const kit of this.kits) if (off(kit.at) < BLAST.reach) {
      kit.hangs = false;
      kit.push(way(kit.at.x) * KIT_BLOWN.across, KIT_BLOWN.up);
    }
    for (const door of this.doors) if (!door.open && !door.fallen && Math.abs(door.x - at.x) < BLAST.wrecks && at.y > door.y - 0.2 && at.y < door.y + Door.height) {
      this.unbar(door);
      this.kickIn(door, null, way(door.x), { y: at.y, strength: 8, blasted: true });
    }
  }

  private toss(body: Body, at: Point): void {
    const { x, y } = body.getPosition(), far = Math.hypot(x - at.x, y - at.y), speed = BLAST.throws * (1 - far / BLAST.reach);
    body.setAwake(true);
    body.setLinearVelocity(new Vec2((x < at.x ? -1 : 1) * speed, speed * 0.7));
    body.setAngularVelocity(speed * 2);
  }

  // with the glass gone it falls out
  // he goes wherever the car does
  private stepElevators(): void {
    for (const elevator of this.elevators) {
      const { lift } = elevator, emit = (does: ElevatorSound, y: number): void => this.emit({ kind: 'elevator', does, x: lift.x, y: y + 1, strength: 0 });
      this.spring(elevator, emit);
      const { y: before } = elevator;
      elevator.step(STEP, emit);
      const { arrived } = elevator;
      for (const figure of this.figures().filter(({ riding }) => riding === elevator)) {
        figure.ride(elevator.y - before);
        if (arrived) figure.alight();
      }
    }
  }

  // with everybody and everything on them
  private stepEscalators(): void {
    for (const escalator of this.escalators) {
      if (escalator.speed === 0 || Math.abs((escalator.belt.from + escalator.belt.to) / 2 - this.stickman.ragdoll.centre().x) > LEFT_BEHIND) continue;
      const { x, y } = escalator.step(STEP), at = this.stickman.ragdoll.centre(), { belt } = escalator, near = Math.max(belt.from, Math.min(belt.to, at.x)), height = heightOn(belt, near)!;
      if (this.steps % HUMMING_STEPS === 0 && Math.hypot(near - at.x, height - at.y) < CART_HEARD) this.emit({ kind: 'escalator', does: 'hum', x: near, y: height, strength: 0 });
      for (const figure of [...this.figures(), ...this.fallen]) if (!figure.riding && !figure.rung && !figure.clinging && escalator.carries({ x: figure.ragdoll.end('torso', 'end').x, y: figure.ragdoll.lowest() })) figure.ride(y, x);
      for (const body of this.loose()) if (body.isActive() && escalator.carries(body.getPosition())) place(body, new Vec2(body.getPosition().x + x, body.getPosition().y + y), body.getAngle());
    }
  }

  // a grenade on the steps, or right next to them
  private near({ belt }: Escalator, { x, y }: Point): boolean {
    const height = heightOn(belt, Math.max(belt.from, Math.min(belt.to, x)))!;
    return x > belt.from - BLAST.tears && x < belt.to + BLAST.tears && Math.abs(y - height) < BLAST.wrecks;
  }

  // every round fired this step, from the muzzle to where it stopped, also those that went on through somebody
  private *rounds(): Generator<{ from: Extract<SimEvent, { kind: 'shot' }>; to: Point }> {
    for (const event of this.events) if (event.kind === 'shot') for (const to of [event.to, ...event.others]) yield { from: event, to };
  }

  // whatever lies about and nobody has hold of, or with all, also what is propped up or stands still
  private loose(all = false): Body[] {
    return [...this.items.filter(({ held, propped }) => !held && (all || !propped)), ...this.props.filter(({ body }) => all || body.isDynamic()), ...this.canisters, ...this.carts, ...this.dropped, ...this.grenades.filter(({ by }) => !by)].map(({ body }) => body);
  }

  // whoever has been waiting in one for him to come by
  private spring(elevator: Elevator, emit: (does: ElevatorSound, y: number) => void): void {
    const { lift: { x, low, high }, ambush, state } = elevator, { stickman } = this;
    if (!ambush || state !== 'shut' || stickman.dead || stickman.riding) return;
    const at = stickman.ragdoll.centre(), floor = [low, high].find(y => Math.abs(at.y - y - NECK_HEIGHT / 2) < 1), off = Math.abs(at.x - x);
    if (floor === undefined) return;
    elevator.passed ||= off < AMBUSH.passed;
    const { left, right } = this.framed ?? { left: at.x - AMBUSH.sight, right: at.x + AMBUSH.sight }, inside = Math.min(x - left, right - x);
    const room = this.roomAt(at), sees = inside > AMBUSH.margin && off > AMBUSH.nearest && (!this.level || (room !== undefined && x > room.from && x < room.to));
    if (ambush.when === 'ahead' ? !sees : !elevator.passed || inside > -AMBUSH.margin) return;
    elevator.deliver(floor, emit);
    for (const [i, { y: _, ...who }] of ambush.crew.entries()) {
      const spot = x + (i - (ambush.crew.length - 1) / 2) * AMBUSH.apart;
      this.sendIn({ ...who, x: spot, y: floor + NECK_HEIGHT, hard: this.hardness }).getIn(elevator);
      this.crew.at(-1)!.post = { ...who, x: spot, y: floor };
    }
  }

  private stepCabinets(): void {
    for (const cabinet of this.decor) {
      if (!cabinet.holds) continue;
      if (cabinet.broken && cabinet.holds.propped && !this.figures().some(figure => figure.wants(cabinet.holds!))) cabinet.holds.fall();
      if (!cabinet.holds.propped) cabinet.holds = null;
    }
  }

  // a bullet through one that somebody has taken off the wall, out of his hands if it must be
  private puncture(): void {
    for (const { from: event, to } of this.rounds()) {
      const item = this.items.find(one => one.kind === 'extinguisher' && crosses(event, to, one.position(), CANISTER.width, CANISTER.height / 2));
      if (!item) continue;
      this.figures().find(({ holding }) => holding === item)?.disarm(this);
      const { x, y } = item.position(), direction = Math.sign(to.x - event.x) || 1;
      this.clear(item);
      this.emit({ kind: 'wreck', what: 'extinguisher', x, y, width: CANISTER.width, height: CANISTER.height, direction, serial: 0, strength: 2 });
      this.canisters.push(new Canister(this.world, { x, y }, direction, this.steps));
    }
  }

  // what stands behind a fight does not survive it
  private wreck(): void {
    const { decor, lamps } = this;
    if (decor.length === 0 && lamps.length === 0 && !this.props.some(({ kind }) => kind === 'pane')) return;
    const hero = this.stickman.ragdoll.centre(), take = (thing: Decor, power: number, direction: number, blow?: object, sharp = false, by?: ItemKind | null): void => {
      this.strike(thing, thing.steel && !sharp ? 0 : power, direction, blow, by);
    };
    const hit = (thing: Decor, touches: Touches, power: number, direction: number, blow: object, sharp: boolean, by?: ItemKind | null): void => {
      const { hits } = thing;
      this.breakOff(thing, direction, sharp, touches);
      take(thing, power, direction, blow, sharp, by);
      if (thing.hits > hits && thing.catches(touches) && this.catchesFire(thing.serial)) {
        thing.ignite();
        this.emit({ kind: 'fire', what: 'catch', x: thing.fire!.x, y: thing.fire!.y, strength: 3 });
      }
    };
    for (const event of this.events) {
      if (event.kind === 'hit') {
        const power = event.thrown ? WRECKING.thrown : event.attack.startsWith('heavy') || event.weapon ? WRECKING.heavy : WRECKING.light;
        for (const thing of decor.filter(one => one.near(event))) hit(thing, touching(event), power, event.x - hero.x || 1, event, event.weapon === 'sword' && !thing.steel, event.weapon);
        if (event.thrown) for (const lamp of lamps) if (Math.hypot(lamp.x - event.x, lamp.y - event.y) < LAMP_SWUNG.within) lamp.push(LAMP_SWUNG.by * (Math.sign(event.x - hero.x) || 1));
      }
    }
    for (const { from: event, to } of this.rounds()) {
      for (const thing of decor) if (thing.crossed(event, to)) hit(thing, (middle, width, height) => crosses(event, to, middle, width, height), event.others.length > 0 ? WRECKING.light : WRECKING.bullet, to.x - event.x, to, true);
      this.riddle(event, to);
      for (const lamp of lamps) if (!lamp.broken && crosses(event, to, lamp.bulb, LAMP.bulb, LAMP.bulb)) this.popLamp(lamp, to.x - event.x);
    }
    for (const figure of this.figures()) {
      const { ragdoll, action, attack, holding } = figure, { x: speed, y: rising } = ragdoll.velocity(), middle = ragdoll.centre();
      if (action === 'down' && Math.hypot(speed, rising) > WRECKING.speed) for (const thing of decor) if (thing.near(middle, 0)) take(thing, WRECKING.body, speed);
      if (Math.abs(speed) > PANE.speed) this.shatterAhead(middle, Math.sign(speed), PANE.reach);
      if (attack && holding) this.knockLamps(figure, attack, holding.body, ITEMS[holding.kind].length / 2);
      if (attack?.phase !== 'strike' || attack.duel) continue;
      if (holding && !isGun(holding.kind) && !this.inSights(figure)) this.smashWindow(figure, attack.strikes[0]!, ITEMS[holding.kind].length);
      for (const [limb, strike] of figure.strikers()) {
        const at = limb.getPosition(), power = strike.kind.startsWith('heavy') || strike.weapon ? WRECKING.heavy : WRECKING.light;
        // from his elbow to the point
        const half = strike.weapon === 'sword' ? ITEMS.sword.length / 2 : 0, hilt = limb.getWorldPoint(new Vec2(-half - SKELETON.nearForearm.length, 0)), point = limb.getWorldPoint(new Vec2(half, 0));
        for (const thing of decor) {
          if (half && thing.steel && thing.crossed(hilt, point)) take(thing, power, ragdoll.facing, limb, true);
          else if (thing.near(at, 0)) hit(thing, touching(half > 0 ? point : at), power, ragdoll.facing, strike, half > 0 && !thing.steel, strike.weapon);
        }
        if (!strike.weapon) this.knockLamps(figure, strike, limb, 0);
        // what he holds goes through things rather than into them
        else this.shatterAhead(at, ragdoll.facing, ITEMS[strike.weapon].length / 2, middle.x);
      }
    }
  }

  // a blow with something in his hands and nobody to hit goes for the glass of a small window he can reach
  private smashWindow({ ragdoll }: Stickman, strike: Strike, length: number): void {
    const { x, y } = ragdoll.centre(), { facing } = ragdoll, reach = REACHING_GLASS + length;
    const pane = this.props.find(prop => prop.kind === 'pane' && prop.size < PANE.height && !strike.struck.has(prop.body) && facing * (prop.body.getPosition().x - x) > 0 && facing * (prop.body.getPosition().x - x) < reach && Math.abs(prop.body.getPosition().y - y) < prop.size / 2 + REACHING_GLASS / 2);
    if (!pane) return;
    strike.struck.add(pane.body);
    this.damage(pane.body, PANE.strength, facing);
  }

  // A pane within reach of what goes that way, and ahead of from, breaks. Only the height has to be inside it
  private shatterAhead(at: Point, way: number, reach: number, from = at.x): void {
    for (const prop of this.props) if (prop.kind === 'pane') {
      const { x, y } = prop.body.getPosition();
      if (Math.abs(x - at.x) < reach && (x - from) * way > 0 && Math.abs(y - at.y) < prop.size / 2) this.damage(prop.body, prop.strength, way);
    }
  }

  // a window, a lamp, or the air out of a tyre
  private breakOff(thing: Decor, way: number, sharp: boolean, touches: Touches): void {
    const direction = Math.sign(way) || 1, { serial } = thing;
    for (const { kind: what, x, y, width, height } of thing.lose(touches, sharp)) {
      this.emit({ kind: 'wreck', what, x, y, width, height, direction, serial, strength: 2 });
      if (what === 'tyre') this.emit({ kind: 'shed', what: 'steam', x, y, width, height, direction, serial, strength: 1 });
    }
  }

  // pipes and cables stay up, but not without saying so
  private riddle(from: Point, to: Point): void {
    for (const [i, run] of (this.level?.runs ?? []).entries()) {
      const at = holeIn(run, from, to);
      if (at) this.emit({ kind: 'shed', what: isWired(run.kind) ? 'sparks' : 'steam', ...at, width: 0.1, height: 0.1, direction: Math.sign(to.x - from.x) || 1, serial: this.steps + i, strength: 1 });
    }
  }

  // what a fuse box does to the lamps in its room, or the main one to every room in the building
  private power({ middle, broken, main }: Decor): void {
    const room = this.roomAt(middle), block = room?.block, rooms = main && block !== undefined ? this.level!.interiors.filter(other => other.block === block) : room ? [room] : [];
    const lamps = this.lamps.filter(({ x, y, floor }) => (rooms.length > 0 ? rooms.some(one => within(one, { x, y: y - 0.1 })) : middle.y > floor && middle.y < y));
    for (const lamp of lamps) if (broken && !this.level?.backdrop) lamp.dead = true; else lamp.flicker();
    if (broken) for (const one of rooms) one.dark = true;
  }

  // whatever part of it comes by, to that far on either side of its middle
  private knockLamps({ ragdoll: { facing } }: Stickman, blow: object, body: Body, reach: number): void {
    for (const lamp of this.lamps) {
      const { bulb } = lamp, along = body.getLocalPoint(new Vec2(bulb.x, bulb.y)).x, at = body.getWorldPoint(new Vec2(Math.max(-reach, Math.min(reach, along)), 0));
      if (Math.hypot(bulb.x - at.x, bulb.y - at.y) > LAMP.shade + LIMB_RADIUS) continue;
      const { x, y } = body.getLinearVelocityFromWorldPoint(at), speed = Math.hypot(x, y);
      if (speed < CUTTING_SPEED) continue;
      const broke = lamp.knock(speed * (Math.sign(x) || facing), blow);
      if (broke) this.popLamp(lamp, x);
      else if (broke === false) this.emit({ kind: 'impact', material: 'steel', ...bulb, strength: Math.min(4, speed / 3) });
    }
  }

  private popLamp(lamp: Lamp, direction: number): void {
    lamp.broken = true;
    lamp.push(Math.sign(direction) * 2);
    this.emit({ kind: 'wreck', what: 'lamp', ...lamp.bulb, width: 2 * LAMP.bulb, height: LAMP.bulb, direction: Math.sign(direction) || 1, serial: 0, strength: 2 });
  }

  // the first blow of a combo is one like any other
  private throws({ flurry, attack: under }: Stickman, { kind, chain, move }: Strike): boolean {
    if (move.throws && !(move.twice && under!.fired === 0)) return true;
    if (!chain || chain.step === 0) return flurry.land(kind);
    flurry.chain(kind, chain.last);
    return chain.last;
  }

  // which way to run from something about to go off, away from it unless a wall is right there, or none
  fleeing(figure: Stickman, from: number): -1 | 1 | null {
    const away = from > figure.ragdoll.centre().x ? -1 : 1;
    return !this.wallBehind(figure, away) ? away : null;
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
      if (fixture.isSensor() || (fixture.getFilterCategoryBits() !== GROUND_CATEGORY && fixture.getUserData() !== STEPS && !(boxes && this.props.some(({ kind, body }) => kind === 'crate' && body === fixture.getBody())))) return -1;
      floor = at.y;
      return fraction;
    });
    return floor;
  }

  // somebody else stands between them
  private obstructed({ ragdoll: one }: Stickman, { ragdoll: other }: Stickman): boolean {
    const a = one.centre(), b = other.centre();
    return this.figures().some(({ ragdoll, solid }) => {
      const { x, y } = ragdoll.centre();
      return solid && ragdoll !== one && ragdoll !== other && (x - a.x) * (x - b.x) < 0 && Math.abs(y - a.y) < OTHER_FLOOR;
    });
  }

  // makes up what comes next, wakes whoever waits there, and forgets what is far behind
  private explore(x: number): void {
    const { y } = this.stickman.ragdoll.centre(), stretch = this.level!.grow(x + AHEAD, y - AHEAD_BELOW);
    if (stretch) this.build(stretch);
    const far = (at: Point): number => distanceTo(at, { x, y });
    const { awake, most } = this;
    // turning back is no way to be rid of them
    for (const member of this.crew.filter(({ figure, post }) => post && !figure.dead && (Math.abs(figure.ragdoll.centre().x - x) > POST_DISTANCE + 5 || Math.abs(figure.ragdoll.centre().y - y) > POST_HEIGHT + 3))) {
      this.posts.push({ ...member.post!, health: member.figure.health });
      if (member.figure.holding) this.clear(member.figure.holding);
      this.dismiss(member.figure);
    }
    const room = this.roomAt({ x, y });
    // however many are in the room with him
    const joins = (post: Post): boolean => room !== undefined && within(room, { x: post.x, y: post.y + 1 });
    const near = this.posts.filter(post => joins(post) || (Math.abs(post.x - x) < POST_DISTANCE && Math.abs(post.y - y) < POST_HEIGHT)), sleeps = (post: Post): boolean => Math.abs(post.y + NECK_HEIGHT - 0.4 - y) > ASLEEP.height;
    // nor does anybody turn up out of thin air in front of him, once there is room for one more
    const comes = (post: Post): boolean => sleeps(post) || joins(post) || Math.abs(post.x - x) < ASLEEP.meets;
    const due = [...near.filter(comes), ...near.filter(post => !comes(post)).sort((a, b) => far(a) - far(b)).slice(0, Math.max(0, most - awake))];
    if (due.length > 0) this.posts = this.posts.filter(post => !due.includes(post));
    for (const post of due) {
      const { y: floor, ...who } = post;
      this.sendIn({ ...who, y: floor + NECK_HEIGHT, alert: false, hard: this.level!.hardness(post) });
      const member = this.crew.at(-1)!;
      member.post = post;
      if (sleeps(post)) this.rouse(member, false);
    }
    this.wakeUp(x, y, room);
    const gone = (at: number): boolean => Math.abs(at - x) > LEFT_BEHIND;
    for (const body of this.loose(true)) if (body.isActive() === gone(body.getPosition().x)) body.setActive(!body.isActive());
  }

  private dismiss(figure: Stickman): void {
    this.crew = this.crew.filter(member => member.figure !== figure);
    this.bury(figure);
  }

  private get awake(): number {
    return this.crew.filter(({ asleep }) => !asleep).length;
  }

  // besides those in the room with him, who all come
  private get most(): number {
    return mostAwake(this.hardness);
  }

  // how hard it is where he is, from 0 to 1
  get hardness(): number {
    return this.level?.hardness(this.stickman.ragdoll.centre()) ?? 0;
  }

  // Whoever hears a noise comes to see what it was: it carries as far as it is loud, times how well he hears, less whatever walls,
  // floors and doors it has to get through on the way (`spread`). Only the loudest of what comes from one spot is worked out
  private listen(): void {
    const heard = this.events.map(event => ({ event, loud: loudnessOf(event) })).filter(({ loud }) => loud > 0).sort((a, b) => b.loud - a.loud);
    const sources = heard.filter(({ event }, i) => !heard.slice(0, i).some(({ event: louder }) => Math.hypot(louder.x - event.x, louder.y - event.y) < ECHO));
    // only those it would change anything for
    const unaware = this.crew.filter(({ asleep, mind }) => asleep || (mind !== null && !mind.alert));
    if (unaware.length === 0) return;
    const glass = this.panes();
    for (const { event, loud } of sources) {
      const maker = this.madeBy(event), listeners = unaware.filter(({ figure, temper, asleep, mind }) => figure !== maker && (asleep || !mind!.alert) && Math.hypot(figure.ragdoll.centre().x - event.x, figure.ragdoll.centre().y - event.y) < loud * temper.hears);
      if (listeners.length === 0) continue;
      const reach = Math.max(...listeners.map(({ temper }) => loud * temper.hears));
      const away = spread(event, reach, acousticsOf(this.level!, this.doors, glass, event, reach));
      for (const { member, off } of listeners.map(one => ({ member: one, off: away(one.figure.ragdoll.end('head', 'end')) })).sort((a, b) => a.off - b.off)) {
        if (off > loud * member.temper.hears || (member.asleep && this.awake >= this.most)) continue;
        if (member.asleep) this.rouse(member, true);
        member.mind?.startle();
      }
    }
  }

  // once he is on their floor
  private wakeUp(x: number, y: number, room?: Interior): void {
    const here = ({ figure }: Member): boolean => room !== undefined && within(room, figure.ragdoll.centre());
    for (const member of this.crew.filter(({ asleep }) => asleep)) {
      const at = member.figure.ragdoll.centre();
      const met = Math.abs(at.x - x) < ASLEEP.meets && Math.abs(at.y - y) < ASLEEP.height;
      if (!here(member) && !met && (this.awake >= this.most || !(Math.abs(at.x - x) < ASLEEP.away && (Math.abs(at.y - y) < ASLEEP.height || (Math.abs(at.y - y) < ASLEEP.seen && (this.sees(member.figure, this.stickman) || (isGun(member.figure.holding?.kind) && this.lookout(member.figure, this.stickman)))))))) continue;
      this.rouse(member, true);
    }
    // one of them has seen him, and says so
    const others = this.crew.filter(member => !member.asleep && here(member));
    if (others.some(({ mind }) => mind?.alert)) for (const { mind } of others) mind?.startle();
  }

  private rouse(member: Member, awake: boolean): void {
    member.asleep = !awake;
    const moved = member.figure.ragdoll.rouse(awake), held = member.figure.holding?.body;
    if (!held) return;
    held.setActive(awake);
    if (moved !== 0) place(held, new Vec2(held.getPosition().x + moved, held.getPosition().y), held.getAngle());
  }

  build({ grounds = [], platforms = [], ledges = [], ladders = [], stairs = [], lifts = [], belts = [], solids = [], walls = [], fittings = [], things = [], posts = [] }: Partial<Stretch>): void {
    this.posts.push(...posts);
    this.ledges.push(...ledges);
    this.ladders.push(...ladders);
    // the way on starts at the other end, so that he sees it come
    for (const lift of lifts) this.elevators.push(new Elevator(lift, lift.main || this.luck(this.elevators.length + 31) < 0.5 ? 'high' : 'low'));
    for (const flight of stairs) this.addStairs(flight);
    for (const belt of belts) this.escalators.push(new Escalator(this.world, this.ground, belt));
    const solid = { friction: 1, filterCategoryBits: GROUND_CATEGORY };
    for (const { from, to, y } of grounds.filter(({ step }) => !step)) this.ground.createFixture(new Box((to - from) / 2, DEEP / 2, new Vec2((from + to) / 2, y - DEEP / 2)), solid);
    for (const { from, to, y, thickness } of platforms) this.ground.createFixture(new Box((to - from) / 2, thickness / 2, new Vec2((from + to) / 2, y - thickness / 2)), solid);
    for (const { from, to, low, high } of solids) this.ground.createFixture(new Box((to - from) / 2, (high - low) / 2, new Vec2((from + to) / 2, (low + high) / 2)), { ...solid, friction: 0 });
    for (const { x, y, top } of walls) this.ground.createFixture(new Box(Door.thickness / 2, (top - y) / 2, new Vec2(x, (top + y) / 2)), { ...solid, friction: 0 });
    for (const { kind, x, y, dark, holds, grenades = 0, pills = 0, main = false } of fittings) {
      if (kind === 'lamp') {
        const room = this.level?.interiors.find(({ from, to, top }) => x > from && x < to && top === y);
        this.lamps.push(new Lamp(x, y, room?.y ?? y - 3, !dark, room?.style));
      }
      else if (kind === 'healthKit') this.kits.push(new HealthKit(x, y, this.world));
      else {
        const thing = new Decor(kind, x, y, serialOf(x, y));
        this.decor.push(thing);
        thing.main = main;
        thing.grenades = grenades;
        thing.pills = pills;
        if (!holds) continue;
        thing.holds = this.lay(holds, x, y);
        thing.holds.prop(thing.middle, LEVEL);
        thing.holds.shelved = true;
      }
    }
    // nobody sticks to the side of anything
    for (const { x, y, side, wall } of ledges) this.ground.createFixture(new Edge(new Vec2(x - side * 0.005, y - 0.02), new Vec2(x - side * 0.005, y - (wall ? DEEP / 2 : SLAB))), { ...solid, friction: 0 });
    for (const thing of things) {
      const { kind, x, y } = thing;
      if (kind === 'crate' && thing.size > CRATE) this.addCargo(x, y, thing.size);
      else if (kind === 'crate') this.addCrate(x, y + thing.size / 2, thing.size);
      else if (kind === 'ball') this.addBall(x, y);
      else if (kind === 'cart') this.carts.push(new Cart(this.world, { x, y }, serialOf(x, y)));
      else if (kind === 'door') this.addDoor(this.ground, x, y, thing.height ?? DOORWAY_HEIGHT + 0.9, thing.loose, thing.barred);
      else if (kind === 'pane') {
        this.addPane(x, y);
        this.windows.push({ x, low: y, high: y + PANE.height, whole: true });
      }
      else if (kind === 'window') {
        this.addPane(x, y + WINDOW.sill, WINDOW.high);
        this.windows.push({ x, low: y + WINDOW.sill, high: y + WINDOW.sill + WINDOW.high });
      }
      else {
        const item = this.lay(kind, x, y);
        if ('lean' in thing && thing.lean !== undefined) item.prop({ x, y: y + ITEMS[kind].length / 2 * Math.cos(thing.lean * Math.PI / 180) + 0.02 }, thing.lean);
      }
    }
  }

  // a slope through the inner corners for whatever only feels the floor, and the steps on top of it
  private addStairs(stairs: Stairs): void {
    const { from, to, low, high, up, inside } = stairs, deep = low - DEEP;
    this.ground.createFixture(new Polygon(inside ? [new Vec2(from, low), new Vec2(to, low), new Vec2(up > 0 ? to : from, high)] : [new Vec2(from, deep), new Vec2(to, deep), new Vec2(to, up > 0 ? high : low), new Vec2(from, up > 0 ? low : high)]), { friction: 1, filterCategoryBits: GROUND_CATEGORY });
    for (const { left, right, high: top } of treads(stairs)) this.ground.createFixture(new Box((right - left) / 2, (top - low) / 2, new Vec2((left + right) / 2, (low + top) / 2)), { friction: 1, userData: STEPS });
  }

  private addProps(ground: Body): void {
    for (const [kind, x] of [['sword', -1.3], ['gun', 1.3], ['shotgun', 4], ['rifle', -2.4]] as const) this.lay(kind, x);
    this.addDoor(ground, -3.5);
    for (const [x, y] of [[5, 0.25], [5.6, 0.25], [5.3, 0.75]] as const) this.addCrate(x, y, 0.5);
    this.addCrate(-7, 0.25, 0.5);
  }

  private addBall(x: number, y: number): void {
    const body = basketball(this.world, x, y);
    madeOf(body, 'rubber');
    this.props.push({ kind: 'ball', body, radius: BALL.radius, before: { x, y }, felt: new WeakSet() });
  }

  // feet take it along, blows send it off, and through the hoop if there is one that way
  private stepBalls(): void {
    for (const ball of this.props) if (ball.kind === 'ball') {
      const { body } = ball, at = point(body.getPosition()), near = this.figures().filter(({ ragdoll }) => Math.hypot(ragdoll.centre().x - at.x, ragdoll.centre().y - at.y) < BALL_PLAYED.within);
      for (const figure of near) {
        const { ragdoll, attack } = figure, { x: speed } = ragdoll.velocity();
        const struck = attack?.phase === 'strike' && !attack.duel ? attack.strikes.find(strike => !ball.felt.has(strike) && (figure.nears(strike, at, BALL.radius + BALL_PLAYED.near) || (strike.move === FLOOR_KICK && this.ballBy(figure)))) : undefined;
        if (struck) {
          ball.felt.add(struck);
          this.play(ball, struck.kind.startsWith('heavy') || struck.weapon ? BALL_PLAYED.heavy : BALL_PLAYED.light, ragdoll.facing);
        }
        else if (Math.abs(speed) > 0.5 && body.getLinearVelocity().x * Math.sign(speed) < Math.abs(speed) && (['nearFoot', 'farFoot'] as const).some(foot => Math.hypot(ragdoll.end(foot, 'end').x - at.x, ragdoll.end(foot, 'end').y - at.y) < BALL.radius + LIMB_RADIUS)) {
          body.setLinearVelocity(new Vec2(speed * BALL_PLAYED.dribbled, Math.max(body.getLinearVelocity().y, 1.2)));
        }
      }
      for (const hoop of this.decor) if (hoop.kind === 'hoop' && !hoop.broken && Math.abs(hoop.x - at.x) < 1) {
        const ring = { x: hoop.x, y: hoop.y + RING.y }, met = meetRing(body, ball.before, ring);
        if (!met) continue;
        if (met === 'basket') hoop.swish = 0;
        this.emit({ kind: 'hoop', does: met, ...ring, strength: body.getLinearVelocity().length() });
      }
      ball.before = at;
    }
  }

  private play({ body }: Ball, { speed, up }: { speed: number; up: number }, way: number): void {
    const at = point(body.getPosition()), room = this.roomAt(at), luck = this.luck(this.steps);
    const shots = this.decor.filter(({ kind, broken, x, y }) => kind === 'hoop' && !broken && (!room || within(room, { x, y }))).map(({ x, y }) => shotAt(at, { x, y: y + RING.y }, way, room?.top ?? Infinity, luck));
    const { x, y } = shots.find(Boolean) ?? { x: way * speed * (0.85 + 0.3 * luck), y: up * (0.8 + 0.4 * luck) };
    body.setLinearVelocity(new Vec2(x, y));
    body.setAngularVelocity(-x * 2);
    body.setAwake(true);
    this.emit({ kind: 'thud', ...at, strength: 5, material: 'rubber' });
  }

  private addHideout(ground: Body): void {
    for (const [kind, x] of [['gun', -2.4], ['shotgun', 3.4], ['assault', -3.6]] as const) this.lay(kind, x);
    for (const x of [-HIDEOUT_HALF_WIDTH, HIDEOUT_HALF_WIDTH]) this.addDoor(ground, x);
    for (const door of this.doors) door.kickOpen();
  }

  private addDoor(ground: Body, x: number, y = 0, top = WALL_TOP, loose = false, barred?: 1 | -1): void {
    this.doors.push(new Door(this.world, x, y, top, loose, barred));
    const wall = (top - Door.height) / 2;
    ground.createFixture(new Box(Door.thickness / 2, wall, new Vec2(x, y + Door.height + wall)), { friction: 0 });
  }

  private addCrate(x: number, y: number, size: number): void {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y) });
    madeOf(body, 'wood');
    body.createFixture(new Box(size / 2, size / 2), { density: 40, friction: 0.5 });
    this.props.push({ kind: 'crate', body, size, strength: CRATE_STRENGTH, pushed: 1, ledges: [], serial: serialOf(x, y), full: CRATE_STRENGTH });
  }

  private addPane(x: number, y: number, height = PANE.height): void {
    const body = this.world.createBody({ type: 'static', position: new Vec2(x, y + height / 2) });
    madeOf(body, 'glass');
    body.createFixture(new Box(PANE.width / 2, height / 2), { friction: 0 });
    this.props.push({ kind: 'pane', body, width: PANE.width, size: height, strength: PANE.strength, pushed: 1, ledges: [], serial: serialOf(x, y) });
  }

  // too heavy to move, and part of the floor for as long as it is in one piece
  private addCargo(x: number, y: number, size: number): void {
    const body = this.world.createBody({ type: 'static', position: new Vec2(x, y + size / 2) }), solid = { friction: 1, filterCategoryBits: GROUND_CATEGORY };
    madeOf(body, 'wood');
    body.createFixture(new Box(size / 2, size / 2), solid);
    const sides = [1, -1] as const, room = Math.min(...[-0.5, 0, 0.5].map(aside => this.roomAbove(x + aside * size, y + size)));
    const ledges = room < STANDING_ROOM ? [] : sides.map((side): Ledge => ({ x: x - side * size / 2, y: y + size, side, wall: true, loose: true }));
    for (const side of sides) body.createFixture(new Edge(new Vec2(-side * (size / 2 + 0.005), size / 2 - 0.02), new Vec2(-side * (size / 2 + 0.005), -size / 2)), { ...solid, friction: 0 });
    this.ledges.push(...ledges);
    this.props.push({ kind: 'crate', body, size, strength: CARGO_STRENGTH, full: CARGO_STRENGTH, pushed: 1, ledges, serial: serialOf(x, y) });
  }
}

// where two blades that long meet, if they do
function crossing(one: Body, other: Body, reach: number): Point | null {
  for (let i = -4; i <= 4; i++) {
    const p = one.getWorldPoint(new Vec2(i * reach / 4, 0)), q = other.getWorldPoint(new Vec2(Math.max(-reach, Math.min(reach, other.getLocalPoint(p).x)), 0));
    if (Math.hypot(p.x - q.x, p.y - q.y) < CLASH.near) return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }
  return null;
}

const inFront = (ahead: number): boolean => ahead > BALL_PLAYED.from && ahead < BALL_PLAYED.to;
type Breakable = Extract<Prop, { strength: number }>;
type Crate = Extract<Prop, { kind: 'crate' }>;
type Ball = Extract<Prop, { kind: 'ball' }>;
const breaks = (prop: Prop): prop is Breakable => prop.kind === 'crate' || prop.kind === 'pane';
const point = ({ x, y }: Vec2Value): Point => ({ x, y });
const KICKING_LEG = ['nearThigh', 'nearShin', 'nearFoot'] as const;
const ARMS = ['nearUpperArm', 'nearForearm', 'farUpperArm', 'farForearm'] as const;

// a head is a head, whatever he was aiming at. the hips and the thighs are much the same place
// tells one crate from another, the same in the same place
const serialOf = (x: number, y: number): number => Math.abs(Math.round(x * 100) * 31 + Math.round(y * 100) * 17) % 997;

function spotOf({ ragdoll }: Stickman, struck: Body, aimedAt: Spot | null): Spot {
  if (struck === ragdoll.bodies.head) return 'head';
  if (aimedAt === 'groin') return 'groin';
  return ragdoll.legOf(struck) ? 'leg' : 'chest';
}
