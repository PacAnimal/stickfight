import { Box, RevoluteJoint, Vec2, type Body, type World } from 'planck';
import type { AttackKind } from './attacks.ts';
import { madeOf } from './events.ts';
import { FIGURE_GROUP, GROUND_CATEGORY, insideSomething, type Point, type Ragdoll } from './ragdoll.ts';
import { SKELETON } from './skeleton.ts';

export type ItemKind = 'sword' | 'gun';
type Arm = [upper: number, fore: number];

interface ItemSpec {
  length: number;
  height: number;
  density: number;
  // distance from the middle of the item back to where the fist closes
  grip: number;
  // item direction relative to the forearm, degrees
  angle: number;
  carry: Arm;
  // attacks where the weapon does the work
  moves: Partial<Record<AttackKind, { windUp: Arm; strike: Arm }>>;
}

export const ITEMS: Record<ItemKind, ItemSpec> = {
  sword: {
    length: 1, height: 0.05, density: 20, grip: 0.42, angle: -60, carry: [-15, 80],
    moves: { punch: { windUp: [120, 170], strike: [85, 65] }, uppercut: { windUp: [-30, 10], strike: [120, 150] } },
  },
  gun: {
    length: 0.32, height: 0.16, density: 18, grip: 0.1, angle: -90, carry: [-20, 60],
    moves: { punch: { windUp: [90, 90], strike: [90, 90] }, uppercut: { windUp: [135, 135], strike: [135, 135] } },
  },
};

const WRIST_TORQUE = 300;

// Something that lies around until picked up. Points along +x when facing right and is mirrored when facing left.
export class Item {
  readonly kind: ItemKind;
  readonly body: Body;
  facing: 1 | -1 = 1;
  private grip: RevoluteJoint | null = null;
  private readonly world: World;

  constructor(world: World, kind: ItemKind, x: number) {
    this.world = world;
    this.kind = kind;
    const { length, height, density } = ITEMS[kind];
    this.body = world.createBody({ type: 'dynamic', position: new Vec2(x, height / 2 + 0.01), bullet: true, angularDamping: 0.5 });
    madeOf(this.body, 'steel');
    // sharing the figure's group keeps items from tripping him
    this.body.createFixture(new Box(length / 2, height / 2), { density, friction: 0.7, filterGroupIndex: FIGURE_GROUP });
  }

  get held(): boolean {
    return this.grip !== null;
  }

  // also re-grips after the figure turns
  attach(ragdoll: Ragdoll): void {
    const lying = Math.atan(Math.tan(this.body.getAngle()));
    const angle = this.held ? -this.body.getAngle() : lying;
    this.detach();
    this.facing = ragdoll.facing;
    const forearm = ragdoll.bodies.nearForearm;
    const hand = ragdoll.end('nearForearm', 'end');
    const reach = this.facing * ITEMS[this.kind].grip;
    this.body.setTransform(new Vec2(hand.x + Math.cos(angle) * reach, hand.y + Math.sin(angle) * reach), angle);
    this.body.setLinearVelocity(forearm.getLinearVelocity());
    this.body.setAngularVelocity(forearm.getAngularVelocity());
    this.body.setAwake(true);
    this.collideWith(0);
    this.grip = this.world.createJoint(new RevoluteJoint({
      bodyA: forearm, bodyB: this.body, referenceAngle: 0,
      localAnchorA: new Vec2(0, -SKELETON.nearForearm.length / 2), localAnchorB: new Vec2(-reach, 0),
      enableMotor: true, maxMotorTorque: WRIST_TORQUE, motorSpeed: 0,
    }));
  }

  // the wrist turns the item to its angle in the hand
  step(): void {
    if (!this.grip) return;
    // gripping or turning may have swung it into something, where it stays intangible
    if (this.body.getFixtureList()!.getFilterMaskBits() === 0 && !insideSomething(this.world, this.body)) this.collideWith(0xffff & ~GROUND_CATEGORY);
    const wanted = this.facing * ITEMS[this.kind].angle * Math.PI / 180;
    this.grip.setMotorSpeed(Math.max(-25, Math.min(25, (wanted - this.grip.getJointAngle()) * 25)));
  }

  release(): void {
    this.detach();
    this.collideWith(0xffff);
    // a blade held low may poke through the floor
    const { x, y } = this.body.getPosition();
    const { length, height } = ITEMS[this.kind];
    const angle = this.body.getAngle();
    const extent = (Math.abs(Math.sin(angle)) * length + Math.abs(Math.cos(angle)) * height) / 2;
    if (y < extent) this.body.setTransform(new Vec2(x, extent + 0.01), angle);
  }

  private detach(): void {
    if (this.grip) this.world.destroyJoint(this.grip);
    this.grip = null;
  }

  private collideWith(maskBits: number): void {
    const fixture = this.body.getFixtureList()!;
    if (fixture.getFilterMaskBits() !== maskBits) fixture.setFilterData({ groupIndex: FIGURE_GROUP, categoryBits: 1, maskBits });
  }

  // the way it points
  direction(): Point {
    const angle = this.body.getAngle();
    return { x: this.facing * Math.cos(angle), y: this.facing * Math.sin(angle) };
  }

  position(): Point {
    return this.body.getPosition();
  }
}

const DOOR_SECONDS = 0.3;

// Blocks the way while shut. Swings towards the viewer.
export class Door {
  static readonly height = 2.1;
  static readonly width = 0.85;
  static readonly thickness = 0.08;
  readonly x: number;
  open = false;
  // 0 shut, 1 fully open
  swing = 0;
  private readonly body: Body;

  constructor(world: World, x: number) {
    this.x = x;
    this.body = world.createBody({ position: new Vec2(x, Door.height / 2) });
    madeOf(this.body, 'wood');
    this.body.createFixture(new Box(Door.thickness / 2, Door.height / 2), { friction: 0 });
  }

  // refuses to shut on somebody standing in it, and says whether it moved
  toggle(ragdoll: Ragdoll): boolean {
    if (this.open && Object.values(ragdoll.bodies).some(b => Math.abs(b.getPosition().x - this.x) < 0.3)) return false;
    this.open = !this.open;
    this.body.getFixtureList()!.setSensor(this.open);
    return true;
  }

  step(dt: number): void {
    this.swing = Math.max(0, Math.min(1, this.swing + (this.open ? dt : -dt) / DOOR_SECONDS));
  }
}
