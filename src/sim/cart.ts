import { Box, Vec2, type Body, type World } from 'planck';
import { madeOf } from './events.ts';
import { FIGURE_CATEGORY, LITTER_CATEGORY, type Point, type Ragdoll } from './ragdoll.ts';

export const CART = {
  width: 0.92, height: 1.02,
  strength: 7,
  // how near a blow has to be to its middle, and how fast it leaves, metres a second
  struck: 0.62, light: 4.4, heavy: 7.6,
  // from his middle to its middle when he pushes it, and how much faster than him it rolls
  ahead: 0.74, leads: 1.06,
  // how fast it has to roll to knock somebody over, whoever runs into whom, and go into something behind him to hurt that
  rams: 3.2, wrecks: 2.6, reach: 0.5,
  // what is left of its speed after somebody, and after a piece of furniture
  through: 0.72, slowed: 0.8,
  rattles: 0.32, heard: 0.9,
};
const FRICTION = 0.025, DAMPING = 0.3;

// A shopping cart. It rolls at the slightest push, down stairs and escalators too, and through whoever is in the way.
export class Cart {
  readonly body: Body;
  readonly serial: number;
  strength = CART.strength;
  // which way it was hit the last time
  direction: 1 | -1 = 1;
  hits = 0;
  // the furniture this one push has gone through already, and what has hit it
  through = new Set<object>();
  readonly felt = new WeakSet<object>();
  // whoever set it going the last time
  sentBy: Ragdoll | null = null;
  private met = new Set<Ragdoll>();
  private rolled = 0;

  constructor(world: World, { x, y }: Point, serial: number) {
    this.serial = serial;
    this.body = world.createBody({ type: 'dynamic', position: new Vec2(x, y + CART.height / 2), linearDamping: DAMPING, angularDamping: 2 });
    madeOf(this.body, 'steel');
    // heavy at the bottom, or it would lie on its side all the time
    const solid = { friction: FRICTION, restitution: 0.25, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY & ~LITTER_CATEGORY };
    this.body.createFixture(new Box(CART.width / 2, 0.08, new Vec2(0, 0.08 - CART.height / 2)), { ...solid, density: 90 });
    this.body.createFixture(new Box(CART.width / 2 - 0.05, CART.height / 2 - 0.08, new Vec2(0, 0.08)), { ...solid, density: 5 });
  }

  get speed(): number {
    return this.body.getLinearVelocity().x;
  }

  // off it goes, and everybody but whoever sent it is in the way again
  shove(speed: number, up = 0, by?: Ragdoll): void {
    this.direction = speed < 0 ? -1 : 1;
    this.through = new Set();
    this.met = new Set(by ? [by] : []);
    this.sentBy = by ?? null;
    this.body.setAwake(true);
    this.body.setLinearVelocity(new Vec2(speed, Math.max(up, this.body.getLinearVelocity().y)));
  }

  // somebody walks behind it, and it only gets there first
  push(speed: number, by: Ragdoll): void {
    this.sentBy = by;
    this.body.setAwake(true);
    this.body.setLinearVelocity(new Vec2(speed, this.body.getLinearVelocity().y));
  }

  slow(share: number): void {
    const { x, y } = this.body.getLinearVelocity();
    this.body.setLinearVelocity(new Vec2(x * share, y));
  }

  // whether that was the end of it
  take(damage: number, direction: number): boolean {
    this.strength -= damage;
    this.direction = direction < 0 ? -1 : 1;
    this.hits++;
    return this.strength <= 0;
  }

  // whether it knocks him over, once for every push
  rams(ragdoll: Ragdoll): boolean {
    if (this.met.has(ragdoll)) return false;
    const { x, y } = this.body.getPosition(), at = ragdoll.end('torso', 'end'), closing = this.speed - ragdoll.velocity().x;
    if (Math.abs(closing) < CART.rams || Math.abs(this.speed) < CART.rams || Math.abs(at.x - x) > CART.reach || Math.abs(at.y - y) > CART.height * 0.9 || (at.x - x) * this.speed < -0.15) return false;
    this.met.add(ragdoll);
    return true;
  }

  // whether it is time to be heard again
  rattle(dt: number): boolean {
    const before = Math.floor(this.rolled / CART.rattles);
    if (Math.abs(this.speed) > CART.heard) this.rolled += dt;
    return Math.floor(this.rolled / CART.rattles) > before;
  }
}
