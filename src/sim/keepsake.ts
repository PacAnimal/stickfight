import { Polygon, Vec2, type Body, type World } from 'planck';
import { FIGURE_CATEGORY, LITTER_CATEGORY, type Point } from './ragdoll.ts';

const SIZES = { hat: { width: 0.44, height: 0.135 }, cigarette: { width: 0.13, height: 0.034 } };

// A hat or a cigarette that has been knocked off somebody, until he picks it up again.
export class Keepsake {
  readonly body: Body;
  readonly kind: keyof typeof SIZES;
  // a cigarette goes on burning, seconds
  burnt: number;

  constructor(world: World, kind: keyof typeof SIZES, { x, y }: Point, velocity: Point, burnt = 0) {
    const { width, height } = SIZES[kind];
    this.kind = kind;
    this.burnt = burnt;
    this.body = world.createBody({ type: 'dynamic', position: new Vec2(x, y), angularDamping: 1.5 });
    // slanted, so it never comes to rest on its edge
    const outline = [[-0.5, -0.2], [-0.3, -0.5], [0.3, -0.5], [0.5, -0.2], [0.2, 0.5], [-0.2, 0.5]].map(([x, y]) => new Vec2(x! * width, y! * height));
    this.body.createFixture(new Polygon(outline), { density: 20, friction: 0.8, restitution: 0.1, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY & ~LITTER_CATEGORY });
    this.body.setLinearVelocity(new Vec2(velocity.x, velocity.y));
    this.body.setAngularVelocity(velocity.x < 0 ? 6 : -6);
  }
}
