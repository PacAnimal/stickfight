import { BONE_NAMES, type BoneName } from './skeleton.ts';
import type { Pose } from './poses.ts';
import type { AttackKind, AttackPhase } from './attacks.ts';
import type { SimEvent } from './events.ts';
import type { Point } from './ragdoll.ts';
import { Simulation, STEP, type SimulationOptions } from './simulation.ts';
import { NO_INPUT, type Action, type Control } from './stickman.ts';

export type Key = Control;

// everything worth asserting about one physics step
export interface Frame {
  time: number;
  action: Action;
  attack: AttackKind | null;
  attackPhase: AttackPhase | null;
  facing: number;
  grounded: boolean;
  holding: string | null;
  running: boolean;
  health: number;
  enemy: { action: Action; health: number; centre: Point; headTop: number } | null;
  centre: Point;
  velocity: Point;
  headTop: number;
  lowestFoot: number;
  joints: Record<BoneName, { start: Point; end: Point }>;
  // actual bone angles, degrees facing right, comparable with target
  pose: Required<Pose>;
  target: Pose;
  // worst gap between two bones that should meet, metres
  jointGap: number;
  events: SimEvent[];
}

// Plays the game the way a person does, by holding keys, and records what happened.
export class Playtester {
  readonly sim: Simulation;
  readonly frames: Frame[] = [];

  constructor(options?: SimulationOptions) {
    this.sim = new Simulation(options);
  }

  hold(keys: Key | Key[], seconds: number): Frame[] {
    const input = { ...NO_INPUT };
    for (const key of [keys].flat()) input[key] = true;
    const first = this.frames.length;
    for (let i = Math.max(1, Math.round(seconds / STEP)); i > 0; i--) {
      this.sim.step(input);
      this.frames.push(capture(this.sim));
    }
    return this.frames.slice(first);
  }

  wait(seconds: number): Frame[] {
    return this.hold([], seconds);
  }

  // walks or runs until his middle passes x
  goTo(x: number): Frame[] {
    const first = this.frames.length;
    const direction = Math.sign(x - this.now.centre.x);
    while (direction * (x - this.now.centre.x) > 0) {
      if (this.frames.length - first > 30 / STEP) throw new Error(`Stuck at x=${this.now.centre.x.toFixed(2)} on the way to ${x}`);
      this.hold(direction > 0 ? 'right' : 'left', STEP);
    }
    return this.frames.slice(first);
  }

  tap(key: Key): Frame[] {
    return this.hold(key, 0.05);
  }

  // "right 2, right+up 0.1, wait 1, interact"
  play(script: string): Frame[] {
    const first = this.frames.length;
    for (const part of script.split(',').map(s => s.trim()).filter(Boolean)) {
      const [names = '', seconds] = part.split(/\s+/);
      const keys = names === 'wait' ? [] : names.split('+');
      const unknown = keys.find(key => !(key in NO_INPUT));
      const duration = seconds === undefined ? 0.05 : Number(seconds);
      if (unknown !== undefined || !(duration > 0)) throw new Error(`Bad playtest step "${part}"`);
      this.hold(keys as Key[], duration);
    }
    return this.frames.slice(first);
  }

  get now(): Frame {
    return this.frames.at(-1) ?? capture(this.sim);
  }
}

export function capture(sim: Simulation): Frame {
  const { stickman, enemy } = sim;
  const { ragdoll } = stickman;
  const joints = {} as Frame['joints'];
  let jointGap = 0;
  for (const name of BONE_NAMES) {
    joints[name] = { start: { ...point(ragdoll.end(name, 'start')) }, end: { ...point(ragdoll.end(name, 'end')) } };
    jointGap = Math.max(jointGap, ragdoll.gap(name));
  }
  return {
    time: sim.time, action: stickman.action, attack: stickman.attack?.kind ?? null, attackPhase: stickman.attack?.phase ?? null, facing: ragdoll.facing, grounded: stickman.grounded, holding: stickman.holding?.kind ?? null, running: stickman.running,
    health: stickman.health,
    enemy: enemy && { action: enemy.action, health: enemy.health, centre: enemy.ragdoll.centre(), headTop: enemy.ragdoll.end('head', 'end').y },
    centre: ragdoll.centre(), velocity: ragdoll.velocity(),
    headTop: joints.head.end.y, lowestFoot: Math.min(...[joints.nearFoot, joints.farFoot].flatMap(f => [f.start.y, f.end.y])),
    joints, pose: ragdoll.pose(), target: stickman.target, jointGap, events: sim.events,
  };
}

const point = (p: Point): Point => ({ x: p.x, y: p.y });
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
export const wrapDegrees = (d: number): number => ((d + 180) % 360 + 360) % 360 - 180;
