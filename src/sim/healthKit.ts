import { Box, Vec2, type Body, type World } from 'planck';
import { FIGURE_CATEGORY, LITTER_CATEGORY, place, type Point } from './ragdoll.ts';

// low is how high up the wall its lower edge is
export const HEALTH_KIT = { width: 0.42, height: 0.3, low: 1.2 };
// what is in one, in points of health
export const HEALS = 60;
// landing this fast or faster is heard
const HEARD = 0.6;

// Hangs on a wall until somebody takes it down, or knocks it down. What he does not use stays in it.
// Off the wall it is a box that lands on whatever is under it, a crate as well as the floor, and tips off it if that goes.
export class HealthKit {
  // the middle of its lower edge
  at: Point;
  hangs = true;
  open = false;
  left = HEALS;
  // what it lies on, or would lie on
  floor: number;
  // somebody has it in his hands
  held = false;
  // off the wall and not in anybody's hands
  body: Body | null = null;
  private readonly world: World | null;
  private falling = 0;

  constructor(x: number, floor: number, world: World | null = null) {
    this.at = { x, y: floor + HEALTH_KIT.low };
    this.floor = floor;
    this.world = world;
  }

  // whether it landed just now, and how fast
  step(): number {
    if (this.hangs || this.held) return this.loosen();
    if (!this.world) return 0;
    this.body ??= this.drop();
    const { x, y } = this.body.getPosition(), angle = this.body.getAngle(), down = -this.body.getLinearVelocity().y;
    this.at = { x: x + Math.sin(angle) * HEALTH_KIT.height / 2, y: y - Math.cos(angle) * HEALTH_KIT.height / 2 };
    const was = this.falling;
    this.falling = down;
    return was > HEARD && down < was / 3 ? was : 0;
  }

  // lies on what it lies on, so whoever opens it kneels on that
  settled(floorAt: (x: number, y: number) => number): boolean {
    if (!this.body) return true;
    const still = this.body.getLinearVelocity().length() < 0.05;
    if (still) this.floor = Math.max(floorAt(this.at.x, this.at.y + 0.1), this.at.y);
    return still;
  }

  // tipped over on what it landed on, radians
  get angle(): number {
    return this.body?.getAngle() ?? 0;
  }

  near({ x, y }: Point, margin: number): boolean {
    return Math.abs(x - this.at.x) < HEALTH_KIT.width / 2 + margin && y > this.at.y - margin && y < this.at.y + HEALTH_KIT.height + margin;
  }

  // a blast or a bullet
  push(x: number, y: number): void {
    this.body?.applyLinearImpulse(new Vec2(x, y), this.body.getWorldCenter(), true);
  }

  private drop(): Body {
    const body = this.world!.createBody({ type: 'dynamic', position: new Vec2(this.at.x, this.at.y + HEALTH_KIT.height / 2), angularDamping: 2 });
    body.createFixture(new Box(HEALTH_KIT.width / 2, HEALTH_KIT.height / 2), { density: 12, friction: 0.7, restitution: 0.05, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY & ~LITTER_CATEGORY });
    place(body, body.getPosition(), 0);
    return body;
  }

  // in his hands it goes where his hands go
  private loosen(): number {
    if (this.body) this.world!.destroyBody(this.body);
    this.body = null;
    return 0;
  }
}
