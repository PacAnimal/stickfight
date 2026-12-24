import { Vec2, type Body, type World } from 'planck';
import { ATTACK_KINDS, ATTACKS, SWEEP, type AttackKind, type AttackPhase } from './attacks.ts';
import type { SimEvent } from './events.ts';
import { mixPoses, POSES, RUN_CYCLE_SECONDS, runPose, swapSides, WALK_CYCLE_SECONDS, walkPose, withNearArm, type Pose } from './poses.ts';
import { Ragdoll, type Point } from './ragdoll.ts';
import { ITEMS, type Door, type Item } from './items.ts';
import { LIMB_RADIUS, SKELETON, type BoneName } from './skeleton.ts';

export type Control = 'left' | 'right' | 'up' | 'down' | 'interact' | 'run' | AttackKind;
export type Input = Record<Control, boolean>;
export const NO_INPUT: Readonly<Input> = { left: false, right: false, up: false, down: false, interact: false, run: false, punch: false, kick: false, uppercut: false, flyingKick: false };

export type Action = 'idle' | 'walk' | 'duck' | 'gather' | 'air' | 'land';

export interface Surroundings {
  items: readonly Item[];
  doors: readonly Door[];
  emit(event: SimEvent): void;
  fire(gun: Item): void;
}

interface AttackState { kind: AttackKind; phase: AttackPhase; time: number; mirrored: boolean; fired: boolean; landed: boolean }

// 1 is the pace it was drawn at; raise it for a brisker walk
const WALK_TEMPO = 1;
export const WALK_SPEED = 0.93 * WALK_TEMPO;
export const RUN_SPEED = 5;
export const JUMP_SPEED = 4;
// metres per cycle of two steps
const WALK_STRIDE = 0.93 * WALK_CYCLE_SECONDS;
const RUN_STRIDE = RUN_SPEED * RUN_CYCLE_SECONDS;
const GAIT_CHANGE_SECONDS = 0.25;
// slower than this he can just stop, faster he takes a few more steps
const STOPPING_SPEED = 1.5;
const GATHER_SECONDS = 0.1;
const LAND_SECONDS = 0.14;
// feet leave the ground for a few steps mid-stride, that is not falling
const COYOTE_SECONDS = 0.1;
const HOVER_TOLERANCE = 0.12;
// the arm needs a moment to level the gun
const AIM_SECONDS = 0.07;

const REACH_SECONDS = 0.2;
// how long the crouch takes to bring the hand near the floor
const CROUCHED_SECONDS = 0.35;
const ITEM_REACH = 0.65;
const DOOR_REACH = 0.9;

// balance: a spring on the torso, standing in for the inner ear
const BALANCE_STIFFNESS = 4000;
const BALANCE_DAMPING = 400;
const BALANCE_MAX_TORQUE = 2000;
const STEER_GAIN = 14;
// holds a walk to an even pace, however hard each foot pushes
const WALK_STEER_GAIN = 40;
const GROUND_STEER_FORCE = 800;
const AIR_STEER_FORCE = 160;
const BRACE_GAIN = 25;
const BRACE_MAX_FORCE = 4000;
const LIFT_STIFFNESS = 300;
const LIFT_DAMPING = 20;
const LIFT_MAX_FORCE = 2500;
const LIFT_MAX_DEPTH = 0.6;

const STRIKERS: Record<'arm' | 'leg', BoneName[]> = {
  arm: ['nearForearm', 'farForearm'],
  leg: ['nearShin', 'nearFoot'],
};

export class Stickman {
  readonly ragdoll: Ragdoll;
  action: Action = 'idle';
  attack: AttackState | null = null;
  grounded = true;
  // shift toggles it
  running = false;
  holding: Item | null = null;
  private reaching: { item: Item; time: number } | null = null;
  target: Pose = POSES.idle;
  private actionTime = 0;
  private attackQueued: AttackKind | null = null;
  private attackCount = 0;
  private airborneTime = 0;
  private stridePhase = 0;
  private fallSpeed = 0;
  // 0 walks, 1 runs
  private gait = 0;
  private blend = { from: POSES.idle as Pose, time: 0, seconds: 0 };
  private held: Input = NO_INPUT;

  constructor(world: World, neck: Point) {
    this.ragdoll = new Ragdoll(world, neck, POSES.idle);
  }

  update(input: Input, dt: number, around: Surroundings): void {
    const jumpPressed = input.up && !this.held.up;
    const interactPressed = input.interact && !this.held.interact;
    this.attackQueued = ATTACK_KINDS.find(kind => input[kind] && !this.held[kind]) ?? this.attackQueued;
    if (input.run && !this.held.run) {
      this.running = !this.running;
      this.startBlend(0.2);
    }
    this.held = { ...input };
    const steer = Number(input.right) - Number(input.left);

    this.airborneTime = this.ragdoll.standing() ? 0 : this.airborneTime + dt;
    this.grounded = this.airborneTime < COYOTE_SECONDS || (this.action !== 'air' && this.ragdoll.clearance() < HOVER_TOLERANCE);
    this.actionTime += dt;
    this.advanceAction(steer, jumpPressed, input.down, around);
    if (interactPressed) this.interact(around);
    this.advanceReach(dt, around);
    this.advanceAttack(dt, around);
    if (steer !== 0 && steer !== this.ragdoll.facing) {
      this.ragdoll.turn();
      this.holding?.attach(this.ragdoll);
    }
    if (this.action === 'walk') this.advanceStride(dt, around);

    this.blend.time += dt;
    const t = this.blend.seconds > 0 ? Math.min(1, this.blend.time / this.blend.seconds) : 1;
    const before = this.target;
    this.target = mixPoses(this.blend.from, this.goal(), t * t * (3 - 2 * t));
    this.ragdoll.drive(this.target, dt);
    this.balance();
    this.brace((hipHeight(this.target) - hipHeight(before)) / dt);
    this.lift();
    this.steer(steer);
  }

  private advanceAction(steer: number, jumpPressed: boolean, down: boolean, around: Surroundings): void {
    const onFeet = this.action !== 'air' && this.action !== 'gather';
    if (this.action === 'air') {
      if (this.actionTime > COYOTE_SECONDS && this.airborneTime === 0 && this.ragdoll.velocity().y < 0.5) {
        around.emit({ kind: 'land', ...this.feet(), strength: this.fallSpeed, material: this.ragdoll.floor().material });
        this.enter('land', 0.06);
      }
      this.fallSpeed = Math.max(0, -this.ragdoll.velocity().y);
    } else if (this.action === 'gather' && this.actionTime >= GATHER_SECONDS) {
      this.ragdoll.addVelocity(0, JUMP_SPEED - this.ragdoll.velocity().y);
      around.emit({ kind: 'jump', ...this.feet(), strength: JUMP_SPEED });
      this.enter('air', 0.1);
    } else if (onFeet && !this.grounded) {
      this.enter('air', 0.15);
    } else if (onFeet && jumpPressed) {
      this.enter('gather', 0.08);
    } else if (onFeet && down) {
      if (this.action !== 'duck') this.enter('duck', 0.2);
    } else if (this.action === 'land' && this.actionTime < LAND_SECONDS) {
      return;
    } else if (onFeet) {
      const next = steer === 0 && Math.abs(this.ragdoll.velocity().x) < STOPPING_SPEED ? 'idle' : 'walk';
      if (next === this.action) return;
      if (next === 'walk') {
        this.stridePhase = 0;
        this.gait = 0;
      }
      this.enter(next, this.action === 'duck' || this.action === 'land' ? 0.28 : 0.16);
    }
  }

  // one button: crouching handles things on the floor, standing opens doors
  private interact({ items, doors, emit }: Surroundings): void {
    const { x } = this.ragdoll.end('torso', 'start');
    if (this.reaching) return;
    if (this.action === 'duck') {
      if (this.holding) {
        this.holding.release();
        emit({ kind: 'drop', item: this.holding.kind, ...point(this.holding.position()), strength: 0 });
        this.holding = null;
        this.startBlend(0.12);
        return;
      }
      const distance = (item: Item): number => Math.abs(item.position().x - x);
      const nearest = items.filter(item => distance(item) < ITEM_REACH && item.position().y < this.ragdoll.end('torso', 'end').y)
        .sort((a, b) => distance(a) - distance(b))[0];
      if (nearest) {
        this.reaching = { item: nearest, time: 0 };
        this.startBlend(REACH_SECONDS);
      }
    } else if (this.grounded) {
      const door = doors.find(d => Math.abs(d.x - x) < DOOR_REACH && Math.sign(d.x - x) === this.ragdoll.facing);
      if (door?.toggle(this.ragdoll)) emit({ kind: 'door', open: door.open, x: door.x, y: 1, strength: 0 });
    }
  }

  // the legs keep up with the ground: walking cadence at first, longer and quicker strides as he picks up speed
  private advanceStride(dt: number, { emit }: Surroundings): void {
    const speed = Math.max(0, this.ragdoll.facing * this.ragdoll.velocity().x);
    const wanted = this.running ? clamp01((speed - WALK_SPEED) / (RUN_SPEED * 0.6 - WALK_SPEED)) : 0;
    this.gait += clamp(wanted - this.gait, dt / GAIT_CHANGE_SECONDS);
    const strideLength = WALK_STRIDE + (RUN_STRIDE - WALK_STRIDE) * this.gait;
    const before = this.stridePhase;
    this.stridePhase += dt * Math.max(WALK_SPEED / WALK_STRIDE, this.gait > 0 ? speed / strideLength : 0);
    // a foot comes down every half cycle, except when he walks into a wall
    if (Math.floor(this.stridePhase * 2) > Math.floor(before * 2) && this.grounded && speed > 0.2) {
      emit({ kind: 'step', ...this.feet(), strength: speed, material: this.ragdoll.floor().material });
    }
  }

  private advanceReach(dt: number, { emit }: Surroundings): void {
    if (!this.reaching) return;
    this.reaching.time += dt;
    if (this.action !== 'duck') {
      this.reaching = null;
    } else if (this.reaching.time >= REACH_SECONDS && this.actionTime >= CROUCHED_SECONDS) {
      this.holding = this.reaching.item;
      this.holding.attach(this.ragdoll);
      emit({ kind: 'pickup', item: this.holding.kind, ...point(this.holding.position()), strength: 0 });
      this.reaching = null;
      this.startBlend(0.2);
    }
  }

  private advanceAttack(dt: number, around: Surroundings): void {
    const { attack } = this;
    if (attack) {
      attack.time += dt;
      const { leap, seconds } = ATTACKS[attack.kind];
      const touchedDown = leap !== undefined && attack.phase === 'strike' && this.action !== 'air';
      if (attack.phase === 'strike' && !attack.fired && attack.time >= AIM_SECONDS && this.shooting()) {
        attack.fired = true;
        around.fire(this.holding!);
      }
      if (attack.time >= seconds[attack.phase] || touchedDown) {
        if (attack.phase === 'windUp') this.strike(attack, around);
        else if (attack.phase === 'strike') this.enterAttack('recover', 0.12);
        else this.attack = null;
      }
    }
    if (this.attackQueued && !this.reaching && (this.attack === null || this.attack.phase === 'recover')) {
      this.attackCount++;
      // fists alternate, a weapon stays in its hand
      this.attack = { kind: this.attackQueued, phase: 'windUp', time: 0, mirrored: this.attackCount % 2 === 0 && !this.holding, fired: false, landed: false };
      this.attackQueued = null;
      this.startBlend(0.07);
    }
  }

  private strike({ kind }: AttackState, { emit }: Surroundings): void {
    const { leap } = ATTACKS[kind];
    if (leap && this.action !== 'air') {
      const { x, y } = this.ragdoll.velocity();
      this.ragdoll.addVelocity(this.ragdoll.facing * Math.max(0, leap[0] - this.ragdoll.facing * x), leap[1] - y);
      this.enter('air', 0.1);
    }
    this.enterAttack('strike', 0.06);
    if (!this.shooting()) emit({ kind: 'swing', attack: kind, weapon: this.weapon(), ...point(this.ragdoll.centre()), strength: 0 });
  }

  // the weapon doing this attack, if it is not a plain fist or foot
  weapon(): Item['kind'] | null {
    return this.attack && this.holding && ITEMS[this.holding.kind].moves[this.attack.kind] ? this.holding.kind : null;
  }

  private shooting(): boolean {
    return this.weapon() === 'gun';
  }

  // the bodies that hurt whatever they touch right now, which up close starts with the wind-up
  strikers(): Body[] {
    if (!this.attack || this.attack.phase === 'recover' || this.attack.landed || this.shooting()) return [];
    if (this.weapon()) return [this.holding!.body];
    return STRIKERS[ATTACKS[this.attack.kind].limb].map(bone => this.ragdoll.bodies[bone]);
  }

  private feet(): Point {
    return { x: this.ragdoll.end('torso', 'end').x, y: this.ragdoll.floor().height };
  }

  private enter(action: Action, blendSeconds: number): void {
    this.action = action;
    this.actionTime = 0;
    this.startBlend(blendSeconds);
  }

  private enterAttack(phase: AttackPhase, blendSeconds: number): void {
    Object.assign(this.attack!, { phase, time: 0 });
    this.startBlend(blendSeconds);
  }

  private startBlend(seconds: number): void {
    this.blend = { from: this.target, time: 0, seconds };
  }

  private goal(): Pose {
    const base = this.carry(this.basePose());
    if (!this.attack || this.attack.phase === 'recover') return base;
    const { kind, phase, mirrored } = this.attack;
    const { limb, [phase]: drawing } = ATTACKS[kind];
    const spec = this.holding && ITEMS[this.holding.kind];
    if (limb === 'leg') {
      if (this.action === 'duck') return { ...base, ...SWEEP[phase] };
      return spec ? withNearArm(drawing, spec.carry) : drawing;
    }
    const swing = spec ? withNearArm(drawing, spec.moves[kind]?.[phase] ?? spec.carry) : mirrored ? swapSides(drawing) : drawing;
    // planted feet lunge into it, busy legs carry on
    if (this.action === 'idle') return this.shooting() ? { ...swing, ...legs(POSES.idle), torso: POSES.idle.torso } : { ...swing, ...legs(drawing) };
    return {
      ...base,
      torso: this.action === 'duck' || this.shooting() ? base.torso : swing.torso,
      nearUpperArm: swing.nearUpperArm, nearForearm: swing.nearForearm,
      farUpperArm: swing.farUpperArm, farForearm: swing.farForearm,
    };
  }

  private carry(base: Pose): Pose {
    if (this.holding) return withNearArm(base, ITEMS[this.holding.kind].carry);
    if (!this.reaching) return base;
    const shoulder = this.ragdoll.end('torso', 'start'), item = this.reaching.item.position();
    const angle = Math.atan2(this.ragdoll.facing * (item.x - shoulder.x), shoulder.y - item.y) * 180 / Math.PI;
    return withNearArm(base, [angle, angle]);
  }

  private basePose(): Pose {
    if (this.action === 'walk') return mixPoses(walkPose(this.stridePhase), runPose(this.stridePhase), this.gait);
    if (this.action !== 'air') return POSES[this.action];
    // jump poses follow vertical speed, so any fall looks right
    const vy = this.ragdoll.velocity().y;
    const t = Math.max(-1, Math.min(1, vy / 2.5));
    return t > 0 ? mixPoses(POSES.apex, POSES.rise, t) : mixPoses(POSES.apex, POSES.fall, -t);
  }

  private balance(): void {
    const torso = this.ragdoll.bodies.torso;
    const torque = this.ragdoll.leanError(this.target) * BALANCE_STIFFNESS - torso.getAngularVelocity() * BALANCE_DAMPING;
    torso.applyTorque(clamp(torque, BALANCE_MAX_TORQUE), true);
  }

  // keeps his weight following the pose: straightening legs don't launch him, folding legs don't leave him hovering.
  // only ever pulls down.
  private brace(poseRise: number): void {
    if (this.action === 'air' || !this.grounded) return;
    const excess = this.ragdoll.velocity().y - poseRise;
    if (excess <= 0) return;
    const torso = this.ragdoll.bodies.torso;
    torso.applyForce(new Vec2(0, -Math.min(BRACE_MAX_FORCE, this.ragdoll.mass * BRACE_GAIN * excess)), torso.getWorldCenter(), true);
  }

  // running legs only touch down for an instant, so his hips get help staying up
  private lift(): void {
    if (this.action !== 'walk' || this.gait === 0) return;
    const hips = this.ragdoll.end('torso', 'end').y;
    const sunk = this.ragdoll.floor().height + hipHeight(this.target) + LIMB_RADIUS - hips;
    if (sunk <= 0 || sunk > LIFT_MAX_DEPTH) return;
    const force = this.ragdoll.mass * this.gait * (LIFT_STIFFNESS * sunk - LIFT_DAMPING * this.ragdoll.velocity().y);
    this.ragdoll.push(0, Math.max(0, Math.min(LIFT_MAX_FORCE, force)));
  }

  private steer(direction: number): void {
    const airborne = this.action === 'air';
    if (airborne ? direction === 0 : !this.grounded) return;
    const planted = this.action === 'duck' || this.action === 'land' || (this.attack !== null && ATTACKS[this.attack.kind].limb === 'leg');
    const wanted = planted ? 0 : direction * (this.running ? RUN_SPEED : WALK_SPEED);
    const gain = this.action === 'walk' ? WALK_STEER_GAIN + (STEER_GAIN - WALK_STEER_GAIN) * this.gait : STEER_GAIN;
    const force = this.ragdoll.mass * gain * (wanted - this.ragdoll.velocity().x);
    this.ragdoll.push(clamp(force, airborne ? AIR_STEER_FORCE : GROUND_STEER_FORCE), 0);
  }
}

const point = ({ x, y }: Point): Point => ({ x, y });
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

// how high the hips sit when this pose stands on its lowest joint
function hipHeight(p: Pose): number {
  const drop = (['near', 'far'] as const).flatMap(side => {
    const down = (bone: 'Thigh' | 'Shin' | 'Foot'): number => SKELETON[`${side}${bone}`].length * Math.cos(p[`${side}${bone}`] * Math.PI / 180);
    const knee = down('Thigh'), heel = knee + down('Shin');
    return [knee, heel, heel + down('Foot')];
  });
  return Math.max(...drop);
}

const legs = (p: Pose): Pick<Pose, 'nearThigh' | 'nearShin' | 'nearFoot' | 'farThigh' | 'farShin' | 'farFoot'> =>
  ({ nearThigh: p.nearThigh, nearShin: p.nearShin, nearFoot: p.nearFoot, farThigh: p.farThigh, farShin: p.farShin, farFoot: p.farFoot });
