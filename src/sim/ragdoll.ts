import type { Limb as Holding } from './ascents.ts';
import { AABB, Box, Circle, RevoluteJoint, testOverlap, Transform, Vec2, type Body, type World } from 'planck';
import { BONE_NAMES, HEAD_RADIUS, LIMB_RADIUS, SKELETON, type BoneName, type Limb } from './skeleton.ts';
import { madeOf, materialOf, type Material } from './events.ts';
import type { Pose } from './poses.ts';

export type Facing = 1 | -1;

const RAD = Math.PI / 180;
export const GRAVITY = 12;
const LEG_GAIN = 28;
const ARM_GAIN = 55;
const MAX_JOINT_SPEED = 25;
// of a forearm, with the upper arm's share. any faster and a wall stops the fist before the elbow knows
const MAX_FOREARM_SPEED = 37;
// bones of one figure never collide with each other, nor with what he holds. the player's group, others count down from here
export const FIGURE_GROUP = -1;
export const GROUND_CATEGORY = 2;
// lies on the floor without getting in anybody's way
export const LITTER_CATEGORY = 4;
// somebody this much higher or lower is out of reach, and in nobody's way
export const OTHER_FLOOR = 1.2;
export const FIGURE_CATEGORY = 8;
// marks the fixtures of arms and legs
export const LIMB = 'limb';
const EVERYTHING = 0xffff;
const FOOT_FRICTION = 1.1;
// degrees from where he holds it
const CRICKED_NECK = 15;
const BONE_FRICTION = 0.4;
export const TANGLED_GAP = 0.05;
// how far a limb may be pulled out of its joint before what holds it back lets go
const TORN_GAP = 0.1;
const STRAINED_GAP = 0.06;
// accelerations of his whole weight
const PLANT_STIFFNESS = 260;
const PLANT_DAMPING = 9;
const PLANT_MOST = 26;
// how fast an arm or a leg slides out of a corner by how deep it is, and at most, how many times its own weight it takes, how near its middle may come, and how many places along it are looked at
const ROUNDING = { rate: 30, most: 3, heft: 3, clear: 0.02, looks: 6 };
// a foot with further to go than this is picked up
export const SKIP_DISTANCE = 0.06;
const SKIP_HEIGHT = 0.05;
// faster than this a stretched joint is an impact, not a tangle
const FLYING_SPEED = 5.5;
const NUDGE = 0.05;
const SKIMMING = 2 * NUDGE;
// how far down he looks for a floor
const FLOOR_BELOW = 12, STEPS_ABOVE = 0.8;
// how far into a floor a foot may have sunk and still be on it
const SOLE = 0.25;
const LIFELESS = 0.004;
const LIFELESS_BEND = 160;
const LIMP_WAIST = [-15, 40] as const;
// slides out flat instead of leaning on himself
const LIMP_FRICTION = 0.03;
// whatever still sticks up higher than this tips over
const PROPPED_UP = 0.45;
// how high his hips are at most while he sits on the floor, and how far to either side of them it may be, metres
const SEAT = { height: 0.12, aside: 0.2 };
// as far up as this off the lowest of him is on the floor too
const RESTING = 0.1;
// his hips and feet this far above his shoulders, metres
const ON_HIS_HEAD = 0.4;
const TIPPING_FORCE = 60;
// no muscles left in it, only stiffness
const SEVERED_TORQUE = 1.5;
const SEVERED_DAMPING = 2;
// a head rolls away
const ROLLING = { spin: 0.1, speed: 0.5 };
// from the middle of his torso. how far it bends each way, and how strong it is
const WAIST = -SKELETON.torso.length * 0.14;
const WAIST_TORQUE = 700;
// degrees a second, at the least
const STRAIGHTENING = 40;
// cut in half, how long the legs take to notice
const UNAWARE_SECONDS = 0.5;
const UNAWARE_TORQUE = 250;
// how the legs leave when he is broken in two, m/s
const SNAPPED = { away: 1.6, up: 0.8 };
// how far a loose arm sags at the elbow, degrees
const LIMP_ELBOW = 18;
const MAX_NUDGES = 8;
// a limb right through one of these is still in it
const THINNEST_FLOOR = 0.07;
const DEEPEST_NUDGES = 20;
// per step
const SLIP = 0.02;
const WALL_CLEARANCE = 0.3;
const LEGS = BONE_NAMES.filter(name => /Thigh|Shin|Foot/.test(name));
const LIMBS = BONE_NAMES.filter(name => name !== 'torso' && name !== 'head');
const LIMB_OF = Object.fromEntries(LIMBS.map(name => [name, `${name.startsWith('near') ? 'near' : 'far'}${LEGS.includes(name) ? 'Leg' : 'Arm'}`])) as Partial<Record<BoneName, Holding>>;

// how far a bone is turned from the one it hangs from
export const bendOf = (pose: Pose, name: BoneName): number => {
  const { parent, attach } = SKELETON[name];
  return pose[name] - pose[parent!] - (parent === 'torso' && attach === 'end' ? pose.fold ?? 0 : 0);
};

export interface Point { x: number; y: number }

// Rigid bones on hinge joints. The joint motors are the muscles: they have limited torque and chase a target pose.
export class Ragdoll {
  readonly bodies = {} as Record<BoneName, Body>;
  readonly joints = {} as Record<Exclude<BoneName, 'torso'>, RevoluteJoint>;
  mass: number;
  // what has been cut off, and what he still has
  readonly lost: BoneName[] = [];
  // his torso from the waist down. shares its middle with the rest of it, and goes with the legs if he is cut in half
  private belly!: Body;
  private waistJoint: RevoluteJoint | null = null;
  private unaware = 0;
  private own: BoneName[] = [...BONE_NAMES];
  private parts: Body[];
  facing: Facing = 1;
  private readonly world: World;
  private previousTarget: Pose;
  // on the floor, where others walk past him and fall across him
  lying = false;
  // in the air he falls past people instead of landing on their heads
  dropping = false;
  // on his way up a wall, he touches nothing at all
  ghost = false;
  // the floor of the elevator he stands in, which takes him along without any physics
  carried: number | null = null;
  // an arm or a leg is over the edge of something, and lets go until he is clear of it
  snagged = false;
  // some of him may be inside a wall or the floor, after passing through it or turning
  private buried = false;
  private slippery = false;
  // how far he still has to go to get out of somebody
  private slipping = 0;
  // limbs busy with a combo, which lands by reach and not by touch
  swinging: readonly BoneName[] = [];
  // a leg that scrapes along without holding him
  numb: 'near' | 'far' | null = null;
  private numbed: 'near' | 'far' | null = null;
  private readonly ownGroup: number;
  private group: number;
  private stepping: BoneName | null = null;
  private gripping = true;
  // legs that are stuck pass through everything but the floor
  loose = false;
  // it is not lying about either
  headless = false;

  constructor(world: World, neck: Point, pose: Pose, group = FIGURE_GROUP) {
    this.world = world;
    this.ownGroup = this.group = group;
    this.previousTarget = pose;
    for (const name of BONE_NAMES) this.addBone(name, neck, pose);
    this.parts = this.all();
    this.mass = this.sum(b => b.getMass());
  }

  private addBone(name: BoneName, neck: Point, pose: Pose): void {
    const { parent, attach, length, mass, limits, maxTorque } = SKELETON[name];
    const start = parent ? this.end(parent, attach) : neck;
    const angle = pose[name] * RAD;
    const toStart = new Vec2(0, name === 'head' ? -length : length / 2);
    const c = Math.cos(angle), s = Math.sin(angle);
    const body = this.world.createBody({
      type: 'dynamic', angle, allowSleep: false,
      position: new Vec2(start.x + s * toStart.y, start.y - c * toStart.y),
    });
    const fixture = { density: 1, friction: name.endsWith('Foot') ? FOOT_FRICTION : BONE_FRICTION, filterGroupIndex: this.group, filterCategoryBits: FIGURE_CATEGORY };
    if (name === 'head') {
      body.createFixture(new Circle(HEAD_RADIUS), fixture);
    } else if (name === 'torso') {
      this.belly = this.world.createBody({ type: 'dynamic', angle, allowSleep: false, position: body.getPosition() });
      for (const [half, top, bottom] of [[body, length / 2, WAIST], [this.belly, WAIST, -length / 2]] as const) {
        half.createFixture(new Box(LIMB_RADIUS, (top - bottom) / 2, new Vec2(0, (top + bottom) / 2)), fixture);
        half.createFixture(new Circle(new Vec2(0, half === body ? top : bottom), LIMB_RADIUS), fixture);
      }
      madeOf(this.belly, 'flesh');
    } else {
      body.createFixture(new Box(LIMB_RADIUS, length / 2), { ...fixture, userData: LIMB });
      for (const y of [length / 2, -length / 2]) body.createFixture(new Circle(new Vec2(0, y), LIMB_RADIUS), { ...fixture, userData: LIMB });
    }
    const halves = name === 'torso' ? [body, this.belly] : [body], density = mass / halves.reduce((sum, half) => sum + half.getMass(), 0);
    for (const half of halves) {
      for (let f = half.getFixtureList(); f; f = f.getNext()) f.setDensity(density);
      half.resetMassData();
    }
    madeOf(body, 'flesh');
    this.bodies[name] = body;

    if (!parent || name === 'torso') {
      this.waistJoint = this.world.createJoint(new RevoluteJoint({
        bodyA: body, bodyB: this.belly, localAnchorA: new Vec2(0, WAIST), localAnchorB: new Vec2(0, WAIST), referenceAngle: 0,
        enableLimit: true, lowerAngle: 0, upperAngle: 0, enableMotor: true, maxMotorTorque: WAIST_TORQUE, motorSpeed: 0,
      }));
      return;
    }
    const parentHalf = SKELETON[parent].length / 2;
    this.joints[name] = this.world.createJoint(new RevoluteJoint({
      bodyA: attach === 'end' && parent === 'torso' ? this.belly : this.bodies[parent], bodyB: body,
      localAnchorA: new Vec2(0, attach === 'start' ? parentHalf : -parentHalf), localAnchorB: toStart, referenceAngle: 0,
      enableLimit: true, lowerAngle: limits[0] * RAD, upperAngle: limits[1] * RAD,
      enableMotor: true, maxMotorTorque: maxTorque, motorSpeed: 0,
    }))!;
  }

  end(name: BoneName, which: 'start' | 'end'): Point {
    const half = SKELETON[name].length / 2;
    if (name === 'torso' && which === 'end') return this.waistJoint ? this.belly.getWorldPoint(new Vec2(0, -half)) : this.waist();
    if (name === 'head') return this.bodies.head.getWorldPoint(new Vec2(0, which === 'start' ? -half * 2 : 0));
    return this.bodies[name].getWorldPoint(new Vec2(0, which === 'start' ? half : -half));
  }

  drive(target: Pose, dt: number): void {
    for (const name of this.own) {
      const parent = SKELETON[name].parent;
      if (!parent || name === 'torso') continue;
      const wanted = this.facing * bendOf(target, name) * RAD;
      const before = this.facing * bendOf(this.previousTarget, name) * RAD;
      const joint = this.joints[name];
      const speed = (wanted - joint.getJointAngle()) * (name.endsWith('arm') || name.endsWith('Arm') ? ARM_GAIN : LEG_GAIN) + (name === 'head' ? 0.4 : 1) * (wanted - before) / dt;
      const carried = name.endsWith('Forearm') ? this.bodies[parent].getAngularVelocity() : 0, most = name.endsWith('Forearm') ? MAX_FOREARM_SPEED : MAX_JOINT_SPEED;
      joint.setMotorSpeed(Math.max(-MAX_JOINT_SPEED, -most - carried, Math.min(MAX_JOINT_SPEED, most - carried, speed)));
      this.bend(name, wanted);
    }
    this.bendWaist(this.facing * (target.fold ?? 0) * RAD, dt);
    this.previousTarget = target;
  }

  // the limits follow him up, so nothing bends a straight back
  private bendWaist(wanted: number, dt: number): void {
    const joint = this.waistJoint;
    if (!joint) return;
    const angle = joint.getJointAngle(), back = STRAIGHTENING * RAD * dt;
    joint.setMotorSpeed(Math.max(-MAX_JOINT_SPEED, Math.min(MAX_JOINT_SPEED, (wanted - angle) * LEG_GAIN)));
    joint.setLimits(Math.min(0, wanted, Math.max(joint.getLowerLimit(), angle) + back), Math.max(0, wanted, Math.min(joint.getUpperLimit(), angle) - back));
  }

  // the drawings bend a joint the wrong way now and then, and they win over anatomy
  private bend(name: Exclude<BoneName, 'torso'>, wanted: number): void {
    const joint = this.joints[name];
    const [lo, hi] = this.limits(name);
    const bent = joint.getLowerLimit() !== lo || joint.getUpperLimit() !== hi;
    // caught between the floor and the rest of him, it gives before it comes off
    if (name !== 'head' && this.gap(name) > STRAINED_GAP) joint.setLimits(-Math.PI, Math.PI);
    else if (bent || wanted < lo || wanted > hi) this.allow(name, wanted);
  }

  // the usual limits, stretched to take in where the joint is now and where it is going
  private allow(name: Exclude<BoneName, 'torso'>, wanted: number): void {
    const joint = this.joints[name], angle = joint.getJointAngle();
    const [lo, hi] = this.limits(name);
    joint.setLimits(Math.min(lo, wanted, angle), Math.max(hi, wanted, angle));
  }

  private limits(name: BoneName): [lower: number, upper: number] {
    const [lo, hi] = SKELETON[name].limits;
    return this.facing === 1 ? [lo * RAD, hi * RAD] : [-hi * RAD, -lo * RAD];
  }

  // how he really is right now, as a drawing
  pose(): Required<Pose> {
    const pose = { fold: 0 } as Required<Pose>;
    for (const name of BONE_NAMES) pose[name] = this.facing * this.bodies[name].getAngle() / RAD;
    if (this.waistJoint) pose.fold = this.facing * this.waistJoint.getJointAngle() / RAD;
    return pose;
  }

  // takes over from hanging loose, facing the way asked. flat on the floor nobody sees him roll over
  gatherSelf(facing: Facing): Pose {
    this.unwind();
    this.facing = facing;
    for (const name of this.own) if (name !== 'torso') this.allow(name, this.joints[name].getJointAngle());
    return this.previousTarget = this.pose();
  }

  // his head stops turning when his shoulders do
  steadyHead(): void {
    this.bodies.head.setAngularVelocity(this.bodies.torso.getAngularVelocity());
  }

  // forgets whole turns, so upright is 0 again
  unwind(): void {
    const turns = Math.round(this.bodies.torso.getAngle() / (2 * Math.PI)) * 2 * Math.PI;
    if (turns !== 0) for (const body of this.parts) place(body, body.getPosition(), body.getAngle() - turns);
  }

  private tension = 1;

  get limp(): boolean {
    return this.tension < 0.25;
  }

  // 1 is all his strength, near 0 he hangs loose
  tense(strength: number): void {
    this.tension = strength;
    for (const name of this.own) if (name !== 'torso') this.joints[name].setMaxMotorTorque(SKELETON[name].maxTorque * strength);
    this.waistJoint?.setMaxMotorTorque(WAIST_TORQUE * strength);
  }

  // nothing holds him up any more, not even stiff hips or straight arms
  collapse(): void {
    this.tense(LIFELESS);
    for (const name of ['nearThigh', 'farThigh', 'nearForearm', 'farForearm'] as const) if (this.own.includes(name)) this.joints[name].setLimits(-LIFELESS_BEND * RAD, LIFELESS_BEND * RAD);
    const [back, forward] = LIMP_WAIST;
    this.waistJoint?.setLimits(...(this.facing === 1 ? [back * RAD, forward * RAD] : [-forward * RAD, -back * RAD]) as [number, number]);
  }

  // once he has stopped tumbling
  slump(): void {
    this.slippery = true;
    for (const body of this.all()) rub(body, LIMP_FRICTION);
    const heights = this.parts.map(body => body.getWorldCenter().y), top = Math.max(...heights), low = Math.min(...heights), peak = this.parts[heights.indexOf(top)]!;
    if (top - low < PROPPED_UP) return;
    const { x } = this.centre(), onHead = (['torso', 'nearFoot', 'farFoot'] as const).every(name => this.own.includes(name) && this.end(name, 'end').y - this.end('torso', 'start').y > ON_HIS_HEAD);
    if (!onHead) return peak.applyForceToCenter(new Vec2(TIPPING_FORCE * (Math.sign(peak.getWorldCenter().x - x) || 1), 0), true);
    // his arms hold him up, so he goes over the nearer end of what he rests on, pushed as much the other way down there or he only slides
    const ends = this.own.flatMap(name => [this.end(name, 'start'), this.end(name, 'end')]), lowest = Math.min(...ends.map(({ y }) => y));
    const rests = ends.filter(({ y }) => y < lowest + RESTING).map(end => end.x), force = TIPPING_FORCE * (Math.max(...rests) - x < x - Math.min(...rests) ? 1 : -1);
    peak.applyForceToCenter(new Vec2(force, 0), true);
    this.parts[heights.indexOf(low)]!.applyForceToCenter(new Vec2(-force, 0), true);
  }

  // has his hold on the floor back
  steady(): void {
    if (!this.slippery) return;
    this.slippery = false;
    for (const body of this.parts) rub(body, BONE_FRICTION);
    this.gripping = !this.gripping;
    this.grip(!this.gripping, this.stepping);
  }

  slacken(): void {
    for (const name of this.own) if (name !== 'torso') this.joints[name].setMotorSpeed(0);
    this.waistJoint?.setMotorSpeed(0);
  }

  // flies past whoever threw him, until he lands
  spare(thrower: Ragdoll): void {
    this.group = thrower.group;
    for (const name of this.own) this.collide(name, this.mask(name));
  }

  lie(): void {
    this.lying = true;
    this.group = this.ownGroup;
    this.touchDown();
    this.grip(true);
  }

  // limbs checking each other between steps are more than a crowd can afford
  joinCrowd(): void {
    for (const body of Object.values(this.bodies)) body.setBullet(false);
  }

  // in or out of the world. whatever has ended up where he stood meanwhile, he stands next to, that far from it
  rouse(awake: boolean): number {
    for (const body of this.all()) body.setActive(awake);
    if (!awake || !this.blocked()) return 0;
    const { height } = this.floor(), sides = Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? 1 : -1) * Math.ceil((i + 1) / 2) * 0.15);
    const clear = sides.find(aside => {
      if (this.walled(aside) || this.floorUnder(this.end('torso', 'end').x + aside, this.end('torso', 'end').y).height < height - STEPS_ABOVE) return false;
      this.shift(aside);
      const free = !this.blocked();
      this.shift(-aside);
      return free;
    });
    if (clear === undefined) this.giveWay();
    else this.shift(clear);
    return clear ?? 0;
  }

  // his feet may well stand on it, and other people are in nobody's way
  private blocked(): boolean {
    return this.own.some(name => !name.endsWith('Foot') && insideSomething(this.world, this.bodies[name], true));
  }

  // for good, and costs nothing from then on
  freeze(): void {
    for (const body of this.all()) {
      body.setStatic();
      for (let f = body.getFixtureList(); f; f = body.getFixtureList()) body.destroyFixture(f);
    }
  }

  private touchDown(): void {
    for (const name of this.own) this.collide(name, EVERYTHING & ~FIGURE_CATEGORY & ~LITTER_CATEGORY);
    this.giveWay();
  }

  unlie(): void {
    this.steady();
    this.lying = false;
    this.group = this.ownGroup;
    for (const name of this.own) this.collide(name, EVERYTHING);
    this.makeRoom();
  }

  // how far his weight is to the side of his hips, metres
  get leaning(): number {
    return Math.abs(this.centre().x - this.end('torso', 'end').x);
  }

  // mirrors the figure about its hips, keeping its overall momentum
  turn(): void {
    const axis = this.end('torso', 'end').x;
    const drift = this.velocity().x;
    this.facing = this.facing === 1 ? -1 : 1;
    for (const body of this.parts) {
      const p = body.getPosition(), v = body.getLinearVelocity(), w = body.getAngularVelocity();
      place(body, new Vec2(2 * axis - p.x, p.y), -body.getAngle());
      body.setLinearVelocity(new Vec2(2 * drift - v.x, v.y));
      body.setAngularVelocity(-w);
    }
    for (const name of this.own) if (name !== 'torso') this.allow(name, this.joints[name].getJointAngle());
    // what they were holding back pulls the other way now
    for (const joint of [...Object.values(this.joints), this.waistJoint]) if (joint) mirror(joint);
    const fold = this.waistJoint?.getJointAngle() ?? 0;
    this.waistJoint?.setLimits(Math.min(0, fold), Math.max(0, fold));
    this.makeRoom();
  }

  private makeRoom(): void {
    this.backOut();
    this.giveWay();
  }

  // whatever is already inside something slips out of it instead of being torn off
  giveWay(): void {
    for (const name of this.own) if (this.caught(name)) this.collide(name, GROUND_CATEGORY);
    const deep = this.deep();
    this.buried = deep.length > 0;
    for (const name of deep) this.collide(name, 0);
  }

  // nothing holds him up but an elbow or a knee
  unhook(away: number): void {
    this.snagged = true;
    for (const name of LIMBS) if (this.own.includes(name)) this.collide(name, 0);
    this.addVelocity(away - this.velocity().x, 0);
  }

  // turning can leave a limb inside something, and the solver may pull it out on the wrong side.
  // such a limb only feels the floor until it is clear.
  untangle(): void {
    if (this.carried !== null) return;
    if (this.ghost) {
      for (const name of this.own) this.collide(name, 0);
      this.buried = true;
      return;
    }
    // whatever of him is in the ground comes out first, or he falls through it, or hangs in it for ever
    if ((this.buried || (this.snagged && this.deep().length > 0)) && this.digOut()) return;
    if (this.snagged) {
      this.snagged = this.own.some(name => this.sunk(name, 0, 0));
      if (this.snagged) for (const name of LIMBS) if (this.own.includes(name)) this.collide(name, 0);
      if (this.snagged) return;
    }
    this.slip();
    if (this.lying) return;
    const { x, y } = this.velocity(), flying = Math.hypot(x, y) > FLYING_SPEED;
    for (const name of this.own) {
      if (this.dropping || this.swinging.includes(name)) {
        // one pulled off him by what it has caught on lets go of it
        const caught = this.mask(name) === GROUND_CATEGORY ? this.caught(name) : !flying && this.gap(name) > TORN_GAP;
        this.collide(name, caught ? GROUND_CATEGORY : EVERYTHING & ~FIGURE_CATEGORY);
        continue;
      }
      if (this.loose && LEGS.includes(name)) {
        this.collide(name, GROUND_CATEGORY);
        continue;
      }
      const free = this.mask(name) !== EVERYTHING;
      const tangled = free ? this.caught(name) : !flying && (this.gap(name) > TANGLED_GAP || (name === 'head' && this.cricked()));
      if (tangled !== free) this.collide(name, tangled ? GROUND_CATEGORY : EVERYTHING);
    }
  }

  private caught(name: BoneName): boolean {
    return insideSomething(this.world, this.bodies[name]) || (name === 'torso' && this.waistJoint !== null && insideSomething(this.world, this.belly));
  }

  // somebody is leaning on his head
  private cricked(): boolean {
    const { head, torso } = this.previousTarget;
    if (Math.abs(this.joints.head.getJointAngle() / RAD * this.facing - (head - torso)) < CRICKED_NECK) return false;
    for (let edge = this.bodies.head.getContactList(); edge; edge = edge.next ?? null) {
      if (edge.contact.isTouching() && edge.other?.getFixtureList()?.getFilterCategoryBits() === FIGURE_CATEGORY) return true;
    }
    return false;
  }

  private mask(name: BoneName): number {
    return this.bodies[name].getFixtureList()!.getFilterMaskBits();
  }

  // without grip the toes slide through instead of catching on the floor
  // the foot he is stepping with lets go of the floor
  grip(on: boolean, stepping: BoneName | null = null): void {
    // lying down, a numb leg is as rough as the other
    const numb = this.lying ? null : this.numb;
    if (on === this.gripping && numb === this.numbed && stepping === this.stepping) return;
    this.stepping = stepping;
    this.gripping = on;
    this.numbed = numb;
    for (const name of LEGS.filter(leg => this.own.includes(leg))) {
      const friction = !on || name === stepping || (numb && name.startsWith(numb)) ? 0 : name.endsWith('Foot') ? FOOT_FRICTION : BONE_FRICTION;
      for (let f = this.bodies[name].getFixtureList(); f; f = f.getNext()) f.setFriction(friction);
      for (let edge = this.bodies[name].getContactList(); edge; edge = edge.next ?? null) edge.contact.resetFriction();
    }
  }

  // keeps a heel where it stands while the rest of him moves over it
  plant(foot: BoneName, x: number): void {
    const heel = this.end(foot, 'start'), body = this.bodies[foot], v = body.getLinearVelocity(), lifted = heel.y - this.floor().height - LIMB_RADIUS;
    const pull = (off: number, speed: number): number => this.mass * Math.max(-PLANT_MOST, Math.min(PLANT_MOST, off * PLANT_STIFFNESS - speed * PLANT_DAMPING));
    const down = Math.abs(x - heel.x) > SKIP_DISTANCE ? pull(SKIP_HEIGHT - lifted, v.y) : Math.min(0, pull(-lifted, v.y));
    body.applyForce(new Vec2(pull(x - heel.x, v.x), down), body.getWorldCenter(), true);
  }

  // the same for a heel that belongs somewhere off the floor under him, share is how firmly. without x it is only lifted
  pinHeel(foot: BoneName, at: { x?: number; y: number }, share: number): void {
    const heel = this.end(foot, 'start'), body = this.bodies[foot], v = body.getLinearVelocity();
    const pull = (off: number, speed: number): number => this.mass * share * Math.max(-PLANT_MOST, Math.min(PLANT_MOST, off * PLANT_STIFFNESS - speed * PLANT_DAMPING));
    body.applyForce(new Vec2(at.x === undefined ? 0 : pull(at.x - heel.x, v.x), pull(at.y - heel.y, v.y)), body.getWorldCenter(), true);
  }

  // while he goes through things: arms and legs go round the corner, out of whichever side of it is nearer. those that hold on to it only go up
  roundCorner({ x: edge, y: top }: Point, side: number, holding: Holding[]): void {
    for (const name of LIMBS) {
      const holds = holding.includes(LIMB_OF[name]!);
      const start = this.end(name, 'start'), end = this.end(name, 'end'), body = this.bodies[name];
      let deepest = 0, at: Point | null = null, out = new Vec2(0, 0);
      for (let i = 0; i <= ROUNDING.looks; i++) {
        const t = i / ROUNDING.looks, x = start.x + (end.x - start.x) * t, y = start.y + (end.y - start.y) * t, ahead = side * (x - edge) + ROUNDING.clear, below = top - y + ROUNDING.clear, deep = Math.min(ahead, below);
        if (deep <= deepest || (holds && ahead < below)) continue;
        [deepest, at, out] = [deep, { x, y }, ahead < below ? new Vec2(-side, 0) : new Vec2(0, 1)];
      }
      if (!at) continue;
      // only what it takes to stop it going further in and slide it out, so it is never thrown
      const spot = new Vec2(at.x, at.y), short = Math.min(ROUNDING.most, deepest * ROUNDING.rate) - Vec2.dot(body.getLinearVelocityFromWorldPoint(spot), out);
      if (short <= 0) continue;
      const lever = Vec2.crossVec2Vec2(Vec2.sub(spot, body.getWorldCenter()), out);
      body.applyLinearImpulse(out.mul(ROUNDING.heft * short / (1 / body.getMass() + lever * lever / (body.getInertia() - body.getMass() * body.getLocalCenter().lengthSquared()))), spot, true);
    }
  }

  private collide(name: BoneName, maskBits: number): void {
    const categoryBits = this.lying ? LITTER_CATEGORY : FIGURE_CATEGORY;
    if (name === 'torso' && this.waistJoint) this.sift(this.belly, maskBits, categoryBits);
    this.sift(this.bodies[name], maskBits, categoryBits);
  }

  private sift(body: Body, maskBits: number, categoryBits: number): void {
    for (let f = body.getFixtureList(); f; f = f.getNext()) {
      if (f.getFilterMaskBits() !== maskBits || f.getFilterCategoryBits() !== categoryBits || f.getFilterGroupIndex() !== this.group) f.setFilterData({ groupIndex: this.group, categoryBits, maskBits });
    }
  }

  // slips his chest and head out of whatever they are in, to the nearest side with room, backwards if he can choose
  private backOut(): void {
    this.slipping = 0;
    if (!this.stuck()) return;
    for (let nudges = 1; nudges <= MAX_NUDGES; nudges++) for (const way of [-this.facing, this.facing]) {
      const x = way * nudges * NUDGE;
      if (this.walled(x)) continue;
      if (!this.fits(x, 0)) continue;
      this.slipping = x;
      return;
    }
  }

  // out of the ground the shortest way, on the side of a wall where his hips are, and nothing of him is solid before it is out
  private digOut(): boolean {
    const deep = this.deep();
    this.buried = deep.length > 0;
    if (!this.buried) {
      if (this.lying) this.touchDown();
      for (const name of this.own) if (this.mask(name) === 0) this.collide(name, GROUND_CATEGORY);
      return false;
    }
    // not even his feet, which may stick out on the other side of a floor and hold him back
    for (const name of this.own) this.collide(name, 0);
    const ways = [[-this.facing, 0], [0, 1], [this.facing, 0], [0, -1]] as const;
    const depths = Array.from({ length: DEEPEST_NUDGES }, (_, i) => (i + 1) * NUDGE);
    const clear = (names: BoneName[]): { way: readonly [number, number]; depth: number }[] => depths.flatMap(depth => ways.map(way => ({ way, depth }))).filter(({ way, depth }) => !names.some(name => this.sunk(name, way[0] * depth, way[1] * depth)));
    // with all of him, or he turns back halfway as the next limb goes in
    const through = ({ way: [x], depth }: { way: readonly [number, number]; depth: number }): boolean => x !== 0 && this.walled(x * depth);
    const out = [clear(this.own), clear(deep)].map(all => all.filter(one => !through(one))).find(all => all.length > 0) ?? [];
    const { way: [x, y], depth } = out.find(({ way, depth }) => this.fits(way[0] * depth, way[1] * depth)) ?? out[0] ?? { way: [0, 1], depth: Infinity };
    this.shift(x * SLIP, y * SLIP);
    // nor does he fall any further in, or along inside it, but a foot that only just dips into the floor does not stop him
    const v = this.velocity(), outwards = Math.max(0, v.x * x + v.y * y), along = y > 0 && depth <= SKIMMING ? v.x : 0;
    this.addVelocity(outwards * x + along - v.x, outwards * y - v.y);
    return true;
  }

  // some of him is in a wall or a floor, or right up against it from below
  get embedded(): boolean {
    return this.own.some(name => this.sunk(name, 0, 0) || this.sunk(name, 0, LIMB_RADIUS));
  }

  // what of him is further into the ground than its skin
  deep(): BoneName[] {
    return this.own.filter(name => this.sunk(name, 0, 0));
  }

  // more of a limb than its skin is in the ground when he is moved this far
  private sunk(name: BoneName, x: number, y: number): boolean {
    const start = this.end(name, 'start'), end = this.end(name, 'end'), looks = Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / THINNEST_FLOOR);
    return Array.from({ length: looks + 1 }, (_, i) => i / looks).some(t => inGround(this.world, { x: start.x + (end.x - start.x) * t + x, y: start.y + (end.y - start.y) * t + y }));
  }

  // moves on towards the clear spot, quickly but not all at once
  private slip(): void {
    if (this.slipping === 0) return;
    if (this.lying || !this.stuck()) {
      this.slipping = 0;
      return;
    }
    const x = Math.sign(this.slipping) * Math.min(SLIP, Math.abs(this.slipping));
    this.shift(x);
    this.slipping -= x;
  }

  private fits(x: number, y: number): boolean {
    this.shift(x, y);
    const fits = !this.stuck();
    this.shift(-x, -y);
    return fits;
  }

  private stuck(): boolean {
    return insideSomething(this.world, this.bodies.torso) || insideSomething(this.world, this.bodies.head);
  }

  // whether a wall is in the way of moving him this far
  private walled(x: number): boolean {
    const from = this.end('torso', 'end'), to = new Vec2(from.x + x + Math.sign(x) * WALL_CLEARANCE, from.y);
    let wall = false;
    this.world.rayCast(new Vec2(from.x, from.y), to, fixture => {
      if (fixture.getFilterCategoryBits() !== GROUND_CATEGORY) return -1;
      wall = true;
      return 0;
    });
    return wall;
  }

  ride(floor: number | null): void {
    this.carried = floor;
    for (const body of this.parts) {
      body.setLinearVelocity(new Vec2(0, 0));
      body.setAngularVelocity(0);
      body.setActive(floor === null);
    }
  }

  carry(up: number, along = 0): void {
    if (this.carried !== null) this.carried += up;
    this.shift(along, up);
  }

  private shift(x: number, y = 0): void {
    for (const body of this.parts) place(body, new Vec2(body.getPosition().x + x, body.getPosition().y + y), body.getAngle());
  }

  // how far a bone has come off the one it hangs from, metres
  gap(name: BoneName): number {
    const { parent, attach } = SKELETON[name];
    if (!parent && this.waistJoint) return Vec2.distance(this.waistJoint.getAnchorA(), this.waistJoint.getAnchorB());
    if (!parent || this.lost.includes(name)) return 0;
    const socket = this.end(parent, attach), start = this.end(name, 'start');
    return Math.hypot(socket.x - start.x, socket.y - start.y);
  }

  // whether any of him but his arms is this close to a wall or door
  // with something of him on either side of it
  across(x: number): boolean {
    const ends = this.own.flatMap(name => [this.end(name, 'start').x, this.end(name, 'end').x]);
    return Math.min(...ends) < x + LIMB_RADIUS && Math.max(...ends) > x - LIMB_RADIUS;
  }

  within(distance: number, x: number): boolean {
    return this.own.some(name => !/arm$/i.test(name) && Math.abs(this.bodies[name].getPosition().x - x) < distance);
  }

  // how near any part of him comes to a point
  nearestTo({ x, y }: Point): number {
    return Math.min(...this.own.flatMap(name => [this.end(name, 'start'), this.end(name, 'end')]).map(end => Math.hypot(end.x - x, end.y - y)));
  }

  isArm(body: Body): boolean {
    return this.own.some(name => /Arm|Forearm/.test(name) && this.bodies[name] === body);
  }

  legOf(body: Body): 'near' | 'far' | null {
    const leg = LEGS.find(name => this.bodies[name] === body);
    return !leg ? null : leg.startsWith('near') ? 'near' : 'far';
  }

  has(body: Body): boolean {
    return this.parts.includes(body);
  }

  centre(): Point {
    return { x: this.sum(b => b.getMass() * b.getWorldCenter().x) / this.mass, y: this.sum(b => b.getMass() * b.getWorldCenter().y) / this.mass };
  }

  velocity(): Point {
    return { x: this.sum(b => b.getMass() * b.getLinearVelocity().x) / this.mass, y: this.sum(b => b.getMass() * b.getLinearVelocity().y) / this.mass };
  }

  hipSpeed(): Point {
    return this.belly.getLinearVelocityFromWorldPoint(this.belly.getWorldPoint(new Vec2(0, -SKELETON.torso.length / 2)));
  }

  addVelocity(x: number, y: number): void {
    for (const body of this.parts) body.setLinearVelocity(new Vec2(body.getLinearVelocity().x + x, body.getLinearVelocity().y + y));
  }

  // sends all of him off as one piece, turning about his middle
  launch(x: number, y: number, spin: number): void {
    const middle = this.centre();
    for (const body of this.parts) {
      const v = body.getLinearVelocity(), at = body.getWorldCenter();
      body.setLinearVelocity(new Vec2(v.x + x - spin * (at.y - middle.y), v.y + y + spin * (at.x - middle.x)));
      body.setAngularVelocity(body.getAngularVelocity() + spin);
    }
  }

  // for good, along with everything that hangs from it
  sever(name: Exclude<BoneName, 'torso'>, x: number, y: number, spin: number): void {
    if (this.lost.includes(name)) return;
    // away from him, whatever the limb was doing
    const off: BoneName[] = [], v = this.velocity();
    for (const bone of this.own) if (bone === name || off.includes(SKELETON[bone].parent!)) off.push(bone);
    this.world.destroyJoint(this.joints[name]);
    for (const bone of off) {
      const body = this.bodies[bone];
      if (bone !== name && bone !== 'torso') {
        this.joints[bone].setMotorSpeed(0);
        this.joints[bone].setMaxMotorTorque(SEVERED_TORQUE);
      }
      this.discard(body);
      body.setLinearVelocity(new Vec2(v.x + x, v.y + y));
      body.setAngularVelocity(body.getAngularVelocity() + spin);
    }
    if (off.includes('head')) {
      this.bodies.head.setAngularDamping(ROLLING.spin);
      this.bodies.head.setLinearDamping(ROLLING.speed);
    }
    this.lose(off);
  }

  // nothing left to roll away
  burst(): void {
    this.sever('head', 0, 0, 0);
    this.headless = true;
    const { head } = this.bodies;
    head.setStatic();
    for (let f = head.getFixtureList(); f; f = head.getFixtureList()) head.destroyFixture(f);
  }

  // straight through the stomach. the legs stay together, and up for a moment
  halve(aware = false): void {
    if (!this.waistJoint || LEGS.some(name => this.lost.includes(name))) return;
    this.world.destroyJoint(this.waistJoint);
    this.waistJoint = null;
    for (const name of LEGS) {
      this.joints[name as 'nearThigh'].setMotorSpeed(0);
      this.joints[name as 'nearThigh'].setMaxMotorTorque(UNAWARE_TORQUE);
      this.discard(this.bodies[name]);
    }
    this.discard(this.belly);
    this.unaware = aware ? Number.MIN_VALUE : UNAWARE_SECONDS;
    this.lose(LEGS);
  }

  // whatever came off with this bone just falls
  drop(name: BoneName, velocity: Vec2): void {
    const side = name.slice(0, name.search(/[A-Z]/)), rest = name === 'head' ? [name] : BONE_NAMES.filter(bone => bone.startsWith(side) && LEGS.includes(bone) === LEGS.includes(name));
    for (const bone of rest) {
      this.bodies[bone].setLinearVelocity(velocity);
      this.bodies[bone].setAngularVelocity(-velocity.x * 2);
    }
  }

  // the lower half on its own
  kickAway(way: number): void {
    for (const body of [this.belly, ...LEGS.map(name => this.bodies[name])]) body.setLinearVelocity(new Vec2(way * SNAPPED.away, SNAPPED.up));
  }

  // where he is, or would be, cut in half
  waist(): Point {
    return this.bodies.torso.getWorldPoint(new Vec2(0, WAIST));
  }

  // some way down his back, from 0 at the neck to 1 at the hips, however he is bent
  spine(t: number): Point {
    const at = SKELETON.torso.length * (0.5 - t), half = at < WAIST && this.waistJoint ? this.belly : this.bodies.torso;
    return half.getWorldPoint(new Vec2(0, at));
  }

  // an arm or a leg that came off him, in somebody's hand by one end or the middle of it. angle is as in the poses, away from that end
  wield(limb: Limb, { x, y }: Point, angle: number, grip: 'middle' | 'end', facing: number, { x: vx, y: vy }: Point): void {
    const leg = limb.endsWith('Thigh'), side = limb.startsWith('near') ? 'near' : 'far', bones = leg ? [limb, `${side}Shin`] as const : [limb, `${side}Forearm`] as const, held = { x, y };
    if (grip === 'middle') {
      held.x -= Math.sin(facing * angle * RAD) * SKELETON[bones[0]].length;
      held.y += Math.cos(angle * RAD) * SKELETON[bones[0]].length;
    }
    (grip === 'middle' ? bones : bones.toReversed()).forEach((bone, i) => {
      const { length } = SKELETON[bone], way = facing * (angle - i * LIMP_ELBOW) * RAD, along = { x: Math.sin(way), y: -Math.cos(way) };
      place(this.bodies[bone], new Vec2(held.x + along.x * length / 2, held.y + along.y * length / 2), way + (grip === 'middle' ? 0 : Math.PI));
      held.x += along.x * length;
      held.y += along.y * length;
    });
    if (leg) {
      const at = this.end(`${side}Shin`, 'end'), way = this.bodies[`${side}Shin`].getAngle() + this.facing * Math.PI / 2, half = SKELETON.nearFoot.length / 2;
      place(this.bodies[`${side}Foot`], new Vec2(at.x + Math.sin(way) * half, at.y - Math.cos(way) * half), way);
    }
    for (const bone of [...bones, ...(leg ? [`${side}Foot`] as const : [])]) {
      this.bodies[bone].setLinearVelocity(new Vec2(vx, vy));
      this.bodies[bone].setAngularVelocity(0);
    }
  }

  // both ends of it
  // what is between his legs, or near enough
  isGroin(body: Body): boolean {
    return body === this.belly || body === this.bodies.nearThigh || body === this.bodies.farThigh;
  }

  isTrunk(body: Body): boolean {
    return body === this.bodies.torso || (body === this.belly && this.waistJoint !== null);
  }

  // his middle goes in, before the rest of him knows
  dent(x: number): void {
    const v = this.belly.getLinearVelocity();
    this.belly.setLinearVelocity(new Vec2(v.x + x, v.y));
  }

  // from the waist to the hips
  lower(): [from: Point, to: Point] {
    return [this.belly.getWorldPoint(new Vec2(0, WAIST)), this.belly.getWorldPoint(new Vec2(0, -SKELETON.torso.length / 2))];
  }

  // from the cut to the hips
  lowerHalf(): [from: Point, to: Point] | null {
    return this.waistJoint ? null : this.lower();
  }

  // the legs without him find out
  buckle(dt: number): void {
    if (this.unaware <= 0 || (this.unaware -= dt) > 0) return;
    for (const name of LEGS) this.joints[name as 'nearThigh'].setMaxMotorTorque(SEVERED_TORQUE);
  }

  // what was cut off too
  all(): Body[] {
    return [...Object.values(this.bodies), this.belly];
  }

  // nobody's any more
  private discard(body: Body): void {
    for (let f = body.getFixtureList(); f; f = f.getNext()) {
      f.setFriction(FOOT_FRICTION);
      f.setFilterData({ groupIndex: this.ownGroup, categoryBits: LITTER_CATEGORY, maskBits: EVERYTHING & ~FIGURE_CATEGORY & ~LITTER_CATEGORY });
    }
    body.setAngularDamping(SEVERED_DAMPING);
  }

  private lose(off: readonly BoneName[]): void {
    this.lost.push(...off);
    this.own = this.own.filter(bone => !off.includes(bone));
    this.parts = [...this.own.map(bone => this.bodies[bone]), ...(this.waistJoint ? [this.belly] : [])];
    this.mass = this.sum(b => b.getMass());
  }

  // where a bone that was cut off used to be
  stump(name: BoneName): Point {
    const { parent, attach } = SKELETON[name];
    return this.end(parent!, attach);
  }

  // whether any part of him, cut off or not, is still moving faster than this
  stirring(speed: number): boolean {
    return this.all().some(body => body.getLinearVelocity().length() > speed);
  }

  destroy(): void {
    for (const body of this.all()) this.world.destroyBody(body);
  }

  // shared out by weight, so it moves him without tipping him over
  push(x: number, y: number): void {
    for (const body of this.parts) body.applyForce(new Vec2(x, y).mul(body.getMass() / this.mass), body.getWorldCenter(), true);
  }

  // torso lean away from the target, in radians, wrapped to half a turn
  leanError(target: Pose): number {
    const e = this.facing * target.torso * RAD - this.bodies.torso.getAngle();
    return Math.atan2(Math.sin(e), Math.cos(e));
  }

  // on anything but other people
  standing(): boolean {
    return LEGS.some(name => {
      if (this.lost.includes(name)) return false;
      const body = this.bodies[name];
      for (let edge = body.getContactList(); edge; edge = edge.next ?? null) {
        if (!edge.contact.isTouching() || edge.other!.getFixtureList()?.getFilterCategoryBits() === FIGURE_CATEGORY) continue;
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
    const lowest = Math.min(...(['nearFoot', 'farFoot'] as const).filter(foot => this.own.includes(foot)).flatMap(foot => [this.end(foot, 'start').y, this.end(foot, 'end').y]));
    return lowest - LIMB_RADIUS - this.floor().height;
  }

  // the underside of whichever part of him is furthest down
  lowest(): number {
    return Math.min(...this.own.map(name => this.end(name, 'end').y)) - LIMB_RADIUS;
  }

  highest(): number {
    return Math.max(...this.own.flatMap(name => [this.end(name, 'start').y, this.end(name, 'end').y])) + LIMB_RADIUS;
  }

  // whatever is under the hips
  floor(): { height: number; material: Material } {
    if (this.carried !== null) return { height: this.carried, material: 'steel' };
    const { x, y } = this.end('torso', 'end');
    return this.floorUnder(x, y);
  }

  // what is under him that far to the side, a step or two up or down from where he is
  floorAt(x: number): number {
    return this.carried ?? this.floorUnder(x, this.floor().height + STEPS_ABOVE).height;
  }

  // on his behind, if only on the edge of something
  sits(): boolean {
    const { x, y } = this.end('torso', 'end');
    return [-SEAT.aside, 0, SEAT.aside].some(aside => y - this.floorUnder(x + aside, y).height < SEAT.height);
  }

  // the floor he stands on, also with his hips out over the edge of it
  stands(): number {
    return Math.max(this.floor().height, this.underFeet());
  }

  // the highest of whatever is right under his feet
  underFeet(): number {
    const feet = (['nearFoot', 'farFoot'] as const).filter(foot => this.own.includes(foot));
    return feet.length === 0 ? -Infinity : Math.max(...feet.map(foot => this.end(foot, 'end')).map(({ x, y }) => this.floorUnder(x, y + SOLE).height));
  }

  private floorUnder(x: number, y: number): { height: number; material: Material } {
    const floor = { height: -Infinity, material: 'concrete' as Material };
    this.world.rayCast(new Vec2(x, y), new Vec2(x, y - FLOOR_BELOW), (fixture, point, _normal, fraction) => {
      // he walks through whatever is litter, a cart too
      if (fixture.getFilterGroupIndex() < 0 || fixture.isSensor() || fixture.getFilterCategoryBits() === LITTER_CATEGORY) return -1;
      floor.height = point.y;
      floor.material = materialOf(fixture.getBody()) ?? 'concrete';
      return fraction;
    });
    return floor;
  }

  private sum(f: (body: Body) => number): number {
    let total = 0;
    for (const body of this.parts) total += f(body);
    return total;
  }
}

export function overlaps(one: Body, other: Body): boolean {
  for (let a = one.getFixtureList(); a; a = a.getNext()) for (let b = other.getFixtureList(); b; b = b.getNext()) {
    if (testOverlap(a.getShape(), 0, b.getShape(), 0, one.getTransform(), other.getTransform())) return true;
  }
  return false;
}

// planck brings every angle back within half a turn, and a joint would take that for a real one
export function place(body: Body, at: Vec2, angle: number): void {
  body.setTransform(at, angle);
  const { m_sweep: sweep } = body as unknown as { m_sweep: { a: number; a0: number } };
  sweep.a = sweep.a0 = angle;
}

// the solver starts from the forces of the step before
function mirror(joint: RevoluteJoint): void {
  const inner = joint as unknown as { m_impulse: { x: number; z: number }; m_motorImpulse: number };
  inner.m_impulse.x *= -1;
  inner.m_impulse.z *= -1;
  inner.m_motorImpulse *= -1;
}

const FLESH = new Circle(LIMB_RADIUS * 0.7);

function rub(body: Body, friction: number): void {
  for (let f = body.getFixtureList(); f; f = f.getNext()) f.setFriction(friction);
  for (let edge = body.getContactList(); edge; edge = edge.next ?? null) edge.contact.setFriction(friction);
}

function inGround(world: World, { x, y }: Point): boolean {
  const at = new Transform(new Vec2(x, y), 0), box = new AABB();
  let inside = false;
  FLESH.computeAABB(box, at, 0);
  world.queryAABB(box, fixture => {
    inside = fixture.getFilterCategoryBits() === GROUND_CATEGORY && testOverlap(FLESH, 0, fixture.getShape(), 0, at, fixture.getBody().getTransform());
    return !inside;
  });
  return inside;
}

// overlapping anything solid other than the floor and the figure's own things
export function insideSomething(world: World, body: Body, butPeople = false): boolean {
  let inside = false;
  for (let own = body.getFixtureList(); own && !inside; own = own.getNext()) {
    const shape = own.getShape(), box = new AABB(), group = own.getFilterGroupIndex();
    shape.computeAABB(box, body.getTransform(), 0);
    world.queryAABB(box, other => {
      if (other.isSensor() || other.getFilterGroupIndex() === group || (butPeople && other.getFilterGroupIndex() < 0) || (other.getFilterCategoryBits() & (GROUND_CATEGORY | LITTER_CATEGORY))) return true;
      inside = testOverlap(shape, 0, other.getShape(), 0, body.getTransform(), other.getBody().getTransform());
      return !inside;
    });
  }
  return inside;
}
