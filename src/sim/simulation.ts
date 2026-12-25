import { Box, Circle, Edge, RevoluteJoint, Vec2, World, type Body, type Contact, type Vec2Value } from 'planck';
import { ATTACKS, type Blow, type Spot } from './attacks.ts';
import { chainedBlow, finishingBlow } from './combos.ts';
import { madeOf, materialOf, type SimEvent } from './events.ts';
import { Fighter } from './fighter.ts';
import { FIGURE_CATEGORY, FIGURE_GROUP, GROUND_CATEGORY, insideSomething, LITTER_CATEGORY, overlaps, type Point } from './ragdoll.ts';
import { Door, Item, ITEMS, type ItemKind } from './items.ts';
import { GRAVITY, MAX_HEALTH, NO_INPUT, Stickman, type Mark, type Input, type Strike, type Surroundings } from './stickman.ts';

export const STEP = 1 / 120;
// enough to hold an ankle together when a fast foot meets the floor
const VELOCITY_ITERATIONS = 40;
const POSITION_ITERATIONS = 20;
export const ARENA_HALF_WIDTH = 20;
export const HIDEOUT_HALF_WIDTH = 6.5;
// how far the way out goes on behind the doorways
const HIDEOUT_OUTSIDE = 2.5;
const HIDEOUT_COUNT_SECONDS = 1.2;
const AT_REST_SPEED = 0.05;

export type Prop =
  | { kind: 'crate'; body: Body; size: number }
  | { kind: 'ball'; body: Body; radius: number }
  | { kind: 'bag'; body: Body; width: number; height: number; hook: { x: number; y: number } };

export const WALL_TOP = 5;

const BULLET_RANGE = 60;
const SIGHT_RANGE = 12;
const AIM_HELP = 0.25;
const AIM_HELP_SLOPE = 0.18;
const BULLET_IMPULSE = 10;
export const CASING = { length: 0.05, height: 0.02 };
const MAX_CASINGS = 24;
const PRESSED_HIT_SECONDS = 0.08;
// m/s, slower than this a blade only rests against him
const CUTTING_SPEED = 3;
// faster than walking into things
const WIND_UP_HIT_SPEED = 2;
const THUD_SPEED = 0.7;
const THUD_GAP_SECONDS = 0.1;

const SWORD_DAMAGE = 3;
const BODY_SLAM_SPEED = 2;
const BOWLING_SPEED = 2.2;
// drives him back on his feet
const RAPID_BLOW: Blow = { damage: 7, launch: [1.2, 0], spin: 0, knockdown: false };
const WARY_DISTANCE = 3.5;
// a wall this close behind him is one to be pinned against
const PIN_DISTANCE = 0.8;
const PINNING = { launch: [2.5, 0.8] as [number, number], spin: 0, pins: true };
// things swinging or flying into him, kg m/s: a stagger, or off his feet
const STAGGER_MOMENTUM = 30;
const FLOOR_MOMENTUM = 55;
const NECK_HEIGHT = 1.375;
const NEXT_ENEMY_SECONDS = 3;
const NEXT_ENEMY_DISTANCE = 8;
const MAX_FALLEN = 4;

// approach is each one's own share of the closing speed
interface Touch { a: Body; b: Body; speed: number; approach: [a: number, b: number]; normal: Vec2; at: Vec2 }

const THROWN_GUN: Blow = { damage: 8, launch: [0.8, 0.3], spin: 1.5, knockdown: false };
const THROWN_REACH = 0.28;
// slower than this it is only falling
const THROWN_SPEED = 3;

// the seed picks which moves come out
// an enemy sends in another when he dies. the hideout has a doorway at either end, and everybody who falls there stays
export interface SimulationOptions { seed?: number; props?: boolean; hideout?: boolean; enemy?: { x: number; fights?: boolean } }
export interface Entrance { x: number; y?: number; alert?: boolean; fights?: boolean; runs?: boolean; health?: number; armed?: ItemKind; caution?: number }
interface Member { figure: Stickman; mind: Fighter | null; deadSeconds: number }

// The whole game without a browser: fixed steps, no clock, no randomness. Same inputs, same result.
export class Simulation implements Surroundings {
  readonly world = new World({ gravity: new Vec2(0, -GRAVITY), allowSleep: true });
  readonly stickman: Stickman;
  crew: Member[] = [];
  // dead enemies, oldest first
  readonly fallen: Stickman[] = [];
  // enemies met so far
  met = 0;
  readonly props: Prop[] = [];
  readonly items: Item[] = [];
  readonly doors: Door[] = [];
  readonly casings: Body[] = [];
  // everything that happened in the latest step
  events: SimEvent[] = [];
  steps = 0;
  private readonly replaces: { fights: boolean } | null;
  private readonly mostFallen: number;
  readonly halfWidth: number;
  private readonly crowded: boolean;
  private readonly frozen = new Set<Stickman>();
  private readonly seed: number;
  private deadSeconds = 0;
  private touches: Touch[] = [];
  private readonly lastThud = new Map<Body, number>();

  constructor({ props = true, hideout = false, enemy, seed = 1 }: SimulationOptions = {}) {
    this.seed = seed;
    const ground = this.world.createBody();
    madeOf(ground, 'concrete');
    const w = hideout ? HIDEOUT_HALF_WIDTH + HIDEOUT_OUTSIDE : ARENA_HALF_WIDTH;
    this.halfWidth = w;
    ground.createFixture(new Box(w + 5, 1, new Vec2(0, -1)), { friction: 1, filterCategoryBits: GROUND_CATEGORY });
    for (const x of [-w, w]) ground.createFixture(new Edge(new Vec2(x, 0), new Vec2(x, 50)), { friction: 0 });
    this.stickman = new Stickman(this.world, { x: 0, y: NECK_HEIGHT }, { seed });
    this.crowded = hideout;
    if (hideout) {
      this.addHideout(ground);
      this.stickman.ragdoll.joinCrowd();
    }
    if (props && !hideout) this.addProps(ground);
    this.mostFallen = hideout ? Infinity : MAX_FALLEN;
    this.replaces = enemy ? { fights: enemy.fights ?? true } : null;
    if (enemy) this.sendIn({ alert: false, ...enemy });
    this.world.on('begin-contact', contact => this.noteTouch(contact));
  }

  get time(): number {
    return this.steps * STEP;
  }

  step(input: Input): void {
    this.events = [];
    this.touches = [];
    this.stickman.update(input, STEP, this);
    const turns = this.turns();
    for (const { figure, mind } of this.crew) figure.update(mind?.think(figure, this.stickman, this.doors, STEP, turns.has(figure)) ?? NO_INPUT, STEP, this);
    this.replaceDead();
    if (this.events.some(e => e.kind === 'door' && !e.open)) for (const figure of this.figures()) figure.ragdoll.giveWay();
    this.keepCount();
    for (const door of this.doors) door.step(STEP);
    this.stepItems();
    this.world.step(STEP, VELOCITY_ITERATIONS, POSITION_ITERATIONS);
    this.steps++;
    for (const figure of this.figures()) figure.ragdoll.untangle();
    for (const item of this.items) item.skim();
    for (const touch of this.touches) this.feel(touch);
    this.hitTouching();
    this.landThrows();
  }

  private lay(kind: ItemKind, x: number): Item {
    const luck = (this.seed * 7919 + this.items.length * 104729) * 48271 % 2147483647 / 2147483647;
    const item = new Item(this.world, kind, x, luck);
    this.items.push(item);
    return item;
  }

  private stepItems(): void {
    for (const item of this.items) item.step(STEP);
    for (const item of this.items.filter(({ fading }) => fading === 1)) {
      this.world.destroyBody(item.body);
      this.items.splice(this.items.indexOf(item), 1);
    }
  }

  // an empty gun in the face
  private landThrows(): void {
    for (const item of this.items) {
      if (!item.thrower) continue;
      const { x, y } = item.position(), velocity = item.body.getLinearVelocity().clone();
      const victim = this.figures().find(({ ragdoll, dead, action }) => {
        const head = ragdoll.bodies.head.getPosition();
        return ragdoll !== item.thrower && !dead && action !== 'down' && Math.hypot(head.x - x, head.y - y) < THROWN_REACH;
      });
      if (victim) {
        victim.hurt(THROWN_GUN, Math.sign(velocity.x) || 1, this, y);
        item.body.setLinearVelocity(new Vec2(-0.2 * velocity.x, 2));
        this.emit({ kind: 'hit', attack: 'lightPunch', weapon: item.kind, material: 'flesh', thrown: false, spot: 'head', x, y, strength: velocity.length() });
      }
      if (victim || velocity.length() < THROWN_SPEED) item.thrower = null;
    }
  }

  // everybody still in the fight
  figures(): Stickman[] {
    return [this.stickman, ...this.crew.map(({ figure }) => figure)];
  }

  // the first of them still in the fight
  get enemy(): Stickman | null {
    return this.crew[0]?.figure ?? null;
  }

  sendIn({ x, y = NECK_HEIGHT, alert = true, fights = true, runs = false, health = MAX_HEALTH, armed, caution }: Entrance): Stickman {
    this.met++;
    const figure = new Stickman(this.world, { x, y }, { number: this.met, group: FIGURE_GROUP - this.met, guard: true, seed: this.seed });
    if (x > this.stickman.ragdoll.centre().x) figure.ragdoll.turn();
    figure.health = health;
    if (this.crowded) figure.ragdoll.joinCrowd();
    if (armed) {
      figure.take(this.lay(armed, x));
    }
    this.crew.push({ figure, mind: fights ? new Fighter(alert, runs, caution) : null, deadSeconds: 0 });
    return figure;
  }

  // the nearest man on either side fights, the others wait for an opening
  private turns(): Set<Stickman> {
    // nobody spoils a good kill
    if (this.stickman.attack?.duel) return new Set();
    const { x } = this.stickman.ragdoll.centre();
    const gap = (figure: Stickman): number => figure.ragdoll.centre().x - x;
    const ready = this.crew.map(({ figure }) => figure).filter(figure => !figure.helpless).sort((a, b) => Math.abs(gap(a)) - Math.abs(gap(b)));
    return new Set([-1, 1].flatMap(side => ready.find(figure => gap(figure) * side >= 0) ?? []));
  }

  private keepCount(): void {
    this.stickman.wary = false;
    if (this.crew.length === 0) return;
    const { x } = this.stickman.ragdoll.centre(), gaps = this.crew.map(({ figure }) => Math.abs(figure.ragdoll.centre().x - x));
    this.stickman.flurry.pass(STEP, Math.min(...gaps));
    this.stickman.wary = this.crew.some(({ figure }, i) => !figure.dead && gaps[i]! < WARY_DISTANCE);
    for (const [i, { figure }] of this.crew.entries()) {
      figure.flurry.pass(STEP, gaps[i]!);
      figure.wary = !this.stickman.dead && gaps[i]! < WARY_DISTANCE;
    }
  }

  // he gets another go, they send somebody else
  private replaceDead(): void {
    this.deadSeconds = this.stickman.dead ? this.deadSeconds + STEP : 0;
    if (this.deadSeconds > NEXT_ENEMY_SECONDS) this.stickman.revive();
    for (const member of this.crew) member.deadSeconds = member.figure.dead && member.figure.action !== 'held' ? member.deadSeconds + STEP : 0;
    for (const figure of this.fallen) {
      if (this.frozen.has(figure) || figure.ragdoll.stirring(AT_REST_SPEED)) continue;
      figure.ragdoll.freeze();
      this.frozen.add(figure);
    }
    for (const { figure } of this.crew.filter(({ deadSeconds }) => deadSeconds > (this.replaces ? NEXT_ENEMY_SECONDS : HIDEOUT_COUNT_SECONDS))) {
      figure.ragdoll.lie();
      this.crew = this.crew.filter(member => member.figure !== figure);
      this.fallen.push(figure);
      if (this.fallen.length > this.mostFallen) {
        const { ragdoll } = this.fallen.shift()!;
        for (const item of this.items) item.leave(ragdoll);
        ragdoll.destroy();
      }
      if (!this.replaces) continue;
      const { x } = this.stickman.ragdoll.centre();
      this.sendIn({ x: this.clearSpot(x > 0 ? x - NEXT_ENEMY_DISTANCE : x + NEXT_ENEMY_DISTANCE), ...this.replaces });
    }
  }

  private clearSpot(x: number): number {
    const probe = this.world.createBody({ position: new Vec2(x, 0.9) });
    probe.createFixture(new Box(0.5, 0.85), { isSensor: true });
    for (let i = 0; i < 20 && insideSomething(this.world, probe); i++) probe.setPosition(new Vec2(probe.getPosition().x + (x > 0 ? 0.3 : -0.3), 0.9));
    const clear = probe.getPosition().x;
    this.world.destroyBody(probe);
    return clear;
  }

  readonly emit = (event: SimEvent): void => {
    this.events.push(event);
  };

  readonly inSights = (shooter: Stickman, facing: number = shooter.ragdoll.facing): Stickman | null => {
    const { x } = shooter.ragdoll.centre(), ahead = (figure: Stickman): number => facing * (figure.ragdoll.centre().x - x);
    const foes = shooter === this.stickman ? this.crew.map(({ figure }) => figure) : [this.stickman];
    return foes.filter(figure => !figure.dead && figure.action !== 'down' && ahead(figure) > 0 && ahead(figure) < SIGHT_RANGE).sort((a, b) => ahead(a) - ahead(b))[0] ?? null;
  };

  fire(gun: Item, mark: Mark | null): Stickman | null {
    const { pellets, spread, power, recoil } = ITEMS[gun.kind].fires!;
    const aim = mark !== null && this.inLine(gun, mark.figure.aimPoint(mark.spot));
    if (aim) gun.aimAt(mark.figure.aimPoint(mark.spot));
    const muzzle = Vec2.clone(gun.muzzle()), from = Vec2.clone(gun.breech()), { x, y } = gun.direction();
    const hits = Array.from({ length: pellets }, (_, i) => {
      // uneven, or they would look like a rake
      const angle = pellets > 1 ? spread * Math.PI / 180 * (2 * i / (pellets - 1) - 1 + 0.3 * Math.sin(i * 2.7 + this.steps)) : 0;
      const direction = new Vec2(x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle));
      return this.trace(from, muzzle, direction, aim ? mark.figure : null);
    });
    this.emit({ kind: 'shot', weapon: gun.kind, x: muzzle.x, y: muzzle.y, to: point(hits[0]!.to), others: hits.slice(1).map(({ to }) => point(to)), strength: 1 });
    const struck = new Map<Stickman, { spot: Spot; body: Body }[]>();
    for (const { to, body, direction } of hits) {
      if (!body) continue;
      const victim = this.figures().find(figure => figure.ragdoll.has(body)), spot = victim && spotOf(victim, body, aim ? mark.spot : null);
      if (victim) struck.set(victim, [...struck.get(victim) ?? [], { spot: spot!, body }]);
      else body.applyLinearImpulse(direction.mul(BULLET_IMPULSE * power), to, true);
      // the walls go on above what is drawn
      if (to.y < WALL_TOP) this.emit({ kind: 'impact', x: to.x, y: to.y, strength: 1, material: materialOf(body) ?? 'concrete', ...(spot && { spot }) });
    }
    for (const [victim, wounds] of struck) {
      // the worst of them decides
      const { spot, body } = wounds.find(wound => wound.spot === 'head') ?? wounds[0]!;
      victim.shot(spot, body, gun.facing, this, power * wounds.length);
    }
    gun.body.applyAngularImpulse(gun.facing * recoil, true);
    this.ejectCasing(gun.position(), gun.facing);
    return struck.keys().next().value ?? null;
  }

  // how far one bullet gets, and what stops it
  private trace(from: Vec2, muzzle: Vec2, direction: Vec2, meant: Stickman | null): { to: Vec2; body: Body | null; direction: Vec2 } {
    let to = from.clone().add(direction.clone().mul(BULLET_RANGE)), body: Body | null = null;
    this.world.rayCast(from, to.clone(), (fixture, at, _normal, fraction) => {
      if (fixture.getFilterGroupIndex() === FIGURE_GROUP || fixture.getFilterCategoryBits() === LITTER_CATEGORY || fixture.isSensor()) return -1;
      // raised fists don't stop a bullet meant for what is behind them
      if (meant?.ragdoll.isArm(fixture.getBody())) return -1;
      to = at.clone();
      body = fixture.getBody();
      return fraction;
    });
    if (Vec2.dot(to.clone().sub(muzzle), direction) < 0) to = muzzle.clone();
    return { to, body, direction };
  }

  // a shaking hand still hits what it is all but pointing at
  private inLine(gun: Item, at: Point): boolean {
    const from = gun.breech(), barrel = Vec2.clone(gun.direction()), wanted = new Vec2(at.x - from.x, at.y - from.y), ahead = Vec2.dot(wanted, barrel);
    return ahead > 0 && Math.abs(Vec2.cross(wanted, barrel)) < Math.max(AIM_HELP, ahead * AIM_HELP_SLOPE);
  }

  // the spread comes from counting, so replays stay identical
  private ejectCasing({ x, y }: Point, facing: number): void {
    const n = this.steps % 5;
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y + 0.1), bullet: true, angularDamping: 1 });
    body.createFixture(new Box(CASING.length / 2, CASING.height / 2), { density: 300, friction: 0.5, restitution: 0.45, filterGroupIndex: FIGURE_GROUP, filterCategoryBits: LITTER_CATEGORY, filterMaskBits: 0xffff & ~FIGURE_CATEGORY });
    body.setLinearVelocity(new Vec2(-facing * (0.8 + n * 0.15), 2.4 + n * 0.12));
    body.setAngularVelocity(facing * (15 + n * 4));
    madeOf(body, 'brass');
    this.casings.push(body);
    if (this.casings.length > MAX_CASINGS) {
      const oldest = this.casings.shift()!;
      this.lastThud.delete(oldest);
      this.world.destroyBody(oldest);
    }
  }

  private noteTouch(contact: Contact): void {
    if (contact.getFixtureA().isSensor() || contact.getFixtureB().isSensor()) return;
    const manifold = contact.getWorldManifold(null);
    const at = manifold?.points[0];
    if (!manifold || !at) return;
    const a = contact.getFixtureA().getBody(), b = contact.getFixtureB().getBody();
    const normal = Vec2.clone(manifold.normal), point = Vec2.clone(at);
    const approach: Touch['approach'] = [Vec2.dot(a.getLinearVelocityFromWorldPoint(point), normal), -Vec2.dot(b.getLinearVelocityFromWorldPoint(point), normal)];
    this.touches.push({ a, b, normal, at: point, approach, speed: approach[0] + approach[1] });
  }

  private feel(touch: Touch): void {
    const { a, b, speed, normal, at } = touch;
    for (const figure of this.figures()) {
      const strikers = figure.strikers();
      const striker = [a, b].find(body => strikers.has(body));
      if (!striker || speed <= (figure.attack!.phase === 'windUp' ? WIND_UP_HIT_SPEED : 0)) continue;
      this.hit(figure, strikers.get(striker)!, striker, striker === a ? b : a, { x: at.x, y: at.y }, speed, normal);
      return;
    }
    if (this.bowlOver(touch) || this.runInto(touch)) return;
    const slammed = this.figures().find(f => f.action === 'down' && (f.ragdoll.isTrunk(a) || f.ragdoll.isTrunk(b)));
    if (slammed) {
      if (speed > BODY_SLAM_SPEED) this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material: 'flesh' });
      return;
    }
    if (speed < THUD_SPEED || [...this.figures(), ...this.fallen].some(f => [a, b].some(body => f.ragdoll.has(body) || f.holding?.body === body))) return;
    for (const body of [a, b]) {
      const material = materialOf(body);
      if (!body.isDynamic() || !material || this.time - (this.lastThud.get(body) ?? -1) < THUD_GAP_SECONDS) continue;
      this.lastThud.set(body, this.time);
      this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material });
    }
  }

  // a swinging bag or a flying crate hits back with whatever it carries
  private runInto({ a, b, approach, normal, at }: Touch): boolean {
    const victim = this.figures().find(figure => figure.ragdoll.has(a) || figure.ragdoll.has(b));
    if (!victim || victim.action === 'down' || victim.action === 'rise') return false;
    const [thing, speed, direction] = victim.ragdoll.has(a) ? [b, approach[1], -normal.x] : [a, approach[0], normal.x];
    const momentum = thing.getMass() * speed;
    if (!this.props.some(prop => prop.body === thing) || momentum < STAGGER_MOMENTUM) return false;
    const push = momentum / victim.ragdoll.mass, knockdown = momentum >= FLOOR_MOMENTUM;
    victim.hurt({ damage: Math.min(20, momentum / 8), launch: [1.6 * push, knockdown ? 1 + push : 0], spin: 2.5 * push, knockdown }, Math.sign(direction) || 1, this);
    this.emit({ kind: 'thud', x: at.x, y: at.y, strength: speed, material: materialOf(thing) ?? 'flesh' });
    return true;
  }

  // a strike that starts out already touching its target never begins a contact
  private hitTouching(): void {
    for (const figure of this.figures()) {
      const reached = figure.reached();
      if (reached) this.hit(figure, reached.strike, reached.limb, reached.figure.ragdoll.bodies.torso, reached.at, 0, new Vec2(1, 0));
      if (figure.attack?.phase === 'strike') this.cut(figure);
      if (figure.attack?.phase === 'strike' && figure.attack.time >= PRESSED_HIT_SECONDS) this.pressHit(figure);
    }
  }

  private cut(attacker: Stickman): void {
    for (const [blade, strike] of attacker.strikers()) for (const victim of this.figures()) {
      if (!(strike.weapon === 'sword' || strike.move.melee) || strike.landed || victim === attacker || victim.dead || victim.action === 'down' || victim.action === 'held') continue;
      // somebody too close for the blade gets the hilt
      const edges = strike.move.melee && attacker.attack!.time < PRESSED_HIT_SECONDS ? [blade] : [blade, attacker.ragdoll.bodies.nearForearm];
      const bone = edges.flatMap(edge => victim.ragdoll.all().filter(body => overlaps(edge, body)))[0];
      if (!bone) continue;
      const at = bone.getPosition(), speed = blade.getLinearVelocityFromWorldPoint(at).length();
      // drawing it back over his head cuts nobody
      const { x, y } = blade.getLinearVelocity(), forward = strike.move.round || x * attacker.ragdoll.facing > 0 || -y > Math.abs(x);
      if ((forward && speed > CUTTING_SPEED) || attacker.attack!.time >= PRESSED_HIT_SECONDS) this.hit(attacker, strike, blade, bone, { x: at.x, y: at.y }, speed, new Vec2(1, 0));
    }
  }

  private pressHit(figure: Stickman): void {
    for (const [body, strike] of figure.strikers()) {
      if (strike.landed) continue;
      for (let edge = body.getContactList(); edge; edge = edge.next ?? null) {
        const manifold = edge.contact.isTouching() ? edge.contact.getWorldManifold(null) : null;
        const at = manifold?.points[0];
        if (manifold && at && edge.other) this.hit(figure, strike, body, edge.other, { x: at.x, y: at.y }, 0, manifold.normal);
        if (strike.landed) break;
      }
    }
  }

  private backstage({ ragdoll }: Stickman): boolean {
    return this.crowded && Math.abs(ragdoll.centre().x) > HIDEOUT_HALF_WIDTH;
  }

  // somebody flying takes the next man with him
  private bowlOver({ a, b, at }: Touch): boolean {
    const [one, other] = [a, b].map(body => this.crew.find(({ figure }) => figure.ragdoll.has(body))?.figure);
    if (!one || !other || one === other) return false;
    const flying = [one, other].find(f => f.action === 'down' && !f.ragdoll.lying && Math.abs(f.ragdoll.velocity().x) > BOWLING_SPEED);
    const standing = flying === one ? other : one;
    if (!flying || standing.action === 'down' || standing.action === 'rise') return false;
    // not while he waits behind the door for his entrance
    if (this.backstage(standing)) return false;
    const { x } = flying.ragdoll.velocity();
    standing.hurt({ damage: 8, launch: [Math.abs(x) * 0.5, 1.6], spin: 2, knockdown: true }, Math.sign(x), this);
    this.emit({ kind: 'thud', x: at.x, y: at.y, strength: Math.abs(x), material: 'flesh' });
    return true;
  }

  private hit(attacker: Stickman, strike: Strike, limb: Body, target: Body, at: { x: number; y: number }, speed: number, normal: Vec2Value): void {
    const { kind: attack, weapon, chain, move } = strike;
    const material = materialOf(target);
    // the floor under a kick is not a target
    if (!material || (!target.isDynamic() && Math.abs(normal.x) < 0.5)) return;
    const victim = this.figures().find(figure => figure.ragdoll.has(target));
    // what he has just cut off is not another one
    if (!victim && material === 'flesh') return;
    // the crew never hit each other
    if (victim && victim !== this.stickman && attacker !== this.stickman) return;
    if (strike.struck.has(victim ?? target)) return;
    const facing = victim && move.round ? Math.sign(victim.ragdoll.centre().x - attacker.ragdoll.centre().x) || 1 : attacker.ragdoll.facing;
    // a foot on its way up brushes his shins
    if (victim && attacker.attack!.phase === 'windUp') return;
    const { power: [forward, up] } = ATTACKS[attack];
    const blow = move.blow ?? (chain ? chainedBlow(attack) : move.rapid ? RAPID_BLOW  : ATTACKS[attack].blow), finish = move.finish ?? (chain?.last ? finishingBlow(attack) : ATTACKS[attack].finish);
    const damage = blow.damage * (weapon === 'sword' ? SWORD_DAMAGE : 1);
    const thrown = victim !== undefined && !victim.dead && victim.action !== 'down' && !blow.topples && ((move.rapid ? attacker.lastKick : this.throws(attacker, strike)) || damage >= victim.health);
    const pins = thrown && !weapon && !finish.topples && this.wallBehind(victim, facing);
    strike.struck.add(victim ?? target);
    attacker.land(strike, limb, victim?.ragdoll.bodies.torso ?? target, move.floored === undefined && victim ? victim.bodyAt(at.y) : at, pins);
    if (victim && move.floored !== undefined) victim.trodden(blow, facing);
    else if (victim) {
      const dealt = thrown ? { ...finish, ...(pins && PINNING), damage: Math.max(finish.damage, damage) } : { ...blow, damage };
      const cuts = weapon === 'sword' && attack === 'heavyPunch' && victim !== this.stickman && !victim.dead;
      const piece = !cuts ? null : dealt.damage >= victim.health ? 'head' : victim.limbUnder(body => overlaps(limb, body), at);
      const duel = attacker.duelWith(victim, strike, dealt.damage >= victim.health);
      if (duel) attacker.engage(duel, victim, dealt, limb.getPosition().y, this);
      else {
        victim.hurt(dealt, facing, this, at.y);
        if (piece) victim.sever(piece, facing, this);
      }
    }
    else target.applyLinearImpulse(new Vec2(facing * forward, up), new Vec2(at.x, at.y), true);
    this.emit({ kind: 'hit', attack, weapon, material, thrown: thrown || blow.topples === true, ...(chain?.last && thrown && { combo: chain.combo.name }), ...(victim && move.spot && { spot: move.spot }), ...at, strength: Math.max(0, speed) });
    const door = this.doors.find(d => d.body === target);
    if (!door || ATTACKS[attack].limb !== 'leg') return;
    door.kickOpen();
    this.emit({ kind: 'door', open: true, kicked: true, x: door.x, y: at.y, strength: Math.max(0, speed) });
  }

  // the first blow of a combo is one like any other
  private throws({ flurry, attack: under }: Stickman, { kind, chain, move }: Strike): boolean {
    if (move.throws && !(move.twice && under!.fired === 0)) return true;
    if (!chain || chain.step === 0) return flurry.land(kind);
    flurry.chain(kind, chain.last);
    return chain.last;
  }

  wallBehind(victim: Stickman, direction: number): boolean {
    const from = victim.ragdoll.centre();
    let wall = false;
    this.world.rayCast(new Vec2(from.x, from.y), new Vec2(from.x + direction * PIN_DISTANCE, from.y), fixture => {
      if (fixture.isSensor() || fixture.getBody().isDynamic()) return -1;
      wall = true;
      return 0;
    });
    return wall;
  }

  private addProps(ground: Body): void {
    for (const [kind, x] of [['sword', -1.3], ['gun', 1.3], ['shotgun', 4], ['rifle', -2.4]] as const) this.lay(kind, x);
    this.addDoor(ground, -3.5);
    this.addBag(ground, 2.8);
    for (const [x, y] of [[5, 0.25], [5.6, 0.25], [5.3, 0.75]] as const) this.addCrate(x, y, 0.5);
    this.addCrate(-7, 0.25, 0.5);
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(-5.5, 0.25), angularDamping: 0.8 });
    madeOf(body, 'rubber');
    body.createFixture(new Circle(0.25), { density: 15, friction: 0.6, restitution: 0.6 });
    this.props.push({ kind: 'ball', body, radius: 0.25 });
  }

  private addHideout(ground: Body): void {
    for (const [kind, x] of [['gun', -3.6], ['shotgun', 3.4], ['rifle', -2.4]] as const) this.lay(kind, x);
    for (const x of [-HIDEOUT_HALF_WIDTH, HIDEOUT_HALF_WIDTH]) this.addDoor(ground, x);
    for (const door of this.doors) door.kickOpen();
  }

  private addDoor(ground: Body, x: number): void {
    this.doors.push(new Door(this.world, x));
    const wall = (WALL_TOP - Door.height) / 2;
    ground.createFixture(new Box(Door.thickness / 2, wall, new Vec2(x, Door.height + wall)), { friction: 0 });
  }

  private addCrate(x: number, y: number, size: number): void {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y) });
    madeOf(body, 'wood');
    body.createFixture(new Box(size / 2, size / 2), { density: 40, friction: 0.5 });
    this.props.push({ kind: 'crate', body, size });
  }

  private addBag(ground: Body, x: number): void {
    const width = 0.4, height = 1.4, hook = { x, y: 3.2 };
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, 1.15), angularDamping: 0.6 });
    madeOf(body, 'leather');
    body.createFixture(new Box(width / 2, height / 2), { density: 36, friction: 0.4 });
    this.world.createJoint(new RevoluteJoint({}, ground, body, new Vec2(hook.x, hook.y)));
    this.props.push({ kind: 'bag', body, width, height, hook });
  }
}

const point = ({ x, y }: Vec2Value): Point => ({ x, y });

// a head is a head, whatever he was aiming at. the hips and the thighs are much the same place
function spotOf({ ragdoll }: Stickman, struck: Body, aimedAt: Spot | null): Spot {
  if (struck === ragdoll.bodies.head) return 'head';
  if (aimedAt === 'groin') return 'groin';
  return ragdoll.legOf(struck) ? 'leg' : 'chest';
}
