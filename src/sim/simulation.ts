import { Box, Circle, Edge, RevoluteJoint, Vec2, World, type Body, type Contact, type Vec2Value } from 'planck';
import { ATTACKS } from './attacks.ts';
import { madeOf, materialOf, type SimEvent } from './events.ts';
import { FIGURE_GROUP, GROUND_CATEGORY } from './ragdoll.ts';
import { Door, Item } from './items.ts';
import { Stickman, type Input, type Surroundings } from './stickman.ts';

export const STEP = 1 / 120;
export const ARENA_HALF_WIDTH = 20;

export type Prop =
  | { kind: 'crate'; body: Body; size: number }
  | { kind: 'ball'; body: Body; radius: number }
  | { kind: 'bag'; body: Body; width: number; height: number; hook: { x: number; y: number } };

export const WALL_TOP = 5;

const MUZZLE_TO_GRIP = 0.3;
const BULLET_RANGE = 60;
const BULLET_IMPULSE = 10;
const RECOIL = 0.5;
export const CASING = { length: 0.05, height: 0.02 };
const MAX_CASINGS = 24;
const PRESSED_HIT_SECONDS = 0.08;
// faster than walking into things
const WIND_UP_HIT_SPEED = 2;
const THUD_SPEED = 0.7;
const THUD_GAP_SECONDS = 0.1;

interface Touch { a: Body; b: Body; speed: number; normal: Vec2; at: Vec2 }

export interface SimulationOptions { props?: boolean }

// The whole game without a browser: fixed steps, no clock, no randomness. Same inputs, same result.
export class Simulation implements Surroundings {
  readonly world = new World({ gravity: new Vec2(0, -12), allowSleep: true });
  readonly stickman: Stickman;
  readonly props: Prop[] = [];
  readonly items: Item[] = [];
  readonly doors: Door[] = [];
  readonly casings: Body[] = [];
  // everything that happened in the latest step
  events: SimEvent[] = [];
  steps = 0;
  private touches: Touch[] = [];
  private readonly lastThud = new Map<Body, number>();

  constructor({ props = true }: SimulationOptions = {}) {
    const ground = this.world.createBody();
    madeOf(ground, 'concrete');
    const w = ARENA_HALF_WIDTH;
    ground.createFixture(new Box(w + 5, 1, new Vec2(0, -1)), { friction: 1, filterCategoryBits: GROUND_CATEGORY });
    for (const x of [-w, w]) ground.createFixture(new Edge(new Vec2(x, 0), new Vec2(x, 50)), { friction: 0 });
    this.stickman = new Stickman(this.world, { x: 0, y: 1.375 });
    if (props) this.addProps(ground);
    this.world.on('begin-contact', contact => this.noteTouch(contact));
  }

  get time(): number {
    return this.steps * STEP;
  }

  step(input: Input): void {
    this.events = [];
    this.touches = [];
    this.stickman.update(input, STEP, this);
    for (const door of this.doors) door.step(STEP);
    for (const item of this.items) item.step();
    this.world.step(STEP, 16, 8);
    this.steps++;
    this.stickman.ragdoll.untangle();
    for (const touch of this.touches) this.feel(touch);
    this.hitTouching();
  }

  readonly emit = (event: SimEvent): void => {
    this.events.push(event);
  };

  fire(gun: Item): void {
    const direction = Vec2.clone(gun.direction()), muzzle = Vec2.clone(gun.position());
    const from = muzzle.clone().sub(direction.clone().mul(MUZZLE_TO_GRIP));
    let to = from.clone().add(direction.clone().mul(BULLET_RANGE));
    let struck: Body | null = null;
    this.world.rayCast(from, to.clone(), (fixture, point, _normal, fraction) => {
      if (fixture.getFilterGroupIndex() === FIGURE_GROUP || fixture.isSensor()) return -1;
      to = point.clone();
      struck = fixture.getBody();
      return fraction;
    });
    this.emit({ kind: 'shot', x: muzzle.x, y: muzzle.y, to: { x: to.x, y: to.y }, strength: 1 });
    const target = struck as Body | null;
    if (target) {
      target.applyLinearImpulse(direction.clone().mul(BULLET_IMPULSE), to, true);
      // the walls go on above what is drawn
      if (to.y < WALL_TOP) this.emit({ kind: 'impact', x: to.x, y: to.y, strength: 1, material: materialOf(target) ?? 'concrete' });
    }
    gun.body.applyAngularImpulse(gun.facing * RECOIL, true);
    this.ejectCasing(muzzle, gun.facing);
  }

  // the spread comes from counting, so replays stay identical
  private ejectCasing({ x, y }: Vec2, facing: number): void {
    const n = this.steps % 5;
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y + 0.1), bullet: true, angularDamping: 1 });
    body.createFixture(new Box(CASING.length / 2, CASING.height / 2), { density: 300, friction: 0.5, restitution: 0.45, filterGroupIndex: FIGURE_GROUP });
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
    const closing = a.getLinearVelocityFromWorldPoint(point).clone().sub(b.getLinearVelocityFromWorldPoint(point));
    this.touches.push({ a, b, normal, at: point, speed: Vec2.dot(closing, normal) });
  }

  private feel({ a, b, speed, normal, at }: Touch): void {
    const { stickman } = this;
    const strikers = stickman.strikers();
    const striker = [a, b].find(body => strikers.includes(body));
    if (striker && speed > (stickman.attack!.phase === 'windUp' ? WIND_UP_HIT_SPEED : 0)) {
      this.hit(striker === a ? b : a, { x: at.x, y: at.y }, speed, normal);
      return;
    }
    if (speed < THUD_SPEED || [a, b].some(body => stickman.ragdoll.has(body) || stickman.holding?.body === body)) return;
    for (const body of [a, b]) {
      const material = materialOf(body);
      if (!body.isDynamic() || !material || this.time - (this.lastThud.get(body) ?? -1) < THUD_GAP_SECONDS) continue;
      this.lastThud.set(body, this.time);
      this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material });
    }
  }

  // a strike that starts out already touching its target never begins a contact
  private hitTouching(): void {
    const { attack } = this.stickman;
    if (attack?.phase !== 'strike' || attack.time < PRESSED_HIT_SECONDS) return;
    for (const body of this.stickman.strikers()) {
      for (let edge = body.getContactList(); edge; edge = edge.next ?? null) {
        const manifold = edge.contact.isTouching() ? edge.contact.getWorldManifold(null) : null;
        const at = manifold?.points[0];
        if (manifold && at && edge.other) this.hit(edge.other, { x: at.x, y: at.y }, 0, manifold.normal);
        if (attack.landed) return;
      }
    }
  }

  private hit(target: Body, at: { x: number; y: number }, speed: number, normal: Vec2Value): void {
    const attack = this.stickman.attack!;
    const material = materialOf(target);
    // the floor under a kick is not a target
    if (!material || (!target.isDynamic() && Math.abs(normal.x) < 0.5)) return;
    attack.landed = true;
    const [forward, up] = ATTACKS[attack.kind].power;
    target.applyLinearImpulse(new Vec2(this.stickman.ragdoll.facing * forward, up), new Vec2(at.x, at.y), true);
    this.emit({ kind: 'hit', attack: attack.kind, weapon: this.stickman.weapon(), material, ...at, strength: Math.max(0, speed) });
  }

  private addProps(ground: Body): void {
    this.items.push(new Item(this.world, 'sword', -1.3), new Item(this.world, 'gun', 1.3));
    this.addDoor(ground, -3.5);
    this.addBag(ground, 2.8);
    for (const [x, y] of [[5, 0.25], [5.6, 0.25], [5.3, 0.75]] as const) this.addCrate(x, y, 0.5);
    this.addCrate(-7, 0.25, 0.5);
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(-5.5, 0.25), angularDamping: 0.8 });
    madeOf(body, 'rubber');
    body.createFixture(new Circle(0.25), { density: 15, friction: 0.6, restitution: 0.6 });
    this.props.push({ kind: 'ball', body, radius: 0.25 });
  }

  private addDoor(ground: Body, x: number): void {
    this.doors.push(new Door(this.world, x));
    const wall = (WALL_TOP - Door.height) / 2;
    ground.createFixture(new Box(Door.thickness / 2, wall, new Vec2(x, Door.height + wall)), { friction: 0 });
  }

  private addCrate(x: number, y: number, size: number): void {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y) });
    madeOf(body, 'wood');
    body.createFixture(new Box(size / 2, size / 2), { density: 40, friction: 0.5 });
    this.props.push({ kind: 'crate', body, size });
  }

  private addBag(ground: Body, x: number): void {
    const width = 0.4, height = 1.4, hook = { x, y: 3.2 };
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, 1.15), angularDamping: 0.6 });
    madeOf(body, 'leather');
    body.createFixture(new Box(width / 2, height / 2), { density: 36, friction: 0.4 });
    this.world.createJoint(new RevoluteJoint({}, ground, body, new Vec2(hook.x, hook.y)));
    this.props.push({ kind: 'bag', body, width, height, hook });
  }
}
