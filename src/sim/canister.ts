import { Box, Vec2, type Body, type World } from 'planck';
import { madeOf } from './events.ts';
import { FIGURE_CATEGORY, LITTER_CATEGORY, type Point, type Ragdoll } from './ragdoll.ts';

export const CANISTER = { width: 0.26, height: 0.62 };
// how long it goes on, how fast it gets, and how soon
const BURNING_SECONDS = 2.5, SPEED = 9.5, STARTING_SECONDS = 0.22, DYING_SECONDS = 0.5;
const STEERING = 7, TURNING = 16;
// never quite straight ahead
const WEAVING = { speed: 8.5, most: 0.55 };
const UPWARDS = 0.4;
// slower than this it is stuck, and tries another way
const STUCK = { speed: 1.2, seconds: 0.18, turn: 2.3 };
const HEAD_ON = 0.34;

// A fire extinguisher with a hole in it: goes wherever it is pointing, bottom first, until it is empty.
export class Canister {
  readonly body: Body;
  private time = 0;
  private stuck = 0;
  private heading: number;
  private readonly serial: number;
  private readonly met = new Set<Ragdoll>();

  constructor(world: World, { x, y }: Point, direction: number, serial: number) {
    this.body = world.createBody({ type: 'dynamic', position: new Vec2(x, y), gravityScale: 0, angularDamping: 1.5 });
    madeOf(this.body, 'steel');
    this.body.createFixture(new Box(CANISTER.width / 2, CANISTER.height / 2), { density: 45, friction: 0.3, restitution: 0.75, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY & ~LITTER_CATEGORY });
    this.heading = direction > 0 ? UPWARDS : Math.PI - UPWARDS;
    this.serial = serial;
  }

  get burning(): boolean {
    return this.time < BURNING_SECONDS;
  }

  // where the foam comes out, and how fast it goes
  get nozzle(): { at: Point; drift: Point } {
    const at = this.body.getWorldPoint(new Vec2(0, CANISTER.height / 2)), back = this.body.getWorldVector(new Vec2(0, 1));
    return { at: { x: at.x, y: at.y }, drift: { x: back.x * 1.6, y: back.y * 1.6 } };
  }

  step(dt: number): void {
    if (!this.burning) return;
    this.time += dt;
    if (!this.burning) return this.body.setGravityScale(1);
    const { x, y } = this.body.getLinearVelocity(), speed = Math.hypot(x, y);
    // off whatever it bounced on
    if (speed > STUCK.speed) this.heading = Math.atan2(y, x);
    this.stuck = speed > STUCK.speed || this.time < STARTING_SECONDS ? 0 : this.stuck + dt;
    if (this.stuck > STUCK.seconds) {
      this.heading += STUCK.turn;
      this.stuck = 0;
    }
    const way = this.heading + WEAVING.most * Math.sin(this.time * WEAVING.speed + this.serial), fast = SPEED * Math.min(1, this.time / STARTING_SECONDS, (BURNING_SECONDS - this.time) / DYING_SECONDS), share = Math.min(1, STEERING * dt);
    this.body.setLinearVelocity(new Vec2(x + (Math.cos(way) * fast - x) * share, y + (Math.sin(way) * fast - y) * share));
    const off = way + Math.PI / 2 - this.body.getAngle();
    this.body.setAngularVelocity(Math.atan2(Math.sin(off), Math.cos(off)) * TURNING);
  }

  // straight into somebody, once each
  hits(ragdoll: Ragdoll): boolean {
    if (!this.burning || this.time < STARTING_SECONDS || this.met.has(ragdoll)) return false;
    const { x, y } = this.body.getPosition(), head = ragdoll.end('head', 'end');
    if (Math.abs(ragdoll.centre().x - x) > HEAD_ON || y > head.y || y < ragdoll.floor().height) return false;
    this.met.add(ragdoll);
    return true;
  }
}
