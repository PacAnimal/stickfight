import { Vec2, type Body, type World } from 'planck';
import { FLOOR_KICK, STOMP, TAUNTS, type Taunt, AIR_PUNCHES, ATTACK_KINDS, HANGING_KICKS, hangingAt, CLIMBING_KICKS, RAPID_KICKS, RAPID_SECONDS, GUN_KATA, GUN_THROW, KATA_SHOTS, KATA_TURNS, LOW_PUNCHES, RISING_UPPERCUT, SHOULDERED, ATTACKS, BOTH_SIDES, BULLETS, FLIP_KICK, drawingAt, DRILLS, FLYING_KICKS, IN_LINE, JUMP_KICKS, LOW_KICKS, SLIDE_KICK, SWORD_DROPS, SWORD_SPINS, THROW, type AttackKind, type AttackPhase, type Blow, type Move, type Spot } from './attacks.ts';
import { COMBOS, type Combo } from './combos.ts';
import type { SimEvent } from './events.ts';
import { DROPS, killsWith, SKEWERS, SWORD_CLEAVES, SWORD_KILLS, type Beat, type Deed, type Duel } from './duels.ts';
import { Flurry, LIMITS } from './flurry.ts';
import { GET_UPS, type GetUp, type Push } from './getUps.ts';
import { breathe, crouchWalkPose, limp, mixPoses, playDrawings, POSES, RUN_CYCLE_SECONDS, runHipHeight, runPose, swapArms, swapSides, WALK_CYCLE_SECONDS, walkPose, withArms, withNearArm, type Arm, type Pose } from './poses.ts';
import { FIGURE_GROUP, Ragdoll, SKIP_DISTANCE, type Point } from './ragdoll.ts';
import { reachFor } from './reach.ts';
import { isGun, ITEMS, type Door, type Item } from './items.ts';
import { BONE_NAMES, HEAD_RADIUS, LIMB_RADIUS, SKELETON, type BoneName } from './skeleton.ts';

export type Control = 'left' | 'right' | 'up' | 'down' | 'interact' | 'run' | 'taunt' | AttackKind;
export type Input = Record<Control, boolean>;
export const NO_INPUT: Readonly<Input> = { left: false, right: false, up: false, down: false, interact: false, run: false, taunt: false, lightPunch: false, heavyPunch: false, lightKick: false, heavyKick: false };

export type Action = 'idle' | 'walk' | 'duck' | 'crawl' | 'slide' | 'skid' | 'gather' | 'air' | 'land' | 'hurt' | 'pinned' | 'held' | 'down' | 'rise';

export interface Surroundings {
  items: readonly Item[];
  doors: readonly Door[];
  figures(): Stickman[];
  emit(event: SimEvent): void;
  // whom the bullet hit
  fire(gun: Item, mark: Mark | null): Stickman | null;
  // the nearest one on his feet that he is facing
  inSights(shooter: Stickman, facing?: number): Stickman | null;
  wallBehind(figure: Stickman, direction: number): boolean;
}

// whom he is shooting at, and where
export interface Mark { figure: Stickman; spot: Spot }

// where a blow landed, on the body it hit
interface Contact { body: Body; at: Vec2; side: 'near' | 'far' }
// its place in a combo
export interface Link { combo: Combo; step: number; last: boolean }
// one limb's part in an attack. aim in degrees and tempo make no two alike
export interface Strike { kind: AttackKind; move: Move; weapon: Item['kind'] | null; landed: boolean; aim: number; tempo: number; chain: Link | null; struck: Set<Stickman | Body>; contact?: Contact }
// a kick and a punch pressed together are thrown together, and the kick leads
interface AttackState { kind: AttackKind; strikes: Strike[]; phase: AttackPhase; time: number; mirrored: boolean; fired: number; kicks: number; pressing: number; mark: Mark | null; snapping: number | null; foe: Stickman | null; hanging: number; nextShot: number; turns: number; duel: DuelState | null }
// where they are in it. the wound is on his chest, x is where he stands, and from is how deep the blade was when the beat began
// wound is on his torso, x is where his hips belong
interface Victim { foe: Stickman; wound: Vec2; x: number }
// second is the one behind him, on the same blade
interface DuelState extends Victim { plan: Duel; dealt: Blow; beat: number; time: number; from: number; second: Victim | null }

// 1 is the slow pace it was drawn at, this is an ordinary 1.4 m/s
const WALK_TEMPO = 1.5;
export const WALK_SPEED = 0.93 * WALK_TEMPO;
export const RUN_SPEED = 5;
export const JUMP_SPEED = 4.6;
export const CRAWL_SPEED = 0.9;
export const MAX_HEALTH = 100;
// metres per cycle of two steps
const CRAWL_STRIDE = 1.02;
const WALK_STRIDE = 0.93 * WALK_CYCLE_SECONDS;
const RUN_STRIDE = RUN_SPEED * RUN_CYCLE_SECONDS;
const GAIT_CHANGE_SECONDS = 0.25;
// slower than this he can just stop, faster he takes a few more steps
const STOPPING_SPEED = 2;
const GATHER_SECONDS = 0.1;
const LAND_SECONDS = 0.14;
// feet leave the ground for a few steps mid-stride, that is not falling
const COYOTE_SECONDS = 0.1;
const HOVER_TOLERANCE = 0.12;
const RUNNING_HOVER = 0.35;
// the arm needs a moment to level the gun
const AIM_SECONDS = 0.07;
// held no longer than this after the first shot, it was only a tap
const TAP_SECONDS = 0.14;
// how soon after the shot before for him to be in a hurry
const HURRIED_SECONDS = 0.5;
// the last shot goes off before the gun leaves his hand
const EMPTY_SECONDS = 0.12;
const THROWN_CHANCE = 0.6;
const THROW_SPEED = 12;
const THROW_SPIN = 22;
const THROW_RANGE = 6;
const LET_GO_SECONDS = 0.05;
const PUMP_SECONDS = 0.24;
const STEADY_DEGREES = 4;
// too close to stretch his arm: he shoots from the ribs, elbow back
const POINT_BLANK = 1.15;
const TUCKED_ELBOW = -45;
const LAST_CHANCE_SECONDS = 0.02;
// from here on he may go for a leg
const FAR_SHOT = 3.5;
// a longer pause than this starts over
const DRILL_SECONDS = 2.5;
const CHEST_BELOW_NECK = 0.16;
const DOUBLED_SECONDS = 0.8;
// up on his toes, then folded over it, and only then does he go down
const LIFTED_SECONDS = 0.22;
const TOPPLED_SECONDS = 1;
const TOPPLING_TENSION = 0.5;
// a bullet in the leg brings a runner down
const TRIPPING_SPEED = 2.5;
const LIMP_PACE = 0.6;
const DRAG_PACE = 0.42;
// presses this close together are one attack
const CHORD_SECONDS = 0.08;
const AIM_SPREAD = 7;
const TEMPO_SPREAD = 0.12;
// close enough to start a combo, and how long it waits for the next blow
const COMBO_DISTANCE = 1.3;
// how far off he goes for somebody on the floor, and how near his foot has to come
const FLOORED_DISTANCE = 0.85;
const TRODDEN = 0.16;
// further behind him than this he turns round first
const TURNED_DISTANCE = 0.3;
// how often a heavy cut at somebody with a pistol takes the hand it is in
const GUN_HAND_CHANCE = 0.5;
const DUEL_DISTANCE = 1.5;
// how close behind the first one a second gets the same blade, and how far apart they are on it
const SECOND_DISTANCE = 0.8;
// how much of a stab only the point of the blade is worth
const SHALLOW = 0.65;
const HAND_AHEAD = 0.14;
const SKEWERED_APART = { min: 0.34, max: 0.42 };
// how near a fist is to have hit him, and the shortest he looks at somebody he is about to shoot
const FIST_REACHES = 0.2;
const AIM_TAKES = 0.34;
// how long he may take to step back himself, and how fast the other is pushed away instead
const BACKING_SECONDS = 0.12;
const CROWDED = 0.12;
const ROOM_SPEED = 2;
const DUEL_GAIN = 16;
const DUEL_SPEED = 4.5;
const DUEL_FORCE = 2400;
// how often a blow that kills becomes one of the special ones
const FINISHING_CHANCE = 0.65;
const CLEAVING_CHANCE = 0.2;
const DRIP_SECONDS = 0.07;
// above his hips
const BELLY = 0.16;
// how what is cut off flies: away, up and spinning
// a hand with something in it goes up in the air, for everybody to see
const SEVERED = { arm: [0.4, 5, 10], armed: [1.4, 5.2, 14], leg: [1.8, 4.4, 7], head: [1.8, 2.8, 12] } as const;
const COLLAPSE: Blow = { damage: 0, launch: [0.7, 0], spin: 2.2, knockdown: true };
const BLEEDING_SECONDS = 5;
const NOSEBLEED_SECONDS = 0.7;
const GUSHING_SECONDS = 0.9;
const SPURT_SECONDS = 0.035;
const NOSE_SPEED = 3.2;
// how far from where it lands a blade goes through
const CUTTING_WIDTH = 0.4;
// health lost between two spurts
const BLOOD_DROP = 4;
const CUTTABLE = ['nearUpperArm', 'nearForearm', 'farUpperArm', 'farForearm', 'nearThigh', 'nearShin', 'farThigh', 'farShin'] as const;
const GRABBING_DISTANCE = 1.2;
const CHASING_DISTANCE = 1.7;
const CHAIN_SECONDS = 0.7;
// where he wants him, and how fast he steps in to keep him there
const FIGHTING_GAP = { arm: 0.62, leg: 0.7 };
const FIST_SIZE = 0.12;
const FOOT_ERROR = 0.14;
// how far his hips get ahead of the foot he stands on: before he skips after them, and at most
const LONGEST_STANCE = 0.3;
const WIDEST_STANCE = 0.42;
const STANCE = 0.18;
// going down on his hip at a run
const SLIDING_GAIT = 0.6;
const WALL_SPEED = 2.4;
const SLIDE_SECONDS = 0.8;
const SLIDING_HIPS = 0.22;
const SLID_SPEED = 1.2;
const LONGEST_STEP = 0.16;
// how long the leg stays up after he lets go of the key
const HANGING_SECONDS = 0.3;
// a foot comes down where he is going to be
const STEP_AHEAD_SECONDS = 0.14;
const HOVERING_HIPS = 1.08;
const CLIMBING_STEP = 0.05;
const HOVERING_GAP = 0.72;
// his head goes back further than his chest
const CLOSING_STEP = 0.05;
const CLIMBING_DISTANCE = 1.6;
const SKIDDING_SPEED = 3;
const SKIDDED_SPEED = 0.9;
const SKID_GRIP = 7;
const SKID_SECONDS = 0.55;
// hips this far off the middle of his feet need a step
const TOPPLING = 0.16;
// more lead than this at once takes him off his feet
const BLASTING = 1.5;
const BLAST_LIFT = 1.2;
const KATA_DISTANCE = 5;
// how much of the kata he has his eye on somebody before he shoots
const KATA_AIMING = 0.07;
const WHIPPING_DISTANCE = 1.25;
// how soon after leaving the ground a jump is still part of the punch
const SPRINGING_SECONDS = 0.15;
const CHEST_HAND: Arm = [-14, 136];
const GUN_UP: Arm = [58, 84];
const GUN_UP_SECONDS = 0.8;
const GLIDING_TORSO = -8;
const GLIDING_HEAD = -10;
const SURROUNDED_DISTANCE = 1.1;
const STRIKING_SUPPORT = 0.5;
// a heel this low is on the floor
const HEEL_DOWN = 0.2;
const HIP_DRIVE = 0.9;
// how far behind his shoulder he puts his hand down
const LEANING_REACH = 0.12;
const SHOT_SPEED = 3;
const FLYING_DISTANCE = 3;
const DOORWAY = 0.5;
const SQUATTING_HIPS = 0.3;
const HEAD_SIZE = 0.2;
const LAST_STRETCH = 0.12;
const RISING_SPEED = 3;
const STRETCHED_DEGREES = 14;
const BLOW_SECONDS = 0.05;
const ROCKED_SPEED = 0.5;
const REELING_FORCE = 1600;
const SNAPPED_SECONDS = 0.07;
// this far below the neck it folds him, higher up it snaps his head back
const BODY_BLOW = 0.17;
// a quick punch snaps back this soon after it lands
const SNAP_SECONDS = 0.03;
const FOOTWORK_GAIN = 9;
const FOOTWORK_SPEED = 3.2;

// half a turn, up to the moment he faces the viewer
const TURN_SECONDS = 0.09;
// and what is left of the spin once he has come round
const TURN_OUT_SECONDS = 0.08;
// bent over he straightens up first, or his whole back would change sides at once
const TURNING_LEAN = 0.05;
const SLOWEST_TURN_SECONDS = 0.35;
const HURT_SECONDS = 0.32;
const BUCKLED_SECONDS = 0.5;
const BUCKLED_SPEED = 1.6;
const DENT_SPEED = 2.5;
const LIMP = 0.04;
// how long he is held against a wall, and how
const PIN_SECONDS = 0.5;
const PINNED_TENSION = 0.35;
const PIN_LIFT = 0.12;
const PIN_SPEED = 2;
const WINDED_SECONDS = 0.3;
// gets up by himself if nobody tells him to
const DOWN_SECONDS = 2;
// flat on the floor and no longer sliding
const LYING_HEIGHT = 0.45;
const SETTLED_SPEED = 0.6;
// slower sideways than this he drops past people, faster he takes them with him
const DROPPING_DRIFT = 2;
// lying across somebody's head is falling too
const RESTING_RISE = 0.3;
// or draped over something, and not getting any flatter
const DRAPED_SECONDS = 0.6;
const TENSE_SECONDS = 0.12;
// legs this many degrees behind have caught on the floor
const DRAGGING_DEGREES = { walk: 25, idle: 12 };
const RECOVERED_DEGREES = 5;
// longer than this and they are jammed behind something
const JAMMED_SECONDS = 0.4;

const REACH_SECONDS = 0.2;
// how long the crouch takes to bring the hand near the floor
const CROUCHED_SECONDS = 0.35;
const ITEM_REACH = 0.65;
const DOOR_REACH = 0.9;

// balance: a spring on the torso, standing in for the inner ear
const BALANCE_STIFFNESS = 4000;
const BALANCE_DAMPING = 400;
const BALANCE_MAX_TORQUE = 2000;
const FLIPPING_MAX_TORQUE = 6000;
const STEER_GAIN = 14;
// holds a walk to an even pace, and a crouch in its place, however hard each foot pushes
const WALK_STEER_GAIN = 40;
const GROUND_STEER_FORCE = 800;
const CROUCH_STEER_FORCE = 2400;
const AIR_STEER_FORCE = 160;
const BRACE_GAIN = 25;
const BRACE_MAX_FORCE = 4000;
export const GRAVITY = 12;
const LIFT_STIFFNESS = 900;
const LIFT_DAMPING = 45;
const LIFT_MAX_FORCE = 4000;
const LIFT_MAX_DEPTH = 0.6;

const STRIKERS: Record<'arm' | 'leg', BoneName[]> = {
  arm: ['nearForearm', 'farForearm'],
  leg: ['nearShin', 'nearFoot'],
};

// seconds a breath takes, rested and winded
const BREATH_SECONDS = { rested: 3.6, winded: 1.7 };
const WINDED_DEPTH = 1.5;
// how much of his sway and his knees that takes away
const PANTING_STILLNESS = 0.8;
// how much of it shows. anything else he does holds his breath
const BREATHING: Partial<Record<Action, number>> = { idle: 1, duck: 0.6, walk: 0.5, crawl: 0.4 };
const BREATH_EASE = 5;
// a blow or a shot stops it at once
const HOLD_BREATH_EASE = 40;
// how soon a fight or a run has him panting, and how long he takes to get over it
const EXERTION_SECONDS = 3;
const REST_SECONDS = 20;

const SWINGING: Record<'arm' | 'leg', BoneName[]> = {
  arm: ['nearUpperArm', 'nearForearm', 'farUpperArm', 'farForearm'],
  leg: ['nearThigh', 'nearShin', 'nearFoot', 'nearUpperArm', 'nearForearm', 'farUpperArm', 'farForearm'],
};

const LEG_BONES = ['nearThigh', 'nearShin', 'farThigh', 'farShin'] as const;
const STANDING_HIPS = hipHeight(POSES.idle);
const OTHER_IDLE = { ...POSES.idle, ...legs(swapSides(POSES.idle)) };

export interface StickmanOptions { number?: number; group?: number; guard?: boolean; seed?: number }

export class Stickman {
  // 0 is the player, enemies count from 1
  readonly number: number;
  readonly ragdoll: Ragdoll;
  health = MAX_HEALTH;
  action: Action = 'idle';
  attack: AttackState | null = null;
  grounded = true;
  // shift toggles it
  running = false;
  // somebody within reach on both sides
  private surrounded = false;
  // jumped straight out of the crouch
  private sprung = false;
  // how far away the nearest one is
  private crowdedBy = Infinity;
  holding: Item | null = null;
  private reaching: { item: Item; time: number } | null = null;
  target: Pose = POSES.idle;
  private actionTime = 0;
  private queued: AttackKind[] = [];
  private queuedFor = 0;
  // the way he was told to hit, even if he is too busy to turn right now
  private queuedSide = 0;
  private attackCount = 0;
  private getUp: GetUp = GET_UPS.up[0]!;
  // seeded, so replays stay identical
  private dice: number;
  private readonly recent = new Map<readonly unknown[], unknown[]>();
  readonly flurry: Flurry;
  private drill: { figure: Stickman; spots: Spot[]; hits: number; idle: number } | null = null;
  // the leg he was shot in
  lame: { side: 'near' | 'far'; drags: boolean } | null = null;
  // where he bleeds from
  private readonly stumps: Exclude<BoneName, 'torso'>[] = [];
  private doubled = false;
  // which way he is about to go over, if he is
  private toppled = 0;
  private folded = false;
  // which way he is sent, bent double
  private buckled = 0;
  // where his feet are planted during a blow
  private standing: { nearFoot?: number; farFoot?: number } = {};
  // how fast the drawings turn his torso, radians a second
  private turned = 0;
  // where he wants to be going, metres a second
  private heading = 0;
  private sinceShot = Infinity;
  // he has fired the last round
  private emptied: { time: number; throws: boolean } | null = null;
  private stepping: 'nearFoot' | 'farFoot' | null = null;
  // gives ground slowly this way, his feet under him
  private rocked = 0;
  // who has got hold of him
  private captor: Stickman | null = null;
  private chain: { figure: Stickman; combo: Combo; punches: number; landed: number; idle: number } | null = null;
  // seconds left of it
  private noseBleeds = 0;
  private gushing = 0;
  private airborneTime = 0;
  private stillTime = 0;
  private pin = { direction: 1, height: 0 };
  private stridePhase = 0;
  // stands with whichever foot was in front
  private stance: Pose = POSES.idle;
  private fallSpeed = 0;
  // 0 walks, 1 runs
  private gait = 0;
  private blend = { from: POSES.idle as Pose, time: 0, seconds: 0 };
  private held: Input = NO_INPUT;
  private showing: { taunt: Taunt; time: number } | null = null;
  private turning: { time: number; round: boolean } | null = null;
  private dragging = false;
  private draggingTime = 0;
  private cramped = false;
  // climbing kicks he has had since he left the ground
  private climbs = 0;
  // somebody is close
  wary = false;
  private readiness = 0;
  // in breaths
  private breath: number;
  private breathing = 0;
  // 0 rested, 1 winded
  private exertion = 0;
  // keeps his fists up
  private readonly guard: boolean;

  constructor(world: World, neck: Point, { number = 0, group = FIGURE_GROUP, guard = false, seed = 1 }: StickmanOptions = {}) {
    this.number = number;
    this.guard = guard;
    this.dice = (seed * 7919 - group * 104729) * 48271 % 2147483646 + 1;
    // a crowd doesn't breathe in step
    this.breath = this.dice % 1000 / 100;
    this.flurry = new Flurry(() => this.pick(LIMITS));
    this.ragdoll = new Ragdoll(world, neck, POSES.idle, group);
  }

  get helpless(): boolean {
    return this.action === 'hurt' || this.action === 'pinned' || this.action === 'held' || this.action === 'down' || this.action === 'rise';
  }

  get dead(): boolean {
    return this.health <= 0;
  }

  // the spot on his chest or belly level with a blow, whatever it caught on the way
  bodyAt(y: number): Point {
    const neck = this.ragdoll.end('torso', 'start'), hips = this.ragdoll.end('torso', 'end');
    const t = Math.abs(neck.y - hips.y) < 0.05 ? 0.5 : Math.max(0.15, Math.min(0.9, (neck.y - y) / (neck.y - hips.y)));
    return this.ragdoll.spine(t);
  }

  // a foot wants the middle of a head
  private kickPoint(spot: Spot): Point {
    return spot === 'head' ? point(this.ragdoll.bodies.head.getPosition()) : this.aimPoint(spot);
  }

  aimPoint(spot: Spot): Point {
    if (spot === 'head') return this.ragdoll.end('head', 'end');
    if (spot === 'groin') return this.ragdoll.end('torso', 'end');
    if (spot === 'leg') return this.ragdoll.end('nearShin', 'start');
    return this.bodyAt(this.ragdoll.end('torso', 'start').y - CHEST_BELOW_NECK);
  }

  // power is how many ordinary bullets it amounts to
  shot(spot: Spot, struck: Body, direction: number, around: Surroundings, power = 1): void {
    const running = Math.abs(this.ragdoll.velocity().x) > TRIPPING_SPEED;
    if (spot === 'leg') this.lame = { side: this.ragdoll.legOf(struck)!, drags: this.roll() < 0.5 };
    this.ragdoll.numb = this.lame?.side ?? null;
    const blow = BULLETS[spot], [away, up] = blow.launch, blast = Math.max(1, power);
    // the next bullet of a burst only makes up for what he has lost
    const push = away * blast, speed = direction * this.ragdoll.velocity().x;
    this.hurt({ ...blow, damage: blow.damage * power, launch: [Math.max(0, Math.min(push, Math.max(push, SHOT_SPEED) - speed)), up + (blast - 1) * BLAST_LIFT], knockdown: blow.knockdown || power > BLASTING || (spot === 'leg' && running) }, direction, around);
  }

  // y is how high it hit him, if that matters
  hurt({ damage, launch: [away, up], spin, knockdown: floors, pins, doubles = false, topples = false, rocks = false, buckles = false }: Blow, direction: number, around: Surroundings, y = Infinity): void {
    // nobody reels without a floor under him
    const knockdown = floors || this.action === 'air';
    if (this.action === 'down' && this.ragdoll.lying) return;
    // halfway up is up
    if (this.ragdoll.lying) {
      this.ragdoll.unlie();
      this.unwind();
    }
    this.health = Math.max(0, this.health - damage);
    // already on his way over, and nothing short of a real knock changes that
    if (this.toppled && this.action === 'hurt' && !knockdown && !this.dead) return this.ragdoll.launch(direction * away, up, 0);
    this.interrupt();
    this.doubled = doubles;
    this.toppled = topples ? direction : 0;
    this.rocked = rocks ? direction : 0;
    const low = y < this.ragdoll.end('torso', 'start').y - BODY_BLOW;
    this.folded = rocks && low;
    const falls = knockdown || this.dead || this.action === 'down';
    this.buckled = buckles && low && !falls && y > this.ragdoll.end('nearShin', 'start').y ? direction : 0;
    if (this.buckled) this.ragdoll.dent(direction * DENT_SPEED);
    this.ragdoll.launch(direction * away, up, -direction * spin);
    if (!falls) return this.enter('hurt', 0.05);
    this.letGo(around);
    if (pins) {
      this.pin = { direction, height: this.ragdoll.floor().height + STANDING_HIPS + PIN_LIFT };
      this.ragdoll.tense(PINNED_TENSION);
      return this.enter('pinned', 0.08);
    }
    this.fall();
  }

  private interrupt(): void {
    this.attack = this.reaching = this.turning = this.showing = this.captor = null;
    this.ragdoll.swinging = [];
    this.ragdoll.dropping = false;
    this.queued = [];
  }

  // what this blow turns into, if it is the start of something longer. every stab is
  private get upright(): boolean {
    return this.grounded && !this.crouching && !this.legless && !this.ragdoll.lying && ['idle', 'walk', 'hurt'].includes(this.action);
  }

  duelWith(foe: Stickman, { kind, move, weapon }: Strike, lethal: boolean): Duel | null {
    if (!this.upright || !foe.upright || Math.abs(foe.ragdoll.centre().x - this.ragdoll.centre().x) > DUEL_DISTANCE) return null;
    if (move.thrusts) return this.pick(lethal ? SWORD_KILLS : SKEWERS);
    const faced = foe.ragdoll.facing !== this.ragdoll.facing;
    if (weapon === 'sword' && lethal && !this.guard && faced && !move.round && foe.ragdoll.lost.length === 0 && this.roll() < CLEAVING_CHANCE) return this.pick(SWORD_CLEAVES);
    if (!lethal || this.guard || !faced || limbOf(kind) === 'leg' || move.round || weapon === 'sword' || this.holding?.spent) return null;
    return this.roll() < FINISHING_CHANCE ? this.pick(killsWith(this.holding?.kind ?? null)) : null;
  }

  // the two of them are busy with each other from here on. y is how high the blade is
  engage(plan: Duel, foe: Stickman, dealt: Blow, y: number, around: Surroundings): void {
    const victim = woundedAt(foe, y), hand = this.ragdoll.end('nearForearm', 'end'), stabs = plan.skewers || SWORD_KILLS.includes(plan);
    const second = stabs && !plan.shallow && !this.guard ? this.behind(foe, around) : null;
    this.turning = this.chain = null;
    if (this.action !== 'idle') this.enter('idle', 0.08);
    this.attack!.phase = 'strike';
    this.attack!.foe = foe;
    this.attack!.duel = { plan, ...victim, dealt, beat: 0, time: 0, from: Math.abs(foe.bodyAt(y).x - hand.x), second: second && woundedAt(second, y) };
    foe.captured(this, stabs ? dealt.damage * (plan.shallow ? SHALLOW : 1) : Math.max(0, foe.health - 1), around);
    if (second) {
      const { facing } = this.ragdoll, apart = facing * (second.ragdoll.end('torso', 'end').x - victim.x);
      this.attack!.duel.second!.x = victim.x + facing * Math.max(SKEWERED_APART.min, Math.min(SKEWERED_APART.max, apart));
      second.captured(this, dealt.damage, around);
    }
    this.startBeat(this.attack!.duel, around);
  }

  // somebody so close behind him that the blade reaches them both
  private behind(foe: Stickman, around: Surroundings): Stickman | null {
    const { facing } = this.ragdoll, apart = (figure: Stickman): number => facing * (figure.ragdoll.end('torso', 'end').x - foe.ragdoll.end('torso', 'end').x);
    const close = around.figures().filter(figure => figure !== this && figure !== foe && !figure.dead && figure.upright && apart(figure) >= 0 && apart(figure) < SECOND_DISTANCE);
    return close.sort((a, b) => apart(a) - apart(b))[0] ?? null;
  }

  private captured(captor: Stickman, damage: number, around: Surroundings): void {
    this.health = Math.max(0, this.health - damage);
    this.interrupt();
    this.captor = captor;
    if (this.dead) this.letGo(around);
    this.enter('held', 0.05);
  }

  private get captivity(): DuelState | null {
    const duel = this.captor?.attack?.duel;
    return duel && victimsOf(duel).some(({ foe }) => foe === this) ? duel : null;
  }

  private get wound(): Victim | null {
    const duel = this.captivity;
    return duel && victimsOf(duel).find(({ foe }) => foe === this)!;
  }

  private startBeat(duel: DuelState, around: Surroundings): void {
    const beat = beatOf(duel), blend = Math.min(0.12, beat.seconds * 0.7);
    this.startBlend(blend);
    if (duel.beat < duel.plan.beats.length) for (const { foe } of victimsOf(duel)) foe.startBlend(blend);
    if (beat.points) this.attack!.mark = { figure: duel.foe, spot: beat.points };
    if (beat.does) for (const victim of beat.does === 'through' || beat.does === 'out' ? victimsOf(duel) : [duel]) this.perform(beat.does, victim, around);
  }

  private perform(deed: Deed, { foe, wound }: Victim, { emit }: Surroundings): void {
    if (deed === 'knee') foe.noseBleeds = NOSEBLEED_SECONDS;
    const { facing } = this.ragdoll, body = foe.ragdoll.bodies, at = point(deed === 'through' || deed === 'out' ? body.torso.getWorldPoint(wound) : deed === 'crack' || deed === 'knee' ? body.head.getPosition() : deed === 'punch' ? foe.aimPoint('chest') : body.torso.getPosition());
    if (deed === 'through') emit({ kind: 'stab', direction: facing, out: false, x: at.x + facing * LIMB_RADIUS, y: at.y, strength: 0 });
    else if (deed === 'out') emit({ kind: 'stab', direction: -facing, out: true, x: at.x - facing * LIMB_RADIUS, y: at.y, strength: 0 });
    else if (deed === 'slash') emit({ kind: 'swing', attack: 'heavyPunch', weapon: 'sword', round: true, ...at, strength: 0 });
    else emit({ kind: 'hit', attack: deed === 'punch' ? 'lightPunch' : deed === 'crack' ? 'heavyPunch' : 'heavyKick', weapon: null, material: 'flesh', thrown: deed === 'crack', ...(deed === 'knee' && { spot: 'head' as const }), ...at, strength: 0 });
  }

  private advanceDuel(duel: DuelState, dt: number, around: Surroundings): void {
    const { foe, plan } = duel, before = duel.time;
    duel.time += dt;
    const released = duel.beat >= plan.beats.length;
    if (!released && foe.captivity !== duel) return this.disengage();
    if (!released && duel.second && duel.second.foe.captivity !== duel) duel.second = null;
    const beat = beatOf(duel);
    if (!released) this.makeRoom(duel, beat.gap, dt);
    if (beat.blade !== undefined && Math.floor(duel.time / DRIP_SECONDS) > Math.floor(before / DRIP_SECONDS)) for (const { foe: { ragdoll }, wound } of victimsOf(duel)) around.emit({ kind: 'bleed', ...point(ragdoll.bodies.torso.getWorldPoint(wound)), strength: 0 });
    if (duel.time < beat.seconds && !this.arrived(duel, beat)) return;
    duel.from = beat.blade ?? duel.from;
    duel.time = 0;
    if (duel.beat === plan.beats.length - 1) this.finish(duel, around);
    if (duel.beat === beatsOf(plan).length - 1) return this.disengage();
    duel.beat++;
    this.startBeat(duel, around);
  }

  // with a wall at his back it is the other man who moves
  private makeRoom(duel: DuelState, gap: number, dt: number): void {
    const { facing } = this.ragdoll, short = gap - facing * (duel.x - this.ragdoll.end('torso', 'end').x);
    // nobody stands still for a point in the chest
    if ((duel.plan.shallow || duel.time > BACKING_SECONDS) && short > CROWDED) for (const victim of victimsOf(duel)) victim.x += facing * Math.min(short, ROOM_SPEED * dt);
  }

  // a fist, a blade or an aim is where it was going. other beats just last
  private arrived({ foe, time }: DuelState, beat: Beat): boolean {
    if (beat.fist) return distanceTo(foe.aimPoint('chest'), this.ragdoll.end('nearForearm', 'end')) < FIST_REACHES;
    if (beat.cuts) return this.holding!.cuts(beat.cuts === 'neck' ? foe.ragdoll.end('torso', 'start') : foe.ragdoll.waist());
    const is = this.ragdoll.pose(), wanted = this.target;
    return beat.points !== undefined && time > AIM_TAKES && Math.abs(is.nearForearm - is.torso - wanted.nearForearm + wanted.torso) < STEADY_DEGREES;
  }

  // lets go of him, one way or the other
  private finish({ foe, plan, dealt, second: other }: DuelState, around: Surroundings): void {
    const { facing } = this.ragdoll;
    if (plan.end === 'shoot') {
      this.shoot(this.attack!, around);
      // a miss is no way out
      if (!foe.dead) foe.hurt({ ...DROPS, damage: foe.health }, facing, around);
      this.attack!.mark = null;
      return;
    }
    const { end } = plan, falls: Blow = { ...dealt, launch: [2.4, 1.6] };
    // first, so his legs are not sent off with him
    if (plan.halves) foe.halve(around);
    foe.hurt({ ...(plan.skewers && dealt.knockdown ? falls : end), damage: plan.skewers ? 0 : foe.health }, facing, around);
    // he dies of the stab alone, but goes down whenever the first one does
    const second = other?.foe;
    second?.hurt({ ...(plan.skewers && !dealt.knockdown && !second.dead ? end : plan.beheads || plan.skewers ? DROPS : end), damage: 0 }, facing, around);
    if (plan.beheads) foe.sever('head', facing, around);
    if (plan.sounds) around.emit({ kind: 'hit', attack: plan.sounds, weapon: null, material: 'flesh', thrown: true, combo: plan.name, ...(plan.beats.at(-1)!.does === 'knee' ? point(this.ragdoll.end('nearShin', 'start')) : foe.bodyAt(this.ragdoll.end(limbOf(plan.sounds) === 'leg' ? 'nearFoot' : 'nearForearm', 'end').y)), strength: 0 });
  }

  private disengage(): void {
    Object.assign(this.attack!, { duel: null, mark: null });
    this.enterAttack('recover', 0.16);
  }

  // his half of it, with hands, foot and blade where the other man really is
  private duelling(duel: DuelState): Pose {
    const beat = beatOf(duel), { foe } = duel, { ragdoll } = this, { facing } = ragdoll, { mark } = this.attack!;
    let goal = beat.his;
    if (beat.blade !== undefined) {
      const wound = foe.ragdoll.bodies.torso.getWorldPoint(duel.wound), t = clamp01(duel.time / beat.seconds), depth = duel.from + (beat.blade - duel.from) * t * t * (3 - 2 * t);
      // his elbow would flip if the hand went back past his own hip
      const ahead = Math.max(facing * (wound.x - ragdoll.end('torso', 'end').x) - depth, duel.plan.shallow ? HAND_AHEAD : -Infinity);
      goal = reachFor(goal, ragdoll, 'near', 'arm', { x: ragdoll.end('torso', 'end').x + facing * ahead, y: wound.y });
    }
    if (beat.fist) goal = reachFor(goal, ragdoll, 'near', 'arm', foe.aimPoint('chest'));
    if (beat.hands) {
      const { x, y } = beat.hands === 'head' ? foe.ragdoll.bodies.head.getPosition() : foe.ragdoll.end('torso', 'start');
      goal = reachFor(reachFor(goal, ragdoll, 'near', 'arm', { x: x - facing * HEAD_RADIUS / 2, y: y - HEAD_RADIUS / 2 }), ragdoll, 'far', 'arm', { x: x + facing * HEAD_RADIUS / 2, y: y + HEAD_RADIUS / 2 });
    }
    if (beat.foot) {
      const { x, y } = foe.bodyAt(foe.ragdoll.end('torso', 'end').y + BELLY);
      goal = reachFor(goal, ragdoll, 'near', 'leg', { x: x - facing * 2 * LIMB_RADIUS, y });
    }
    if (beat.points && mark) goal = this.holding?.fore() ? withNearArm(goal, SHOULDERED) : this.pointAt(mark, goal);
    return goal;
  }

  // a blade in somebody stays level, whatever the arm does
  private duelWrist(beat: Beat): number | null {
    if (beat.blade !== undefined) return -wrapped(this.ragdoll.pose().nearForearm);
    if (this.holding?.kind === 'sword') return IN_LINE;
    return beat.points && this.holding?.fore() ? this.shouldering() : null;
  }

  // the other half
  private suffering(duel: DuelState): Pose {
    const beat = beatOf(duel), { ragdoll } = this;
    if (!beat.clutches || ragdoll.facing === this.captor!.ragdoll.facing) return beat.theirs;
    const { x, y } = ragdoll.bodies.torso.getWorldPoint(this.wound!.wound), ahead = (reach: number): Point => ({ x: x + ragdoll.facing * reach, y });
    return reachFor(reachFor(beat.theirs, ragdoll, 'near', 'arm', ahead(0.1)), ragdoll, 'far', 'arm', ahead(0.17));
  }

  private fall(): void {
    this.ragdoll.tense(LIMP);
    this.ragdoll.slacken();
    this.ragdoll.grip(true);
    this.enter('down', 0);
  }

  // loses an arm, a leg or his head, and bleeds from then on
  sever(bone: Exclude<BoneName, 'torso'>, direction: number, around: Surroundings): void {
    const at = this.ragdoll.end(bone, 'start');
    const kind = bone === 'head' ? 'head' : /arm$/i.test(bone) ? 'arm' : 'leg', clutched = bone === 'nearForearm' ? this.holding : null;
    const [away, up, spin] = SEVERED[clutched ? 'armed' : kind];
    if (kind === 'arm' && !clutched) this.letGo(around);
    this.ragdoll.sever(bone, direction * away, up, -direction * spin);
    if (clutched) {
      clutched.goWith(this.ragdoll);
      this.holding = this.emptied = null;
    }
    this.stumps.push(bone);
    around.emit({ kind: 'sever', bone, ...point(at), strength: 0 });
    if (this.legless && this.action !== 'down' && this.action !== 'pinned') this.hurt(COLLAPSE, direction, around);
  }

  halve(around: Surroundings): void {
    this.ragdoll.halve();
    this.gushing = GUSHING_SECONDS;
    around.emit({ kind: 'sever', bone: 'torso', ...point(this.ragdoll.waist()), strength: 0 });
  }

  // out of both halves
  private gush(dt: number, { emit }: Surroundings): void {
    const before = this.gushing, legs = this.ragdoll.lowerHalf();
    this.gushing = Math.max(0, before - dt);
    if (!legs || Math.floor(before / SPURT_SECONDS) === Math.floor(this.gushing / SPURT_SECONDS)) return;
    const { x, y } = this.ragdoll.bodies.torso.getWorldVector(new Vec2(0, -1)), force = before / GUSHING_SECONDS;
    emit({ kind: 'bleed', ...point(legs[0]), spray: { x: Math.sin(before * 40) * 0.7, y: 3.4 * force }, strength: 0 });
    emit({ kind: 'bleed', ...point(this.ragdoll.waist()), spray: { x: x * 2 * force, y: y * 2 * force }, strength: 0 });
  }

  get legless(): boolean {
    return this.ragdoll.lost.some(name => /Thigh|Shin/.test(name));
  }

  get armless(): boolean {
    return this.ragdoll.lost.some(name => /arm$/i.test(name));
  }

  // one of the arms and legs a blade is in or about to go through, or else the nearest
  limbUnder(touches: (body: Body) => boolean, { x, y }: Point): Exclude<BoneName, 'torso'> | null {
    if (this.holding?.kind === 'gun' && this.roll() < GUN_HAND_CHANCE) return 'nearForearm';
    const { lost, bodies } = this.ragdoll, left = CUTTABLE.filter(name => !lost.includes(name));
    const off = (name: BoneName): number => Math.hypot(bodies[name].getPosition().x - x, bodies[name].getPosition().y - y);
    const inTheWay = left.filter(name => touches(bodies[name]) || off(name) < CUTTING_WIDTH);
    if (inTheWay.length > 0) return inTheWay[Math.floor(this.roll() * inTheWay.length)]!;
    return left.length > 0 ? left.reduce((a, b) => off(b) < off(a) ? b : a) : null;
  }

  // from where his nose would have been
  private bleedNose(dt: number, { emit }: Surroundings): void {
    const before = this.noseBleeds;
    this.noseBleeds = Math.max(0, before - dt);
    if (Math.floor(before / SPURT_SECONDS) === Math.floor(this.noseBleeds / SPURT_SECONDS)) return;
    const { facing, bodies: { head } } = this.ragdoll, nose = head.getWorldPoint(new Vec2(facing * HEAD_RADIUS, 0)), out = head.getWorldVector(new Vec2(facing, 0)), force = NOSE_SPEED * before / NOSEBLEED_SECONDS;
    emit({ kind: 'bleed', ...point(nose), spray: { x: out.x * force, y: out.y * force + 1 }, strength: 0 });
  }

  private bleed(dt: number, around: Surroundings): void {
    this.bleedNose(dt, around);
    this.gush(dt, around);
    this.ragdoll.buckle(dt);
    if (this.stumps.length === 0 || this.dead) return;
    const drops = Math.floor(this.health / BLOOD_DROP);
    this.health = Math.max(0, this.health - MAX_HEALTH / BLEEDING_SECONDS * dt);
    if (Math.floor(this.health / BLOOD_DROP) < drops) for (const bone of this.stumps.filter(name => !this.ragdoll.lost.includes(SKELETON[name].parent!))) around.emit({ kind: 'bleed', ...point(this.ragdoll.stump(bone)), strength: 0 });
    if (this.dead && this.action !== 'down') this.hurt(COLLAPSE, -this.ragdoll.facing, around);
  }

  take(item: Item): void {
    this.holding = item;
    item.attach(this.ragdoll);
  }

  revive(): void {
    this.health = MAX_HEALTH;
    this.lame = this.ragdoll.numb = null;
  }

  update(input: Input, dt: number, around: Surroundings): void {
    const jumpPressed = input.up && !this.held.up;
    const interactPressed = input.interact && !this.held.interact;
    this.actionTime += dt;
    if (this.toppled && this.action === 'hurt' && this.actionTime >= LIFTED_SECONDS && this.actionTime - dt < LIFTED_SECONDS) around.emit({ kind: 'cry', ...point(this.ragdoll.bodies.head.getPosition()), strength: 0 });
    this.advanceBreath(dt);
    this.bleed(dt, around);
    if (this.action === 'held' && !this.captivity) {
      if (this.dead) this.hurt(COLLAPSE, -this.ragdoll.facing, around);
      else this.enter('hurt', 0.1);
    }
    if (this.helpless && !this.recover(input, dt)) {
      this.held = { ...input };
      return;
    }
    this.queuedFor += dt;
    if (this.action !== 'air') this.climbs = 0;
    this.sinceShot += dt;
    if (this.holding?.kind === 'shotgun' && !this.holding.spent && this.sinceShot >= PUMP_SECONDS && this.sinceShot - dt < PUMP_SECONDS) around.emit({ kind: 'rack', ...point(this.holding.position()), strength: 0 });
    const steer = Number(input.right) - Number(input.left);
    for (const kind of ATTACK_KINDS) if (input[kind] && !this.held[kind]) this.press(kind, steer);
    if (input.taunt && !this.held.taunt) this.showOff();
    if (input.run && !this.held.run) {
      this.running = !this.running;
      this.startBlend(0.2);
    }
    this.held = { ...input };
    const sides = around.figures().filter(figure => figure !== this && !figure.dead && figure.action !== 'down').map(figure => figure.ragdoll.centre().x - this.ragdoll.centre().x).filter(off => Math.abs(off) < (this.holding?.kind === 'gun' ? KATA_DISTANCE : SURROUNDED_DISTANCE));
    this.crowdedBy = Math.min(...sides.map(Math.abs));
    this.surrounded = sides.some(off => off > 0) && sides.some(off => off < 0);

    this.airborneTime = this.ragdoll.standing() ? 0 : this.airborneTime + dt;
    this.grounded = this.airborneTime < COYOTE_SECONDS || (this.action !== 'air' && this.ragdoll.clearance() < (this.gait > 0 && !this.crouching ? RUNNING_HOVER : HOVER_TOLERANCE));
    this.advanceAction(steer, jumpPressed, input.down, around);
    if (interactPressed) this.interact(around);
    this.advanceReach(dt, around);
    this.advanceShow(dt);
    this.advanceTurn((this.queued.length > 0 && this.queuedSide) || steer, dt);
    this.advanceAttack(dt, around);
    if (this.action === 'walk') this.advanceStride(dt, around);
    if (this.action === 'crawl') this.advanceCrawl(dt, around);
    const [blow] = this.attack?.strikes ?? [];
    if (this.holding?.kind === 'gun') {
      if (this.holding.facing !== this.ragdoll.facing) this.holding.attach(this.ragdoll);
    }
    if (this.holding && this.attack?.duel) {
      const beat = beatOf(this.attack.duel);
      this.holding.wrist = this.duelWrist(beat);
      if (beat.blade !== undefined) this.holding.level();
    }
    else if (this.holding?.fore() && this.shooting()) this.holding.wrist = this.shouldering();
    else if (this.holding) this.holding.wrist = this.attack && this.attack.phase !== 'recover' ? this.attack.strikes.find(({ weapon }) => weapon)?.move.wrist ?? null : null;
    // nor does he rest on whoever he climbs
    this.ragdoll.dropping = this.action === 'air' && (!blow || blow.move.rapid === true || this.climbs >= RAPID_KICKS);
    // no guard keeps him off somebody he has by the neck
    this.ragdoll.swinging = !this.attack?.duel && this.shooting() ? SWINGING.arm : !blow || !(this.attack!.foe || blow.weapon === 'sword' || blow.move.melee) ? [] : blow.move.pulls || this.attack!.duel ? BONE_NAMES : SWINGING[limbOf(blow.kind)];
    // head over heels in a doorway his feet would catch on the frame
    this.cramped = blow?.move.flips === true && around.doors.some(({ x }) => this.ragdoll.within(DOORWAY, x));
    this.move(dt);
    this.lift();
    this.hover();
    this.standFirm();
    this.steer(steer);
  }

  // the hips go in behind a kick while the leg straightens
  private extending(): boolean {
    const [strike] = this.attack?.strikes ?? [];
    return this.action === 'idle' && this.attack?.phase === 'strike' && !strike!.landed && limbOf(strike!.kind) === 'leg';
  }

  // which of his climbing kicks he is at
  private get climbed(): number {
    return this.attack?.phase === 'strike' && this.attack.strikes[0]!.move.rapid ? Math.min(RAPID_KICKS - 1, this.climbs + Math.floor(this.attack.time / RAPID_SECONDS)) : 0;
  }

  get lastKick(): boolean {
    return this.climbed === RAPID_KICKS - 1;
  }

  // chest, upper chest, neck, head
  private climbingAt(figure: Stickman): Point {
    const hips = figure.ragdoll.end('torso', 'end'), neck = figure.ragdoll.end('torso', 'start'), up = [0.55, 0.8, 1][this.climbed];
    return up === undefined ? figure.kickPoint('head') : { x: hips.x + (neck.x - hips.x) * up, y: hips.y + (neck.y - hips.y) * up };
  }

  // stays up there with him for as long as it takes
  private hover(): void {
    const foe = this.attack?.foe;
    if (!this.attack?.strikes[0]!.move.rapid || this.attack.phase === 'recover' || this.action !== 'air' || !foe) return;
    const { facing, mass } = this.ragdoll, hips = this.ragdoll.end('torso', 'end'), v = this.ragdoll.velocity();
    const gap = facing * (foe.ragdoll.centre().x - this.ragdoll.centre().x), up = this.ragdoll.floor().height + HOVERING_HIPS + this.climbed * CLIMBING_STEP - hips.y;
    this.ragdoll.push(clamp(mass * 14 * (foe.ragdoll.velocity().x + facing * (gap - HOVERING_GAP + this.climbed * CLOSING_STEP) * 10 - v.x), mass * 80), mass * (GRAVITY + Math.max(-40, Math.min(25, up * 90 - v.y * 14))));
  }

  private toppling(): boolean {
    const feet = (this.ragdoll.end('nearFoot', 'start').x + this.ragdoll.end('farFoot', 'start').x) / 2;
    return Math.abs(this.ragdoll.end('torso', 'end').x - feet) > TOPPLING;
  }

  private lead(): number {
    const { farFoot } = this.standing;
    return farFoot === undefined || limbOf(this.attack!.kind) === 'arm' ? 0 : this.ragdoll.facing * (this.ragdoll.end('torso', 'end').x - farFoot);
  }

  // his feet stay where they are during a blow, and step after him one at a time once his body has left them behind
  private standFirm(): void {
    if (this.action !== 'idle' || !this.grounded || (!this.attack && !this.toppling())) {
      this.standing = {};
      this.stepping = null;
      return;
    }
    const kicks = this.kicking, { facing } = this.ragdoll, hips = this.ragdoll.end('torso', 'end').x;
    if (kicks) delete this.standing.nearFoot;
    const feet = (kicks ? ['farFoot'] as const : ['farFoot', 'nearFoot'] as const).map(foot => {
      const wanted = hips + facing * (kicks ? -STANCE : heelAhead(this.target, foot)) + (kicks ? 0 : this.heading * STEP_AHEAD_SECONDS), heel = this.ragdoll.end(foot, 'start');
      const at = this.standing[foot] ??= heel.y - this.ragdoll.floor().height < HEEL_DOWN ? heel.x : wanted;
      return { foot, wanted, behind: Math.abs(at - wanted), stepping: Math.abs(at - heel.x) > SKIP_DISTANCE };
    });
    const last = feet.reduce((a, b) => b.behind > a.behind ? b : a);
    if (last.behind > (kicks ? LONGEST_STANCE - STANCE : LONGEST_STEP) && !(kicks && this.attack!.phase !== 'windUp') && !feet.some(({ stepping }) => stepping)) this.standing[last.foot] = last.wanted;
    this.stepping = feet.find(({ foot }) => Math.abs(this.standing[foot]! - this.ragdoll.end(foot, 'start').x) > SKIP_DISTANCE)?.foot ?? null;
    for (const { foot } of feet) this.ragdoll.plant(foot, this.standing[foot]!);
  }

  private advanceBreath(dt: number): void {
    const straining = this.wary || this.attack !== null || this.action === 'hurt' || (this.running && this.action === 'walk');
    this.exertion = clamp01(this.exertion + (straining ? dt / EXERTION_SECONDS : -dt / REST_SECONDS));
    const { rested, winded } = BREATH_SECONDS, unevenness = 1 + 0.2 * Math.sin(this.breath * 2.4);
    this.breath += dt * unevenness / (rested + (winded - rested) * this.exertion);
    const share = this.attack ? 0 : (BREATHING[this.action] ?? 0) * (1 - 0.6 * this.gait), ease = (rate: number): number => 1 - Math.exp(-rate * dt);
    this.breathing += (share - this.breathing) * ease(this.attack ? HOLD_BREATH_EASE : BREATH_EASE);
    this.readiness += (Number(this.wary) - this.readiness) * ease(BREATH_EASE);
  }

  // in quicker than out, and no two the same
  private breathed(base: Pose): Pose {
    const turn = this.breath * 2 * Math.PI, depth = (1 + 0.25 * Math.sin(this.breath * 1.7)) * (1 + (WINDED_DEPTH - 1) * this.exertion);
    const air = this.breathing * depth * Math.sin(turn + 0.35 * Math.sin(turn)), calm = 1 - PANTING_STILLNESS * this.exertion;
    const breathed = breathe(base, air, this.breathing * calm * Math.sin(turn * 0.37));
    // busy legs keep their stride, and panting is all chest and shoulders
    const share = this.action === 'walk' || this.action === 'crawl' || this.action === 'slide' ? 0 : calm;
    return { ...breathed, ...legs(mixPoses(base, breathed, share)) };
  }

  private move(dt: number): void {
    this.blend.time += dt;
    const t = this.blend.seconds > 0 ? Math.min(1, this.blend.time / this.blend.seconds) : 1;
    const before = this.target;
    this.target = nodding(mixPoses(this.blend.from, this.breathed(this.goal()), t * t * (3 - 2 * t)));
    this.dragging = this.caught();
    this.draggingTime = this.dragging ? this.draggingTime + dt : 0;
    this.ragdoll.loose = this.cramped || this.draggingTime > JAMMED_SECONDS;
    this.ragdoll.grip((this.action !== 'walk' || this.gait < 0.3) && this.action !== 'crawl' && this.action !== 'slide' && this.action !== 'skid' && !this.dragging && !(this.low && this.kicking), this.stepping);
    this.ragdoll.drive(this.target, dt);
    this.turned = (this.target.torso - before.torso) * Math.PI / 180 / dt;
    this.balance();
    this.brace((hipHeight(this.target) - hipHeight(before)) / dt);
  }

  // stiff as a board
  private topple(): void {
    this.fall();
    this.ragdoll.tense(TOPPLING_TENSION);
    this.ragdoll.launch(this.toppled * 1.5, 0.5, -this.toppled * 3.6);
  }

  // reeling, lying and getting up. true once he has himself back
  private recover(input: Input, dt: number): boolean {
    if (this.action === 'hurt' && this.toppled) {
      if (this.actionTime >= TOPPLED_SECONDS) this.topple();
    } else if (this.action === 'hurt') {
      if (this.actionTime >= (this.doubled ? DOUBLED_SECONDS : this.buckled && !this.rocked ? BUCKLED_SECONDS : HURT_SECONDS)) {
        this.enter('idle', 0.25);
        return true;
      }
    } else if (this.action === 'pinned') {
      if (this.actionTime >= PIN_SECONDS) this.fall();
    } else if (this.action === 'down') {
      if (this.dead || this.legless) this.ragdoll.collapse();
      const { x, y } = this.ragdoll.velocity();
      const flat = this.ragdoll.centre().y - this.ragdoll.floor().height < LYING_HEIGHT;
      const still = Math.hypot(x, y) <= SETTLED_SPEED;
      if (this.dead && still) this.ragdoll.slump();
      this.stillTime = still ? this.stillTime + dt : 0;
      if ((flat || this.stillTime > DRAPED_SECONDS) && !this.ragdoll.lying) this.ragdoll.lie();
      this.ragdoll.dropping = !this.ragdoll.lying && Math.abs(x) < DROPPING_DRIFT && y < RESTING_RISE;
      if (!this.ragdoll.lying) this.actionTime = 0;
      else if (!still) this.actionTime = Math.max(0, this.actionTime - dt);
      const pushing = input.up || input.left !== input.right;
      if (this.actionTime < (pushing ? WINDED_SECONDS : DOWN_SECONDS) || this.dead || this.legless) return false;
      this.startGetUp(input);
    } else if (this.action === 'rise') {
      this.ragdoll.tense(Math.min(1, LIMP + this.actionTime / TENSE_SECONDS));
      if (this.actionTime >= this.getUp.seconds) {
        this.ragdoll.unlie();
        this.unwind();
        this.enter('idle', 0.2);
        return true;
      }
    }
    this.grounded = true;
    this.move(dt);
    if (this.action === 'hurt' && this.buckled && !this.rocked) this.drift(this.buckled * BUCKLED_SPEED * clamp01(1 - this.actionTime / BUCKLED_SECONDS), WALK_STEER_GAIN, REELING_FORCE);
    if (this.action === 'hurt' && this.rocked) this.drift(this.rocked * ROCKED_SPEED, WALK_STEER_GAIN, REELING_FORCE);
    if (this.action === 'held') {
      this.holdHips(hipHeight(this.target) + LIMB_RADIUS);
      this.settle(this.wound!.x);
    }
    if (this.action === 'pinned') {
      this.holdHips(this.pin.height - this.ragdoll.floor().height);
      this.drift(this.pin.direction * PIN_SPEED);
    }
    if (this.action === 'rise') {
      this.holdHips(hipClearance(this.target));
      this.drift(this.ragdoll.facing * this.getUp.travel / this.getUp.seconds);
    }
    return false;
  }

  // from 0 to 1
  private roll(): number {
    this.dice = this.dice * 16807 % 2147483647;
    return this.dice / 2147483647;
  }

  // anything but the latest few
  private pick<T>(choices: readonly T[], suits: (choice: T) => boolean = () => true): T {
    const suitable = choices.filter(suits), recent = this.recent.get(choices) ?? [];
    const fresh = suitable.filter(choice => !recent.includes(choice)), from = [fresh, suitable, choices].find(some => some.length > 0)!;
    const picked = from[Math.floor(this.roll() * from.length)]!;
    this.recent.set(choices, [picked, ...recent].slice(0, Math.floor(choices.length / 2)));
    return picked;
  }

  private startGetUp({ up, left, right }: Input): void {
    const headSide = this.ragdoll.end('head', 'end').x > this.ragdoll.end('torso', 'end').x ? 1 : -1;
    const side = Number(right) - Number(left);
    const push: Push = up || side === 0 ? 'up' : side === headSide ? 'head' : 'feet';
    this.getUp = this.pick(GET_UPS[push]);
    this.target = this.ragdoll.gatherSelf(this.getUp.faceDown ? headSide : headSide === 1 ? -1 : 1);
    this.enter('rise', TENSE_SECONDS);
  }

  // after a roll he has gone all the way round
  private unwind(): void {
    const turns = Math.round(this.target.torso / 360) * 360;
    if (turns === 0) return;
    this.ragdoll.unwind();
    this.holding?.turn(-this.ragdoll.facing * turns * Math.PI / 180);
    this.target = { ...this.target };
    for (const name of BONE_NAMES) this.target[name] -= turns;
  }

  // through a drawing seen from the front, where mirroring him doesn't show
  private advanceTurn(steer: number, dt: number): void {
    const { facing } = this.ragdoll, away = steer !== 0 && steer !== facing;
    if (this.action === 'skid') return;
    if (!this.turning || (this.turning.round && away)) {
      const busy = this.attack !== null && this.attack.phase !== 'recover';
      if (!away || busy) return;
      this.turning = { time: 0, round: false };
      this.startBlend(TURN_SECONDS / 2);
    }
    this.turning.time += dt;
    if (this.turning.round) {
      if (this.turning.time >= TURN_OUT_SECONDS || this.attack) this.endTurn();
    } else if (steer === facing) {
      this.endTurn();
    } else if (this.turning.time >= TURN_SECONDS && (this.ragdoll.leaning < TURNING_LEAN || this.turning.time > SLOWEST_TURN_SECONDS)) {
      this.turning = { time: 0, round: true };
      this.ragdoll.turn();
      this.holding?.attach(this.ragdoll);
      this.startBlend(TURN_OUT_SECONDS);
    }
  }

  private endTurn(): void {
    this.turning = null;
    this.stridePhase = nearestWalkPhase(this.target);
    this.startBlend(0.1);
  }

  private advanceCrawl(dt: number, { emit }: Surroundings): void {
    const before = this.stridePhase;
    this.stridePhase += dt * CRAWL_SPEED / CRAWL_STRIDE;
    if (Math.floor(this.stridePhase * 2) > Math.floor(before * 2)) emit({ kind: 'step', ...this.feet(), strength: CRAWL_SPEED, material: this.ragdoll.floor().material });
  }

  private letGo({ emit }: Surroundings): void {
    if (!this.holding) return;
    this.holding.release();
    emit({ kind: 'drop', item: this.holding.kind, ...point(this.holding.position()), strength: 0 });
    this.holding = this.emptied = null;
  }

  // which takes one leg to stand on, wherever he was going
  private get kicking(): boolean {
    if (this.attack?.duel) return Boolean(beatOf(this.attack.duel).foot ?? beatOf(this.attack.duel).lifts);
    return this.attack !== null && limbOf(this.attack.kind) === 'leg';
  }

  // busy with a kick from the crouch
  private get low(): boolean {
    return this.attack?.strikes[0]!.move.low === true && this.attack.phase !== 'recover';
  }

  private get crouching(): boolean {
    return this.action === 'duck' || this.action === 'crawl';
  }

  // two steps up the wall and backwards off it
  private flipOff({ emit }: Surroundings): void {
    const { x, y } = this.ragdoll.velocity();
    this.ragdoll.addVelocity(-this.ragdoll.facing * WALL_SPEED - x, JUMP_SPEED - y);
    emit({ kind: 'jump', ...this.feet(), strength: JUMP_SPEED });
    this.queued = [];
    this.attack = { ...this.newAttack('heavyKick'), strikes: [{ ...this.strikeWith('heavyKick'), move: FLIP_KICK, tempo: 1 }] };
    this.enter('air', 0.05);
  }

  // on his hip until he runs out of speed
  private sliding(): boolean {
    return this.actionTime < SLIDE_SECONDS && (this.actionTime < 0.2 || Math.abs(this.ragdoll.velocity().x) > SLID_SPEED);
  }

  private newAttack(kind: AttackKind): AttackState {
    return { kind, strikes: [], phase: 'windUp', time: 0, mirrored: false, fired: 0, kicks: 1, pressing: 0, mark: null, snapping: null, foe: null, hanging: 0, nextShot: 0, turns: 0, duel: null };
  }

  private advanceAction(steer: number, jumpPressed: boolean, down: boolean, around: Surroundings): void {
    const onFeet = this.action !== 'air' && this.action !== 'gather';
    if (this.attack?.duel) return;
    if (this.action === 'air') {
      if (this.actionTime > COYOTE_SECONDS && this.airborneTime === 0 && this.ragdoll.velocity().y < 0.5) {
        around.emit({ kind: 'land', ...this.feet(), strength: this.fallSpeed, material: this.ragdoll.floor().material });
        this.enter('land', 0.06);
      }
      this.fallSpeed = Math.max(0, -this.ragdoll.velocity().y);
      if (jumpPressed && around.wallBehind(this, this.ragdoll.facing)) this.flipOff(around);
    } else if (this.action === 'gather' && this.actionTime >= GATHER_SECONDS) {
      this.ragdoll.addVelocity(0, JUMP_SPEED - this.ragdoll.velocity().y);
      around.emit({ kind: 'jump', ...this.feet(), strength: JUMP_SPEED });
      this.enter('air', 0.1);
    } else if (onFeet && !this.grounded) {
      this.enter('air', 0.15);
    } else if (onFeet && jumpPressed) {
      this.takeOff();
      this.enter('gather', 0.08);
    } else if (this.action === 'slide' && this.sliding()) {
      return;
    } else if (this.action === 'skid' && this.actionTime < SKID_SECONDS && Math.abs(this.ragdoll.velocity().x) > SKIDDED_SPEED && !jumpPressed) {
      return;
    } else if (this.action === 'walk' && this.gait > SLIDING_GAIT && steer === -this.ragdoll.facing && !this.attack && !this.lame && Math.abs(this.ragdoll.velocity().x) > SKIDDING_SPEED) {
      this.enter('skid', 0.05);
      around.emit({ kind: 'skid', ...this.feet(), strength: Math.abs(this.ragdoll.velocity().x) });
    } else if (onFeet && down && this.action === 'walk' && this.gait > SLIDING_GAIT && !this.attack && !this.lame) {
      this.enter('slide', 0.1);
      around.emit({ kind: 'skid', ...this.feet(), strength: Math.abs(this.ragdoll.velocity().x) });
      this.attack = { ...this.newAttack('lightKick'), strikes: [{ ...this.strikeWith('lightKick'), move: SLIDE_KICK, tempo: 1 }] };
      this.queued = [];
    } else if (onFeet && (down || this.low)) {
      const next = steer !== 0 && !this.reaching && !this.attack ? 'crawl' : 'duck';
      if (next === this.action) return;
      if (next === 'crawl') this.stridePhase = 0;
      this.enter(next, 0.2, this.crouching);
    } else if (this.action === 'land' && this.actionTime < LAND_SECONDS) {
      return;
    } else if (onFeet) {
      const next = (steer === 0 || this.kicking) && (this.lunging() || Math.abs(this.ragdoll.velocity().x) < STOPPING_SPEED) ? 'idle' : 'walk';
      if (next === this.action) return;
      if (next === 'walk') {
        this.stridePhase = nearestWalkPhase(this.target);
        this.gait = 0;
      }
      if (next === 'idle') this.stance = legDistance(this.target, POSES.idle) <= legDistance(this.target, OTHER_IDLE) ? POSES.idle : OTHER_IDLE;
      this.enter(next, this.crouching || this.action === 'land' || this.action === 'slide' ? 0.28 : 0.16);
    }
  }

  // one button: crouching handles things on the floor, standing opens doors
  private interact(around: Surroundings): void {
    const { items, doors, emit } = around;
    const { x } = this.ragdoll.end('torso', 'start');
    if (this.reaching) return;
    if (this.crouching) {
      if (this.holding) {
        // not halfway through using it
        if (this.attack) return;
        this.letGo(around);
        this.startBlend(0.12);
        return;
      }
      const distance = (item: Item): number => Math.abs(item.position().x - x);
      const nearest = items.filter(item => !item.spent && distance(item) < ITEM_REACH && item.position().y < this.ragdoll.end('torso', 'end').y)
        .sort((a, b) => distance(a) - distance(b))[0];
      if (nearest) {
        this.reaching = { item: nearest, time: 0 };
        this.startBlend(REACH_SECONDS);
      }
    } else if (this.grounded && !this.grab(around)) {
      const door = doors.find(d => Math.abs(d.x - x) < DOOR_REACH && Math.sign(d.x - x) === this.ragdoll.facing);
      if (door?.toggle(around.figures())) emit({ kind: 'door', open: door.open, kicked: false, x: door.x, y: 1, strength: 0 });
    }
  }

  get taunting(): boolean {
    return this.showing !== null;
  }

  private showOff(): void {
    const kind = !this.holding ? 'fists' : this.holding.kind === 'sword' ? 'blade' : this.holding.kind === 'gun' ? 'pistol' : null;
    if (!kind || this.showing || this.action !== 'idle' || this.attack || this.turning || this.lame) return;
    this.showing = { taunt: this.pick(TAUNTS[kind]), time: 0 };
    this.startBlend(0.18);
  }

  // anything else he does comes first
  private advanceShow(dt: number): void {
    if (!this.showing) return;
    this.showing.time += dt;
    if (this.showing.time < this.showing.taunt.seconds && this.action === 'idle' && !this.attack && !this.turning && this.queued.length === 0) return;
    this.showing = null;
    this.startBlend(0.18);
  }

  private grab(around: Surroundings): boolean {
    const foe = around.inSights(this);
    if (this.holding || !foe || foe.action === 'rise' || Math.abs(foe.ragdoll.centre().x - this.ragdoll.centre().x) > GRABBING_DISTANCE) return false;
    if (this.attack && this.attack.phase !== 'recover') return true;
    this.queued = [];
    this.chain = null;
    this.attack = { ...this.newAttack('heavyPunch'), foe, strikes: [{ kind: 'heavyPunch', move: THROW, weapon: null, landed: false, aim: 0, tempo: 1, chain: null, struck: new Set() }] };
    this.startBlend(0.06);
    foe.hurt({ damage: 0, launch: [0, 0], spin: 0, knockdown: false }, this.ragdoll.facing, around);
    return true;
  }

  // unless he has been knocked out of his hands
  private heave(foe: Stickman, blow: Blow, around: Surroundings): void {
    if (foe.dead || foe.action === 'down') return;
    const at = point(foe.ragdoll.end('torso', 'start'));
    foe.hurt(blow, -this.ragdoll.facing, around);
    foe.ragdoll.spare(this.ragdoll);
    around.emit({ kind: 'hit', attack: 'heavyPunch', weapon: null, material: 'flesh', thrown: true, ...at, strength: 0 });
  }

  // the legs keep up with the ground: walking cadence at first, longer and quicker strides as he picks up speed
  private advanceStride(dt: number, { emit }: Surroundings): void {
    const speed = Math.max(0, this.ragdoll.facing * this.ragdoll.velocity().x);
    const wanted = this.running && !this.lame ? clamp01((speed - WALK_SPEED) / (RUN_SPEED * 0.6 - WALK_SPEED)) : 0;
    this.gait += clamp(wanted - this.gait, dt / GAIT_CHANGE_SECONDS);
    const strideLength = WALK_STRIDE + (RUN_STRIDE - WALK_STRIDE) * this.gait;
    const before = this.stridePhase;
    this.stridePhase += dt * Math.max(this.pace * WALK_SPEED / WALK_STRIDE, this.gait > 0 ? speed / strideLength : 0);
    // a foot comes down every half cycle, except when he walks into a wall
    if (Math.floor(this.stridePhase * 2) > Math.floor(before * 2) && this.grounded && speed > 0.2) {
      emit({ kind: 'step', ...this.feet(), strength: speed, material: this.ragdoll.floor().material });
    }
  }

  private advanceReach(dt: number, { emit }: Surroundings): void {
    if (!this.reaching) return;
    this.reaching.time += dt;
    if (!this.crouching) {
      this.reaching = null;
    } else if (this.reaching.time >= REACH_SECONDS && this.actionTime >= CROUCHED_SECONDS) {
      this.holding = this.reaching.item;
      this.holding.attach(this.ragdoll);
      emit({ kind: 'pickup', item: this.holding.kind, ...point(this.holding.position()), strength: 0 });
      this.reaching = null;
      this.startBlend(0.2);
    }
  }

  // the kick, or the uppercut, came a moment before the jump, and belongs in the air
  private takeOff(): void {
    const { attack } = this;
    this.sprung = this.crouching;
    if (attack?.phase !== 'windUp' || attack.time > CHORD_SECONDS || (limbOf(attack.kind) === 'arm' && !(this.sprung && attack.kind === 'heavyPunch'))) return;
    this.queued = [attack.kind];
    this.attack = null;
  }

  private press(kind: AttackKind, steer: number): void {
    if (this.armless && limbOf(kind) === 'arm') return;
    const { attack } = this;
    if (kind === 'lightKick' && attack?.strikes[0]!.move.rapid && attack.phase !== 'recover') {
      attack.kicks = Math.min(RAPID_KICKS, attack.kicks + 1);
      return;
    }
    const sameWay = steer === 0 || steer === this.ragdoll.facing;
    if (attack?.phase === 'windUp' && !attack.strikes[0]!.chain?.step && sameWay && attack.strikes.length === 1 && limbOf(attack.kind) !== limbOf(kind)) {
      this.setStrikes(attack, [...attack.strikes, this.strikeWith(kind)]);
      this.startBlend(0.06);
      return;
    }
    const [first] = this.queued;
    const together = first && this.queuedFor < CHORD_SECONDS && limbOf(first) !== limbOf(kind);
    this.queued = together ? [first, kind] : [kind];
    this.queuedFor = 0;
    this.queuedSide = steer;
  }

  private strikeWith(kind: AttackKind): Strike {
    const armed = this.holding && ITEMS[this.holding.kind].moves[kind];
    return { kind, move: this.pick(this.holding?.kind === 'sword' ? this.swordMoves(kind) : this.gunFu(kind) ?? armed ?? this.movesFor(kind)), weapon: armed ? this.holding!.kind : null, landed: false, aim: spread(this.roll(), AIM_SPREAD), tempo: 1 + spread(this.roll(), TEMPO_SPREAD), chain: null, struck: new Set() };
  }

  private gunFu(kind: AttackKind): Move[] | null {
    if (this.holding?.kind !== 'gun' || kind !== 'heavyPunch') return null;
    return this.surrounded && this.action === 'idle' && this.crowdedBy > WHIPPING_DISTANCE ? [GUN_KATA] : null;
  }

  private swordMoves(kind: AttackKind): Move[] {
    const { sword } = ITEMS;
    if (!sword.moves[kind]) return this.movesFor(kind);
    if (this.action === 'air') return SWORD_DROPS;
    return kind === 'heavyPunch' && (this.surrounded || (this.action === 'walk' && this.queuedSide !== 0)) ? SWORD_SPINS : sword.moves[kind];
  }

  // he only kicks in the air if he jumped, forwards if that is where he is going
  private movesFor(kind: AttackKind): Move[] {
    if (this.sprung && kind === 'heavyPunch' && this.action === 'air' && this.actionTime < SPRINGING_SECONDS) return [RISING_UPPERCUT];
    if (this.crouching) return { ...LOW_KICKS, ...LOW_PUNCHES }[kind];
    if (kind === 'lightPunch' || kind === 'heavyPunch') return this.action === 'air' ? AIR_PUNCHES[kind] : kind === 'heavyPunch' && this.surrounded ? [BOTH_SIDES] : ATTACKS[kind].moves;
    if (this.action !== 'air') return ATTACKS[kind].moves;
    const { facing } = this.ragdoll;
    return this.queuedSide === facing || facing * this.ragdoll.velocity().x > WALK_SPEED ? FLYING_KICKS : JUMP_KICKS;
  }

  // somebody he can reach with one step, if he is about to kick from the ground
  // on the floor in front of him, with nobody left standing to worry about
  private fallenAt(around: Surroundings): Stickman | null {
    const [kind] = this.queued, { x } = this.ragdoll.centre();
    if (!kind || this.queued.length > 1 || limbOf(kind) === 'arm' || this.crouching || this.action === 'air' || !this.grounded) return null;
    const others = around.figures().filter(figure => figure !== this && figure.guard !== this.guard && !figure.dead);
    if (others.some(({ action, ragdoll }) => action !== 'down' && Math.abs(ragdoll.centre().x - x) < COMBO_DISTANCE)) return null;
    return others.find(figure => figure.floored && Math.abs(figure.underfoot(x).x - x) < FLOORED_DISTANCE && this.ragdoll.facing * (figure.ragdoll.centre().x - x) > -TURNED_DISTANCE) ?? null;
  }

  get floored(): boolean {
    return this.action === 'down' && this.ragdoll.lying;
  }

  // whatever of him lies nearest to there, rather than a knee in the air
  underfoot(x: number): Point {
    const { ragdoll } = this, off = (at: Point): number => Math.abs(at.x - x) + at.y - ragdoll.floor().height;
    return (['torso', 'nearThigh', 'farThigh'] as const).filter(name => !ragdoll.lost.includes(name)).map(name => {
      const from = ragdoll.end(name, 'start'), to = ragdoll.end(name, 'end'), t = clamp01((x - from.x) / (to.x - from.x || 1));
      return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    }).reduce((a, b) => off(b) < off(a) ? b : a);
  }

  // hit where he lies
  trodden({ damage, launch: [away, up] }: Blow, direction: number): void {
    this.health = Math.max(0, this.health - damage);
    this.ragdoll.launch(direction * away, up, 0);
    this.fall();
  }

  private withinKick(around: Surroundings): Stickman | null {
    return this.queued.length > 1 || limbOf(this.queued[0]!) === 'arm' || this.crouching || this.action === 'air' || !this.grounded ? null : this.inReach(around);
  }

  private inReach({ inSights }: Surroundings): Stickman | null {
    const figure = inSights(this);
    return figure && Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) < COMBO_DISTANCE ? figure : null;
  }

  // the next blow of a combo at somebody close, or the first of a new one
  private link({ inSights }: Surroundings): Strike | null {
    const [kind] = this.queued;
    if (!kind || this.queued.length > 1 || this.holding || this.crouching || this.action === 'air' || !this.grounded) return null;
    const figure = inSights(this), done = this.chained(figure);
    // one fist each is better than turning his back on somebody
    if (this.surrounded && kind === 'heavyPunch' && done === 0) return null;
    if (!figure || Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) > (done > 0 ? CHASING_DISTANCE : COMBO_DISTANCE)) return null;
    const keys = [...(done > 0 ? this.chain!.combo.keys.slice(0, done) : []), kind];
    const goesOn = ({ keys: wanted }: Combo): boolean => keys.every((key, i) => key === wanted[i]);
    const fitting = COMBOS.filter(goesOn);
    if (fitting.length === 0) {
      this.chain = null;
      return null;
    }
    const combo = done > 0 && goesOn(this.chain!.combo) ? this.chain!.combo : fitting[Math.floor(this.roll() * fitting.length)]!;
    this.chain = { figure, combo, punches: (done > 0 ? this.chain!.punches : 0) + Number(limbOf(kind) === 'arm'), landed: done, idle: 0 };
    return { kind, move: combo.moves[done]!, weapon: null, landed: false, aim: spread(this.roll(), AIM_SPREAD / 2), tempo: 1 + spread(this.roll(), TEMPO_SPREAD), chain: { combo, step: done, last: done === combo.keys.length - 1 }, struck: new Set() };
  }

  // how many blows of a combo he has landed on him so far
  chained(figure: Stickman | null): number {
    return figure && this.chain?.figure === figure && this.chain.idle < CHAIN_SECONDS ? this.chain.landed : 0;
  }

  private setStrikes(attack: AttackState, strikes: Strike[]): void {
    attack.strikes = strikes.sort((a, b) => Number(limbOf(b.kind) === 'leg') - Number(limbOf(a.kind) === 'leg'));
    attack.kind = strikes[0]!.kind;
  }

  // sticks to the same drill while he keeps shooting at the same man
  private takeAim(around: Surroundings): Mark | null {
    const figure = around.inSights(this);
    if (!figure) return null;
    if (this.drill?.figure !== figure || this.drill.idle > DRILL_SECONDS) this.drill = { figure, spots: this.planShots(figure), hits: 0, idle: 0 };
    return { figure, spot: this.drill.spots[this.drill.hits % this.drill.spots.length]! };
  }

  // the arm swings past its mark first. he waits for that, but not for ever
  private steady(attack: AttackState): boolean {
    if (!attack.mark || attack.time > phaseSeconds(attack) - LAST_CHANCE_SECONDS) return true;
    return Math.abs(this.ragdoll.pose().nearForearm - this.target.nearForearm) < STEADY_DEGREES;
  }

  private planShots(figure: Stickman): Spot[] {
    const far = Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) > FAR_SHOT, drills = DRILLS[far && !figure.lame ? 'far' : 'close'];
    let left = this.roll() * drills.reduce((sum, { weight }) => sum + weight, 0);
    return drills.find(({ weight }) => (left -= weight) < 0)!.spots;
  }

  private shoot(attack: AttackState, around: Surroundings): void {
    const gun = this.holding!, hurried = attack.fired > 0 || this.sinceShot < HURRIED_SECONDS;
    attack.fired++;
    gun.rounds--;
    this.sinceShot = 0;
    const struck = around.fire(gun, attack.mark);
    if (gun.spent) this.emptied = { time: 0, throws: hurried && this.thrownAt(around) !== null && this.roll() < THROWN_CHANCE };
    if (!this.drill) return;
    this.drill.idle = 0;
    if (struck === this.drill.figure) this.drill.hits++;
  }

  private thrownAt({ inSights }: Surroundings): Stickman | null {
    const figure = inSights(this);
    return figure && Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) < THROW_RANGE ? figure : null;
  }

  // drops the empty gun, or gets one last use out of it
  private discard(dt: number, around: Surroundings): void {
    // he was hit before he could throw it
    if (this.holding?.spent && !this.attack) this.emptied ??= { time: 0, throws: false };
    if (!this.emptied || (this.emptied.time += dt) < EMPTY_SECONDS) return;
    const { throws } = this.emptied;
    this.emptied = null;
    this.queued = [];
    this.startBlend(0.08);
    this.attack = throws ? { ...this.newAttack('lightPunch'), strikes: [{ ...this.strikeWith('lightPunch'), move: GUN_THROW, weapon: null, tempo: 1 }] } : null;
    if (!throws) this.letGo(around);
  }

  private hurl(around: Surroundings): void {
    const gun = this.holding!, from = gun.position(), ahead = { x: from.x + this.ragdoll.facing * 3, y: from.y };
    const at = this.thrownAt(around)?.ragdoll.bodies.head.getPosition() ?? ahead;
    this.letGo(around);
    gun.hurl(this.ragdoll, at, THROW_SPEED, THROW_SPIN);
  }

  // keeps firing for as long as the trigger is held
  private spraying({ kind, phase, fired }: AttackState): boolean {
    return phase === 'strike' && fired > 0 && this.shooting() && this.held[kind] && !this.holding!.spent && ITEMS[this.holding!.kind].fires!.auto !== undefined;
  }

  // the leg stays up for as long as he holds the key, and a moment longer
  private hang(attack: AttackState, dt: number): void {
    const [first] = attack.strikes, able = this.action === 'idle' && this.grounded && !this.turning && !this.lame && attack.strikes.length === 1 && first!.kind === 'lightKick';
    if (!able || attack.phase !== 'recover') attack.hanging = 0;
    else if (this.held.lightKick && (attack.hanging > 0 || attack.time === 0)) attack.hanging = HANGING_SECONDS;
    else attack.hanging = Math.max(0, attack.hanging - dt);
  }

  // turns to whoever is still standing on the other side, and shoots nobody twice for nothing
  private kata(attack: AttackState, around: Surroundings): void {
    const progress = attack.time / phaseSeconds(attack);
    if (progress >= KATA_TURNS[attack.turns]!) {
      attack.turns++;
      if (around.inSights(this, -this.ragdoll.facing)) {
        this.ragdoll.turn();
        this.holding!.attach(this.ragdoll);
        this.startBlend(TURN_OUT_SECONDS);
      }
    }
    // halfway up he is too hard to hit
    const seen = attack.fired === attack.turns ? around.inSights(this) : null, figure = seen?.action === 'rise' ? null : seen;
    attack.mark = figure && (attack.fired === 0 || progress > KATA_SHOTS[attack.fired]! - KATA_AIMING) ? { figure, spot: 'chest' } : null;
    if (progress < KATA_SHOTS[attack.fired]!) return;
    if (figure) this.shoot(attack, around);
    else attack.fired++;
    attack.mark = null;
  }

  private pullTrigger(attack: AttackState, around: Surroundings): void {
    if (this.holding!.spent) return;
    const { auto = 0 } = ITEMS[this.holding!.kind].fires!, { move } = attack.strikes[0]!;
    if (move.kata) this.kata(attack, around);
    else if (attack.fired === 0 ? attack.time >= AIM_SECONDS && this.steady(attack) : this.spraying(attack) && attack.time >= attack.nextShot) {
      if (attack.fired > 0) attack.mark = this.takeAim(around);
      this.shoot(attack, around);
      attack.nextShot = attack.time + (attack.fired === 1 ? TAP_SECONDS : auto);
    }
  }

  private advanceAttack(dt: number, around: Surroundings): void {
    this.discard(dt, around);
    const { attack } = this;
    if (this.drill) this.drill.idle += dt;
    if (attack?.duel) return this.advanceDuel(attack.duel, dt, around);
    if (attack) this.hang(attack, dt);
    if (this.chain && (!attack || (attack.phase === 'recover' && attack.hanging === 0))) this.chain.idle += dt;
    if (attack) {
      if (attack.phase === 'windUp' && !attack.mark && this.shooting('lightPunch')) attack.mark = this.takeAim(around);
      // keeps leaning on whoever is against the wall
      attack.pressing = Math.max(0, attack.pressing - dt);
      if (attack.pressing === 0 && attack.hanging === 0) attack.time += dt;
      const touchedDown = attack.strikes[0]!.move.aloft !== undefined && attack.phase === 'strike' && this.action !== 'air';
      if (attack.phase === 'strike' && this.shooting()) this.pullTrigger(attack, around);
      if (attack.phase === 'strike' && attack.strikes[0]!.move.hurls && this.holding && attack.time >= LET_GO_SECONDS) this.hurl(around);
      if (attack.snapping !== null) attack.snapping += dt;
      const { move, struck } = attack.strikes[0]!, over = move.rapid === true && attack.phase === 'strike' && attack.time >= Math.min(attack.kicks, RAPID_KICKS - this.climbs) * RAPID_SECONDS;
      // the next one may hit him again
      if (move.rapid && this.climbed !== attack.fired) {
        attack.fired = this.climbed;
        struck.clear();
      }
      if (move.twice && attack.phase === 'strike' && attack.fired === 0 && attack.time > phaseSeconds(attack) / 2) {
        attack.fired = 1;
        struck.clear();
      }
      if ((attack.time >= phaseSeconds(attack) && !this.spraying(attack)) || touchedDown || over || (attack.phase === 'strike' && (attack.snapping ?? 0) > SNAP_SECONDS)) {
        if (attack.phase === 'windUp') this.strike(attack, around);
        else if (attack.phase === 'strike') {
          if (attack.strikes[0]!.move.flips) this.unwind();
          if (move.rapid) this.climbs += Math.round(attack.time / RAPID_SECONDS);
          this.enterAttack('recover', touchedDown ? 0.25 : 0.12);
        }
        else {
          if (attack.strikes[0]!.move.flips) this.unwind();
          this.attack = null;
          this.startBlend(0.12);
        }
      }
    }
    const comingRound = this.turning ? !this.turning.round : this.queuedSide === -this.ragdoll.facing;
    if (this.queued.length > 0 && this.action !== 'gather' && !this.reaching && !comingRound && (this.attack === null || this.attack.phase === 'recover' || (this.action === 'slide' && isGun(this.holding?.kind) && this.attack.strikes[0]!.move === SLIDE_KICK && limbOf(this.queued[0]!) === 'arm'))) {
      this.attackCount++;
      const hanging = (this.attack?.hanging ?? 0) > 0 && this.queued.length === 1 && this.queued[0] === 'lightKick';
      // fists alternate, a weapon stays in its hand
      const fallen = this.fallenAt(around), link = fallen ? null : this.link(around), secondHand = link ? this.chain!.punches % 2 === 0 : this.attackCount % 2 === 0;
      this.attack = { ...this.newAttack(this.queued[0]!), mirrored: secondHand && !this.holding, foe: fallen ?? (link ? this.chain!.figure : this.withinKick(around)) };
      this.setStrikes(this.attack, link ? [link] : this.queued.map(kind => this.strikeWith(kind)));
      if (fallen) this.attack.strikes[0]!.move = this.attack.kind === 'heavyKick' ? STOMP : FLOOR_KICK;
      else if (hanging) this.attack.strikes[0]!.move = this.pick(HANGING_KICKS);
      const ahead = this.action === 'air' && this.queued.length === 1 && this.queued[0] === 'lightKick' && this.climbs < RAPID_KICKS ? around.inSights(this) : null;
      if (ahead && Math.abs(ahead.ragdoll.centre().x - this.ragdoll.centre().x) < CLIMBING_DISTANCE) {
        this.attack.foe = ahead;
        Object.assign(this.attack.strikes[0]!, { move: CLIMBING_KICKS, tempo: 1 });
      }
      const [first] = this.attack.strikes;
      if (first!.move.spot && limbOf(first!.kind) === 'arm') this.attack.foe ??= this.inReach(around);
      this.queued = [];
      this.startBlend(0.07);
    }
  }

  private strike(attack: AttackState, around: Surroundings): void {
    const { strikes } = attack, { emit } = around, { aloft } = strikes[0]!.move, { facing } = this.ragdoll;
    if (aloft && this.action === 'air') this.ragdoll.addVelocity(facing * Math.max(0, aloft - facing * this.ragdoll.velocity().x), 0);
    if (strikes[0]!.move.pulls) attack.foe?.haul(-facing * strikes[0]!.move.pulls);
    if (aloft && this.action === 'air' && limbOf(strikes[0]!.kind) === 'leg') attack.foe ??= this.flownAt(around);
    this.enterAttack('strike', 0.06);
    const { leaps } = strikes[0]!.move;
    if (leaps && this.grounded) {
      this.ragdoll.addVelocity(0, leaps - this.ragdoll.velocity().y);
      emit({ kind: 'jump', ...this.feet(), strength: leaps });
      this.enter('air', 0.06);
    }
    if (strikes[0]!.move.grabs) this.heave(attack.foe!, strikes[0]!.move.blow!, around);
    for (const { kind, weapon, move } of strikes) if (!isGun(weapon) || move.melee) emit({ kind: 'swing', attack: kind, weapon, round: move.round === true, ...point(this.ragdoll.centre()), strength: 0 });
  }

  // reels the other way, by the collar
  haul(speed: number): void {
    if (this.action !== 'hurt') return;
    this.rocked = speed / ROCKED_SPEED;
    this.actionTime = 0;
  }

  private flownAt(around: Surroundings): Stickman | null {
    const ahead = around.inSights(this);
    return ahead && Math.abs(ahead.ragdoll.centre().x - this.ragdoll.centre().x) < FLYING_DISTANCE ? ahead : null;
  }

  // stepping into a blow from a standstill
  private lunging(): boolean {
    return this.action === 'idle' && this.attack !== null && this.attack.phase !== 'recover';
  }

  private shooting(using?: AttackKind): boolean {
    return this.attack?.strikes.some(({ kind, weapon, move }) => isGun(weapon) && !move.melee && (!using || kind === using)) ?? false;
  }

  // the bodies that hurt whatever they touch right now, which up close starts with the wind-up
  strikers(): Map<Body, Strike> {
    const hurting = new Map<Body, Strike>();
    if (!this.attack || this.attack.phase === 'recover' || this.attack.duel) return hurting;
    for (const strike of this.attack.strikes) {
      // a shin brushing past on the way up is not one of his climbing kicks
      if (strike.landed || strike.move.floored !== undefined || strike.move.rapid || strike.move.hurls || strike.move.grabs || (strike.move.spot && this.attack.foe) || (isGun(strike.weapon) && !strike.move.melee)) continue;
      const bodies = strike.weapon ? [this.holding!.body] : (strike.move.round && limbOf(strike.kind) === 'leg' ? [...STRIKERS.leg, 'farShin', 'farFoot'] as const : STRIKERS[limbOf(strike.kind)]).map(bone => this.ragdoll.bodies[bone]);
      for (const body of bodies) hurting.set(body, strike);
    }
    return hurting;
  }

  // whom the blow of a combo has got to: stretched out, and as high as it was meant to go
  reached(): { strike: Strike; figure: Stickman; limb: Body; at: Point } | null {
    const { attack } = this, strike = attack?.phase === 'strike' ? attack.strikes[0]! : null;
    if (!attack?.foe || !strike || strike.landed || strike.move.grabs || attack.duel) return null;
    if (strike.move.floored !== undefined) return this.treads(attack.foe, strike);
    const figure = attack.foe, kicks = limbOf(strike.kind) === 'leg', { spot, rapid, aloft } = strike.move;
    // all of him is behind it, so any foot will do, stretched or not
    const flying = kicks && this.action === 'air' && !rapid && Boolean(aloft);
    const limb = kicks ? flying ? this.foremostFoot() : 'nearFoot' : this.farHanded ? 'farForearm' : 'nearForearm', { joint } = strike.move, at = this.ragdoll.end(joint ?? limb, 'end');
    // one that goes up past him either hits on the way or not at all
    const lastChance = (kicks || !aloft) && attack.time > phaseSeconds(attack) - LAST_CHANCE_SECONDS;
    const neck = figure.ragdoll.end('torso', 'start').y, high = at.y > neck, { x } = high ? figure.ragdoll.bodies.head.getPosition() : figure.bodyAt(at.y);
    if (figure.dead || figure.action === 'down' || strike.struck.has(figure) || this.ragdoll.facing * (x - at.x) > (high ? HEAD_SIZE : FIST_SIZE) + (lastChance || flying ? LAST_STRETCH : 0)) return null;
    const bone = joint ?? (kicks ? 'nearShin' : limb), drawn = this.ragdoll.pose()[bone], goal = this.target[bone];
    const stretched = flying || Math.abs(drawn - goal) < STRETCHED_DEGREES || lastChance;
    const aim = rapid ? this.climbingAt(figure) : spot && figure.kickPoint(spot);
    if (aim && !lastChance && Math.abs(at.y - aim.y) > FOOT_ERROR) return null;
    // an uppercut is on its way past
    const rising = high && this.ragdoll.bodies[limb].getLinearVelocity().y > RISING_SPEED;
    return (stretched || rising) && (flying || attack.time > BLOW_SECONDS) ? { strike, figure, limb: this.ragdoll.bodies[limb], at } : null;
  }

  // the punch comes with the other arm
  private get farHanded(): boolean {
    const { mirrored, strikes: [first] } = this.attack!;
    return mirrored && limbOf(first!.kind) === 'arm' && !first!.move.whole;
  }

  private foremostFoot(): 'nearFoot' | 'farFoot' {
    const { facing } = this.ragdoll, ahead = (foot: BoneName): number => facing * this.ragdoll.end(foot, 'end').x;
    return ahead('farFoot') > ahead('nearFoot') ? 'farFoot' : 'nearFoot';
  }

  // a blow has landed: the limb stays on that spot as long as it can reach it
  land(strike: Strike, limb: Body, target: Body, at: Point, pins: boolean): void {
    // a blow that goes all the way round isn't over yet, nor are these
    if (strike.move.round || strike.move.rapid) return;
    strike.landed = true;
    if (strike.chain && this.chain) {
      if (strike.chain.last) this.chain = null;
      else this.chain.landed++;
      if (!strike.chain.last && !pins) this.attack!.snapping = 0;
    }
    if (!strike.weapon && !strike.move.joint) strike.contact = { body: target, at: target.getLocalPoint(new Vec2(at.x, at.y)), side: limb === this.ragdoll.bodies.farForearm || limb === this.ragdoll.bodies.farFoot ? 'far' : 'near' };
    if (pins) this.attack!.pressing = PIN_SECONDS;
  }

  private feet(): Point {
    return { x: this.ragdoll.end('torso', 'end').x, y: this.ragdoll.floor().height };
  }

  private enter(action: Action, blendSeconds: number, carryOn = false): void {
    this.action = action;
    if (!carryOn) this.actionTime = 0;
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
    const goal = this.drawn(), fore = this.holding?.fore();
    return fore ? reachFor(goal, this.ragdoll, 'far', 'arm', fore) : goal;
  }

  // which way a gun held in both hands points, from the forearm
  private shouldering(): number {
    const mark = this.attack?.mark, at = mark?.figure.aimPoint(mark.spot), shoulder = this.ragdoll.end('torso', 'start');
    const up = at ? Math.atan2(at.y - shoulder.y, Math.abs(at.x - shoulder.x)) * 180 / Math.PI : 0;
    return up - SHOULDERED[1];
  }

  private drawn(): Pose {
    const base = this.carry(this.basePose());
    if (this.turning) return this.crouching ? this.carry(this.turning.round ? base : POSES.lowTurn) : this.carry(this.turning.round ? POSES.turnOut : playDrawings([POSES.turnIn, POSES.turn], this.turning.time / TURN_SECONDS)!);
    if (this.showing) {
      const { taunt: { drawings, seconds, whole }, time } = this.showing, drawing = playDrawings(drawings, time / seconds)!;
      return whole ? drawing : { ...drawing, ...legs(base) };
    }
    if (!this.attack) return base;
    if (this.attack.duel) return this.duelling(this.attack.duel);
    const { strikes, phase, time, mirrored, mark } = this.attack;
    if (this.attack.hanging > 0) return this.armed(hangingAt(this.actionTime));
    const progress = time / phaseSeconds(this.attack);
    let goal = base;
    for (const { kind, move, weapon, aim } of strikes) {
      const drawn = drawingAt(move, phase, progress);
      const drawing = drawn && phase === 'strike' && !weapon ? aimed(drawn, limbOf(kind), aim) : drawn;
      if (limbOf(kind) === 'leg') goal = drawing ? this.armed(drawing) : base;
      else if (drawing && move.whole) goal = drawing;
      else if (drawing && move.low) goal = mirrored ? swapArms(drawing) : drawing;
      else if (drawing) goal = this.withFists(goal, mirrored ? swapArms(drawing) : drawing, strikes.length > 1);
    }
    if (this.shooting() && this.holding!.kind === 'gun') goal = this.oneHanded(goal);
    if (mark && phase !== 'recover' && !this.holding?.fore()) goal = this.pointAt(mark, goal);
    // straight at him for the first half of every kick
    if (phase === 'strike' && strikes[0]!.move.rapid && this.attack.foe && time % RAPID_SECONDS < RAPID_SECONDS * 0.75) goal = reachFor(goal, this.ragdoll, 'near', 'leg', this.climbingAt(this.attack.foe));
    if (phase === 'windUp' && strikes[0]!.move.grabs) {
      const collar = this.attack.foe!.ragdoll.end('torso', 'start');
      goal = reachFor(reachFor(goal, this.ragdoll, 'near', 'arm', collar), this.ragdoll, 'far', 'arm', collar);
    }
    if (this.low && this.kicking) goal = this.leaning(goal);
    const { spot } = strikes[0]!.move;
    if (phase === 'strike' && strikes[0]!.move.floored !== undefined && this.attack.foe) goal = this.treadOn(goal, this.attack.foe);
    // a punch on its way up carries on past him
    if (phase === 'strike' && spot && this.attack.foe && !(strikes[0]!.landed && strikes[0]!.move.whole)) goal = reachFor(goal, this.ragdoll, this.farHanded ? 'far' : 'near', limbOf(strikes[0]!.kind), this.attack.foe.kickPoint(spot));
    if (phase === 'strike') for (const { kind, contact, move } of strikes) {
      if (contact && !(move.spot && this.attack.foe && limbOf(kind) === 'arm')) goal = reachFor(goal, this.ragdoll, contact.side, limbOf(kind), contact.body.getWorldPoint(contact.at));
    }
    return goal;
  }

  // the free hand closed against his chest, out of the way of the gun, and everything above the hips level while the knees take the steps
  private oneHanded(base: Pose): Pose {
    return { ...base, farUpperArm: CHEST_HAND[0], farForearm: CHEST_HAND[1], ...(this.action === 'walk' && { torso: GLIDING_TORSO, head: GLIDING_HEAD }) };
  }

  // stays on whoever he is kicking, or through a whole combo. null if there is nobody
  private treads(figure: Stickman, strike: Strike): { strike: Strike; figure: Stickman; limb: Body; at: Point } | null {
    const body = this.treading(figure), off = ({ x, y }: Point): number => Math.hypot(x - body.x, y - body.y);
    const at = (['start', 'end'] as const).map(end => this.ragdoll.end('nearFoot', end)).reduce((a, b) => off(b) < off(a) ? b : a);
    const { time } = this.attack!, lastChance = time > phaseSeconds(this.attack!) - LAST_CHANCE_SECONDS;
    return figure.ragdoll.lying && time > BLOW_SECONDS && off(at) < TRODDEN + (lastChance ? LAST_STRETCH : 0) ? { strike, figure, limb: this.ragdoll.bodies.nearFoot, at } : null;
  }

  // from above, or the toe catches on the floor first
  private treadOn(goal: Pose, figure: Stickman): Pose {
    const { x, y } = this.treading(figure);
    return reachFor(goal, this.ragdoll, 'near', 'leg', { x, y: y + LIMB_RADIUS * (this.attack!.kind === 'heavyKick' ? 1 : 2) });
  }

  private treading(figure: Stickman): Point {
    return figure.underfoot(this.ragdoll.end('torso', 'end').x + this.ragdoll.facing * this.attack!.strikes[0]!.move.floored!);
  }

  private footwork(): number | null {
    const strike = this.attack?.strikes[0], foe = this.attack?.foe;
    if (!strike || !foe) return null;
    if (this.attack!.duel) return this.ragdoll.facing * this.heading;
    if (strike.move.floored !== undefined) return clamp((this.ragdoll.facing * (this.treading(foe).x - this.ragdoll.end('torso', 'end').x) - strike.move.floored) * FOOTWORK_GAIN, FOOTWORK_SPEED);
    const gap = this.ragdoll.facing * (foe.ragdoll.centre().x - this.ragdoll.centre().x), wanted = FIGHTING_GAP[limbOf(strike.kind)] - (strike.move.close ?? 0);
    return Math.max(0, Math.min(FOOTWORK_SPEED, (gap - wanted) * FOOTWORK_GAIN));
  }

  private get pace(): number {
    return !this.lame ? 1 : this.lame.drags ? DRAG_PACE : LIMP_PACE;
  }

  // the gun is in line with a straight arm
  private pointAt({ figure, spot }: Mark, base: Pose): Pose {
    const shoulder = this.ragdoll.end('torso', 'start'), at = figure.aimPoint(spot), ahead = this.ragdoll.facing * (at.x - shoulder.x);
    if (ahead <= 0) return base;
    const towards = (from: Point): number => Math.atan2(this.ragdoll.facing * (at.x - from.x), from.y - at.y) * 180 / Math.PI;
    // the arm hangs on his chest, which may lean
    const lean = this.ragdoll.pose().torso - base.torso;
    if (ahead > POINT_BLANK) return withNearArm(base, [towards(shoulder) - lean, towards(shoulder) - lean]);
    const length = SKELETON.nearUpperArm.length, tucked = TUCKED_ELBOW * Math.PI / 180;
    return withNearArm(base, [TUCKED_ELBOW, towards({ x: shoulder.x + this.ragdoll.facing * length * Math.sin(tucked), y: shoulder.y - length * Math.cos(tucked) }) - lean]);
  }

  private caught(): boolean {
    if (!this.grounded || this.attack || (this.action !== 'walk' && this.action !== 'idle')) return false;
    const pose = this.ragdoll.pose(), limit = this.dragging && this.action === 'idle' ? RECOVERED_DEGREES : DRAGGING_DEGREES[this.action];
    return LEG_BONES.some(bone => Math.abs(pose[bone] - this.target[bone]) > limit);
  }

  private armed(kick: Pose): Pose {
    return this.holding ? withNearArm(kick, ITEMS[this.holding.kind].kicking) : kick;
  }

  // the arm that is drawn behind him goes to the floor
  private leaning(goal: Pose): Pose {
    const side = goal.farUpperArm < goal.nearUpperArm ? 'far' : 'near', shoulder = this.ragdoll.end('torso', 'start');
    if (goal[`${side}UpperArm`] >= 0) return goal;
    const down = reachFor(goal, this.ragdoll, side, 'arm', { x: shoulder.x - this.ragdoll.facing * LEANING_REACH, y: this.ragdoll.floor().height + LIMB_RADIUS });
    // the shoulder turns with the chest he has, not the one in the drawing
    const lag = goal.torso - this.ragdoll.pose().torso;
    return { ...down, [`${side}UpperArm`]: down[`${side}UpperArm`] + lag, [`${side}Forearm`]: down[`${side}Forearm`] + lag };
  }

  // planted feet lunge into it, busy legs carry on
  private withFists(base: Pose, drawing: Pose, kicking: boolean): Pose {
    if (kicking) return withArms(base, drawing);
    if (this.action === 'idle') return withArms({ ...(this.stance === POSES.idle ? drawing : swapSides(drawing)) }, drawing);
    return { ...withArms(base, drawing), torso: this.crouching || this.shooting() ? base.torso : drawing.torso };
  }

  private carry(base: Pose): Pose {
    // the gun stays up between shots
    if (this.holding?.kind === 'gun' && this.sinceShot < GUN_UP_SECONDS && !this.crouching) return this.oneHanded(withNearArm(base, GUN_UP));
    if (this.holding) return withNearArm(base, ITEMS[this.holding.kind].carry);
    if (!this.reaching) return base;
    const shoulder = this.ragdoll.end('torso', 'start'), item = this.reaching.item.position();
    const angle = Math.atan2(this.ragdoll.facing * (item.x - shoulder.x), shoulder.y - item.y) * 180 / Math.PI;
    return withNearArm(base, [angle, angle]);
  }

  private basePose(): Pose {
    if (this.action === 'walk') {
      const stride = this.guarded(mixPoses(walkPose(this.stridePhase), runPose(this.stridePhase), this.gait));
      return this.lame ? limp(stride, this.lame.side, this.lame.drags) : stride;
    }
    if (this.action === 'hurt') return this.reaction();
    if (this.action === 'held') return this.suffering(this.captivity!);
    if (this.action === 'idle') return this.guarded({ ...mixPoses(POSES.idle, POSES.ready, this.readiness), ...legs(this.stance) });
    if (this.action === 'crawl') return crouchWalkPose(this.stridePhase);
    if (this.action === 'down') return this.target;
    if (this.action === 'rise') return playDrawings(this.getUp.drawings, this.actionTime / this.getUp.seconds)!;
    if (this.action !== 'air') return POSES[this.action];
    // jump poses follow vertical speed, so any fall looks right
    const vy = this.ragdoll.velocity().y;
    const t = Math.max(-1, Math.min(1, vy / 2.5));
    return t > 0 ? mixPoses(POSES.apex, POSES.rise, t) : mixPoses(POSES.apex, POSES.fall, -t);
  }

  // snaps to the full pose, then starts to come back, so the next blow shows
  private reaction(): Pose {
    if (this.toppled) return this.actionTime < LIFTED_SECONDS ? POSES.lifted : POSES.doubled;
    if (this.doubled) return POSES.doubled;
    if (this.buckled) return mixPoses(POSES.buckled, this.guarded(POSES.ready), 0.5 * clamp01((this.actionTime - BUCKLED_SECONDS / 2) / HURT_SECONDS));
    if (!this.rocked) return POSES.hurt;
    return mixPoses(this.folded ? POSES.folded : POSES.snapped, this.guarded(POSES.ready), 0.6 * clamp01((this.actionTime - SNAPPED_SECONDS) / HURT_SECONDS));
  }

  private guarded(base: Pose): Pose {
    if (!this.guard) return base;
    const { nearUpperArm, nearForearm, farUpperArm, farForearm, torso, head } = POSES.guard;
    return { ...base, nearUpperArm, nearForearm, farUpperArm, farForearm, torso, head };
  }

  private balance(): void {
    const torso = this.ragdoll.bodies.torso;
    const [strike] = this.attack?.strikes ?? [], flips = strike?.move.flips === true;
    const spin = flips ? this.ragdoll.facing * this.turned : 0;
    const torque = this.ragdoll.leanError(this.target) * BALANCE_STIFFNESS + (spin - torso.getAngularVelocity()) * BALANCE_DAMPING;
    torso.applyTorque(clamp(torque, flips ? FLIPPING_MAX_TORQUE : BALANCE_MAX_TORQUE), true);
  }

  // keeps his weight following the pose: straightening legs don't launch him, folding legs don't leave him hovering.
  // only ever pulls down.
  private brace(poseRise: number): void {
    if (this.action === 'air' || !this.grounded || (this.gait > 0 && this.action !== 'duck' && this.action !== 'crawl')) return;
    const excess = this.ragdoll.velocity().y - poseRise;
    if (excess <= 0) return;
    const torso = this.ragdoll.bodies.torso;
    torso.applyForce(new Vec2(0, -Math.min(BRACE_MAX_FORCE, this.ragdoll.mass * BRACE_GAIN * excess)), torso.getWorldCenter(), true);
  }

  // running legs only touch down for an instant, so his hips get help following the rise and fall of the drawings
  private lift(): void {
    if (this.dragging && this.gait === 0) return this.holdHips(hipHeight(this.target) + LIMB_RADIUS);
    // a blow never takes him down on his knees
    if (this.attack && this.action === 'idle' && this.grounded && !this.lame) return this.holdHips(hipHeight(this.target) + LIMB_RADIUS, STRIKING_SUPPORT);
    if (this.low && this.grounded) return this.holdHips(Math.min(hipHeight(this.target) + LIMB_RADIUS, this.kicking ? this.leaningHips() : Infinity));
    if (this.action === 'slide') return this.holdHips(SLIDING_HIPS);
    if (this.action === 'skid') return this.holdHips(hipHeight(this.ragdoll.pose()) + LIMB_RADIUS);
    if (this.action !== 'walk' || this.gait === 0) return;
    this.holdHips(runHipHeight(this.stridePhase), this.gait);
  }

  // no higher than lets his hand reach the floor
  private leaningHips(): number {
    const arm = SKELETON.farUpperArm.length + SKELETON.farForearm.length;
    return Math.max(SQUATTING_HIPS, arm - (this.ragdoll.end('torso', 'start').y - this.ragdoll.end('torso', 'end').y));
  }

  private holdHips(height: number, share = 1): void {
    const sunk = this.ragdoll.floor().height + height - this.ragdoll.end('torso', 'end').y;
    if (Math.abs(sunk) > LIFT_MAX_DEPTH) return;
    const force = this.ragdoll.mass * share * (GRAVITY + LIFT_STIFFNESS * sunk - LIFT_DAMPING * this.ragdoll.velocity().y);
    this.ragdoll.push(0, clamp(force, LIFT_MAX_FORCE));
  }

  private steer(direction: number): void {
    const airborne = this.action === 'air', duel = this.attack?.duel;
    if (duel) return this.settle(duel.x - this.ragdoll.facing * beatOf(duel).gap);
    if (airborne ? direction === 0 : !this.grounded) return;
    if (this.action === 'skid') return this.drift(0, SKID_GRIP);
    if (this.action === 'slide') return this.drift(this.ragdoll.facing * RUN_SPEED * (1 - 0.8 * clamp01(this.actionTime / SLIDE_SECONDS)));
    const planted = this.action === 'duck' || this.action === 'land' || this.kicking;
    const speed = this.action === 'crawl' ? CRAWL_SPEED : this.running && !this.lame ? RUN_SPEED : WALK_SPEED * this.pace;
    const shuffling = this.action === 'duck' && this.low && !this.kicking;
    const wanted = this.turning && !airborne ? 0 : shuffling ? this.ragdoll.facing * (this.footwork() ?? 0) : (this.action === 'idle' && this.footwork()) || this.lunging() ? this.ragdoll.facing * (this.lead() > WIDEST_STANCE ? 0 : this.footwork() ?? (this.extending() ? HIP_DRIVE : lungeOf(this.attack!))) : this.low && this.extending() ? this.ragdoll.facing * HIP_DRIVE : planted ? 0 : direction * speed;
    const gain = this.action === 'walk' ? WALK_STEER_GAIN + (STEER_GAIN - WALK_STEER_GAIN) * this.gait : this.crouching ? WALK_STEER_GAIN : STEER_GAIN;
    this.heading = wanted;
    this.drift(wanted, gain, airborne ? AIR_STEER_FORCE : this.crouching ? CROUCH_STEER_FORCE : GROUND_STEER_FORCE);
  }

  // puts his hips there without going past
  private settle(x: number): void {
    this.heading = clamp((x - this.ragdoll.end('torso', 'end').x) * DUEL_GAIN, DUEL_SPEED);
    this.drift(this.heading, 4 * DUEL_GAIN, DUEL_FORCE);
  }

  private drift(speed: number, gain = STEER_GAIN, limit = GROUND_STEER_FORCE): void {
    this.ragdoll.push(clamp(this.ragdoll.mass * gain * (speed - this.ragdoll.velocity().x), limit), 0);
  }
}

const limbOf = (kind: AttackKind): 'arm' | 'leg' => ATTACKS[kind].limb;
const lungeOf = ({ strikes: [first] }: AttackState): number => first!.landed ? 0 : first!.move.lunge ?? 0;
const phaseSeconds = ({ strikes: [first], phase }: AttackState): number => first!.move.seconds[phase] * first!.tempo;
const spread = (roll: number, most: number): number => (2 * roll - 1) * most;
const aimed = (p: Pose, limb: 'arm' | 'leg', by: number): Pose => limb === 'arm'
  ? { ...p, nearUpperArm: p.nearUpperArm + by, nearForearm: p.nearForearm + by } : { ...p, nearThigh: p.nearThigh + by, nearShin: p.nearShin + by };
const point = ({ x, y }: Point): Point => ({ x, y });
const beatsOf = ({ beats, after = [] }: Duel): Beat[] => [...beats, ...after];
const beatOf = ({ plan, beat }: DuelState): Beat => beatsOf(plan)[beat]!;
const wrapped = (degrees: number): number => degrees - 360 * Math.round(degrees / 360);
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

// how far in front of the hips a pose puts a heel
function heelAhead(p: Pose, foot: 'nearFoot' | 'farFoot'): number {
  const side = foot === 'nearFoot' ? 'near' : 'far', along = (bone: BoneName): number => Math.sin(p[bone] * Math.PI / 180) * SKELETON[bone].length;
  return along(`${side}Thigh`) + along(`${side}Shin`);
}

// how high the hips sit when this pose stands on its lowest joint
function hipHeight(p: Pose): number {
  const drop = (['near', 'far'] as const).flatMap(side => {
    const down = (bone: 'Thigh' | 'Shin' | 'Foot'): number => SKELETON[`${side}${bone}`].length * Math.cos(p[`${side}${bone}`] * Math.PI / 180);
    const knee = down('Thigh'), heel = knee + down('Shin');
    return [knee, heel, heel + down('Foot')];
  });
  return Math.max(...drop);
}

// how high the hips are when any part of him, head and hands too, rests on the floor
function hipClearance(p: Pose): number {
  const cos = (degrees: number): number => Math.cos(degrees * Math.PI / 180);
  const neck = SKELETON.torso.length * cos(p.torso);
  const hands = (['near', 'far'] as const).flatMap(side => {
    const elbow = neck - SKELETON[`${side}UpperArm`].length * cos(p[`${side}UpperArm`]);
    return [elbow, elbow - SKELETON[`${side}Forearm`].length * cos(p[`${side}Forearm`])];
  });
  const head = neck + SKELETON.head.length * cos(p.head) - HEAD_RADIUS;
  return Math.max(hipHeight(p) + LIMB_RADIUS, LIMB_RADIUS, LIMB_RADIUS - Math.min(neck, ...hands), -head);
}

// picks the walk up where his legs already are
// whatever is drawn or blended, a neck only goes so far, and leaves some room for the blows
const NECK = [-36, 48] as const;
const nodding = (pose: Pose): Pose => ({ ...pose, head: pose.torso + Math.max(NECK[0], Math.min(NECK[1], wrapped(pose.head - pose.torso))) });
const distanceTo = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const victimsOf = (duel: DuelState): Victim[] => duel.second ? [duel, duel.second] : [duel];

function woundedAt(foe: Stickman, y: number): Victim {
  const { x, y: height } = foe.bodyAt(y);
  return { foe, wound: foe.ragdoll.bodies.torso.getLocalPoint(new Vec2(x, height)).clone(), x: foe.ragdoll.end('torso', 'end').x };
}

function nearestWalkPhase(from: Pose): number {
  const phases = Array.from({ length: 40 }, (_, i) => i / 40);
  const distances = phases.map(phase => legDistance(from, walkPose(phase)));
  return phases[distances.indexOf(Math.min(...distances))]!;
}

const legDistance = (a: Pose, b: Pose): number =>
  LEG_BONES.reduce((sum, bone) => sum + (a[bone] - b[bone]) ** 2, 0);

function legs(p: Pose): Pick<Pose, 'nearThigh' | 'nearShin' | 'nearFoot' | 'farThigh' | 'farShin' | 'farFoot'> {
  return { nearThigh: p.nearThigh, nearShin: p.nearShin, nearFoot: p.nearFoot, farThigh: p.farThigh, farShin: p.farShin, farFoot: p.farFoot };
}
