import { Box, Polygon, Vec2, type Body, type World } from 'planck';
import { GROUND_CATEGORY, place, type Point } from './ragdoll.ts';

// up is the way it rises, whichever way it goes. main is one that is the way on
export interface Belt { from: number; to: number; low: number; high: number; up: 1 | -1; climbs: boolean; main?: true }

export const ESCALATOR = { rise: 0.21, run: 0.34, speed: 0.6, rail: 0.95 };
// how long it takes to stop for good, and how near it something has to be to go with it
const STOPPING_SECONDS = 0.5, RIDES = { above: 0.35, below: 0.3 };
const DEEP = 1.5;
// marks steps, which are a floor to stand on but do not catch his legs on the way up
export const STEPS = 'steps';

// the slope through the inner corners of the steps, or null beside it
export const heightOn = ({ from, to, low, high, up }: Belt, x: number): number | null => x < from || x > to ? null : low + (high - low) * (up > 0 ? x - from : to - x) / (to - from);

// Stairs that move. The steps are one body that slides along the slope and starts over after each step, and whoever stands on it is moved as far as it goes, so that to him it is like any other stairs.
export class Escalator {
  readonly belt: Belt;
  readonly count: number;
  // how far a step has come out of the floor at the bottom, 0 to 1
  phase = 0;
  halted = false;
  private pace = 1;
  private readonly steps: Body;

  constructor(world: World, ground: Body, belt: Belt) {
    this.belt = belt;
    const { from, to, low, high, up } = belt, half = ESCALATOR.run / 2;
    this.count = Math.round((to - from) / ESCALATOR.run);
    ground.createFixture(new Polygon([new Vec2(from, low), new Vec2(to, low), new Vec2(up > 0 ? to : from, high)]), { friction: 1, filterCategoryBits: GROUND_CATEGORY });
    // the last one stays, and the others go in under it
    const top = up > 0 ? to : from;
    ground.createFixture(new Box(half, DEEP / 2, new Vec2(top - up * half, high - DEEP / 2)), { friction: 1, userData: STEPS });
    this.steps = world.createBody({ type: 'static' });
    for (const { left, right, high: tread } of this.treads()) this.steps.createFixture(new Box(half, DEEP / 2, new Vec2((left + right) / 2, tread - DEEP / 2)), { friction: 1, userData: STEPS });
  }

  // all that move, from the one that is just coming out of the floor
  treads(): { left: number; right: number; high: number }[] {
    const { from, to, low, up } = this.belt, { rise, run } = ESCALATOR;
    return Array.from({ length: this.count }, (_, i) => {
      const near = (i - 1 + this.phase) * run, left = up > 0 ? from + near : to - near - run;
      return { left, right: left + run, high: low + (i + this.phase) * rise };
    });
  }

  get speed(): number {
    return this.pace * ESCALATOR.speed;
  }

  moves(body: Body): boolean {
    return body === this.steps;
  }

  halt(): void {
    this.halted = true;
  }

  // how far everything on it went
  step(dt: number): Point {
    if (this.halted) this.pace = Math.max(0, this.pace - dt / STOPPING_SECONDS);
    const { up, climbs } = this.belt, { rise, run } = ESCALATOR, along = (climbs ? 1 : -1) * this.speed * dt / run;
    if (along !== 0) {
      this.phase += along;
      this.phase -= Math.floor(this.phase);
      place(this.steps, new Vec2(up * this.phase * run, this.phase * rise), 0);
    }
    return { x: up * along * run, y: along * rise };
  }

  // whether something with its lowest point there goes with it
  carries({ x, y }: Point): boolean {
    const height = heightOn(this.belt, x);
    return height !== null && y > height - RIDES.below && y < height + RIDES.above;
  }
}
