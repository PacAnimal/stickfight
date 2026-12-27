import type { Simulation } from '../sim/simulation.ts';
import { MAX_HEALTH, type Stickman } from '../sim/stickman.ts';
import { enemyColour } from './shapes.ts';

export type Side = 'left' | 'right';
export interface HealthBar { side: Side; colour: number; health: number; row: number; open: number }

// how long somebody is on the other side of him before his bar goes there too
const SETTLED_SECONDS = 0.8;
// folding up on one side and out on the other, and moving up a row
const FOLDING_SECONDS = 0.15;
const ROW_EASE = 12;
// how long the empty bar of a dead man stays
const EMPTY_SECONDS = 0.6;
// nobody gets a bar before he is on the same floor, metres
const UPSTAIRS = 2.8;

interface Tracked { figure: Stickman; side: Side; crossed: number; dead: number; row: number; open: number }

// Which side of the player every enemy's bar is on, and how far it has got on its way there.
export class HealthBars {
  private tracked: Tracked[] = [];

  update({ stickman, crew, fallen }: Simulation, seconds: number): void {
    const { x, y } = stickman.ragdoll.centre(), sideOf = (figure: Stickman): Side => figure.ragdoll.centre().x < x ? 'left' : 'right';
    for (const { figure, asleep } of crew) if (!asleep && !figure.riding && Math.abs(figure.ragdoll.centre().y - y) < UPSTAIRS && !figure.dead && !this.tracked.some(bar => bar.figure === figure)) this.tracked.push({ figure, side: sideOf(figure), crossed: 0, dead: 0, row: this.on(sideOf(figure)).length, open: 0 });
    const present = new Set([...crew.filter(({ asleep }) => !asleep).map(({ figure }) => figure), ...fallen]);
    for (const bar of this.tracked) {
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
    return this.tracked.map(({ figure, side, row, open }) => ({ side, colour: enemyColour(figure.number), health: MAX_HEALTH * figure.health / figure.fullHealth, row, open }));
  }

  private on(side: Side): Tracked[] {
    return this.tracked.filter(bar => bar.side === side);
  }
}
