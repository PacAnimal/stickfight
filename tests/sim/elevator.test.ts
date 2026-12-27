import { describe, expect, it } from 'vitest';
import { Elevator, type ElevatorSound, type Lift } from '../../src/sim/elevator.ts';
import { STEP } from '../../src/sim/simulation.ts';

const LIFT: Lift = { x: 4, low: -20, high: 0, works: true };

const watch = (elevator: Elevator): { heard: ElevatorSound[]; emit: (does: ElevatorSound) => void; run: (until: () => boolean, most?: number) => number } => {
  const heard: ElevatorSound[] = [], emit = (does: ElevatorSound): void => void heard.push(does);
  return { heard, emit, run: (until, most = 60) => {
    let time = 0;
    for (; !until(); time += STEP) {
      if (time > most) throw new Error(`still ${elevator.state} at ${elevator.y} after ${most} s`);
      elevator.step(STEP, emit);
    }
    return time;
  } };
};

describe('an elevator', () => {
  it('takes a while to come, says ding, and only then opens', () => {
    const elevator = new Elevator(LIFT), { heard, emit, run } = watch(elevator);
    elevator.press(LIFT.low, emit);
    expect(elevator.opensOn(LIFT.low)).toBe(false);
    const took = run(() => elevator.opensOn(LIFT.low));
    expect(took).toBeGreaterThan(4);
    expect(took).toBeLessThan(15);
    expect(heard.filter(does => does !== 'run')).toEqual(['press', 'start', 'stop', 'ding', 'open']);
    expect(heard).toContain('run');
  });

  it('opens at once where it already is', () => {
    const elevator = new Elevator(LIFT), { heard, emit, run } = watch(elevator);
    elevator.press(LIFT.high, emit);
    expect(run(() => elevator.opensOn(LIFT.high))).toBeLessThan(2);
    expect(heard).toEqual(['press', 'ding', 'open']);
  });

  it('never moves with its doors open, and never jumps', () => {
    const elevator = new Elevator(LIFT), { emit, run } = watch(elevator);
    elevator.press(LIFT.low, emit);
    let before = elevator.y;
    run(() => {
      expect(Math.abs(elevator.y - before)).toBeLessThan(0.04);
      if (elevator.y !== before) expect(elevator.gap).toBe(0);
      before = elevator.y;
      return elevator.opensOn(LIFT.low);
    });
  });

  it('goes to the other end with somebody in it, and only there', () => {
    const elevator = new Elevator(LIFT, 'low'), { emit, run } = watch(elevator);
    elevator.press(LIFT.low, emit);
    run(() => elevator.opensOn(LIFT.low));
    elevator.board();
    run(() => elevator.opensOn(LIFT.high));
    expect(elevator.y).toBe(LIFT.high);
  });

  it('shuts by itself, and opens again when somebody presses in time', () => {
    const elevator = new Elevator(LIFT), { heard, emit, run } = watch(elevator);
    elevator.press(LIFT.high, emit);
    run(() => elevator.state === 'closing');
    for (let i = 0; i < 20; i++) elevator.step(STEP, emit);
    const { gap } = elevator;
    elevator.press(LIFT.high, emit);
    elevator.step(STEP, emit);
    expect(Math.abs(elevator.gap - gap)).toBeLessThan(0.05);
    run(() => elevator.opensOn(LIFT.high));
    run(() => elevator.state === 'shut');
    expect(heard.at(-1)).toBe('close');
  });

  it('only says no when it is dead', () => {
    const elevator = new Elevator({ ...LIFT, works: false }), { heard, emit } = watch(elevator);
    for (let i = 0; i < 3; i++) elevator.press(LIFT.low, emit);
    for (let i = 0; i < 1200; i++) elevator.step(STEP, emit);
    expect(heard).toEqual(['denied', 'denied', 'denied']);
    expect(elevator.state).toBe('shut');
    expect(elevator.y).toBe(LIFT.high);
  });
});
