import { Circle, Vec2, type Body, type World } from 'planck';
import { madeOf } from './events.ts';
import { FIGURE_CATEGORY, GROUND_CATEGORY, LITTER_CATEGORY, place, type Point } from './ragdoll.ts';
import type { Stickman } from './stickman.ts';

export const GRENADE = { radius: 0.055, fuse: 3, most: 2 };

// Harmless until somebody pulls the pin, and from then on nothing stops it.
export class Grenade {
  readonly body: Body;
  live = false;
  // since the pin came out
  burnt = 0;
  // whose hand it is in
  by: Stickman | null = null;
  // who pulled the pin, for as long as it is about
  thrower: Stickman | null = null;
  // on its way past a floor, beside a ladder: which way, and how high it is once it is through
  private passes: { way: number; y: number } | null = null;

  constructor(world: World, { x, y }: Point) {
    this.body = world.createBody({ type: 'dynamic', position: new Vec2(x, y), angularDamping: 18, linearDamping: 0.1 });
    madeOf(this.body, 'steel');
    this.body.createFixture(new Circle(GRENADE.radius), { density: 300, friction: 0.8, restitution: 0.28, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY & ~LITTER_CATEGORY });
  }

  pull(by: Stickman): void {
    this.live = true;
    this.by = by;
    this.thrower = by;
    this.body.setActive(false);
  }

  carry({ x, y }: Point): void {
    place(this.body, new Vec2(x, y), 0);
  }

  fly({ x, y }: Point, spin: number): void {
    this.by = null;
    this.body.setActive(true);
    this.body.setAwake(true);
    this.body.setLinearDamping(0.1);
    this.body.setLinearVelocity(new Vec2(x, y));
    this.body.setAngularVelocity(spin);
  }

  // up or down through the hole that a ladder goes through
  slip(way: number, y: number): void {
    this.passes = { way, y };
    this.feels(false);
  }

  private feels(ground: boolean): void {
    for (let fixture = this.body.getFixtureList(); fixture; fixture = fixture.getNext()) fixture.setFilterMaskBits(0xffff & ~FIGURE_CATEGORY & ~LITTER_CATEGORY & (ground ? 0xffff : ~GROUND_CATEGORY));
  }

  // it does not roll far
  land(): void {
    this.body.setLinearDamping(5);
  }

  // true once it goes off
  step(dt: number): boolean {
    if (this.live) this.burnt += dt;
    if (this.passes && this.passes.way * (this.body.getPosition().y - this.passes.y) > 0) {
      this.passes = null;
      this.feels(true);
    }
    return this.burnt >= GRENADE.fuse;
  }

  get left(): number {
    return GRENADE.fuse - this.burnt;
  }
}
