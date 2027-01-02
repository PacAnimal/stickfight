import { Box, RevoluteJoint, Vec2, type Body, type World } from 'planck';
import { ASSAULT_MOVES, BAT_MOVES, EXTINGUISHER_MOVES, GUN_MOVES, RIFLE_MOVES, SNIPER_MOVES, SHOTGUN_MOVES, SWORD_MOVES, type AttackKind, type Blow, type Move } from './attacks.ts';
import { madeOf } from './events.ts';
import type { Arm } from './poses.ts';
import { FIGURE_CATEGORY, FIGURE_GROUP, GRAVITY, GROUND_CATEGORY, LITTER_CATEGORY, TANGLED_GAP, insideSomething, type Point, type Ragdoll, place } from './ragdoll.ts';
import { SKELETON } from './skeleton.ts';

export type GunKind = 'gun' | 'shotgun' | 'rifle' | 'sniper' | 'assault';
export type ItemKind = GunKind | 'sword' | 'bat' | 'extinguisher';

export interface Firearm {
  // the front end of the barrel, seen from the middle of the gun
  muzzle: Point;
  pellets: number;
  // degrees to either side
  spread: number;
  // share of an ordinary bullet each of them does
  power: number;
  // fewest and most rounds it is found with
  load: [number, number];
  // seconds between shots for as long as he holds the trigger, if it does that
  auto?: number;
  // how far the muzzle jumps, degrees, how far it shoves his hands back, metres, and how long until it is down again
  recoil: { climb: number; back: number; seconds: number };
  // goes through a shut door, and hits whoever is behind it
  pierces?: true;
  // one hit, wherever it is, in points of health: them, and him
  harm?: { them: number; him: number };
  // goes through people too: what it would do to the first, if that did not kill him anyway, and how much of it is left after each
  passes?: { harm: number; left: number };
  // seconds after a shot that he works the slide or the bolt
  racks?: number;
  // and how long before he can fire again, if he has to do it by hand
  bolt?: number;
  // an enemy looks through it, and has a laser under the barrel to do it with
  scoped?: true;
  // where the other hand holds it, if it takes two
  fore?: number;
  // how far off a shot is heard in the open, metres
  heard: number;
}

interface ItemSpec {
  length: number;
  height: number;
  // in kilograms
  weight: number;
  // how much of its speed it keeps going back the way it came when it hits somebody: 0 is dead, 1 a rubber ball
  bounce: number;
  // distance from the middle of the item back to where the fist closes
  grip: number;
  // item direction relative to the forearm, degrees
  angle: number;
  carry: Arm;
  // out of the way of his own leg
  kicking: Arm;
  // attacks where the weapon does the work
  moves: Partial<Record<AttackKind, Move[]>>;
  fires?: Firearm;
  thrown: Thrown;
  // how far off a blow with it is heard in the open, metres
  heard: number;
}

// What it does to whoever it hits when thrown: how close it has to come to his head, or with heavy to his chest too, how fast it
// turns on the way and how fast it jumps up off him. Only something heavy batters a door, and is heard as a blow
export interface Thrown { blow: Blow; reach: number; spin: number; jumps: number; heavy?: true }
const THROWN_GUN: Thrown = { blow: { damage: 8, launch: [0.8, 0.3], spin: 1.5, knockdown: false }, reach: 0.28, spin: 22, jumps: 2 };
const THROWN_BLADE: Thrown = { ...THROWN_GUN, blow: { damage: 40, launch: [3, 1.6], spin: 3, knockdown: true } };
const LOBBED: Thrown = { blow: { damage: 32, launch: [5.5, 2.6], spin: 5, knockdown: true }, reach: 0.42, spin: 9, jumps: 0.3, heavy: true };

// it is as heavy as it says, whatever its size
const densityOf = (kind: ItemKind): number => ITEMS[kind].weight / (ITEMS[kind].length * ITEMS[kind].height);

export const ITEMS: Record<ItemKind, ItemSpec> = {
  sword: { length: 1, height: 0.05, weight: 1, bounce: 0.2, grip: 0.42, angle: -60, carry: [-15, 80], kicking: [-55, -70], moves: SWORD_MOVES, thrown: THROWN_BLADE, heard: 7 },
  // over his shoulder
  bat: { length: 0.86, height: 0.07, weight: 1.0836, bounce: 0.2, grip: 0.34, angle: -14, carry: [8, 138], kicking: [10, 140], moves: BAT_MOVES, thrown: THROWN_GUN, heard: 7.5 },
  // by its neck
  extinguisher: { length: 0.66, height: 0.26, weight: 2.574, bounce: 0.05, grip: 0.27, angle: -78, carry: [-10, 22], kicking: [-40, 0], moves: EXTINGUISHER_MOVES, thrown: LOBBED, heard: 8 },
  // how it is carried
  gun: {
    length: 0.32, height: 0.16, weight: 0.9216, bounce: 0.2, grip: 0.1, angle: -90, carry: [16, 48], kicking: [-45, -15], moves: GUN_MOVES, thrown: THROWN_GUN, heard: 6,
    fires: { muzzle: { x: 0.16, y: 0.045 }, pellets: 1, spread: 0, power: 1, load: [12, 21], recoil: { climb: 20, back: 0.05, seconds: 0.2 }, heard: 20 },
  },
  // carried across him, barrel down
  shotgun: {
    length: 0.86, height: 0.1, weight: 1.892, bounce: 0.2, grip: 0.17, angle: -100, carry: [-30, 76], kicking: [-34, 70], moves: SHOTGUN_MOVES, thrown: THROWN_GUN, heard: 6,
    fires: { muzzle: { x: 0.43, y: 0.025 }, pellets: 8, spread: 5, power: 0.4, load: [5, 8], racks: 0.24, recoil: { climb: 24, back: 0.13, seconds: 0.36 }, fore: 0.14, heard: 34 },
  },
  rifle: {
    length: 0.9, height: 0.12, weight: 2.16, bounce: 0.2, grip: 0.15, angle: -100, carry: [-30, 76], kicking: [-34, 70], moves: RIFLE_MOVES, thrown: THROWN_GUN, heard: 6,
    fires: { muzzle: { x: 0.45, y: 0.03 }, pellets: 1, spread: 0, power: 1.1, load: [20, 30], pierces: true, recoil: { climb: 11, back: 0.08, seconds: 0.2 }, fore: 0.14, heard: 26 },
  },
  assault: {
    length: 0.9, height: 0.12, weight: 2.16, bounce: 0.2, grip: 0.15, angle: -100, carry: [-30, 76], kicking: [-34, 70], moves: ASSAULT_MOVES, thrown: THROWN_GUN, heard: 6,
    fires: { muzzle: { x: 0.45, y: 0.03 }, pellets: 1, spread: 0, power: 0.7, load: [30, 60], auto: 0.085, pierces: true, recoil: { climb: 7, back: 0.06, seconds: 0.16 }, fore: 0.14, heard: 25 },
  },
  sniper: {
    length: 1.14, height: 0.15, weight: 1.881, bounce: 0.2, grip: 0.13, angle: -100, carry: [-30, 76], kicking: [-34, 70], moves: SNIPER_MOVES, thrown: THROWN_GUN, heard: 6,
    fires: { muzzle: { x: 0.57, y: 0.034 }, pellets: 1, spread: 0, power: 2, load: [4, 6], pierces: true, harm: { them: Infinity, him: 80 }, passes: { harm: 200, left: 0.5 }, racks: 0.42, bolt: 0.85, scoped: true, recoil: { climb: 24, back: 0.12, seconds: 0.34 }, fore: 0.12, heard: 34 },
  },
};

export const isClub = (kind: ItemKind | null | undefined): boolean => kind === 'bat' || kind === 'extinguisher';
export const isGun = (kind: ItemKind | null | undefined): boolean => !!kind && ITEMS[kind].fires !== undefined;

const WRIST_TORQUE = 300;
const FLIPPING = 14;
const BREECH = 0.3;
// radians a step, on its way to upright or level
const LEVELLING = { upright: 0.05, level: 0.08 };
// how close to the blade is cut, metres
const EDGE = 0.12;
// an empty gun is no use to anybody
const SPENT_SECONDS = 4;
const FADING_SECONDS = 1;

// Something that lies around until picked up. Points along +x when facing right and is mirrored when facing left.
export class Item {
  readonly kind: ItemKind;
  readonly body: Body;
  facing: 1 | -1 = 1;
  // relative to the forearm, when a move holds it some other way
  wrist: number | null = null;
  // halfway through something that has to be finished, whatever is in the way
  passes = false;
  // left in it
  rounds: number;
  private weighs = 1;
  // who threw it, for as long as it flies
  thrower: Ragdoll | null = null;
  // on a wall or against it, until somebody takes it
  propped = false;
  // in a cabinet
  shelved = false;
  private spentTime = 0;
  private grip: RevoluteJoint | null = null;
  private holder: Ragdoll | null = null;
  // the hand it is in has been cut off
  private orphaned = false;
  // the angle it has to keep in there, if it is stuck in somebody
  private stuck: number | null = null;
  // the one he has it in
  arm: 'nearForearm' | 'farForearm' = 'nearForearm';
  private readonly world: World;

  // luck from 0 to 1 decides how full it is
  constructor(world: World, kind: ItemKind, x: number, luck = 0.5, floor = 0) {
    this.world = world;
    this.kind = kind;
    const { length, height, fires } = ITEMS[kind], [fewest, most] = fires?.load ?? [Infinity, Infinity];
    this.rounds = fires ? fewest + Math.floor(luck * (most - fewest + 1)) : Infinity;
    this.body = world.createBody({ type: 'dynamic', position: new Vec2(x, floor + height / 2 + 0.01), bullet: true, angularDamping: 0.5 });
    madeOf(this.body, 'steel');
    this.body.createFixture(new Box(length / 2, height / 2), { density: densityOf(kind), friction: 0.7 });
    this.lieAround();
  }

  get held(): boolean {
    return this.grip !== null && !this.orphaned;
  }

  get spent(): boolean {
    return this.rounds === 0;
  }

  // 0 is all there, 1 is gone
  get fading(): number {
    return Math.max(0, Math.min(1, 1 + (this.spentTime - SPENT_SECONDS) / FADING_SECONDS));
  }

  // lean is degrees from straight down
  prop({ x, y }: Point, lean = 0): void {
    this.propped = true;
    place(this.body, new Vec2(x, y), (lean - 90) * Math.PI / 180);
    this.body.setActive(false);
  }

  // off the wall by itself
  fall(): void {
    this.propped = this.shelved = false;
    this.body.setActive(true);
    this.body.setAwake(true);
  }

  // where a fist closes round it
  handle(): Point {
    return this.body.getWorldPoint(new Vec2(-this.facing * ITEMS[this.kind].grip, 0));
  }

  // also re-grips after the figure turns
  attach(ragdoll: Ragdoll, facing = ragdoll.facing, arm = this.arm): void {
    const lying = Math.atan(Math.tan(this.body.getAngle()));
    const angle = this.held ? -this.body.getAngle() : this.propped ? facing * this.body.getAngle() : lying;
    if (this.propped) this.body.setActive(true);
    this.propped = this.shelved = false;
    this.detach();
    this.facing = facing;
    this.holder = ragdoll;
    this.arm = arm;
    const forearm = ragdoll.bodies[arm];
    const hand = ragdoll.end(arm, 'end');
    const reach = this.facing * ITEMS[this.kind].grip;
    place(this.body, new Vec2(hand.x + Math.cos(angle) * reach, hand.y + Math.sin(angle) * reach), angle);
    this.body.setLinearVelocity(forearm.getLinearVelocity());
    this.body.setAngularVelocity(forearm.getAngularVelocity());
    this.body.setAwake(true);
    this.collideWith(0);
    this.grip = this.world.createJoint(new RevoluteJoint({
      bodyA: forearm, bodyB: this.body, referenceAngle: 0,
      localAnchorA: new Vec2(0, -SKELETON[arm].length / 2), localAnchorB: new Vec2(-reach, 0),
      enableMotor: true, maxMotorTorque: WRIST_TORQUE, motorSpeed: 0,
    }));
  }

  // the wrist turns the item to its angle in the hand
  step(dt: number): void {
    if (this.spent && !this.held) this.spentTime += dt;
    if (!this.grip || this.orphaned) return;
    // gripping or turning may have swung it into something, where it stays intangible
    const is = this.body.getFixtureList()!.getFilterMaskBits(), mask = 0xffff & ~GROUND_CATEGORY & ~LITTER_CATEGORY & ~FIGURE_CATEGORY;
    // wedged across a door frame it would pull his arm off
    if (this.passes || this.holder!.gap(this.arm) > TANGLED_GAP) this.collideWith(0);
    else if ((mask & ~is) === 0 || !insideSomething(this.world, this.body)) this.collideWith(mask);
    const off = this.turned() - this.grip.getJointAngle();
    // whole turns round a finger are never taken back
    this.grip.setMotorSpeed(Math.max(-25, Math.min(25, (Math.abs(off) > 1.5 * Math.PI ? off - 2 * Math.PI * Math.round(off / (2 * Math.PI)) : off) * 25)));
  }

  // where the wrist wants it, from the forearm
  private turned(): number {
    return this.facing * (this.wrist ?? ITEMS[this.kind].angle) * Math.PI / 180;
  }

  // goes with the hand, which keeps its grip on it
  goWith({ bodies }: Ragdoll): void {
    const forearm = bodies[this.arm];
    this.orphaned = true;
    this.grip!.setMotorSpeed(0);
    this.lieAround();
    this.body.setLinearVelocity(forearm.getLinearVelocityFromWorldPoint(this.body.getPosition()));
    this.body.setAngularVelocity(forearm.getAngularVelocity());
  }

  // before his body is taken away
  leave(ragdoll: Ragdoll): void {
    if (this.orphaned && this.holder === ragdoll) this.release();
  }

  // let go of on purpose, so it does not fly off with whatever his arm was doing
  drop(): void {
    this.release();
    this.body.setLinearVelocity(new Vec2(this.holder?.velocity().x ?? 0, 0));
    this.body.setAngularVelocity(0);
  }

  release(): void {
    this.detach();
    this.arm = 'nearForearm';
    this.lieAround();
    // a blade held low may poke through the floor
    const { x, y } = this.body.getPosition();
    const { length, height } = ITEMS[this.kind];
    const angle = this.body.getAngle();
    const extent = (Math.abs(Math.sin(angle)) * length + Math.abs(Math.cos(angle)) * height) / 2;
    const floor = this.holder?.floor().height ?? 0;
    if (y < floor + extent) place(this.body, new Vec2(x, floor + extent + 0.01), angle);
  }

  // end over end, and it gets there whatever the distance
  hurl(thrower: Ragdoll, at: Point, speed: number, spin: number): void {
    this.release();
    const { x, y } = this.position(), dx = at.x - x, seconds = Math.max(0.05, Math.abs(dx) / speed);
    this.thrower = thrower;
    this.body.setLinearVelocity(new Vec2(dx / seconds, (at.y - y) / seconds - this.world.getGravity().y * seconds / 2));
    this.body.setAngularVelocity(-Math.sign(dx) * spin);
  }

  // end over end, to be in that hand in so many seconds, wherever it has got to by then
  flyTo(hand: Point, seconds: number, facing: number): void {
    const { x, y } = this.position();
    this.body.setLinearVelocity(new Vec2((hand.x - x) / seconds, (hand.y - y) / seconds - this.world.getGravity().y * seconds / 2));
    this.body.setAngularVelocity(facing * FLIPPING);
    this.body.setAwake(true);
  }

  private detach(): void {
    this.weigh(1);
    if (this.grip) this.world.destroyJoint(this.grip);
    this.grip = null;
    this.orphaned = false;
  }

  // a share of its own weight, for when his arm has to stay where it is whatever his wrist does
  weigh(share: number): void {
    if (share === this.weighs) return;
    this.weighs = share;
    this.body.getFixtureList()!.setDensity(densityOf(this.kind) * share);
    this.body.resetMassData();
  }

  // nobody trips over what lies on the floor
  private lieAround(): void {
    this.collideWith(0xffff & ~FIGURE_CATEGORY, LITTER_CATEGORY);
  }

  private collideWith(maskBits: number, categoryBits = 1): void {
    const fixture = this.body.getFixtureList()!;
    if (fixture.getFilterMaskBits() !== maskBits || fixture.getFilterCategoryBits() !== categoryBits) fixture.setFilterData({ groupIndex: FIGURE_GROUP, categoryBits, maskBits });
  }

  // the way it points
  direction(): Point {
    const angle = this.body.getAngle();
    return { x: this.facing * Math.cos(angle), y: this.facing * Math.sin(angle) };
  }

  // in somebody: turns about the fist until it is level, or upright, and stays so once it is stuck
  // degrees as in the poses: 0 is point down, 90 level, 180 point up
  settle(degrees: number, stuck: boolean, most = degrees === 90 ? LEVELLING.level : LEVELLING.upright): void {
    const wanted = this.facing * (degrees - 90) * Math.PI / 180;
    this.stuck = stuck ? wanted : null;
    const reach = this.facing * ITEMS[this.kind].grip, hand = this.body.getWorldPoint(new Vec2(-reach, 0)).clone();
    const is = this.body.getAngle(), off = Math.atan2(Math.sin(is - wanted), Math.cos(is - wanted));
    const angle = is - Math.max(-most, Math.min(most, off));
    place(this.body, new Vec2(hand.x + Math.cos(angle) * reach, hand.y + Math.sin(angle) * reach), angle);
    this.body.setAngularVelocity(0);
  }

  // it goes in and out of somebody the same way, however his hands move
  private straighten(wanted: number): void {
    const reach = this.facing * ITEMS[this.kind].grip, hand = this.body.getWorldPoint(new Vec2(-reach, 0)).clone(), is = this.body.getAngle();
    const angle = is - Math.atan2(Math.sin(is - wanted), Math.cos(is - wanted)) / 2;
    place(this.body, new Vec2(hand.x + Math.cos(angle) * reach, hand.y + Math.sin(angle) * reach), angle);
  }

  // the tip slides along the floor instead of going through it, and past his feet if it is on its way to the other side
  skim(): void {
    const { stuck } = this;
    this.stuck = null;
    if (!this.held) return;
    if (stuck !== null) return this.straighten(stuck);
    const floor = this.holder!.floor().height;
    const { length, grip } = ITEMS[this.kind], reach = this.facing * grip, hand = this.body.getWorldPoint(new Vec2(-reach, 0)).clone(), out = length / 2 + grip;
    const { y } = this.direction(), above = hand.y - floor;
    if (above <= 0 || above >= out || above + y * out >= 0) return;
    const down = Math.asin(above / out), ahead = Math.cos(this.holder!.bodies[this.arm].getAngle() + this.turned()) >= 0, angle = ahead ? -this.facing * down : this.facing * (down - Math.PI);
    place(this.body, new Vec2(hand.x + Math.cos(angle) * reach, hand.y + Math.sin(angle) * reach), angle);
  }

  // whether the edge is there
  cuts({ x, y }: Point): boolean {
    const at = this.body.getLocalPoint(new Vec2(x, y));
    return Math.abs(at.x) < ITEMS[this.kind].length / 2 && Math.abs(at.y) < EDGE;
  }

  // how far off the nearest end of it is
  distance(x: number): number {
    return Math.max(0, Math.abs(this.body.getPosition().x - x) - Math.abs(Math.cos(this.body.getAngle())) * ITEMS[this.kind].length / 2);
  }

  position(): Point {
    return this.body.getPosition();
  }

  turn(angle: number): void {
    place(this.body, this.body.getPosition(), this.body.getAngle() + angle);
  }

  muzzle(): Point {
    const { muzzle } = ITEMS[this.kind].fires!;
    return this.body.getWorldPoint(new Vec2(this.facing * muzzle.x, muzzle.y));
  }

  // turns in the hand until the barrel points straight at it
  aimAt(at: Point): void {
    const reach = this.facing * ITEMS[this.kind].grip;
    const hand = this.body.getWorldPoint(new Vec2(-reach, 0)).clone();
    // the barrel sits above the hand, so turning moves it a little too
    for (let i = 0; i < 4; i++) {
      const { x, y } = this.breech(), from = this.direction(), dx = at.x - x, dy = at.y - y;
      const angle = this.body.getAngle() + Math.atan2(from.x * dy - from.y * dx, from.x * dx + from.y * dy);
      place(this.body, new Vec2(hand.x + Math.cos(angle) * reach, hand.y + Math.sin(angle) * reach), angle);
    }
  }

  // behind the hand on the line of the barrel, so that nobody is too close to be shot
  // from further back for somebody who is already inside the barrel
  breech(further = 0): Point {
    const { x, y } = this.muzzle(), along = this.direction();
    const back = ITEMS[this.kind].fires!.muzzle.x + BREECH + further;
    return { x: x - along.x * back, y: y - along.y * back };
  }

  // where the second hand goes
  fore(): Point | null {
    const fore = ITEMS[this.kind].fires?.fore;
    return fore === undefined ? null : this.body.getWorldPoint(new Vec2(this.facing * fore, -0.02));
  }
}

const DOOR_SECONDS = 0.3;
const KICKED_DOOR_SECONDS = 0.07;
// how much battering it takes, once the glass is gone
const DOOR_STRENGTH = 3;
// a door off its hinges: how fast it starts to go over, radians a second, and how much of that it bounces back with
const TOPPLING_DOOR = { speed: 1.9, pull: 11, bounce: 0.16 };
// and one that a load of shot takes along, m/s, with how the floor slows it down
const BLASTED_DOOR = { speed: 2.4, away: 6, up: 1.7, friction: 8 };
// how far there is to the next wall, and how much of that is level floor
export interface Runway { wall: number; level: number }
// it hits whoever is lower than this
const TALL = 1.75;

// Blocks the way while shut. Swings towards the viewer, and away from whoever opens it.
export class Door {
  static readonly height = 2.1;
  static readonly width = 0.85;
  static readonly thickness = 0.08;
  // from where to where up the door, as shares of its height
  static readonly glass = { low: 0.55, high: 0.9 };
  readonly x: number;
  // the floor it stands on
  readonly y: number;
  // how high the wall above it goes
  readonly top: number;
  open = false;
  // 0 shut, 1 fully open
  swing = 0;
  // the side it opens to
  way: 1 | -1 = 1;
  // hinges that give when it is kicked
  readonly loose: boolean;
  // once they have: how far over it is, radians, and how fast
  fallen: { angle: number; speed: number; hit: Set<Ragdoll>; runway: Runway; away: number; up: number; velocity: Point; hole: number | null } | null = null;
  // which door it is, for its looks
  readonly serial: number;
  readonly glazed: boolean;
  shattered = false;
  // the side everything they had is piled up on, until something blows it away
  barred: 1 | -1 | null;
  // how high up bullets went through it
  readonly holes: number[] = [];
  readonly body: Body;
  // whoever took it off its hinges
  felledBy: object | null = null;
  private strength = DOOR_STRENGTH;
  private seconds = DOOR_SECONDS;

  constructor(world: World, x: number, y = 0, top = Door.height, loose = false, barred: 1 | -1 | null = null) {
    this.barred = barred;
    this.x = x;
    this.y = y;
    this.top = top;
    this.loose = loose;
    this.serial = Math.abs(Math.round(x * 10));
    this.glazed = this.serial % 3 === 0;
    this.body = world.createBody({ position: new Vec2(x, y + Door.height / 2) });
    madeOf(this.body, 'wood');
    this.body.createFixture(new Box(Door.thickness / 2, Door.height / 2), { friction: 0 });
  }

  // refuses to shut on somebody standing in it, and says whether it moved
  toggle(figures: { ragdoll: Ragdoll }[], way = this.way): boolean {
    if (this.fallen || this.barred || (this.open && figures.some(({ ragdoll }) => ragdoll.within(0.18, this.x) || ragdoll.across(this.x)))) return false;
    if (!this.open) this.way = way;
    this.move(!this.open, DOOR_SECONDS);
    return true;
  }

  // hole is how high up a load of shot went through it
  kickOpen(way = this.way, runway: Runway = { wall: Infinity, level: Infinity }, hole: number | null = null): void {
    if (this.fallen) return;
    if (!this.open) this.way = way;
    if ((this.loose || hole !== null) && !this.open) {
      const { speed, away, up } = hole === null ? { ...TOPPLING_DOOR, away: 0, up: 0 } : BLASTED_DOOR;
      this.fallen = { angle: 0.02, speed, hit: new Set(), runway, away: 0, up: 0, velocity: { x: away, y: up }, hole };
    }
    this.move(true, KICKED_DOOR_SECONDS);
  }

  // whether the glass went just now. without a height it goes wherever the blow lands
  shatter(up?: number): boolean {
    if (!this.glazed || this.shattered || (up !== undefined && !this.inGlass(up))) return false;
    return this.shattered = true;
  }

  // that high up there is glass, or was
  inGlass(up: number): boolean {
    return this.glazed && up > Door.glass.low * Door.height && up < Door.glass.high * Door.height;
  }

  // whether it gives
  batter(weight: number): boolean {
    this.strength -= weight;
    return this.strength <= 0;
  }

  // on its way down, and over somebody standing there
  falls(on: Ragdoll): boolean {
    if (!this.fallen || this.fallen.angle >= this.lowest || this.fallen.hit.has(on)) return false;
    const { angle, hit } = this.fallen, { x, y } = on.centre(), away = this.way * (x - this.x) - this.fallen.away;
    if (away < 0 || away > Door.height * Math.sin(angle) || y < this.y || y > this.y + Door.height || away / Math.tan(angle) > TALL) return false;
    hit.add(on);
    return true;
  }

  // flat on the floor, or against the wall if there is no room for that
  private get lowest(): number {
    return Math.asin(Math.min(1, this.fallen!.runway.wall / Door.height));
  }

  // the end that was on the floor, on its way
  private fly(dt: number): void {
    const fallen = this.fallen!, { velocity, runway } = fallen, room = Math.min(runway.wall - Door.height * Math.sin(fallen.angle), runway.level - Door.height / 2);
    velocity.y -= GRAVITY * dt;
    fallen.up = Math.max(0, fallen.up + velocity.y * dt);
    if (fallen.up === 0) {
      velocity.y = 0;
      velocity.x = Math.max(0, velocity.x - BLASTED_DOOR.friction * dt);
    }
    const further = fallen.away + velocity.x * dt;
    if (further > room) velocity.x = 0;
    fallen.away = Math.max(0, Math.min(further, room));
  }

  // where the middle of it is, once it has come off
  get middle(): number {
    const { away, angle } = this.fallen!;
    return this.x + this.way * (away + Door.height / 2 * Math.sin(angle));
  }

  private move(open: boolean, seconds: number): void {
    this.open = open;
    this.seconds = seconds;
    this.body.getFixtureList()!.setSensor(open);
  }

  // whether it hit the floor just now
  step(dt: number): boolean {
    const { fallen } = this;
    if (fallen) this.fly(dt);
    if (fallen && (fallen.angle < this.lowest || fallen.speed !== 0)) {
      // it turns freely in the air
      if (fallen.up === 0) fallen.speed += TOPPLING_DOOR.pull * Math.sin(fallen.angle) * dt;
      fallen.angle = Math.min(this.lowest, fallen.angle + fallen.speed * dt);
      if (fallen.angle < this.lowest || fallen.up > 0) return false;
      const hard = fallen.speed > 2;
      fallen.speed = hard ? -TOPPLING_DOOR.bounce * fallen.speed : 0;
      return hard;
    }
    this.swing = Math.max(0, Math.min(1, this.swing + (this.open ? dt : -dt) / this.seconds));
    return false;
  }
}
