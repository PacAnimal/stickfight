import type { SimEvent } from './events.ts';
import type { Post } from './level.ts';

// Straight up and down between two floors. It is built into the wall behind everybody, so it is never in the way of anybody, and nothing breaks it.
// main is the one that is the way on, loft one that only goes up to a ledge in the same room
export interface Lift { x: number; low: number; high: number; works: boolean; main?: true; loft?: true; ambush?: Ambush }
// ahead opens as he sees it, behind has a red light and opens once he is past it and it is out of the picture
export interface Ambush { when: 'ahead' | 'behind'; crew: Post[] }
// metres from him. sight is for when there is no picture to go by
export const AMBUSH = { nearest: 2.5, passed: 1.5, sight: 5.3, margin: 0.8, apart: 0.34 };

export const LIFT = {
  // the opening, and the steel round it
  width: 1.3, height: 2.1, front: 2.3,
  // the button and the light over it, from the middle
  button: { x: 0.95, y: 1.1 }, light: { x: 0.95, y: 1.32 },
  // how near he has to be to press it, or to step in
  reach: 0.6, within: 1.1,
};
// seconds, and metres a second
const DOORS = { takes: 0.8, stays: 5, boarded: 0.5 };
const DING_BEFORE_OPENING = 0.35;
const TRAVEL = { fastest: 3.2, gathers: 1.3 };
const HUM_EVERY = 1.6;

export type ElevatorSound = Extract<SimEvent, { kind: 'elevator' }>['does'];

export class Elevator {
  readonly lift: Lift;
  state: 'shut' | 'opening' | 'open' | 'closing' | 'moving' = 'shut';
  // where the floor of the car is
  y: number;
  speed = 0;
  // how far open the doors are, 0 to 1
  gap = 0;
  // somebody is in it
  boarded = false;
  works: boolean;
  // still to come out of it
  ambush: Ambush | null;
  // he has walked by, and not come back
  passed = false;
  private goal: number;
  private called: number | null = null;
  private time = 0;
  private hummed = 0;

  // the one he needs is always at the other end, so that he sees it come
  constructor(lift: Lift, at: 'low' | 'high' = 'high') {
    this.lift = lift;
    this.y = this.goal = lift[at];
    this.works = lift.works;
    this.ambush = lift.ambush ?? null;
  }

  get other(): number {
    return this.y === this.lift.low ? this.lift.high : this.lift.low;
  }

  isAt(floor: number): boolean {
    return this.state !== 'moving' && this.y === floor;
  }

  // whether he can walk straight in
  opensOn(floor: number): boolean {
    return this.isAt(floor) && this.state === 'open';
  }

  press(floor: number, emit: (does: ElevatorSound, y: number) => void): void {
    if (!this.works) return emit('denied', floor);
    emit('press', floor);
    if (this.isAt(floor)) {
      if (this.state === 'shut') this.arrive(emit);
      else if (this.state === 'closing') this.enter('opening', emit);
      else if (this.state === 'open') this.time = 0;
    } else this.called = floor;
  }

  // they stay open while he walks in
  hold(): void {
    this.time = 0;
  }

  // at the other end, with the doors open
  get arrived(): boolean {
    return this.boarded && this.called === null && this.state === 'open';
  }

  // it was there all along, with somebody in it. from then on it works
  deliver(floor: number, emit: (does: ElevatorSound, y: number) => void): void {
    this.y = this.goal = floor;
    this.called = null;
    this.boarded = this.works = true;
    this.ambush = null;
    this.arrive(emit);
  }

  // the doors shut behind him, and off it goes
  board(): void {
    this.boarded = true;
    this.called = this.other;
    this.time = DOORS.stays - DOORS.boarded;
  }

  leave(): void {
    this.boarded = false;
    this.time = 0;
  }

  step(dt: number, emit: (does: ElevatorSound, y: number) => void): void {
    this.time += dt;
    if (this.state === 'opening') {
      this.gap = Math.min(1, Math.max(0, this.time) / DOORS.takes);
      if (this.gap === 1) this.enter('open', emit);
    } else if (this.state === 'open') {
      if (this.time >= DOORS.stays) this.enter('closing', emit);
    } else if (this.state === 'closing') {
      this.gap = Math.max(0, 1 - this.time / DOORS.takes);
      if (this.gap === 0) this.enter('shut', emit);
    } else if (this.state === 'shut') {
      if (this.called !== null && this.called !== this.y) {
        this.goal = this.called;
        this.enter('moving', emit);
      }
      this.called = null;
    } else this.travel(dt, emit);
  }

  private travel(dt: number, emit: (does: ElevatorSound, y: number) => void): void {
    const left = Math.abs(this.goal - this.y), way = Math.sign(this.goal - this.y), slows = Math.sqrt(2 * TRAVEL.gathers * left);
    const fast = Math.min(TRAVEL.fastest, Math.abs(this.speed) + TRAVEL.gathers * dt, slows);
    if (left <= Math.max(0.002, fast * dt)) {
      this.y = this.goal;
      this.speed = 0;
      emit('stop', this.y);
      return this.arrive(emit);
    }
    this.speed = way * fast;
    this.y += this.speed * dt;
    this.hummed += dt;
    if (this.hummed >= HUM_EVERY) {
      this.hummed = 0;
      emit('run', this.y);
    }
  }

  private arrive(emit: (does: ElevatorSound, y: number) => void): void {
    emit('ding', this.y);
    this.enter('opening', emit);
    this.time = -DING_BEFORE_OPENING;
  }

  private enter(state: Elevator['state'], emit: (does: ElevatorSound, y: number) => void): void {
    // turned round half way, they go on from where they are
    this.time = state === 'opening' ? this.gap * DOORS.takes : 0;
    this.state = state;
    if (state === 'opening') emit('open', this.y);
    if (state === 'closing') emit('close', this.y);
    if (state === 'moving') {
      this.hummed = HUM_EVERY / 2;
      emit('start', this.y);
    }
  }
}
