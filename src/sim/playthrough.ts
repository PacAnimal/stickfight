import { Hero } from './hero.ts';
import type { ItemKind } from './items.ts';
import { Simulation, STEP } from './simulation.ts';
import type { Stickman } from './stickman.ts';

// what it is all for, and how many it takes
export const GOAL: { weapon: ItemKind; kills: number } = { weapon: 'assault', kills: 7 };
// the longest it plays, seconds
const LONGEST = 60 * 60;

// Plays the level from the beginning as `Hero` does, until he has killed GOAL.kills with GOAL.weapon. It only presses keys, so it plays the same everywhere.
export class Playthrough {
  readonly sim: Simulation;
  readonly hero = new Hero();
  kills = 0;
  done = false;
  // time runs as usual
  readonly pace = 1;
  private steps = 0;
  private counted = new Set<Stickman>();

  constructor(seed = 1) {
    this.sim = new Simulation({ seed, level: true });
    this.hero.favourite = GOAL.weapon;
  }

  step(): void {
    const { sim } = this;
    sim.step(this.hero.press(sim));
    this.steps++;
    for (const { figure } of sim.crew) if (figure.dead && !this.counted.has(figure)) {
      this.counted.add(figure);
      if (figure.shotWith === GOAL.weapon) this.kills++;
    }
    this.done ||= this.kills >= GOAL.kills || sim.time > LONGEST;
  }

  // seconds it has played
  get seconds(): number {
    return this.steps * STEP;
  }
}
