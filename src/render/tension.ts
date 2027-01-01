import type { Simulation } from '../sim/simulation.ts';

// how near somebody has to be to worry about, metres
const NEAR = { across: 9, up: 2 };
// one of them, everybody else, and blows and shots on top
const FEARED = { first: 0.55, each: 0.12, action: 0.3 };
const ACTION_SECONDS = 5;
// it does not let go between one of them and the next
const HOLDS_SECONDS = 6;
const RISING_SECONDS = 1, FALLING_SECONDS = 8;
// this many after him at once is when the guitars come in, and how long they stay and take to fade once there are fewer
const MOB = { size: 5, holds: 3, fades: 16 };

// How tense it is, from 0 with nobody about to 1 in the middle of a brawl. The music goes by it.
export class Tension {
  value = 0;
  // 1 with a whole mob after him, and down to 0 again once it is not
  fury = 0;
  private quiet = Infinity;
  private calm = Infinity;
  private thinned = Infinity;

  update({ crew, stickman, events }: Simulation, seconds: number): void {
    const { x, y } = stickman.ragdoll.centre(), engaged = crew.filter(({ figure, mind, asleep }) => !asleep && !figure.dead && mind?.alert);
    this.thinned = engaged.length >= MOB.size && !stickman.dead ? 0 : this.thinned + seconds;
    if (this.thinned === 0) this.fury = 1;
    else if (this.thinned > MOB.holds || stickman.dead) this.fury = Math.max(0, this.fury - seconds / MOB.fades);
    const foes = engaged.filter(({ figure }) => Math.abs(figure.ragdoll.centre().x - x) < NEAR.across && Math.abs(figure.ragdoll.centre().y - y) < NEAR.up).length;
    this.quiet = foes > 0 && events.some(({ kind }) => kind === 'hit' || kind === 'shot' || kind === 'explosion') ? 0 : this.quiet + seconds;
    const wanted = foes === 0 || stickman.dead ? 0 : Math.min(1, FEARED.first + FEARED.each * (foes - 1) + (this.quiet < ACTION_SECONDS ? FEARED.action : 0));
    this.calm = wanted >= this.value ? 0 : this.calm + seconds;
    if (wanted < this.value && this.calm < HOLDS_SECONDS && !stickman.dead) return;
    this.value += (wanted - this.value) * (1 - Math.exp(-seconds / (wanted > this.value ? RISING_SECONDS : FALLING_SECONDS)));
  }
}
