import { Box } from 'planck';
import { glassHit } from './glass.ts';
import type { Level } from './level.ts';
import type { Point } from './ragdoll.ts';
import type { Simulation } from './simulation.ts';

// he knows the way once he is this far off, and forgets it when he has got nowhere for a while with nobody around
const UNDER_WAY = 6;
const LOST_SECONDS = 9;
const ALONE = { away: 9, height: 2 };
const FADING_SECONDS = 0.4;
// one that is less to look at than this is not there to be hit
const CLEAR = 0.6;
// where it hangs, from him and from the floor: as high as his head, so he can hit it
const AHEAD = 1.7;
const HEIGHT = 1.6;
const SWAY = { width: 0.13, speed: 4.5 };
// a climb or a drop this close gets the arrow, or else it points towards it
const NEXT_TURN = 5;
const BESIDE_TURN = 0.6;
// this far from the way on, he is on another floor
const ASTRAY = 1.2;
export const ARROW = { length: 1.1, height: 0.54 };
const OUTLINE = new Box(ARROW.length / 2, ARROW.height / 2);

const WAYS = { right: 0, left: Math.PI, up: Math.PI / 2, down: -Math.PI / 2 };
type Way = keyof typeof WAYS;

export interface Arrow { at: Point; angle: number; opacity: number }
interface Post { x: number; y: number; way: Way; broken: boolean; opacity: number }

// The glass arrow that says where to go, never more than one at a time. It hangs where it is put up, until he is under way or somebody breaks it.
export class Signpost {
  private post: Post;
  private furthest = 0;
  private deepest = 0;
  private lost = 0;
  private time = 0;

  constructor(sim: Simulation) {
    this.post = { ...this.guide(sim), opacity: 1 };
  }

  get opacity(): number {
    return this.post.opacity;
  }

  get at(): Point {
    return this.middle(this.post);
  }

  get arrow(): Arrow | null {
    const { opacity, way } = this.post;
    return opacity > 0 ? { at: this.at, angle: WAYS[way], opacity } : null;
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
    const lost = this.lost > LOST_SECONDS, near = Math.abs(x - this.post.x) < UNDER_WAY;
    // a new one, where he is now
    if (lost && this.post.opacity === 0) this.post = this.guide(sim);
    const wanted = near && (this.furthest < UNDER_WAY || lost);
    this.post.opacity = Math.max(0, Math.min(1, this.post.opacity + (wanted && !this.post.broken ? 1 : -1) * seconds / FADING_SECONDS));
    const hit = this.post.opacity > CLEAR ? glassHit(sim, OUTLINE, this.at, WAYS[this.post.way]) : null;
    if (hit) this.shatter(sim, this.post, hit.at, hit.direction, hit.strength);
  }

  // swaying the way it points
  private middle({ x, y, way }: Post): Point {
    const sway = Math.sin(this.time * SWAY.speed) * SWAY.width;
    return { x: x + Math.cos(WAYS[way]) * sway, y: y + Math.sin(WAYS[way]) * sway };
  }

  private guide({ stickman: { ragdoll }, level }: Simulation): Post {
    const { x } = ragdoll.centre(), { height } = ragdoll.floor();
    const post = (at: number, y: number, way: Way): Post => ({ x: at, y: y + HEIGHT, way, broken: false, opacity: 0 });
    // above whichever floor is higher, his own or the one ahead
    const onwards = post(x + AHEAD, Math.max(height, level && Math.abs(level.pathAt(x + AHEAD) - height) < ASTRAY ? level.pathAt(x + AHEAD) : -Infinity), 'right');
    if (!level) return onwards;
    // to the nearest way down, once down is the way, or to the elevator at the bottom
    const site = level.downhill(x, height);
    if (site) {
      const down = level.turns.filter(turn => turn.x > site.from && turn.x < site.to && Math.abs(turn.y - height) < ASTRAY).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      if (!down) return post(x + AHEAD, height, 'right');
      const way = down.x > x ? 1 : -1;
      return Math.abs(down.x - x) < NEXT_TURN ? post(down.x + (down.go === 'up' ? -BESIDE_TURN : BESIDE_TURN), down.y, down.go) : post(x + way * AHEAD, height, way > 0 ? 'right' : 'left');
    }
    const off = height - level.pathAt(x);
    // down in a cellar the ladder is the way back, and from a roof everything on the right leads down again
    if (off < -ASTRAY) {
      const ladder = nearestLadder(level, x, height);
      return ladder === null ? onwards : post(ladder + BESIDE_TURN, height, 'up');
    }
    if (off > ASTRAY) return onwards;
    const turn = level.turns.find(({ x: at, y }) => at > x - BESIDE_TURN && at < x + NEXT_TURN && Math.abs(y - height) < ASTRAY * 3);
    return turn ? post(turn.x + (turn.go === 'up' ? -BESIDE_TURN : BESIDE_TURN), turn.y, turn.go) : onwards;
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
