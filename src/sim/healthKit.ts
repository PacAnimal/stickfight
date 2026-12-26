import type { Point } from './ragdoll.ts';

// low is how high up the wall its lower edge is
export const HEALTH_KIT = { width: 0.42, height: 0.3, low: 1.2 };
// what is in one, in points of health
export const HEALS = 60;
const GRAVITY = 10;

// Hangs on a wall until somebody takes it down, or knocks it down. What he does not use stays in it.
export class HealthKit {
  // the middle of its lower edge
  at: Point;
  hangs = true;
  open = false;
  left = HEALS;
  // under it
  floor: number;
  // somebody has it in his hands
  held = false;
  private speed = 0;

  constructor(x: number, floor: number) {
    this.at = { x, y: floor + HEALTH_KIT.low };
    this.floor = floor;
  }

  // whether it reached the floor just now, and how fast
  step(dt: number): number {
    if (this.hangs || this.held || this.at.y <= this.floor) return 0;
    this.speed += GRAVITY * dt;
    this.at = { x: this.at.x, y: Math.max(this.floor, this.at.y - this.speed * dt) };
    const { speed } = this;
    if (this.at.y > this.floor) return 0;
    this.speed = 0;
    return speed;
  }

  near({ x, y }: Point, margin: number): boolean {
    return Math.abs(x - this.at.x) < HEALTH_KIT.width / 2 + margin && y > this.at.y - margin && y < this.at.y + HEALTH_KIT.height + margin;
  }
}
