import type { AttackKind } from './attacks.ts';

const WEIGHT: Record<AttackKind, number> = { lightPunch: 1, lightKick: 1, heavyPunch: 2, heavyKick: 2 };
// what somebody takes before the next blow throws him
export const LIMITS = [2, 3, 4] as const;
// further away or longer without a hit than this, and it starts over
export const DISENGAGED_DISTANCE = 1.9;
export const DISENGAGED_SECONDS = 2.5;

// Counts the blows of one exchange, and decides which one sends the other flying.
export class Flurry {
  private taken = 0;
  private quiet = 0;
  private limit: number;
  private readonly draw: () => number;

  constructor(draw: () => number) {
    this.draw = draw;
    this.limit = draw();
  }

  // true if this one throws him
  land(kind: AttackKind): boolean {
    this.quiet = 0;
    if (this.taken >= this.limit) {
      this.reset();
      return true;
    }
    this.taken += WEIGHT[kind];
    return false;
  }

  // part of a combo, which has its own end. whatever follows still counts it
  chain(kind: AttackKind, last: boolean): void {
    this.quiet = 0;
    if (last) this.reset();
    else this.taken += WEIGHT[kind];
  }

  pass(dt: number, distance: number): void {
    this.quiet += dt;
    if (this.taken > 0 && (distance > DISENGAGED_DISTANCE || this.quiet > DISENGAGED_SECONDS)) this.reset();
  }

  private reset(): void {
    this.taken = 0;
    this.limit = this.draw();
  }
}
