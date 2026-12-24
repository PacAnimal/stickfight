import { AABB, Box, Circle, RevoluteJoint, testOverlap, Vec2, type Body, type World } from 'planck';
import { BONE_NAMES, HEAD_RADIUS, LIMB_RADIUS, SKELETON, type BoneName } from './skeleton.ts';
import { materialOf, type Material } from './events.ts';
import type { Pose } from './poses.ts';

export type Facing = 1 | -1;

const RAD = Math.PI / 180;
const LEG_GAIN = 28;
const ARM_GAIN = 55;
const MAX_JOINT_SPEED = 25;
// bones of one figure never collide with each other
export const FIGURE_GROUP = -1;
export const GROUND_CATEGORY = 2;
const EVERYTHING = 0xffff;
const TANGLED_GAP = 0.05;
const NUDGE = 0.05;
const MAX_NUDGES = 8;
const LIMBS = BONE_NAMES.filter(name => name !== 'torso' && name !== 'head');

export interface Point { x: number; y: number }

// Rigid bones on hinge joints. The joint motors are the muscles: they have limited torque and chase a target pose.
export class Ragdoll {
  readonly bodies = {} as Record<BoneName, Body>;
  readonly joints = {} as Record<Exclude<BoneName, 'torso'>, RevoluteJoint>;
  readonly mass: number;
  facing: Facing = 1;
  private readonly world: World;
  private previousTarget: Pose;

  constructor(world: World, neck: Point, pose: Pose) {
    this.world = world;
    this.previousTarget = pose;
    for (const name of BONE_NAMES) this.addBone(name, neck, pose);
    this.mass = this.sum(b => b.getMass());
  }

  private addBone(name: BoneName, neck: Point, pose: Pose): void {
    const { parent, attach, length, mass, limits, maxTorque } = SKELETON[name];
    const start = parent ? this.end(parent, attach) : neck;
    const angle = pose[name] * RAD;
    const toStart = new Vec2(0, name === 'head' ? -length : length / 2);
    const c = Math.cos(angle), s = Math.sin(angle);
    const body = this.world.createBody({
      type: 'dynamic', angle, bullet: name.endsWith('Forearm'), allowSleep: false,
      position: new Vec2(start.x + s * toStart.y, start.y - c * toStart.y),
    });
    const fixture = { density: 1, friction: name.endsWith('Foot') ? 1.1 : 0.4, filterGroupIndex: FIGURE_GROUP };
    if (name === 'head') {
      body.createFixture(new Circle(HEAD_RADIUS), fixture);
    } else {
      body.createFixture(new Box(LIMB_RADIUS, length / 2), fixture);
      for (const y of [length / 2, -length / 2]) body.createFixture(new Circle(new Vec2(0, y), LIMB_RADIUS), fixture);
    }
    const density = mass / body.getMass();
    for (let f = body.getFixtureList(); f; f = f.getNext()) f.setDensity(density);
    body.resetMassData();
    this.bodies[name] = body;

    if (!parent || name === 'torso') return;
    const parentHalf = SKELETON[parent].length / 2;
    this.joints[name] = this.world.createJoint(new RevoluteJoint({
      bodyA: this.bodies[parent], bodyB: body,
      localAnchorA: new Vec2(0, attach === 'start' ? parentHalf : -parentHalf), localAnchorB: toStart, referenceAngle: 0,
      enableLimit: true, lowerAngle: limits[0] * RAD, upperAngle: limits[1] * RAD,
      enableMotor: true, maxMotorTorque: maxTorque, motorSpeed: 0,
    }))!;
  }

  end(name: BoneName, which: 'start' | 'end'): Point {
    const half = SKELETON[name].length / 2;
    if (name === 'head') return this.bodies.head.getWorldPoint(new Vec2(0, which === 'start' ? -half * 2 : 0));
    return this.bodies[name].getWorldPoint(new Vec2(0, which === 'start' ? half : -half));
  }

  drive(target: Pose, dt: number): void {
    for (const name of BONE_NAMES) {
      const parent = SKELETON[name].parent;
      if (!parent || name === 'torso') continue;
      const wanted = this.facing * (target[name] - target[parent]) * RAD;
      const before = this.facing * (this.previousTarget[name] - this.previousTarget[parent]) * RAD;
      const joint = this.joints[name];
      const speed = (wanted - joint.getJointAngle()) * (name.endsWith('arm') || name.endsWith('Arm') ? ARM_GAIN : LEG_GAIN) + (wanted - before) / dt;
      joint.setMotorSpeed(Math.max(-MAX_JOINT_SPEED, Math.min(MAX_JOINT_SPEED, speed)));
    }
    this.previousTarget = target;
  }

  // mirrors the figure about its hips, keeping its overall momentum
  turn(): void {
    const axis = this.end('torso', 'end').x;
    const drift = this.velocity().x;
    this.facing = this.facing === 1 ? -1 : 1;
    for (const name of BONE_NAMES) {
      const body = this.bodies[name];
      const p = body.getPosition(), v = body.getLinearVelocity(), w = body.getAngularVelocity();
      body.setTransform(new Vec2(2 * axis - p.x, p.y), -body.getAngle());
      body.setLinearVelocity(new Vec2(2 * drift - v.x, v.y));
      body.setAngularVelocity(-w);
      if (name === 'torso') continue;
      const [lo, hi] = SKELETON[name].limits;
      this.joints[name].setLimits((this.facing === 1 ? lo : -hi) * RAD, (this.facing === 1 ? hi : -lo) * RAD);
    }
    this.backOut();
    for (const name of LIMBS) if (insideSomething(this.world, this.bodies[name])) this.collide(name, GROUND_CATEGORY);
  }

  // turning can leave a limb inside something, and the solver may pull it out on the wrong side.
  // such a limb only feels the floor until it is clear.
  untangle(): void {
    for (const name of LIMBS) {
      const body = this.bodies[name];
      const free = body.getFixtureList()!.getFilterMaskBits() !== EVERYTHING;
      const tangled = free ? insideSomething(this.world, body) : this.gap(name) > TANGLED_GAP;
      if (tangled !== free) this.collide(name, tangled ? GROUND_CATEGORY : EVERYTHING);
    }
  }

  private collide(name: BoneName, maskBits: number): void {
    for (let f = this.bodies[name].getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: FIGURE_GROUP, categoryBits: 1, maskBits });
  }

  // backs out of whatever the turn put his chest or head into
  private backOut(): void {
    const stuck = (): boolean => insideSomething(this.world, this.bodies.torso) || insideSomething(this.world, this.bodies.head);
    let nudges = 0;
    for (; stuck() && nudges < MAX_NUDGES; nudges++) this.shift(-this.facing * NUDGE);
    if (nudges === MAX_NUDGES) this.shift(this.facing * NUDGE * MAX_NUDGES);
  }

  private shift(x: number): void {
    for (const body of Object.values(this.bodies)) body.setTransform(new Vec2(body.getPosition().x + x, body.getPosition().y), body.getAngle());
  }

  // how far a bone has come off the one it hangs from, metres
  gap(name: BoneName): number {
    const { parent, attach } = SKELETON[name];
    if (!parent) return 0;
    const socket = this.end(parent, attach), start = this.end(name, 'start');
    return Math.hypot(socket.x - start.x, socket.y - start.y);
  }

  has(body: Body): boolean {
    return BONE_NAMES.some(name => this.bodies[name] === body);
  }

  centre(): Point {
    return { x: this.sum(b => b.getMass() * b.getWorldCenter().x) / this.mass, y: this.sum(b => b.getMass() * b.getWorldCenter().y) / this.mass };
  }

  velocity(): Point {
    return { x: this.sum(b => b.getMass() * b.getLinearVelocity().x) / this.mass, y: this.sum(b => b.getMass() * b.getLinearVelocity().y) / this.mass };
  }

  addVelocity(x: number, y: number): void {
    for (const body of Object.values(this.bodies)) body.setLinearVelocity(new Vec2(body.getLinearVelocity().x + x, body.getLinearVelocity().y + y));
  }

  // shared out by weight, so it moves him without tipping him over
  push(x: number, y: number): void {
    for (const body of Object.values(this.bodies)) body.applyForce(new Vec2(x, y).mul(body.getMass() / this.mass), body.getWorldCenter(), true);
  }

  // torso lean away from the target, in radians, wrapped to half a turn
  leanError(target: Pose): number {
    const e = this.facing * target.torso * RAD - this.bodies.torso.getAngle();
    return Math.atan2(Math.sin(e), Math.cos(e));
  }

  standing(): boolean {
    return (['nearFoot', 'farFoot', 'nearShin', 'farShin', 'nearThigh', 'farThigh'] as const).some(name => {
      const body = this.bodies[name];
      for (let edge = body.getContactList(); edge; edge = edge.next ?? null) {
        if (!edge.contact.isTouching()) continue;
        const normal = edge.contact.getWorldManifold(null)?.normal;
        // planck normals point from fixture A to fixture B
        const up = normal ? (edge.contact.getFixtureB().getBody() === body ? normal.y : -normal.y) : 0;
        if (up > 0.5) return true;
      }
      return false;
    });
  }

  // gap between the lowest foot and whatever is under the hips
  clearance(): number {
    const lowest = Math.min(...(['nearFoot', 'farFoot'] as const).flatMap(foot => [this.end(foot, 'start').y, this.end(foot, 'end').y]));
    return lowest - LIMB_RADIUS - this.floor().height;
  }

  // whatever is under the hips
  floor(): { height: number; material: Material } {
    const { x, y } = this.end('torso', 'end');
    const floor = { height: -Infinity, material: 'concrete' as Material };
    this.world.rayCast(new Vec2(x, y), new Vec2(x, y - 3), (fixture, point, _normal, fraction) => {
      if (fixture.getFilterGroupIndex() === FIGURE_GROUP || fixture.isSensor()) return -1;
      floor.height = point.y;
      floor.material = materialOf(fixture.getBody()) ?? 'concrete';
      return fraction;
    });
    return floor;
  }

  private sum(f: (body: Body) => number): number {
    let total = 0;
    for (const name of BONE_NAMES) total += f(this.bodies[name]);
    return total;
  }
}

// overlapping anything solid other than the floor and the figure's own things
export function insideSomething(world: World, body: Body): boolean {
  let inside = false;
  for (let own = body.getFixtureList(); own && !inside; own = own.getNext()) {
    const shape = own.getShape(), box = new AABB();
    shape.computeAABB(box, body.getTransform(), 0);
    world.queryAABB(box, other => {
      if (other.isSensor() || other.getFilterGroupIndex() === FIGURE_GROUP || other.getFilterCategoryBits() === GROUND_CATEGORY) return true;
      inside = testOverlap(shape, 0, other.getShape(), 0, body.getTransform(), other.getBody().getTransform());
      return !inside;
    });
  }
  return inside;
}
