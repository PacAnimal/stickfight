import type { Simulation } from '../sim/simulation.ts';
import { MAX_HEALTH, type Stickman } from '../sim/stickman.ts';
import { enemyColour } from './shapes.ts';
import type { Gauge } from './healthBarArt.ts';

export type Side = 'left' | 'right';
export interface HealthBar { side: Side; colour: number; health: number; was: number; row: number; open: number }

// how long somebody is on the other side of him before his bar goes there too
const SETTLED_SECONDS = 0.8;
// folding up on one side and out on the other, and moving up a row
const FOLDING_SECONDS = 0.15;
const ROW_EASE = 12;
// how long the empty bar of a dead man stays
const EMPTY_SECONDS = 0.6;
// nobody gets a bar before he is on the same floor, metres
const UPSTAIRS = 2.8;

// what a blow took stays for a moment, and then runs out, in points a second
const STAYS_SECONDS = 0.45;
const RUNS_OUT = 70;
// how quickly the mark moves up to where another bottle will get him
const GOAL_EASE = 9;

// Follows the health of one of them from a little behind.
class Trail {
  was = 0;
  private last = 0;
  private since = 0;

  update(health: number, seconds: number): void {
    this.since = health < this.last ? 0 : this.since + seconds;
    this.last = health;
    this.was = Math.max(health, this.since < STAYS_SECONDS ? this.was : this.was - RUNS_OUT * seconds);
  }
}

const shareOf = ({ health, fullHealth }: Stickman): number => MAX_HEALTH * health / fullHealth;

interface Tracked { trail: Trail; figure: Stickman; side: Side; crossed: number; dead: number; row: number; open: number }

// Which side of the player every enemy's bar is on, and how far it has got on its way there.
export class HealthBars {
  private tracked: Tracked[] = [];
  private readonly trail = new Trail();
  private him: Gauge = { health: 0, was: 0, goal: 0 };

  update({ stickman, crew, fallen }: Simulation, seconds: number): void {
    const { x, y } = stickman.ragdoll.centre(), sideOf = (figure: Stickman): Side => figure.ragdoll.centre().x < x ? 'left' : 'right';
    this.follow(stickman, seconds);
    for (const { figure, asleep } of crew) if (!asleep && !figure.riding && Math.abs(figure.ragdoll.centre().y - y) < UPSTAIRS && !figure.dead && !this.tracked.some(bar => bar.figure === figure)) this.tracked.push({ trail: new Trail(), figure, side: sideOf(figure), crossed: 0, dead: 0, row: this.on(sideOf(figure)).length, open: 0 });
    const present = new Set([...crew.filter(({ asleep }) => !asleep).map(({ figure }) => figure), ...fallen]);
    for (const bar of this.tracked) {
      bar.trail.update(shareOf(bar.figure), seconds);
      bar.dead = bar.figure.dead ? bar.dead + seconds : 0;
      bar.crossed = sideOf(bar.figure) === bar.side || bar.figure.dead ? 0 : bar.crossed + seconds;
      const leaving = bar.crossed >= SETTLED_SECONDS || bar.dead >= EMPTY_SECONDS;
      bar.open = Math.max(0, Math.min(1, bar.open + (leaving ? -1 : 1) * seconds / FOLDING_SECONDS));
      if (bar.open > 0 || bar.dead > 0 || !leaving) continue;
      bar.side = sideOf(bar.figure);
      bar.crossed = 0;
      // joins the others at the bottom
      this.tracked = [...this.tracked.filter(other => other !== bar), bar];
      bar.row = this.on(bar.side).length - 1;
    }
    this.tracked = this.tracked.filter(({ figure, dead, open }) => present.has(figure) && !(dead >= EMPTY_SECONDS && open === 0));
    for (const side of ['left', 'right'] as const) for (const [row, bar] of this.on(side).entries()) bar.row += (row - bar.row) * (1 - Math.exp(-ROW_EASE * seconds));
  }

  get bars(): HealthBar[] {
    return this.tracked.map(({ trail, figure, side, row, open }) => ({ side, colour: enemyColour(figure.number), health: shareOf(figure), was: trail.was, row, open }));
  }

  // his own, in points of health
  get own(): Gauge {
    return this.him;
  }

  private follow({ health, relief }: Stickman, seconds: number): void {
    this.trail.update(health, seconds);
    const wanted = Math.min(MAX_HEALTH, health + relief), before = Math.max(health, Math.min(this.him.goal, wanted));
    this.him = { health, was: this.trail.was, goal: relief > 0 ? before + (wanted - before) * (1 - Math.exp(-GOAL_EASE * seconds)) : health };
  }

  private on(side: Side): Tracked[] {
    return this.tracked.filter(bar => bar.side === side);
  }
}
