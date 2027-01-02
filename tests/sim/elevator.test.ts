import { describe, expect, it } from 'vitest';
import { Elevator, type ElevatorSound, type Lift } from '../../src/sim/elevator.ts';
import type { Playtester } from '../../src/sim/playtester.ts';
import { RUN_SPEED } from '../../src/sim/stickman.ts';
import { STEP, type Simulation } from '../../src/sim/simulation.ts';
import { alone } from './helpers.ts';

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

describe('riding one', () => {
  // called from beside the button, and stepped into
  const inside = (): { player: Playtester; sim: Simulation; facings: number[]; walking: number } => {
    const player = alone(), { sim } = player, { x } = sim.stickman.ragdoll.centre();
    sim.build({ platforms: [{ from: x - 5, to: x + 4, y: 9, thickness: 0.5 }], lifts: [{ x: x - 0.8, low: 0, high: 9, works: true, main: true }] });
    player.wait(0.5);
    player.play('interact 0.05');
    for (let i = 0; i < 1200 && !sim.elevators[0]!.opensOn(0); i++) player.wait(STEP);
    player.play('interact 0.05');
    let walking = 0;
    const yaws: number[] = [];
    for (let i = 0; i < 300 && !sim.stickman.riding; i++) {
      player.wait(STEP);
      if (sim.stickman.action === 'walk') walking++;
      yaws.push(sim.stickman.yaw);
    }
    return { player, sim, facings: yaws, walking };
  };

  it('walks him in, and he is still running once he is out, if he was', () => {
    const player = alone(), { sim } = player, him = sim.stickman, { x } = him.ragdoll.centre();
    sim.build({ platforms: [{ from: x - 5, to: x + 4, y: 9, thickness: 0.5 }], lifts: [{ x: x - 0.8, low: 0, high: 9, works: true, main: true }] });
    player.play('run 0.05, wait 0.5, interact 0.05');
    for (let i = 0; i < 1200 && !sim.elevators[0]!.opensOn(0); i++) player.wait(STEP);
    player.play('interact 0.05');
    let fastest = 0;
    for (let i = 0; i < 300 && !him.riding; i++) {
      player.wait(STEP);
      fastest = Math.max(fastest, Math.abs(him.ragdoll.velocity().x));
    }
    expect(him.riding).not.toBeNull();
    expect(fastest).toBeLessThan(RUN_SPEED / 2);
    for (let i = 0; i < 1200 && him.riding; i++) player.wait(STEP);
    expect(him.running).toBe(true);
    player.play('right 1');
    expect(him.ragdoll.velocity().x).toBeGreaterThan(RUN_SPEED / 2);
  });

  it('is walked into, with his back to us', () => {
    const { sim, facings, walking } = inside();
    expect(sim.stickman.riding).not.toBeNull();
    expect(walking * STEP).toBeGreaterThan(0.3);
    // by the time he stands still in it
    expect(Math.max(...facings.slice(-20))).toBeLessThan(-1.4);
  });

  it('lets him turn round in it without going anywhere, and he comes out that way, walking', () => {
    const { player, sim } = inside(), him = sim.stickman, at = him.ragdoll.centre().x, was = him.ragdoll.facing;
    player.play(was > 0 ? 'left 0.1' : 'right 0.1');
    expect(him.ragdoll.facing).toBe(-was);
    expect(him.ragdoll.centre().x).toBeCloseTo(at, 1);
    for (let i = 0; i < 1200 && him.riding; i++) player.wait(STEP);
    expect(him.ragdoll.facing).toBe(-was);
    expect(him.ragdoll.floor().height).toBeCloseTo(9, 1);
    player.play(was > 0 ? 'left 0.6' : 'right 0.6');
    expect(him.action).toBe('walk');
    expect(-was * (him.ragdoll.centre().x - at)).toBeGreaterThan(0.4);
  });
});
