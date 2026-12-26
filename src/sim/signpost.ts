import { Box, Edge, testOverlap, Transform, Vec2, type Shape } from 'planck';
import type { Point } from './ragdoll.ts';
import type { Simulation } from './simulation.ts';

// he knows the way once he is this far off, and forgets it when he has got nowhere for a while with nobody around
const UNDER_WAY = 6;
const LOST_SECONDS = 9;
const ALONE = 9;
const FADING_SECONDS = 0.4;
// where it hangs, from him and from the floor: as high as his head, so he can hit it
const AHEAD = 1.7;
const HEIGHT = 1.6;
const SWAY = { width: 0.13, speed: 4.5 };
export const ARROW = { length: 1.1, height: 0.54 };
const OUTLINE = new Box(ARROW.length / 2, ARROW.height / 2);

// The glass arrow that says where to go. It hangs where it is put up, until he is under way or somebody breaks it.
export class Signpost {
  opacity = 1;
  private post: Point;
  private furthest = 0;
  private lost = 0;
  private broken = false;
  private time = 0;

  constructor(sim: Simulation) {
    this.post = this.ahead(sim);
  }

  // its middle, swaying the way it points
  get at(): Point {
    return { x: this.post.x + Math.sin(this.time * SWAY.speed) * SWAY.width, y: this.post.y };
  }

  update(sim: Simulation, seconds: number): void {
    const { x } = sim.stickman.ragdoll.centre(), alone = !sim.crew.some(({ figure }) => !figure.dead && Math.abs(figure.ragdoll.centre().x - x) < ALONE);
    this.time += seconds;
    if (x > this.furthest + 1) {
      this.furthest = x;
      this.lost = 0;
    }
    this.lost = alone ? this.lost + seconds : 0;
    const lost = this.lost > LOST_SECONDS, near = Math.abs(x - this.post.x) < UNDER_WAY;
    // another one, where he is now
    if (lost && this.opacity === 0) {
      this.post = this.ahead(sim);
      this.broken = false;
    }
    const shown = !this.broken && near && (this.furthest < UNDER_WAY || lost);
    this.opacity = Math.max(0, Math.min(1, this.opacity + (shown ? 1 : -1) * seconds / FADING_SECONDS));
    if (this.opacity > 0) this.feel(sim);
  }

  // above whichever floor is higher, his own or the one ahead
  private ahead({ stickman: { ragdoll }, level }: Simulation): Point {
    const x = ragdoll.centre().x + AHEAD, ground = level?.grounds.find(({ from, to }) => x >= from && x < to);
    return { x, y: Math.max(ragdoll.floor().height, ground?.y ?? -Infinity) + HEIGHT };
  }

  // what he hits with, or a bullet
  private feel(sim: Simulation): void {
    const { stickman, events } = sim;
    if (stickman.attack?.phase === 'strike') for (const body of stickman.strikers().keys()) {
      for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
        if (!this.touches(fixture.getShape(), body.getTransform())) continue;
        const velocity = body.getLinearVelocity();
        return this.shatter(sim, body.getPosition(), Math.sign(velocity.x) || stickman.ragdoll.facing, velocity.length());
      }
    }
    for (const event of events) {
      if (event.kind !== 'shot') continue;
      const to = [event.to, ...event.others].find(end => this.touches(new Edge(new Vec2(event.x, event.y), new Vec2(end.x, end.y)), Transform.identity()));
      if (to) return this.shatter(sim, this.at, Math.sign(to.x - event.x) || 1, event.strength);
    }
  }

  private touches(shape: Shape, where: Transform): boolean {
    return testOverlap(OUTLINE, 0, shape, 0, new Transform(new Vec2(this.at.x, this.at.y), 0), where);
  }

  private shatter(sim: Simulation, { x, y }: Point, direction: number, strength: number): void {
    this.broken = true;
    this.opacity = this.lost = 0;
    sim.emit({ kind: 'shatter', x, y, strength, direction, middle: this.at });
  }
}
