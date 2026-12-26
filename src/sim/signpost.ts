import { Box, Edge, testOverlap, Transform, Vec2, type Shape } from 'planck';
import type { Level } from './level.ts';
import type { Point } from './ragdoll.ts';
import type { Simulation } from './simulation.ts';

// he knows the way once he is this far off, and forgets it when he has got nowhere for a while with nobody around
const UNDER_WAY = 6;
const LOST_SECONDS = 9;
const ALONE = { away: 9, height: 2 };
const FADING_SECONDS = 0.4;
// where it hangs, from him and from the floor: as high as his head, so he can hit it
const AHEAD = 1.7;
const HEIGHT = 1.6;
const SWAY = { width: 0.13, speed: 4.5 };
// a climb or a drop he is close to, and one that is worth an arrow of its own
const AT_TURN = 2.2;
const NEXT_TURN = 7;
const BESIDE_TURN = 0.6;
// this far from the way on, he is on another floor
const ASTRAY = 1.2;
export const ARROW = { length: 1.1, height: 0.54 };
const OUTLINE = new Box(ARROW.length / 2, ARROW.height / 2);

const WAYS = { right: 0, left: Math.PI, up: Math.PI / 2, down: -Math.PI / 2 };
type Way = keyof typeof WAYS;

export interface Arrow { at: Point; angle: number; opacity: number }
interface Post { x: number; y: number; way: Way; broken: boolean; opacity: number }

// The glass arrows that say where to go. They hang where they are put up, until he is under way or somebody breaks them.
export class Signpost {
  private posts: Post[];
  private furthest = 0;
  private deepest = 0;
  private lost = 0;
  private time = 0;

  constructor(sim: Simulation) {
    this.posts = this.guide(sim);
    for (const post of this.posts) post.opacity = 1;
  }

  // the one beside him
  get opacity(): number {
    return this.posts[0]!.opacity;
  }

  get at(): Point {
    return this.middle(this.posts[0]!);
  }

  get arrows(): Arrow[] {
    return this.posts.filter(({ opacity }) => opacity > 0).map(post => ({ at: this.middle(post), angle: WAYS[post.way], opacity: post.opacity }));
  }

  update(sim: Simulation, seconds: number): void {
    const { x, y } = sim.stickman.ragdoll.centre();
    const alone = !sim.crew.some(({ figure }) => !figure.dead && Math.abs(figure.ragdoll.centre().x - x) < ALONE.away && Math.abs(figure.ragdoll.centre().y - y) < ALONE.height);
    this.time += seconds;
    if (x > this.furthest + 1 || y < this.deepest - 2) {
      this.furthest = Math.max(x, this.furthest);
      this.deepest = Math.min(y, this.deepest);
      this.lost = 0;
    }
    this.lost = alone ? this.lost + seconds : 0;
    const lost = this.lost > LOST_SECONDS, near = Math.abs(x - this.posts[0]!.x) < UNDER_WAY;
    // new ones, where he is now
    if (lost && this.arrows.length === 0) this.posts = this.guide(sim);
    const wanted = near && (this.furthest < UNDER_WAY || lost);
    for (const post of this.posts) post.opacity = Math.max(0, Math.min(1, post.opacity + (wanted && !post.broken ? 1 : -1) * seconds / FADING_SECONDS));
    for (const post of this.posts) if (post.opacity > 0) this.feel(sim, post);
  }

  // swaying the way it points
  private middle({ x, y, way }: Post): Point {
    const sway = Math.sin(this.time * SWAY.speed) * SWAY.width;
    return { x: x + Math.cos(WAYS[way]) * sway, y: y + Math.sin(WAYS[way]) * sway };
  }

  private guide({ stickman: { ragdoll }, level }: Simulation): Post[] {
    const { x } = ragdoll.centre(), { height } = ragdoll.floor();
    const post = (at: number, y: number, way: Way): Post => ({ x: at, y: y + HEIGHT, way, broken: false, opacity: 0 });
    // above whichever floor is higher, his own or the one ahead
    const onwards = post(x + AHEAD, Math.max(height, level && Math.abs(level.pathAt(x + AHEAD) - height) < ASTRAY ? level.pathAt(x + AHEAD) : -Infinity), 'right');
    if (!level) return [onwards];
    // to the nearest way down, once down is the way
    if (level.complex && x > level.complex.from) {
      const down = level.turns.filter(turn => turn.x > level.complex!.from && Math.abs(turn.y - height) < ASTRAY).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      if (!down) return [post(x + AHEAD, height, 'right')];
      const way = down.x > x ? 1 : -1, there = post(down.x + BESIDE_TURN, down.y, 'down');
      return Math.abs(down.x - x) < AT_TURN ? [there] : [post(x + way * AHEAD, height, way > 0 ? 'right' : 'left'), there];
    }
    const off = height - level.pathAt(x);
    // down in a cellar the ladder is the way back, and from a roof everything on the right leads down again
    if (off < -ASTRAY) {
      const ladder = nearestLadder(level, x, height);
      return ladder === null ? [onwards] : [post(ladder + BESIDE_TURN, height, 'up')];
    }
    if (off > ASTRAY) return [onwards];
    const turn = level.turns.find(({ x: at, y }) => at > x - BESIDE_TURN && at < x + NEXT_TURN && Math.abs(y - height) < ASTRAY * 3);
    if (!turn) return [onwards];
    const there = post(turn.x + (turn.go === 'up' ? -BESIDE_TURN : BESIDE_TURN), turn.y, turn.go);
    return turn.x - x < AT_TURN ? [there] : [onwards, there];
  }

  // what he hits with, or a bullet
  private feel(sim: Simulation, post: Post): void {
    const { stickman, events } = sim;
    if (stickman.attack?.phase === 'strike') for (const body of stickman.strikers().keys()) {
      for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
        if (!this.touches(post, fixture.getShape(), body.getTransform())) continue;
        const velocity = body.getLinearVelocity();
        return this.shatter(sim, post, body.getPosition(), Math.sign(velocity.x) || stickman.ragdoll.facing, velocity.length());
      }
    }
    for (const event of events) {
      if (event.kind !== 'shot') continue;
      const to = [event.to, ...event.others].find(end => this.touches(post, new Edge(new Vec2(event.x, event.y), new Vec2(end.x, end.y)), Transform.identity()));
      if (to) return this.shatter(sim, post, this.middle(post), Math.sign(to.x - event.x) || 1, event.strength);
    }
  }

  private touches(post: Post, shape: Shape, where: Transform): boolean {
    const { x, y } = this.middle(post);
    return testOverlap(OUTLINE, 0, shape, 0, new Transform(new Vec2(x, y), WAYS[post.way]), where);
  }

  private shatter(sim: Simulation, post: Post, { x, y }: Point, direction: number, strength: number): void {
    post.broken = true;
    post.opacity = this.lost = 0;
    sim.emit({ kind: 'shatter', x, y, strength, direction, middle: this.middle(post), angle: WAYS[post.way] });
  }
}

function nearestLadder({ ladders }: Level, x: number, floor: number): number | null {
  const up = ladders.filter(({ from }) => Math.abs(from - floor) < 0.3).map(ladder => ladder.x).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  return up[0] ?? null;
}
