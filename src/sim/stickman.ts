import { Keepsake } from './keepsake.ts';
import { PAINKILLERS } from './painkillers.ts';
import { GRENADE, type Grenade } from './grenade.ts';
import { LIFT, type Elevator } from './elevator.ts';
import type { Decor } from './scenery.ts';
import { Vec2, type Body, type World } from 'planck';
import { HEALTH_KIT, type HealthKit } from './healthKit.ts';
import { idlesFor, PATCHING, SMOKE_BLOWN, type Errand, type Idle, type Trinket } from './idles.ts';
import { descentsWith } from './descents.ts';
import { CRAMPED, HEADBUTTS, KNEES, UPHILL, DOWNHILL, GUARDS, BACK_KICK, BULLET_DIVE, BULLET_LEAN, DIVE_SHOT, FOUND, GUN_KATAS, CLUB_DROPS, CLUB_SLIDES, THROW, PUSHED_OFF, FLOOR_KICK, STOMP, TAUNTS, type Taunt, type Touch, AIR_PUNCHES, ATTACK_KINDS, HANGING_KICKS, hangingAt, CLIMBING_KICKS, RAPID_KICKS, RAPID_SECONDS, GUN_SHOVES, GUN_THROW, KATA_SHOTS, KATA_TURNS, LOW_PUNCHES, RISING_UPPERCUT, ATTACKS, BULLETS, FLIP_KICK, drawingAt, DRILLS, FLYING_KICKS, IN_LINE, JUMP_KICKS, LOW_KICKS, MULE_KICK, VAULT, SLIDE_KICK, SWORD_SLIDES, SWORD_DROPS, SWORD_SPINS, BLIND_THRUST, RAISED_BLADE, CROUCHED_SPIN, THROWS, type AttackKind, type AttackPhase, type Blow, type Move, type Spot } from './attacks.ts';
import { ascending, bracing, holdAt, reachUp, TOPS, type Ascent, type Climbing, type Limb as Holding, type Start, type Top } from './ascents.ts';
import { climbingAt, CLIMBS, DIVE_ROLL, HANDSTAND, hanging, KNELT, LEAPS, ROLL_OUT, THROUGH_WINDOW, TUMBLES, type Climb, type Leap, type Ledge } from './climbs.ts';
import { COMBOS, type Combo } from './combos.ts';
import { CROWDED_MOVES, type CrowdedMove } from './crowded.ts';
import type { Gore, Severing, SimEvent } from './events.ts';
import { COUPS_DE_GRACE, BLACK_WIDOW, DROPS, FLOOR_STABS, headroomFor, killsWith, roundsFor, SHOTGUN_COUPS, SKEWERS, GRAPPLES, WALL_GRAPPLES, SWORD_CLEAVES, SWORD_KILLS, RAISED_BLADE_KILLS, type Beat, type Deed, type Duel } from './duels.ts';
import { Flurry, LIMITS } from './flurry.ts';
import { GET_UPS, KICK_OVER, KIP_KICK, type GetUp, type Push } from './getUps.ts';
import { plungesWith, type Beat as Landing, type Plunge, type Shock, type Shot } from './plunges.ts';
import { breathe, crouchWalkPose, limp, mixPoses, playDrawings, pose, POSES, TOTTERING, RUN_CYCLE_SECONDS, runHipHeight, runPose, swapArms, swapSides, WALK_CYCLE_SECONDS, walkPose, withArms, withNearArm, type Arm, type Pose, BODY_REELS, HEAD_REELS, JUMPS, LANDINGS, LAST_WALTZ, PEDALLING, type Jump } from './poses.ts';
import { OTHER_FLOOR, FIGURE_GROUP, GRAVITY, place, Ragdoll, SKIP_DISTANCE, type Point, TANGLED_GAP } from './ragdoll.ts';
import { reachFor } from './reach.ts';
import { courseOf, RISES, risingAt, type Course, type Rise } from './rises.ts';
import { Door, isClub, isGun, ITEMS, type Item, type ItemKind } from './items.ts';
import { hangsOff, holdsOn, LADDER_POSE, restingHips, rungsPassed, slidesOn, type Ladder, IN_THE_WAY, KICKED_FROM, LADDER_BLOWS, type LadderBlow } from './ladders.ts';
import { BONE_NAMES, HEAD_RADIUS, LIMB_RADIUS, SKELETON, type BoneName } from './skeleton.ts';

export type Control = 'left' | 'right' | 'up' | 'down' | 'interact' | 'run' | 'taunt' | 'grenade' | 'painkiller' | AttackKind;
export type Input = Record<Control, boolean>;
const CONTROLS: Control[] = ['left', 'right', 'up', 'down', 'interact', 'run', 'taunt', 'grenade', 'painkiller', 'lightPunch', 'heavyPunch', 'lightKick', 'heavyKick'];
export const NO_INPUT: Readonly<Input> = { left: false, right: false, up: false, down: false, interact: false, run: false, taunt: false, grenade: false, painkiller: false, lightPunch: false, heavyPunch: false, lightKick: false, heavyKick: false };

export type Action = 'idle' | 'walk' | 'duck' | 'crawl' | 'slide' | 'skid' | 'gather' | 'air' | 'hang' | 'climb' | 'ladder' | 'land' | 'hurt' | 'pinned' | 'held' | 'down' | 'rise';

// a window with a sill, whether there is glass in it or not
// a whole one is a pane from the floor up, which anybody just runs through
export interface Opening { x: number; low: number; high: number; whole?: boolean }
// How far off he can jump at one from the floor, and in the air, how much too high or low he may be, and when he is clear of it
// From a ladder a fresh direction is enough once he is as good as level with it, and with space he may be further off
const DIVING_THROUGH = { from: 1.6, near: 1.1, off: 1.1, clear: 1, landing: 0.4, steepest: 6, ladder: { from: 1.9, level: 0.55, pressed: 1.25 } };

export interface Surroundings {
  items: readonly Item[];
  doors: readonly Door[];
  ledges: readonly Ledge[];
  ladders: readonly Ladder[];
  elevators: readonly Elevator[];
  windows: readonly Opening[];
  figures(): Stickman[];
  emit(event: SimEvent): void;
  // whom the bullet hit
  fire(gun: Item, mark: Mark | null): Stickman | null;
  // the nearest one on his feet that he is facing
  inSights(shooter: Stickman, facing?: number): Stickman | null;
  // or on the floor or on his way there, and still alive
  downed(shooter: Stickman): Stickman | null;
  open(from: Point, to: Point): boolean;
  wallBehind(figure: Stickman, direction: number): boolean;
  // from the floor under him to whatever is above
  headroom(figure: Stickman): number;
  // the same over the top of an edge, and how far in there is nothing in the way
  roomOn(ledge: Ledge): { over: number; ahead: number };
  ceiling(figure: Stickman): number;
  kits: readonly HealthKit[];
  // something off the wall next to him that he can hit people with
  unhook(figure: Stickman): Item | null;
  // the door of the cabinet it is in
  // the nearest cabinet with the glass still in it, and through it
  cabinetBy(figure: Stickman): Decor | null;
  smash(cabinet: Decor, direction: number): void;
  // a cabinet with grenades in it that he can reach, and those on the floor by his feet
  stash(figure: Stickman): Decor | null;
  // the same with painkillers in it
  medicine(figure: Stickman): Decor | null;
  duds(figure: Stickman): Grenade[];
  pocket(grenade: Grenade): void;
  pull(figure: Stickman): Grenade;
  // from the inside he can clear it away
  unbar(door: Door): void;
  // what he has lost and could put on again
  keepsakes(figure: Stickman): Keepsake[];
  loses(kind: Keepsake['kind'], at: Point, velocity: Point, burnt?: number): void;
  puts(keepsake: Keepsake): void;
  // things that stand about feel it when he comes down among them
  quake(by: Stickman, reach: number): void;
  // whether there is one at his feet
  ballBy(figure: Stickman): boolean;
  // the height of whatever is under there, looking down from y
  floorAt(x: number, y: number): number;
  // the same with boxes, for a foot
  treadAt(x: number, y: number): number;
}

// whom he is shooting at, and where
// at is where he was a moment ago, for somebody who can be dodged
export interface Mark { figure: Stickman; spot: Spot; at?: Point }
export const markedAt = ({ figure, spot, at }: Mark): Point => at ?? figure.aimPoint(spot);

// where a blow landed, on the body it hit
interface Contact { body: Body; at: Vec2; side: 'near' | 'far' }
// its place in a combo
export interface Link { combo: Combo; step: number; last: boolean }
// one limb's part in an attack. aim in degrees and tempo make no two alike
// touch is the one it is right now, of a move with several, and last when that man gets no more of them
export interface Strike { kind: AttackKind; move: Move; weapon: Item['kind'] | null; landed: boolean; aim: number; tempo: number; chain: Link | null; struck: Set<Stickman | Body>; contact?: Contact; touch?: Touch; last?: boolean }
// a kick and a punch pressed together are thrown together, and the kick leads
interface AttackState { kind: AttackKind; strikes: Strike[]; phase: AttackPhase; time: number; mirrored: boolean; fired: number; kicks: number; pressing: number; mark: Mark | null; settling: number; snapping: number | null; foe: Stickman | null; hanging: number; nextShot: number; turns: number; duel: DuelState | null; touched: Set<Touch> }
// Coming down on a crowd: how far he is in it, and where he means to land. beat is -1 until he is down.
// struck are those who have had theirs from this beat, dealt how many each shock has got
interface Plunging { plan: Plunge; beat: number; time: number; total: number; down: number; goal: number; spun: number; stuck: number; struck: Set<Stickman>; dealt: Map<Shock, number>; fired: Set<Shot>; shot: Set<Stickman> }

interface LandingSpot { x: number; floor: number; seconds: number; off: number; crowd: number[] }

// where they are in it. the wound is on his chest, x is where he stands, and from is how deep the blade was when the beat began
// wound is on his torso, x is where his hips belong
interface Victim { foe: Stickman; wound: Vec2; x: number }
// second is the one behind him, on the same blade
interface DuelState extends Victim { plan: Duel; dealt: Blow; beat: number; time: number; from: number; second: Victim | null }

// one foot on uneven ground. stands is where it is planted, ahead how far in front of the hips it is drawn
interface Tread { x: number; y: number; stands: number | null; ahead: number; faces: number; step: Step | null }
// the level part under a foot, from edge to edge as far as he looked, and where he looked from
interface Step { from: number; to: number; seen: number }
// under is the ground below his hips, height what they are carried above. stays is where he has come to rest
interface Footing { under: number; height: number; wanted: number; hips: number; stays: number | null; near: Tread; far: Tread; tread: (x: number) => number }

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
// a fall this fast is no ordinary jump: he rolls out of it if he is going anywhere, or takes a moment
const HARD_LANDING = 6;
// and out of one from this high up he rolls whether he was going anywhere or not
const LONG_FALL = 8.5;
// the chance that he blows the smoke away, for every time he has not since he last did, and how long after the shot it is still there
const SMOKE_BLOWING_CHANCE = 0.25;
const SAVOURING_SECONDS = 0.55;
const SMOKING_SECONDS = 2.5;
const WISP_SECONDS = 0.07;
// half of what the player sees, about
const ONSCREEN = { x: 6, y: 4 };
// how far back somebody he throws can knock others over
const BOWLING = 2.6;
// this fast there is time to pedal, and once round takes this long
const PEDALLING_SPEED = 7;
const PEDALLING_SECONDS = 0.4;
// how often a man shot in the chest stays up for a while, and how long
const WALTZING = { chance: 0.3, seconds: 0.9 };
// with nobody this near, he gets bored after so long, and again after so long
const ALONE = 9;
const BORED_SECONDS = 16;
// how much floor he wants clear past where a moonwalk takes him
const GLIDING_ROOM = 0.4;
const FIDGET_SECONDS = 22;
export const CIGARETTE_SECONDS = 90;
// between one curl of smoke and the next
const CURL_SECONDS = 0.28;
export const cigaretteLength = (burnt: number): number => 0.03 + 0.1 * Math.max(0, 1 - burnt / CIGARETTE_SECONDS);
// a blow this hard takes his hat and his cigarette along
const HARD_KNOCK = 12;
const ROLLING_SPEED = 2;
const KNEEL_SECONDS = 0.42;
// how far off a wall he goes for the top of it, and how high that may be: with both hands on it at once, or hanging from it
const LEDGE = { distance: 0.75, lowest: 0.4, chest: 1.5, highest: 3.25 };
// a wall he runs at: this much sooner for every m/s, from this fast, and he runs on with this much floor up there
const RUNNING_UP = { sooner: 0.19, speed: 2.5, tempo: 0.05, ahead: 1 };
// a wall he comes flying at: how far his foot reaches, how long before he puts it there, how low his hips are at the most, and how high to go for the top at once
const MEETING_WALL = { reach: 0.56, seconds: 0.16, falling: -4.5, over: 0.5, top: -0.55 };
// how near his shoulder has to be to catch one on his way past
const CATCHING_LEDGE = { above: 0.86, below: -0.1, distance: 0.7, fastest: 1.6, chest: 0.5, clear: 0.1 };
const LET_GO_OF_LEDGE_SECONDS = 0.5;
// Coming down on a crowd. least and blow are how many seconds of falling it takes, with down and with a blow, and drop how far below the ledge the floor has to be.
// Whoever is further from where he lands than minds is not his concern. Losing that much speed at once this low, once he is falling, means he hit something. He gets there no faster than fastest, no further aside than that, starts on the landing this early, and may be hurried once he is that far into the end of it
const PLUNGING = { least: 0.1, blow: 0.2, drop: 1.2, aside: 4, fastest: 5, flies: 2, windUp: 0.08, early: 0.035, stuck: 0.12, falling: 2, caught: 1.2, low: 1.3, minds: 3, patience: 0.4, under: 0.9, quake: 1.4 };
const SNIPED_FROM = 9;
// Something no higher than his chest: from how fast he takes it at a run, how slow that may get, and from how far off when he jumps for it. By himself he goes up what is
// too high to step onto, sooner the higher it is, or once he walks into it.
const RISING = { lowest: 0.25, running: 2.4, slowest: 3.4, reach: 0.75, runUp: 1.95, unasked: { lowest: 0.4, ahead: 0.75, higher: 0.75, touching: 0.32 }, flying: 0.95, short: 0.02, headroom: 2.4, late: 0.12 };
const LIFTING = 0.4;
// a long gun is kept out of the wall, degrees
const MUZZLE_UP = 40;
const IN_FRONT = { x: 0.12, y: 0.14 };
const RISING_PULL = { stiffness: 900, damping: 60, most: 320 };
// how near a ladder he has to be, how fast he goes on it, and how near either end he can walk off it
// hips this far above the foot of a ladder, and what he is stuck in is the floor above
const THROUGH_THE_TOP = 1.3;
// with all of him this far below the top of a floor he is through it, metres
const OUT_BELOW = 0.35;
// how high over the floor he has to be to come down on somebody, how near the top to come up through it, how fast, how far up a fist reaches a chin, and how far to the side it reaches
const LADDER_FIGHT = { meets: 1.9, over: 1.9, under: 0.95, done: 0.3, bursts: 5.5, stamps: 4.6, chin: 0.9, reach: 0.4, touch: 0.25 };
// over is how high above the top of it he may stand, on a crate that ended up there
const LADDER = { over: 0.6, reach: 0.4, stretch: 0.6, speed: 1.5, quick: 2.7, sliding: 6, gathers: 14, end: 0.2 };
// with a gun in one hand: how long until it is up, between two shots, and how much nearer somebody on the other side has to be
const RUNG_SHOTS = { raised: 0.18, between: 0.16, nearer: 0.4 };
// Catching one on his way past, faster than rushing. He may ask for it this many seconds early, or late, and takes it once it is right in front of him.
// It swings him about before he hangs still, sooner the higher settles is
const SNATCHING = { rushing: 2, early: 0.3, late: 0.13, ahead: 0.1, settles: 9 };
// turned away from the viewer, for one on the wall behind him
const BACK_TURNED = -Math.PI / 2;
// how far over the edge a foot is lifted, and from how far below it
const CLEARANCE = 0.05;
const WITHIN_STEP = 0.5;
const STEP_HEIGHT = 0.16;
const HANG_SECONDS = 0.3;
const HANDSTAND_CHANCE = 0.05;
const HANDSTAND_ROOM = 2.3;
// how he holds a weapon on his way up, world degrees
const WEIGHS_ON_WALL = 0.15;
const FLAT = 98;
const UPRIGHT = 190;
// with his hips that high over the edge, and level until he is nearly upright
const LAID_DOWN = { from: -0.6, to: 0.1, until: 0.72 };
// with his hips this far under the edge he can still think better of it
const LETS_GO_BELOW = -0.4;
const TOUCHES = 0.1;
const HAULING = { stiffness: 320, damping: 34, most: 140 };
// lower than this in front of him is worth jumping off for show
// straightening up from these would throw him in the air, however fast he was going
const BRACED_AT_SPEED: Action[] = ['idle', 'duck', 'crawl', 'hurt', 'rise'];
// the highest he just steps onto, metres
const STEP_MOST = 0.56;
const HEADROOM = 1.3;
const SAMPLE = 0.05;
const LEVEL = 0.03;
// how much ground his hips go by, and sooner at speed. how far ahead of a heel it matters what is there, and how fast feet and hips follow
const STEPPING = { under: 0.2, sooner: 0.05, ahead: 0.35, stretch: 0.3, swing: [0, 0.12, 0.24, 0.34], stand: [0, 0.14], quick: 22, quicker: 7, settle: 12 };
// half a foot, how much more than that it keeps from an edge, and how far off an edge no longer matters
const SOLE = { half: SKELETON.nearFoot.length / 2, spare: 0.02, far: 0.4 };
const LEAPING = { ahead: 0.75, across: 3.6, drop: 1.4 };
// the last drawing of a leap is held for longer than the fall should take
const LEAP_HELD = 1.35;
// his hips when his hands meet the floor
const DIVING_HIPS = 1;
// how often a tumble comes of running off an edge
const TUMBLE_CHANCE = 0.4;
// feet leave the ground for a few steps mid-stride, that is not falling
// this slow for so long, and how he is pushed off the edge that is near enough to have done it
const HOOKED = { speed: 0.45, seconds: 0.15, within: 2, push: 0.9 };
// or wedged between two things, twitching but getting no further than this, metres. nobody in the air is
const WEDGED = { metres: 0.12, seconds: 0.5 };
// he is down once he has sat for this long while doing any of these, seconds
const SITS_AT_MOST = 0.25;
const ON_HIS_FEET: Action[] = ['idle', 'walk', 'duck', 'crawl'];
const COYOTE_SECONDS = 0.1;
const TAKING_OFF = 0.02;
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
const THROW_RANGE = 6;
const SWORD_THROW_DISTANCE = 1.5;
const AFOOT: Action[] = ['idle', 'walk', 'duck', 'crawl', 'gather', 'land', 'rise', 'hurt'];
// his foot is there, and how long he may be late
const BOOTING = { reach: 0.28, seconds: 0.3 };
// how much longer than drawn a cut may take to get there
const CUTTING_LATE = 0.1;
const KICKED_OFF_SECONDS = 0.35;
const KNEEING_DISTANCE = 0.62;
// near enough for a blow that only makes sense at somebody
const AT_HAND = 1.3;
// how often a quick punch that close is his forehead, and how far off anybody else has to be
const BUTTING = { chance: 0.5, alone: 2.5 };
const SWINGING_ROOM: Partial<Record<Item['kind'], number>> = { bat: 0.92, extinguisher: 0.74 };
const BACKING_OFF = 1.4;
const STAIRWARD = { ahead: 0.6, rise: 0.15 };
// Hitting somebody further up or down the stairs: from what difference on, where the knee goes on its way over the next step, how far below his hips is still him,
// how far up a limb goes as a share of its length, how stretched it gets, and how far forward it has to point before it is aimed
const UNEVEN = { least: 0.12, knee: [104, -34, 50], under: 0.3, up: 0.75, stretched: 0.98, out: 0.3 } as const;
// on stairs: how much higher or lower counts, how near, and how often he makes use of it
const SLOPE = { least: 0.3, most: 1.5, distance: 2.4, chance: 0.75 };
const FENDING = { enemy: 0.4, hero: 0.3, higher: 0.15 };
// a jump this fast with a pistol is a dive
const DIVE_SPEED = 2.5;
// how often a shot from a running jump slows time down, how slow it gets, how fast he may be falling already, and when he fires
// room is what he needs in front of him, metres, and drifting is too slow to be a dive any more
export const BULLET_TIME = { chance: 0.35, pace: 0.28, falling: 1, fires: 0.12, room: 3.2, drifting: 1 };
// a drop this deep, this far behind him
const PUSHED_OVER = { across: 1.2, drop: 1.5 };
const FOUND_ALONE = 9;
const FOUND_ONE_IN = 8;
// one more would do it
const TOTTERING_HEALTH = 15;
const TOTTERING_PACE = 2.6;
const LET_GO_SECONDS = 0.05;
const STEADY_DEGREES = 4;
const BARREL_DEGREES = 6;
// he waits no longer than this for the barrel
const SETTLING_SECONDS = 0.25;
// how briskly he turns it there, radians a second
const BRINGING = { gain: 25, most: 14 };
// from his fist to the front of a pistol, and a little room for whoever is there. his elbow goes back this far for it, degrees
const PISTOL_LENGTH = 0.42;
const TUCKED_ELBOW = -70;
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
// what his own blunders do to him, as shares of full health: less and less from half, and never below the least
const BLUNDERING = { half: 0.5, least: 0.05 };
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
const AT_HIS_FEET = 0.35;
const TRODDEN = 0.16;
// further behind him than this he turns round first
const TURNED_DISTANCE = 0.3;
// how often a heavy cut at somebody with a pistol takes the hand it is in
const GUN_HAND_CHANCE = 0.45;
// any other limb a heavy cut goes through
const LIMB_CHANCE = 0.4;
const DUEL_DISTANCE = 1.5;
// how close behind the first one a second gets the same blade, and how far apart they are on it
const SECOND_DISTANCE = 0.8;
// how much of a stab only the point of the blade is worth
const SHALLOW = 0.65;
const HAND_AHEAD = 0.14;
// what it takes to carry somebody, m/s2
const CARRYING = 90;
// how soon he stops in mid-air
const HANGING_DRAG = 9;
// over somebody: how close he has to be, how fast he goes up, and how far behind him he lands
const VAULTING = { distance: 1.7, up: 5, beyond: 0.95, fastest: 5.4, again: 0.4, above: 1 };
// the first beat over somebody on the floor waits until he is there, but not for ever
const THERE = { distance: 0.12, seconds: 0.7 };
// how much closer than the first beat a finishing move may begin
const CLOSER_THAN_BEGUN = 0.35;
const OTHER_HAND = 0.07;
const BOOT_ASIDE = 0.14;
// now and then a flying kick holds on
const LATCHING_CHANCE = 0.08;
// not on his way down, or there is no height left to roll from
const LATCHING_FALL = -0.5;
const CHARGE = { distance: 4, speed: 1.5 };
const SPRAY: Point = { x: 0.5, y: 2.6 };
const SKEWERED_APART = { min: 0.34, max: 0.42 };
// how near a fist is to have hit him, and the shortest he looks at somebody he is about to shoot
const FIST_REACHES = 0.2;
const AIM_TAKES = 0.34;
// how long he may take to step back himself, and how fast the other is pushed away instead
// as loud as a fall from a roof
const SLAMMED = 8;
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
const SEVERED = { arm: [0.4, 5, 10], armed: [1.4, 5.2, 14], leg: [1.8, 4.4, 7], head: [1.2, 4.2, 12] } as const;
// which way it goes as well as how fast, m/s
const SPILLS: Partial<Record<Gore, [away: number, up: number][]>> = {
  pierce: [[4, 1.6], [3, 0.6], [2.2, 2.6], [-2, 1]], withdraw: [[-3, 1.2], [-2, 0.4], [1.6, 0.8]], crush: [[2, 2], [-1.6, 2.4], [0.4, 3]], slap: [[2.4, 1.4]], pulp: [[2.6, 2.4], [-2.2, 2], [0.8, 3.4], [3.6, 0.8]], thud: [[1, 1.6]],
};
const LUB_DUB = 0.17;
const STUMP_SECONDS = 0.05;
const CRUMBLES = [2.2, -2.3, 1.9];
const POWDER = { puffs: 12, speed: 1.8 };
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
const BARELY_RUNNING = 0.3;
const WALL_SPEED = 2.4;
const SLIDE_SECONDS = 0.8;
const SLIDING_HIPS = 0.22;
const SLID_SPEED = 1.2;
// how near his foot a gun has to be, and how long it is in the air
const SCOOP = 0.3;
const FLIPPED_SECONDS = 0.26;
const LONGEST_STEP = 0.16;
// how long the leg stays up after he lets go of the key
const HANGING_SECONDS = 0.3;
// over somebody lying there he shuffles into place
const SHUFFLE = 0.05;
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
const TOO_CLOSE = 0.75;
const SHOVED_SECONDS = 1.2;
// how soon after leaving the ground a jump is still part of the punch
const SPRINGING_SECONDS = 0.15;
const CHEST_HAND: Arm = [-14, 136];
const GUN_UP: Arm = [58, 84];
const GUN_UP_SECONDS = 0.8;
const CATCHING: Arm = [70, 110];
const SLIDING_ARMED: Arm = [40, 100];
const GLIDING_TORSO = -8;
const GLIDING_HEAD = -10;
const SURROUNDED_DISTANCE = 1.1;
const BLADE_REACH = 1;
const SAME_HEIGHT = 0.5;
const WATCHING_SECONDS = 0.18;
// closer than this a long gun comes down to his hip, and further away it goes back up
const HIP_RANGE = { nearest: 1.7, farthest: 2 };
// where the trigger hand is then, from his shoulder, and with his cheek on the stock
const AT_HIP: Point = { x: 0.04, y: -0.42 };
const SIGHTED: Point = { x: 0.36, y: 0.1 };
const SIGHTING_HEAD = -14;
// how far he leans back with it, degrees a metre
const ROCKING = 60;
const KICKING_SECONDS = 0.025;
// nobody this near the edge up there, or nearly up there
const SHOW_OFF = { alone: 9, below: 0.5 };
const STRIKING_SUPPORT = 0.5;
// a heel this low is on the floor
const HEEL_DOWN = 0.2;
const HIP_DRIVE = 0.9;
// how far behind his shoulder he puts his hand down
const LEANING_REACH = 0.12;
const SHOT_SPEED = 3;
const SHOT_LYING: Blow['launch'] = [0.6, 0.9];
const FLYING_DISTANCE = 3;
// hips this high over the floor on the way down, metres
const DESCENDING = 1.5;
const HOMING = { soonest: 0.2, fastest: 4.4 };
const DOORWAY = 0.5;
const SQUATTING_HIPS = 0.3;
const HEAD_SIZE = 0.2;
const LAST_STRETCH = 0.12;
const RISING_SPEED = 3;
const STRETCHED_DEGREES = 14;
const BLOW_SECONDS = 0.05;
// how far a fist gets with both feet where they are, and nearer than this it is the elbow
// how long he has to reel before he may answer somebody on either side
const BREAKING_OUT = 0.08;
// a long gun on the run, degrees
const GUN_SWING = { upper: 7, lower: 11, raised: 14 };
// a press older than that is forgotten
const ITCHING_SECONDS = 0.35;
const ARMS_LENGTH = 0.95;
const GRAPPLING = { free: 0.4, walled: 0.75 };
// how often he does something for low places when he could also find a blow that fits
const CRAMPED_CHANCE = 0.5;
// no shoulder gets a bent arm to throw a fist backwards
const ELBOWING_DISTANCE = { front: 0.45, back: 0.52 };
// how hard he pulls on a head, how fast it may go, m/s, and how close his arms are drawn folded instead
const CLUTCHING = { gain: 24, speed: 7, folded: 0.35 };
// how near he gets it, metres, how early and how late it may be, as a share of the strike, and how fast he gets in between them
const TOUCHING = { near: 0.14, high: 0.22, early: 0.05, late: 0.06, reaches: 0.1, slides: 2.4 };
const ELBOW_OUT = [96, 236] as const, ELBOW_BACK = [-92, 58] as const;
const ROCKED_SPEED = 0.5;
const REELING_FORCE = 1600;
const SNAPPED_SECONDS = 0.07;
// this far below the neck it folds him, higher up it snaps his head back
const BODY_BLOW = 0.17;
// a quick punch snaps back this soon after it lands
const SNAP_SECONDS = 0.03;
// how far behind his body a head may be before it takes a longer step to hit it
const REELING = 0.12;
const FOOTWORK_GAIN = 9;
const FOOTWORK_SPEED = 3.2;

// half a turn, up to the moment he faces the viewer
const TURN_SECONDS = 0.09;
// the blade is no longer pointing at the viewer or away
const ACROSS = 0.5;
// how far off he may land, and how high the blade reaches
const DIVING = { step: 0.6, height: 2.1 };
const AWAITING_CHANCE = 0.65;
const LOWERING = 0.12;
// a cut across is over this far into the strike, and he untwists this fast, radians a second. how many steps of it are seen
const CROSSED = 0.75;
const UNTWISTING = 5;
const SWEPT_STEPS = 13;
// finishes a turn he was knocked out of, radians a second
const UNWINDING = 14;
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
// round a bat: his middle goes first, and the rest of him is not quite there yet
const FLUNG = {
  front: { ...pose(-22, -40, [74, 52, 120], [58, 30, 108], [70, 84], [88, 70]), fold: 50 },
  back: { ...pose(16, 40, [-42, -84, 0], [-24, -70, 10], [-70, -56], [-88, -64]), fold: 0 },
};
const FLUNG_SECONDS = 0.55, FLUNG_TENSION = 0.6;
// how long he is held against a wall, and how
const PIN_SECONDS = 0.5;
const PINNED_TENSION = 0.35;
const PIN_LIFT = 0.12;
const PIN_SPEED = 2;
// how long he stays down when he wants to get up, and when nobody tells him to
const DOWN_FOR = { guard: { pushing: 0.3, waiting: 2 }, hero: { pushing: 0.12, waiting: 1.3 } };
// and he gets up quicker than they do
const HERO_RISES = 0.72;
// a direction and a kick are seldom pressed at the very same time
const LATE_KICK_SECONDS = 0.12;
const GET_UP_BLOW: Blow = { damage: 24, launch: [4.4, 2.8], spin: 4, knockdown: true };
const BOOTED_REACH = 0.3;
const BELOW_THE_BELT = 0.3;
// flat on the floor and no longer sliding
const LYING_HEIGHT = 0.45;
const SETTLED_SPEED = 0.6;
// slower sideways than this he drops past people, faster he takes them with him
const DROPPING_DRIFT = 2;
// lying across somebody's head is falling too
const RESTING_RISE = 0.3;
// or draped over something, and not getting any flatter
const DRAPED_SECONDS = 0.6;
// somebody alive only slides over onto his side for so long, or he would glide across the room, and then gets up whatever he is lying on
const SETTLING_DOWN = 0.2;
const GLIDING = { rising: 0.15, fastest: 1, seconds: 0.5, ahead: 0.5, sloped: 0.2 };
const TIPPING_SECONDS = 1.2;
const LIES_AT_MOST = 3;
// on the floor, how quickly he stops sliding, and from what speed
const SCRAPING = { below: 2.5, drag: 7 };
const TENSE_SECONDS = 0.12;
// legs this many degrees behind have caught on the floor
const DRAGGING_DEGREES = { walk: 25, idle: 12 };
const RECOVERED_DEGREES = 5;
// longer than this and they are jammed behind something
const JAMMED_SECONDS = 0.4;

// down and space this close together are one thing, whichever came first
const HANDLING_SECONDS = 0.18;
// how high his hips are at least once he has got up, metres
const UP_AGAIN = 0.25;
// how far his hand gets, and how long he goes after something before he gives up
const STOOPING_REACH = 0.8;
const REACHING_SECONDS = 1.6, REACHING = { blocked: 0.5, closer: 0.05 };
const POCKETING_SECONDS = 0.3;
// Throwing a grenade. waits is how long a press is remembered, cocks how soon he can throw, lets when it leaves his hand. blind and rolled
// are how far with nobody there, clears how far under the ceiling, and it takes least seconds and each more for every metre
// how far off the middle of the glass a grenade may go through it, and how fast it goes at it
const GLASS_MARGIN = 0.15, GLASS_SPEED = 7;
const LOB = { waits: 0.6, cocks: 0.2, lets: 0.09, ends: 0.34, spin: 9, farthest: 12, blind: 6.5, rolled: 5, clears: 0.25, least: 0.3, each: 0.075 };
// To another floor: how near the ladder, how high over the floor it goes, how far to the side of the ladder, and when it is past the floor
const TOSSING = { reach: 1.2, peaks: 0.7, aside: 0.25, down: 2, fastest: 5, over: 0.12, under: 0.36 };
interface Tossing { ladder: Ladder; way: number }
const LOBBING_FROM: Action[] = ['idle', 'walk', 'duck', 'air', 'land', 'skid'];
// behind his head, on its way, and once it is gone
const LOB_ARMS: Record<'high' | 'low', Arm[]> = { high: [[150, 235], [112, 118], [55, 70]], low: [[-62, -35], [30, 45], [75, 95]] };
const FREE_ARM: Arm = [62, 84];
// prone is the share of it that gets to somebody flat on the floor
const BLASTED = { damage: 88, floors: 0.3, prone: 0.35 };
const TAKING_COVER: Blow['launch'] = [2.8, 1.3];
// how much faster what a grenade tears off goes than he does, m/s
const BLOWN_AWAY = [3, 2] as const;
// from his hips to whatever he has only just lost, metres
const STILL_CLOSE = 1;
const BLOWN_OFF: Exclude<BoneName, 'torso'>[][] = [['nearForearm', 'farShin'], ['farUpperArm', 'nearShin'], ['nearThigh'], ['farUpperArm'], ['head', 'nearForearm']];
const BEHIND = 0.12;
const REACH_SECONDS = 0.2;
// lower than this he can take something off the wall from the crouch, metres
const LOW_ITEM = 0.5;
// how long the crouch takes to bring the hand near the floor
const CROUCHED_SECONDS = 0.35;
const ITEM_REACH = 1;
const SAME_SPOT = 2;
const ITEM_DEPTH = 1.3;
const DOOR_REACH = 0.9;
export const TAKING_REACH = 0.6;
// through the glass of a cabinet, how often with what, the rest with his foot
// how near the middle of the car, how still, and when he gives up
const BOARDING = { within: 0.12, still: 0.12, settles: 0.45, gives: 4 };
const PRESSES_FOR = 0.3;
const SMASHING = { elbow: 0.65, fist: 0.27, lands: { elbow: 0.3, fist: 0.3, boot: 0.4 }, returns: 0.16 };
const [DRAWN_BACK, KICKED_IN] = [pose(-8, -10, [-34, -80, 10], [4, -4, 84], [40, 80], [-30, 20]), pose(38, 10, [136, 132, 214], [-6, -8, 84], [-20, 20], [40, 90])];
const swung = (torso: number, upper: number, fore: number): Pose => pose(torso, torso, [8, 0, 90], [-12, -18, 84], [upper, fore], [-20, 30]);
const SMASHES = {
  elbow: [swung(8, 20, 160), swung(12, 10, 158), swung(-10, 98, 256)],
  fist: [swung(8, -30, 96), swung(12, -52, 90), swung(-12, 98, 100)],
  boot: [DRAWN_BACK, DRAWN_BACK, KICKED_IN, KICKED_IN],
};
// a health kit: off the wall, down on the floor and open, and once he has rustled about in it so many points of health a second
const MENDING = { takes: 0.3, lowers: 0.45, opens: 0.65, rustles: 0.45, heals: 18, rummages: 1.4, ahead: 0.44, within: 0.5, gettingThere: 2, reaches: 1.3 };

// balance: a spring on the torso, standing in for the inner ear
const BALANCE_STIFFNESS = 4000;
const BALANCE_DAMPING = 400;
const BALANCE_MAX_TORQUE = 2000;
const FLIPPING_MAX_TORQUE = 6000;
const STEER_GAIN = 14;
const STAYING_GAIN = 8;
const AT_REST = 0.3;
// holds a walk to an even pace, and a crouch in its place, however hard each foot pushes
const WALK_STEER_GAIN = 40;
const GROUND_STEER_FORCE = 800;
const CROUCH_STEER_FORCE = 2400;
const AIR_STEER_FORCE = 160;
const BRACE_GAIN = 25;
// faster than this he would leave the floor
const HOPPING_SPEED = 0.7;
// nobody stands up faster than this, or he takes off, m/s
const STANDING_UP = 1.5;
const HOPPING_GAIN = 80;
const BRACE_MAX_FORCE = 4000;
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
  // what the last round that hit him came out of, when it was his
  shotWith: ItemKind | null = null;
  // what he had when he came, which is all of it
  fullHealth = MAX_HEALTH;
  // bottles on him, and how much of what he has taken is still to work. whatever hurts him takes as much off where it will get him
  painkillers = 0;
  relief = 0;
  // seconds since he put the last one to his mouth
  private swallowed = Infinity;
  action: Action = 'idle';
  attack: AttackState | null = null;
  grounded = true;
  // somebody on his way down to him
  private diver: Stickman | null = null;
  // how much higher he stands than whoever is in front of him, as on stairs
  higher = 0;
  // how far off that is
  private nearest = Infinity;
  // has just turned a blade aside, and not made anything of it yet
  parried = false;
  // how far round he is, radians. 0 is as the world has him, a quarter is facing the viewer
  yaw = 0;
  // and his upper body further than his feet
  twist = 0;
  // where a blade that cuts across has just been, and how far round he was, oldest first
  swept: { from: Point; to: Point; turn: number }[] = [];
  // shift toggles it, and only shift
  running = false;
  // somebody within reach on both sides
  private itching: { kind: AttackKind; for: number } | null = null;
  private surrounded = false;
  // somebody within an arm's length in front of him, and somebody behind
  private lately: string[] = [];
  private flanks: { front: Stickman; back: Stickman; apart: number } | null = null;
  // somebody behind him, and nobody in front
  private stalked = false;
  // by somebody a blade reaches without a doubt
  // over his head, for as long as he has something to swing
  private ceiling = Infinity;
  private shadowed = false;
  // whom his gun is on
  private watched: Stickman | null = null;
  // nothing between him and that head
  private clearShot = false;
  // and nothing for him to dive into
  private clearWay = false;
  // takes every chance to show off
  flair = false;
  slowed = false;
  // and what of him
  private sighted: Spot = 'chest';
  // what an enemy has levelled his pistol at
  sights: Point | null = null;
  // on his way down to hurt somebody, so no somersaults
  hunting = false;
  // jumped straight out of the crouch
  private sprung = false;
  // how far away the nearest one is
  private crowdedBy = Infinity;
  holding: Item | null = null;
  // high is something he does not bend down for
  private reaching: { item: Item; time: number; there: number; high?: boolean; nearest?: number; since?: number } | null = null;
  // kicked up off the floor, on its way to his hand
  private flipped: { item: Item; time: number } | null = null;
  // seconds since down was held, and left to do something about space
  private sinceDown = Infinity;
  private plunge: Plunging | null = null;
  // the floor he was last on
  private leftAt = 0;
  // seconds left in which he takes hold of a ladder as he gets to it
  private snatching = 0;
  // too surprised to do anything, seconds
  private stunned = 0;
  // around here, the latest one last. he reaches for these after all others, so that he gets to each in turn
  private putDown: Item[] = [];
  private handling = 0;
  target: Pose = POSES.idle;
  private actionTime = 0;
  private queued: AttackKind[] = [];
  private queuedFor = 0;
  // the way he was told to hit, even if he is too busy to turn right now
  private queuedSide = 0;
  // the last way he was told to turn, until he has
  private wished = 0;
  private attackCount = 0;
  private getUp: GetUp = GET_UPS.up[0]!;
  // has had enough, and stays down
  beaten = false;
  // whom he has kicked on his way up
  private readonly booted = new Set<Stickman>();
  // seeded, so replays stay identical
  private dice: number;
  private readonly recent = new Map<readonly unknown[], unknown[]>();
  readonly flurry: Flurry;
  private drill: { figure: Stickman; spots: Spot[]; hits: number; idle: number } | null = null;
  // the share of a blow or a bullet that gets through to him
  feels = 1;
  // on his belt
  grenades = 0;
  // up or down past a ladder, while he has one in his hand
  private tossing: Tossing | null = null;
  // since is how long ago he let go of the key
  private lob: { grenade: Grenade | null; time: number; since: number | null } | null = null;
  private fumbling = 0;
  private smashing: { cabinet: Decor; how: keyof typeof SMASHES; time: number; waited: number } | null = null;
  // on his way into one, in it, and with a finger on the button
  private boarding: { elevator: Elevator; waited: number } | null = null;
  riding: Elevator | null = null;
  private pressing: { at: Point; time: number } | null = null;
  private pocketing: { from: Decor | Grenade[] | Keepsake; at: Point; time: number } | null = null;
  // the leg he was shot in
  lame: { side: 'near' | 'far'; drags: boolean } | null = null;
  // where he bleeds from
  private readonly stumps: Exclude<BoneName, 'torso'>[] = [];
  private doubled = false;
  // folded round whatever sent him off, from the front or from behind
  private flung: { way: keyof typeof FLUNG; time: number } | null = null;
  // this time
  private rattled = false;
  private reel: Pose = POSES.hurt;
  private jumping: Jump = JUMPS[0]!;
  private landing: Pose = POSES.land;
  // dead on his feet, and not down yet
  private waltzing = false;
  // how long nothing has happened, seconds
  private bored = 0;
  private fidgeted: Idle | null = null;
  hat: 'hand' | 'head' | null = null;
  // how long it has burnt, seconds
  cigarette: { lit: boolean; burnt: number } | null = null;
  // by the collar, and off his feet
  private slinger: Stickman | null = null;
  private mood: number;
  // which way he is about to go over, if he is
  private toppled = 0;
  // went over by his own doing, and is not up yet
  private blundered = false;
  // which way he is sent, bent double
  private buckled = 0;
  // where his feet are planted during a blow
  private standing: { nearFoot?: number; farFoot?: number } = {};
  // how fast the drawings turn his torso, radians a second
  private turned = 0;
  // where he wants to be going, metres a second
  private heading = 0;
  private sinceShot = Infinity;
  private sinceShove = Infinity;
  // a long gun is at his hip rather than his shoulder
  private hipped = false;
  // how near the closest one in front of him is
  private facedAt = Infinity;
  // somebody comes running at him, and there is no time for anything fancy
  private charged = false;
  // he has fired the last round
  // whom he shot last, and how long ago
  private smoking: { victim: Stickman; time: number } | null = null;
  private unblown = 1;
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
  private hooked = 0;
  private seated = 0;
  private wedged = { x: 0, y: 0, seconds: 0 };
  // the edge he is jumping for, hanging from or on his way over
  private hold: { ledge: Ledge; climb: Climb | Ascent | null; from: Point; tempo: number; fast?: boolean; touched?: Partial<Record<Holding, unknown>> } | null = null;
  // or, no higher than his chest, already on his way up
  private rising: { ledge: Ledge; course: Course; landed: boolean } | null = null;
  private risen: Rise | null = null;
  private sinceHold = Infinity;
  // the ladder he is on, how high his hips belong, and the direction that has been held since he took hold
  rung: { ladder: Ladder; hips: number; off: number; speed: Point; steered: number | null; blow: { kind: LadderBlow; time: number; struck: Set<Stickman> } | null; sliding: number; aim: { figure: Stickman | null; time: number; fires: boolean } | null } | null = null;
  // on his way down through a floor
  private sinks = false;
  // the top of the floor he sinks through
  private sinksFrom = 0;
  private leap: Leap | null = null;
  // on his way through it
  private opening: Opening | null = null;
  private kneels = false;
  private stillTime = 0;
  private downTime = 0;
  private glidTime = 0;
  private pin = { direction: 1, height: 0 };
  private stridePhase = 0;
  // stands with whichever foot was in front
  private stance: Pose = POSES.idle;
  private fallSpeed = 0;
  // 0 walks, 1 runs
  private gait = 0;
  private blend = { from: POSES.idle as Pose, time: 0, seconds: 0 };
  private held: Input = NO_INPUT;
  private found = false;
  // time is how long he has been at it since he got there
  private patient: { kit: HealthKit; from: Point; to: Point; time: number; walked: number } | null = null;
  private showing: { taunt: Taunt & Partial<Idle>; time: number } | null = null;
  private turning: { time: number; round: boolean } | null = null;
  private dragging = false;
  private draggingTime = 0;
  private cramped = false;
  private footing: Footing | null = null;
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
    this.mood = this.dice;
    this.flurry = new Flurry(() => this.pick(LIMITS));
    this.ragdoll = new Ragdoll(world, neck, POSES.idle, group);
  }

  get helpless(): boolean {
    return this.action === 'hurt' || this.action === 'pinned' || this.action === 'held' || this.action === 'down' || this.action === 'rise';
  }

  // nothing touches him on his way down on somebody, or behind the doors of an elevator
  get untouchable(): boolean {
    return this.plunge !== null || this.riding !== null;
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
  shot(spot: Spot, struck: Body, direction: number, around: Surroundings, power = 1, harm = BULLETS[spot].damage * power * (spot === 'head' ? 1 : this.feels)): void {
    // the one who has hold of him decides when he falls
    if (this.untouchable || (this.captivity && this.captivity.beat < this.captivity.plan.beats.length - 1)) return;
    if (this.floored) return this.trodden({ ...BULLETS[spot], damage: harm, launch: SHOT_LYING }, direction);
    const running = Math.abs(this.ragdoll.velocity().x) > TRIPPING_SPEED;
    if (spot === 'leg') this.lame = { side: this.ragdoll.legOf(struck)!, drags: this.roll() < 0.5 };
    this.ragdoll.numb = this.lame?.side ?? null;
    const blow = BULLETS[spot], [away, up] = blow.launch, blast = Math.max(1, power);
    // the next bullet of a burst only makes up for what he has lost
    const push = away * blast, speed = direction * this.ragdoll.velocity().x;
    this.hurt({ ...blow, damage: harm, launch: [Math.max(0, Math.min(push, Math.max(push, SHOT_SPEED) - speed)), up + (blast - 1) * BLAST_LIFT], knockdown: blow.knockdown || power > BLASTING || (spot === 'leg' && running), shot: spot === 'chest' && power <= BLASTING }, direction, around);
  }

  // his own fault: funny, and never the end of him
  blunder(blow: Blow, direction: number, around: Surroundings): void {
    this.hurt({ ...blow, damage: this.bearable(blow.damage) }, direction, around);
    this.blundered = true;
  }

  // all of it down to half of his health, and from there less and less the nearer he gets to the least it leaves him
  private bearable(damage: number): number {
    const half = this.fullHealth * BLUNDERING.half, least = this.fullHealth * BLUNDERING.least, above = Math.min(damage, Math.max(0, this.health - half));
    const left = Math.max(0, this.health - above - least), share = left / (half - least);
    return above + left - left / (1 + share * (damage - above) / (half - least));
  }

  // y is how high it hit him, if that matters
  hurt({ damage, launch: [away, up], spin, knockdown: floors, pins, doubles = false, topples = false, rocks = false, buckles = false, shot = false, flings = false }: Blow, direction: number, around: Surroundings, y = Infinity): void {
    if (this.untouchable) return;
    if (!shot) this.shotWith = null;
    this.blundered = false;
    this.stunned = 0;
    // nobody reels without a floor under him
    const knockdown = floors || this.action === 'air' || this.hold !== null || this.rung !== null || this.rising !== null;
    if (this.action === 'down' && this.ragdoll.lying) return;
    // halfway up is up
    if (this.ragdoll.lying) {
      this.ragdoll.unlie();
      this.unwind();
    }
    this.health = Math.max(0, this.health - damage);
    this.rattled ||= floors || damage >= HARD_KNOCK;
    // too busy to let go
    if (this.rung?.blow && !this.dead) return;
    // already on his way over, and nothing short of a real knock changes that
    if (this.toppled && this.action === 'hurt' && !knockdown && !this.dead) return this.ragdoll.launch(direction * away, up, 0);
    // with one on either side there is always somebody hitting him, and he would never get to it
    if (this.attack?.strikes[0]?.move.touches && this.action !== 'down' && !floors && !this.dead) return;
    const standing = this.upright && this.ragdoll.lost.length === 0;
    this.interrupt();
    this.waltzing = false;
    this.doubled = doubles;
    this.toppled = topples ? direction : 0;
    this.rocked = rocks ? direction : 0;
    const low = y < this.ragdoll.end('torso', 'start').y - BODY_BLOW;
    this.reel = this.vary(low ? BODY_REELS : HEAD_REELS, this.reel);
    const falls = knockdown || this.dead || this.action === 'down';
    this.buckled = buckles && low && !falls && y > this.ragdoll.end('nearShin', 'start').y ? direction : 0;
    if (this.buckled) this.ragdoll.dent(direction * DENT_SPEED);
    this.ragdoll.launch(direction * away, up, -direction * spin);
    if (!falls) return this.enter('hurt', 0.05);
    this.letGo(around);
    if (shot && this.dead && standing && this.roll() < WALTZING.chance) {
      this.waltzing = true;
      return this.enter('hurt', 0.1);
    }
    if (pins) {
      this.pin = { direction, height: this.ragdoll.floor().height + STANDING_HIPS + PIN_LIFT };
      this.ragdoll.tense(PINNED_TENSION);
      return this.enter('pinned', 0.08);
    }
    this.fall();
    if (flings) this.flung = { way: direction === this.ragdoll.facing ? 'back' : 'front', time: 0 };
  }

  private interrupt(): void {
    this.boarding = this.pressing = null;
    this.attack = this.reaching = this.smashing = this.flipped = this.turning = this.showing = this.captor = this.leap = this.plunge = null;
    this.packUp();
    this.release();
    this.ragdoll.swinging = [];
    this.ragdoll.dropping = false;
    this.queued = [];
  }

  // what this blow turns into, if it is the start of something longer. every stab is
  private get upright(): boolean {
    return this.grounded && !this.crouching && !this.legless && !this.ragdoll.lying && ['idle', 'walk', 'hurt'].includes(this.action);
  }

  // on his feet and nobody's business but his own
  get solid(): boolean {
    return this.upright && !this.dead && !this.attack?.duel && !this.riding;
  }

  get takingOff(): boolean {
    return this.action === 'air' && this.actionTime < TAKING_OFF;
  }

  // with his weight on his own feet, whatever he is up to, or whirling, or he would end up perched on somebody
  get afoot(): boolean {
    return (AFOOT.includes(this.action) || (this.action === 'air' && this.attack?.strikes[0]!.move.turns !== undefined)) && !this.dead && !this.attack?.duel;
  }

  duelWith(foe: Stickman, { kind, move, weapon }: Strike, lethal: boolean, headroom: number): Duel | null {
    const flying = this.action === 'air' && kind === 'heavyKick' && move.aloft !== undefined && !this.holding;
    if (flying && foe.upright && foe.ragdoll.facing !== this.ragdoll.facing && FLYING_KICKS.includes(move)) return headroomFor(BLACK_WIDOW) < headroom && this.ragdoll.velocity().y > LATCHING_FALL && this.roll() < LATCHING_CHANCE ? BLACK_WIDOW : null;
    if (!this.upright || !foe.upright || Math.abs(foe.ragdoll.centre().x - this.ragdoll.centre().x) > DUEL_DISTANCE) return null;
    if (move.thrusts) return this.pick(lethal ? SWORD_KILLS : SKEWERS, plan => headroomFor(plan) < headroom);
    const faced = foe.ragdoll.facing !== this.ragdoll.facing;
    if (weapon === 'sword' && lethal && faced && !move.round && foe.ragdoll.lost.length === 0 && this.roll() < CLEAVING_CHANCE) return this.pick(SWORD_CLEAVES);
    // nor with a kick going alongside it
    if (!lethal || !faced || limbOf(kind) === 'leg' || this.attack?.strikes.some(one => limbOf(one.kind) === 'leg') || move.round || (weapon && !isGun(weapon) && !isClub(weapon)) || this.holding?.spent) return null;
    // hands only reach somebody on the same step, which may be under one foot of his only
    const stands = (one: Stickman): number => one.feet().y + Math.max(0, one.ragdoll.clearance());
    if (!isGun(this.holding?.kind) && Math.abs(stands(this) - stands(foe)) > SLOPE.least) return null;
    // much closer than it begins, and he is hauled back through it
    const apart = Math.abs(foe.ragdoll.centre().x - this.ragdoll.centre().x), room = (plan: Duel): boolean => plan.beats[0]!.gap - apart < CLOSER_THAN_BEGUN;
    const suits = (plan: Duel): boolean => room(plan) && headroomFor(plan) < headroom && !(plan.unarmed && foe.holding) && !(plan.gory && foe.ragdoll.lost.length > 0) && (roundsFor(plan) <= (this.holding?.rounds ?? 0) || !isGun(this.holding?.kind));
    // one that suits, or none at all
    const plans = killsWith(this.holding?.kind ?? null);
    return this.roll() < FINISHING_CHANCE && plans.some(suits) ? this.pick(plans, suits) : null;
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
    foe.captured(this, stabs ? dealt.damage * (plan.shallow ? SHALLOW : 1) : Math.max(0, Math.min(plan.damage ?? Infinity, foe.health - 1)), around);
    if (second) {
      const { facing } = this.ragdoll, apart = facing * (second.ragdoll.end('torso', 'end').x - victim.x);
      this.attack!.duel.second!.x = victim.x + facing * Math.max(SKEWERED_APART.min, Math.min(SKEWERED_APART.max, apart));
      second.captured(this, dealt.damage, around);
    }
    // straight before it goes in
    if (stabs) this.holding!.settle(90, false, Infinity);
    this.startBeat(this.attack!.duel, around);
  }

  // puts his blade into somebody on the floor. he stays where he lies until it is over
  private finishOff(plan: Duel, foe: Stickman): void {
    const { torso } = foe.ragdoll.bodies, at = plan.floored === 'head' ? foe.ragdoll.bodies.head.getPosition() : plan.floored === 'neck' ? foe.ragdoll.end('torso', 'start') : foe.ragdoll.spine(0.35);
    this.turning = this.chain = null;
    this.enter('idle', 0.1);
    Object.assign(this.attack!, { phase: 'strike', foe, duel: { plan, foe, wound: torso.getLocalPoint(new Vec2(at.x, at.y)).clone(), x: at.x, dealt: plan.end as Blow, beat: 0, time: 0, from: plan.beats[0]!.tip ?? 0, second: null } });
    foe.captor = this;
    this.startBlend(0.1);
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

  get crouchedFor(): number {
    return this.crouching ? this.actionTime : 0;
  }

  // somebody is finishing him off
  get doomed(): boolean {
    return this.captivity !== null && (this.dead || this.floored);
  }

  // hanging from an edge, on his way over it, or on a ladder
  get clinging(): boolean {
    return this.action === 'hang' || this.action === 'climb' || this.rung !== null;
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
    if (beat.rips) {
      duel.foe.sever(beat.rips, this.ragdoll.facing, around, 'torn');
      this.wieldLimb(duel);
    }
    if (beat.gore) this.spill(duel, beat.gore, around);
    if (beat.points) this.attack!.mark = { figure: duel.foe, spot: beat.points };
    if (beat.leaps) {
      this.ragdoll.addVelocity(0, beat.leaps - this.ragdoll.velocity().y);
      around.emit({ kind: 'jump', ...this.feet(), strength: beat.leaps });
      this.enter('air', blend);
    }
    if (beat.does) for (const victim of beat.does === 'through' || beat.does === 'out' ? victimsOf(duel) : [duel]) this.perform(beat.does, victim, around);
  }

  private spill({ foe }: DuelState, what: Gore, { emit }: Surroundings): void {
    const { ragdoll } = foe, { facing } = this.ragdoll, chest = point(foe.aimPoint('chest')), hand = point(this.ragdoll.end('nearForearm', 'end'));
    const at = { pierce: chest, withdraw: chest, heartbeat: hand, crush: hand, snap: ragdoll.waist(), clank: ragdoll.waist(), thud: chest }[what as string] ?? point(ragdoll.bodies.head.getPosition());
    emit({ kind: 'gore', what, ...at, strength: 0 });
    for (const [x, y] of SPILLS[what] ?? []) emit({ kind: 'bleed', x: at.x + Math.sign(x) * facing * LIMB_RADIUS, y: at.y, spray: { x: facing * x, y }, strength: 0 });
  }

  // what came off him so far, wherever it is held
  private wieldLimb(duel: DuelState): void {
    const { foe, plan, time } = duel, beats = beatsOf(plan), { limb, seconds } = beatOf(duel), torn = beats.slice(0, duel.beat + 1).find(({ rips }) => rips)?.rips;
    if (!limb || !torn) return;
    const { angle, by, grip = 'end' } = limb, before = beats[duel.beat - 1]?.limb, t = eased(clamp01(time / seconds)), from = before && before.by === by ? before.angle : by ? 180 - (before?.angle ?? angle) : angle;
    const { ragdoll } = by ? foe : this, hand = point(ragdoll.end('nearForearm', 'end'));
    foe.ragdoll.wield(torn, hand, from + (angle - from) * t, grip, ragdoll.facing, ragdoll.bodies.nearForearm.getLinearVelocityFromWorldPoint(hand));
  }

  // how many times its size the head of somebody in the wrong hands is
  get headache(): number {
    const duel = this.captivity;
    if (!duel) return 1;
    const beat = beatOf(duel), from = beatsOf(duel.plan)[duel.beat - 1]?.swells ?? 1;
    return from + ((beat.swells ?? 1) - from) * eased(clamp01(duel.time / beat.seconds));
  }

  // the limb he has through somebody, until it is out again
  get buried(): 'arm' | 'leg' | null {
    const duel = this.attack?.duel, beats = duel && beatsOf(duel.plan);
    return (duel && (beats![duel.beat]?.impales ?? beats![duel.beat - 1]?.impales)?.with) ?? null;
  }

  // how much bigger than at rest the heart in his hand is
  get heart(): number | null {
    const duel = this.attack?.duel, beat = duel && beatOf(duel), thump = (time: number): number => time < 0 ? 0 : Math.exp(-time * 12);
    return beat?.heart ? beat.gore === 'heartbeat' ? 1 + 0.6 * thump(duel!.time) + 0.4 * thump(duel!.time - LUB_DUB) : 1 : null;
  }

  // the hose is in somebody's mouth
  get hosing(): boolean {
    return Boolean(this.attack?.duel && beatOf(this.attack.duel).hose);
  }

  // where his fist, knee or foot is nearest the man, however he lies
  private struck(foe: Stickman): Point {
    const ends = (['nearForearm', 'farForearm', 'nearThigh', 'farThigh', 'nearFoot', 'farFoot'] as const).map(bone => this.ragdoll.end(bone, 'end'));
    const spine = Array.from({ length: 11 }, (_, i) => foe.ragdoll.spine(i / 10));
    const gap = (at: Point): number => Math.min(...ends.map(end => distanceTo(end, at)));
    return spine.reduce((best, at) => gap(at) < gap(best) ? at : best);
  }

  private perform(deed: Deed, { foe, wound }: Victim, around: Surroundings): void {
    const { emit } = around;
    if (deed === 'fire') return this.shoot(this.attack!, around);
    if (deed === 'whip') return emit({ kind: 'hit', attack: 'heavyPunch', weapon: this.holding!.kind, material: 'flesh', thrown: true, ...point(this.holding!.muzzle()), strength: 0 });
    if (deed === 'bonk') return emit({ kind: 'hit', attack: 'lightPunch', weapon: this.holding!.kind, material: 'flesh', thrown: false, ...point(foe.ragdoll.bodies.head.getPosition()), strength: 0 });
    if (deed === 'rack') return emit({ kind: 'rack', ...point(this.holding!.position()), strength: 0 });
    if (deed === 'crackle') return emit({ kind: 'whipcrack', ...point(foe.ragdoll.end('nearFoot', 'end')), strength: 0 });
    if (deed === 'knee') foe.noseBleeds = NOSEBLEED_SECONDS;
    const { facing } = this.ragdoll, body = foe.ragdoll.bodies, at = point(deed === 'through' || deed === 'out' ? body.torso.getWorldPoint(wound) : deed === 'crack' || deed === 'knee' ? body.head.getPosition() : deed === 'punch' ? this.struck(foe) : deed === 'boot' ? foe.bodyAt(this.ragdoll.end('nearFoot', 'start').y) : body.torso.getPosition());
    if (deed === 'through') emit({ kind: 'stab', direction: facing, out: false, x: at.x + facing * LIMB_RADIUS, y: at.y, strength: 0 });
    if ((foe.floored || beatOf(this.attack!.duel!).spike) && (deed === 'through' || deed === 'out')) emit({ kind: 'bleed', ...at, spray: SPRAY, strength: 0 });
    if (deed === 'through' && foe.floored) foe.trodden({ ...DROPS, damage: this.attack!.duel!.plan.damage ?? foe.health, launch: [0, 1] }, facing);
    if (deed === 'through') return;
    if (deed === 'out') emit({ kind: 'stab', direction: -facing, out: true, x: at.x - facing * LIMB_RADIUS, y: at.y, strength: 0 });
    else if (deed === 'slam') {
      emit({ kind: 'land', x: at.x, y: foe.ragdoll.floor().height, strength: SLAMMED, material: foe.ragdoll.floor().material });
      emit({ kind: 'impact', ...at, strength: SLAMMED, material: 'flesh' });
    } else if (deed === 'slash') emit({ kind: 'swing', attack: 'heavyPunch', weapon: 'sword', round: true, ...at, strength: 0 });
    else emit({ kind: 'hit', attack: deed === 'punch' ? 'lightPunch' : deed === 'crack' ? 'heavyPunch' : 'heavyKick', weapon: null, material: 'flesh', thrown: deed === 'crack', ...(deed === 'knee' && { spot: 'head' as const }), ...at, strength: 0 });
  }

  private advanceDuel(duel: DuelState, dt: number, around: Surroundings): void {
    const { foe, plan } = duel, before = duel.time;
    duel.time += dt;
    const released = duel.beat >= plan.beats.length;
    if (!released && foe.captivity !== duel) return this.disengage();
    if (!released && duel.second && duel.second.foe.captivity !== duel) duel.second = null;
    this.wieldLimb(duel);
    const beat = beatOf(duel);
    if (this.action === 'air' && this.airborneTime === 0 && this.ragdoll.velocity().y < 0.5) {
      around.emit({ kind: 'land', ...this.feet(), strength: this.fallSpeed, material: this.ragdoll.floor().material });
      this.enter('idle', 0.05);
    }
    if (beat.moves) for (const victim of victimsOf(duel)) victim.x += this.ragdoll.facing * beat.moves * dt / beat.seconds;
    if (!released && !plan.floored) this.makeRoom(duel, gapOf(duel), dt);
    if ((beat.blade !== undefined || beat.spike) && Math.floor(duel.time / DRIP_SECONDS) > Math.floor(before / DRIP_SECONDS)) for (const { foe: { ragdoll }, wound } of victimsOf(duel)) around.emit({ kind: 'bleed', ...point(ragdoll.bodies.torso.getWorldPoint(wound)), strength: 0 });
    if (duel.time < beat.seconds && !this.arrived(duel, beat)) return;
    const off = Math.abs(duel.x - this.ragdoll.facing * beat.gap - this.ragdoll.end('torso', 'end').x);
    if (plan.floored && duel.beat === 0 && off > THERE.distance && duel.time < THERE.seconds) return;
    // his leg may have a long way to go
    if (!released && plan.beats[duel.beat + 1]?.does === 'boot' && duel.time < beat.seconds + BOOTING.seconds) {
      const heel = this.ragdoll.end('nearFoot', 'start');
      if (distanceTo(foe.bodyAt(heel.y), heel) > BOOTING.reach) return;
    }
    // nor does a cut that has not got there yet
    if (beat.cuts && !this.arrived(duel, beat) && duel.time < beat.seconds + CUTTING_LATE) return;
    duel.from = beat.blade ?? beat.tip ?? duel.from;
    duel.time = 0;
    if (duel.beat === plan.beats.length - 1) this.finish(duel, around);
    if (duel.beat === beatsOf(plan).length - 1) {
      if (!plan.rolls) return this.disengage();
      this.attack = null;
      return this.rollOut(plan.rolls);
    }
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
      const last = plan.beats.at(-1)!.barrel;
      if (last) this.attack!.mark = { figure: foe, spot: plan.obliterates || last.at === 'chin' ? 'head' : 'chest', at: this.under(this.attack!.duel!) };
      if (last?.at === 'chin') around.emit({ kind: 'bleed', ...point(foe.ragdoll.bodies.head.getPosition()), spray: { x: 0, y: 4 }, strength: 0 });
      this.shoot(this.attack!, around);
      // a miss is no way out
      if (!foe.dead && plan.floored) foe.trodden({ ...DROPS, damage: foe.health }, facing);
      else if (!foe.dead) foe.hurt({ ...DROPS, damage: foe.health }, facing, around);
      if (plan.obliterates) foe.obliterate(facing, around);
      this.smoking = { victim: foe, time: 0 };
      this.attack!.mark = null;
      return;
    }
    if (plan.floored) {
      if (!plan.beheads) return;
      foe.trodden({ ...DROPS, damage: foe.health }, facing);
      return foe.sever('head', facing, around);
    }
    const { end } = plan, falls: Blow = { ...dealt, launch: [2.4, 1.6] };
    // first, so his legs are not sent off with him
    if (plan.halves) foe.halve(around, plan.snaps && -facing);
    foe.hurt({ ...(plan.skewers && dealt.knockdown ? falls : end), damage: plan.skewers || (plan.damage && foe.health > 1) ? 0 : foe.health }, facing, around);
    // he dies of the stab alone, but goes down whenever the first one does
    const second = other?.foe;
    second?.hurt({ ...(plan.skewers && !dealt.knockdown && !second.dead ? end : plan.beheads || plan.skewers ? DROPS : end), damage: 0 }, facing, around);
    if (plan.beheads) foe.sever('head', facing, around, this.holding && isClub(this.holding.kind) ? 'knocked' : undefined);
    plan.severs?.forEach((bone, i) => {
      foe.sever(bone, i % 2 === 0 ? facing : -facing, around);
      foe.ragdoll.drop(bone, new Vec2(facing * CRUMBLES[i]!, 0.4));
    });
    if (plan.obliterates) {
      const head = point(foe.ragdoll.bodies.head.getPosition());
      foe.obliterate(facing, around);
      if (this.holding?.kind === 'extinguisher') for (let i = 0; i < POWDER.puffs; i++) around.emit({ kind: 'foam', ...head, drift: { x: Math.cos(i * 2.4) * POWDER.speed, y: Math.sin(i * 2.4) * POWDER.speed + 0.6 }, strength: 0 });
    }
    if (plan.sounds) around.emit({ kind: 'hit', attack: plan.sounds, weapon: this.holding && isClub(this.holding.kind) ? this.holding.kind : null, material: 'flesh', thrown: true, combo: plan.name, ...(plan.beats.at(-1)!.does === 'knee' ? point(this.ragdoll.end('nearShin', 'start')) : foe.bodyAt(this.ragdoll.end(limbOf(plan.sounds) === 'leg' ? 'nearFoot' : 'nearForearm', 'end').y)), strength: 0 });
  }

  private disengage(): void {
    this.unwind();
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
    if (beat.tip !== undefined) goal = this.bearingDown(goal, duel, beat);
    if (beat.spike) goal = this.holdingUp(goal, duel, beat.spike);
    if (beat.barrel) {
      const { x, y } = this.under(duel);
      goal = reachFor(goal, ragdoll, 'near', 'arm', { x: x - facing * beat.barrel.back, y: (beat.barrel.at ? y : ragdoll.floor().height) + beat.barrel.up });
    }
    const jabs = beat.jabs ?? (beat.fist && 'near');
    if (jabs) goal = reachFor(goal, ragdoll, jabs, 'arm', foe.aimPoint('chest'));
    if (beat.hands === 'wrists') goal = reachFor(reachFor(goal, ragdoll, 'near', 'arm', foe.ragdoll.end('nearForearm', 'end')), ragdoll, 'far', 'arm', foe.ragdoll.end('farForearm', 'end'));
    else if (beat.hands) {
      const { x, y } = beat.hands === 'ankle' ? foe.ragdoll.end('nearShin', 'end') : beat.hands === 'head' ? foe.ragdoll.bodies.head.getPosition() : beat.hands === 'wrist' ? foe.ragdoll.end('nearForearm', 'end') : foe.ragdoll.end('torso', 'start');
      goal = reachFor(reachFor(goal, ragdoll, 'near', 'arm', { x: x - facing * HEAD_RADIUS / 2, y: y - HEAD_RADIUS / 2 }), ragdoll, 'far', 'arm', { x: x + facing * HEAD_RADIUS / 2, y: y + HEAD_RADIUS / 2 });
    }
    if (beat.impales) {
      // straight on through, from wherever that limb is attached
      const { x, y } = foe.aimPoint('chest'), root = ragdoll.end('torso', beat.impales.with === 'arm' ? 'start' : 'end'), on = 1 + beat.impales.past / Math.hypot(x - root.x, y - root.y);
      goal = reachFor(goal, ragdoll, 'near', beat.impales.with, { x: root.x + (x - root.x) * on, y: root.y + (y - root.y) * on });
    }
    if (beat.touches) {
      const { x, y } = foe.ragdoll.bodies.head.getPosition();
      goal = reachFor(goal, ragdoll, 'far', 'arm', { x: x - facing * (HEAD_RADIUS + LIMB_RADIUS), y: y + (beat.touches === 'brow' ? HEAD_RADIUS / 2 : -HEAD_RADIUS / 3) });
    }
    if (beat.foot) {
      const { x, y } = foe.floored ? foe.underfoot(duel.x - facing * (beat.foot === true ? BOOT_ASIDE : beat.foot)) : foe.bodyAt(foe.ragdoll.end('torso', 'end').y + BELLY);
      goal = reachFor(goal, ragdoll, 'near', 'leg', foe.floored ? { x, y: y + 2 * LIMB_RADIUS } : { x: x - facing * 2 * LIMB_RADIUS, y });
    }
    if (beat.points && mark) goal = this.holding?.fore() ? this.levelled(goal, true) : this.pointAt(mark, goal);
    return goal;
  }

  // what the barrel is pointed at
  private under(duel: DuelState): Point {
    const { foe, plan } = duel, at = (duel.beat < plan.beats.length ? beatOf(duel) : plan.beats.at(-1)!).barrel?.at;
    if (at) return at === 'chin' ? point(foe.ragdoll.bodies.head.getPosition()) : foe.ragdoll.waist();
    return foe.aimPoint(plan.floored === 'head' ? 'head' : 'chest');
  }

  // both hands on the hilt, right above the wound, unless he has his back to it
  private bearingDown(goal: Pose, { foe, plan, wound, from, time }: DuelState, { tip, seconds }: Beat): Pose {
    const { length, grip } = ITEMS.sword, { x } = foe.ragdoll.bodies.torso.getWorldPoint(wound), t = clamp01(time / seconds);
    const hilt = { x, y: this.ragdoll.floor().height + length / 2 + grip + from + (tip! - from) * t * t * (3 - 2 * t) };
    const near = reachFor(goal, this.ragdoll, 'near', 'arm', hilt);
    return plan.oneHanded ? near : reachFor(near, this.ragdoll, 'far', 'arm', { x, y: hilt.y + OTHER_HAND });
  }

  // on its way there from where the last beat left it
  private spikeOf({ plan, beat, time }: DuelState, spike: NonNullable<Beat['spike']>): NonNullable<Beat['spike']> {
    const from = beatsOf(plan)[beat - 1]?.spike ?? spike, t = eased(clamp01(time / beatsOf(plan)[beat]!.seconds));
    return { depth: from.depth + (spike.depth - from.depth) * t, angle: from.angle + (spike.angle - from.angle) * t };
  }

  // the hilt below the wound, wherever the blade points
  private holdingUp(goal: Pose, duel: DuelState, spike: NonNullable<Beat['spike']>): Pose {
    const { depth, angle } = this.spikeOf(duel, spike), { x, y } = duel.foe.ragdoll.bodies.torso.getWorldPoint(duel.wound), along = { x: this.ragdoll.facing * Math.sin(angle * Math.PI / 180), y: -Math.cos(angle * Math.PI / 180) };
    const hilt = (back: number): Point => ({ x: x - along.x * (depth + back), y: y - along.y * (depth + back) }), near = reachFor(goal, this.ragdoll, 'near', 'arm', hilt(0));
    return duel.plan.oneHanded ? near : reachFor(near, this.ragdoll, 'far', 'arm', hilt(OTHER_HAND));
  }

  // a blade in somebody keeps its angle, whatever the arm does
  private duelWrist(beat: Beat): number | null {
    if (beat.blade !== undefined || beat.tip !== undefined) return (beat.tip === undefined ? 0 : IN_LINE) - wrapped(this.ragdoll.pose().nearForearm);
    if (beat.club !== undefined) {
      const { plan, beat: at, time } = this.attack!.duel!, from = beatsOf(plan)[at - 1]?.club ?? beat.club;
      return from + (beat.club - from) * eased(clamp01(time / beat.seconds)) + IN_LINE - this.ragdoll.pose().nearForearm;
    }
    if (beat.spike) return this.spikeOf(this.attack!.duel!, beat.spike).angle + IN_LINE - this.ragdoll.pose().nearForearm;
    if (this.holding?.kind === 'sword') return IN_LINE;
    if (beat.barrel) {
      const at = this.under(this.attack!.duel!), hand = this.ragdoll.end('nearForearm', 'end');
      // past straight down it goes on, rather than all the way round
      return IN_LINE + wrapped(Math.atan2(at.y - hand.y, this.ragdoll.facing * (at.x - hand.x)) * 180 / Math.PI - IN_LINE) - wrapped(this.ragdoll.pose().nearForearm);
    }
    return beat.points && this.holding?.fore() ? this.shouldering() : null;
  }

  // the other half
  private suffering(duel: DuelState): Pose {
    const beat = beatOf(duel), { ragdoll } = this;
    if (!beat.clutches || ragdoll.facing === this.captor!.ragdoll.facing) return beat.theirs;
    const { x, y } = ragdoll.bodies.torso.getWorldPoint(this.wound!.wound), ahead = (reach: number): Point => ({ x: x + ragdoll.facing * reach, y });
    return reachFor(reachFor(beat.theirs, ragdoll, 'near', 'arm', ahead(0.1)), ragdoll, 'far', 'arm', ahead(0.17));
  }

  // stays folded for a moment, and then he is a rag doll like everybody else
  private fly(dt: number): void {
    const { way, time } = this.flung!;
    if (time > FLUNG_SECONDS || this.ragdoll.lying) {
      this.flung = null;
      this.ragdoll.tense(LIMP);
      return this.ragdoll.slacken();
    }
    this.flung!.time += dt;
    this.ragdoll.tense(FLUNG_TENSION * (1 - time / FLUNG_SECONDS) + LIMP);
    this.ragdoll.drive(FLUNG[way], dt);
  }

  private fall(): void {
    this.flung = null;
    this.waltzing = false;
    this.ragdoll.tense(LIMP);
    this.ragdoll.slacken();
    this.ragdoll.grip(true);
    this.enter('down', 0);
  }

  // loses an arm, a leg or his head, and bleeds from then on
  obliterate(direction: number, { emit }: Surroundings): void {
    emit({ kind: 'burst', ...point(this.ragdoll.bodies.head.getPosition()), strength: direction });
    this.ragdoll.burst();
    this.stumps.push('head');
  }

  sever(bone: Exclude<BoneName, 'torso'>, direction: number, around: Surroundings, how?: Severing): void {
    const at = this.ragdoll.end(bone, 'start');
    const kind = bone === 'head' ? 'head' : /arm$/i.test(bone) ? 'arm' : 'leg', clutched = bone === (this.holding?.arm ?? 'nearForearm') ? this.holding : null;
    const [away, up, spin] = SEVERED[clutched ? 'armed' : kind];
    if (kind === 'arm' && !clutched) this.letGo(around);
    // down the stairs, rather than into the next step
    const { x, y } = this.ragdoll.end('torso', 'end'), way = kind === 'leg' && around.floorAt(x + direction * STAIRWARD.ahead, y) - this.ragdoll.floor().height > STAIRWARD.rise ? -direction : direction;
    this.ragdoll.sever(bone, way * away, up, -way * spin);
    if (clutched) {
      clutched.goWith(this.ragdoll);
      this.holding = this.emptied = null;
    }
    this.stumps.push(bone);
    around.emit({ kind: 'sever', bone, ...point(at), ...(how && { how }), strength: 0 });
    if (this.legless && !this.captivity && this.action !== 'down' && this.action !== 'pinned') this.hurt(COLLAPSE, direction, around);
  }

  // by hand legs is which way they go on their own, after a blade they stand there
  halve(around: Surroundings, legs?: number): void {
    this.ragdoll.halve(legs !== undefined);
    if (legs) this.ragdoll.kickAway(legs);
    this.gushing = GUSHING_SECONDS;
    around.emit({ kind: 'sever', bone: 'torso', ...point(this.ragdoll.waist()), ...(legs !== undefined && { how: 'torn' as const }), strength: 0 });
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
    if (this.roll() > LIMB_CHANCE) return null;
    const { lost, bodies } = this.ragdoll, left = CUTTABLE.filter(name => !lost.includes(name));
    const off = (name: BoneName): number => Math.hypot(bodies[name].getPosition().x - x, bodies[name].getPosition().y - y);
    const inTheWay = left.filter(name => touches(bodies[name]) || off(name) < CUTTING_WIDTH);
    if (inTheWay.length > 0) return inTheWay[Math.floor(this.roll() * inTheWay.length)]!;
    return left.length > 0 ? left.reduce((a, b) => off(b) < off(a) ? b : a) : null;
  }

  // the leg nearest to there
  legUnder({ x, y }: Point): Exclude<BoneName, 'torso'> | null {
    const { lost, bodies } = this.ragdoll, off = (name: BoneName): number => Math.hypot(bodies[name].getPosition().x - x, bodies[name].getPosition().y - y);
    return LEG_BONES.filter(name => !lost.includes(name)).sort((a, b) => off(a) - off(b))[0] ?? null;
  }

  // from where his nose would have been
  private bleedNose(dt: number, { emit }: Surroundings): void {
    const before = this.noseBleeds;
    this.noseBleeds = Math.max(0, before - dt);
    if (Math.floor(before / SPURT_SECONDS) === Math.floor(this.noseBleeds / SPURT_SECONDS)) return;
    const { facing, bodies: { head } } = this.ragdoll, nose = head.getWorldPoint(new Vec2(facing * HEAD_RADIUS, 0)), out = head.getWorldVector(new Vec2(facing, 0)), force = NOSE_SPEED * before / NOSEBLEED_SECONDS;
    emit({ kind: 'bleed', ...point(nose), spray: { x: out.x * force, y: out.y * force + 1 }, strength: 0 });
  }

  // whoever has hold of him says when it is over
  private spurt(dt: number, { emit }: Surroundings): void {
    if (Math.floor(this.actionTime / STUMP_SECONDS) === Math.floor((this.actionTime - dt) / STUMP_SECONDS)) return;
    for (const bone of this.stumps) emit({ kind: 'bleed', ...point(this.ragdoll.stump(bone)), spray: { x: this.ragdoll.facing * 1.2, y: 1.2 + Math.sin(this.actionTime * 20) * 0.6 }, strength: 0 });
  }

  private bleed(dt: number, around: Surroundings): void {
    this.bleedNose(dt, around);
    this.gush(dt, around);
    this.ragdoll.buckle(dt);
    if (this.stumps.length > 0 && this.captivity) return this.spurt(dt, around);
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

  update(told: Input, dt: number, around: Surroundings): void {
    if (this.riding) {
      const steer = told.left === told.right ? 0 : told.left ? -1 : 1;
      // he turns on the spot, and comes out that way
      if (steer !== 0 && steer !== this.ragdoll.facing) this.turnInside(steer);
      // and turns round from the back of it as soon as he is in
      this.yaw -= clamp(wrapped(this.yaw * 180 / Math.PI) * Math.PI / 180, UNWINDING / 3 * dt);
      this.held = { ...told };
      return;
    }
    this.stunned = Math.max(0, this.stunned - dt);
    this.ease(dt);
    // nothing breaks off a dive halfway through the wall
    const input = this.stunned > 0 ? NO_INPUT : this.opening ? { ...NO_INPUT, left: told.left, right: told.right } : told, downPressed = input.down && !this.held.down;
    const jumpPressed = input.up && !this.held.up;
    const interactPressed = input.interact && !this.held.interact;
    this.actionTime += dt;
    // what else of him is in the ground by then, rock next to the shaft, he is pushed out of
    if (this.sinks && (!this.ragdoll.embedded || this.ragdoll.highest() < this.sinksFrom - OUT_BELOW)) this.release();
    this.wear(around);
    this.slowTime(around);
    this.burn(dt, around);
    // through whatever he goes through himself
    if (this.holding) this.holding.passes = Boolean(this.attack?.duel) || this.scaling || this.ragdoll.ghost;
    this.holding?.weigh(this.scaling ? WEIGHS_ON_WALL : 1);
    if (this.toppled && this.action === 'hurt' && this.actionTime >= LIFTED_SECONDS && this.actionTime - dt < LIFTED_SECONDS) around.emit({ kind: 'cry', ...point(this.ragdoll.bodies.head.getPosition()), strength: 0 });
    this.advanceBreath(dt);
    this.advanceYaw(dt);
    this.bleed(dt, around);
    if (this.dead && this.action === 'down') this.letGo(around);
    if (this.action === 'held' && !this.captivity) {
      if (this.dead) this.hurt(COLLAPSE, -this.ragdoll.facing, around);
      else this.enter('hurt', 0.1);
    }
    if (!this.guard) for (const [key, side] of [['left', -1], ['right', 1]] as const) if (input[key] && !this.held[key]) this.wished = side;
    // what he is told while he reels, he does as soon as he can, and sooner with one of them on either side
    const wish = this.action === 'hurt' && !this.guard ? ATTACK_KINDS.find(kind => input[kind] && !this.held[kind]) : undefined;
    if (wish) this.itching = { kind: wish, for: 0 };
    if (this.itching && (this.itching.for += dt) > ITCHING_SECONDS) this.itching = null;
    if (this.itching && this.action === 'hurt' && this.flanks && !this.toppled && !this.dead && this.actionTime > BREAKING_OUT) this.enter('idle', 0.06);
    if (this.helpless && !this.recover(input, dt, around)) {
      this.held = { ...input };
      return;
    }
    this.queuedFor += dt;
    if (this.action !== 'air') this.climbs = 0;
    this.sinceHold += dt;
    this.sinceShot += dt;
    this.sinceShove += dt;
    const racks = this.holding && !this.holding.spent ? ITEMS[this.holding.kind].fires?.racks : undefined;
    if (racks !== undefined && this.sinceShot >= racks && this.sinceShot - dt < racks) around.emit({ kind: 'rack', bolt: ITEMS[this.holding!.kind].fires!.bolt !== undefined, ...point(this.holding!.position()), strength: 0 });
    const steer = Number(input.right) - Number(input.left);
    for (const kind of ATTACK_KINDS) if (!this.lob && ((input[kind] && !this.held[kind]) || (this.itching?.kind === kind && this.upright))) {
      this.itching = null;
      this.press(kind, steer || this.wished);
    }
    if (input.taunt && !this.held.taunt && !this.lob) this.showOff(around);
    if (input.run && !this.held.run) {
      this.running = !this.running;
      this.startBlend(0.2);
    }
    // any key but the one he began with
    if (this.patient && CONTROLS.some(key => key !== 'interact' && input[key] && !this.held[key])) this.packUp();
    if (input.painkiller && !this.held.painkiller) this.swallow(around);
    this.advanceLob(input, dt, around);
    if (this.lob) this.itching = null;
    const kickPressed = (input.lightKick && !this.held.lightKick) || (input.heavyKick && !this.held.heavyKick);
    const struck = ATTACK_KINDS.find(kind => input[kind] && !this.held[kind]) ?? null;
    this.held = { ...input };
    // his own people are nobody to kick at
    const others = this.others(around).filter(figure => figure.guard !== this.guard);
    this.ceiling = this.holding && !isGun(this.holding.kind) && this.queued.length > 0 ? around.ceiling(this) : Infinity;
    const sides = others.filter(({ action }) => action !== 'down').map(figure => figure.ragdoll.centre().x - this.ragdoll.centre().x).filter(off => Math.abs(off) < (this.holding?.kind === 'gun' ? KATA_DISTANCE : SURROUNDED_DISTANCE));
    this.crowdedBy = Math.min(...sides.map(Math.abs));
    this.facedAt = Math.min(...sides.map(off => off * this.ragdoll.facing).filter(ahead => ahead > 0));
    this.charged = others.some(({ ragdoll }) => {
      const ahead = this.ragdoll.facing * (ragdoll.centre().x - this.ragdoll.centre().x);
      return ahead > 0 && ahead < CHARGE.distance && -this.ragdoll.facing * ragdoll.velocity().x > CHARGE.speed;
    });
    this.surrounded = sides.some(off => off > 0) && sides.some(off => off < 0);
    const [front, back] = [1, -1].map(way => others.filter(figure => figure.action !== 'down' && this.ahead(figure) * way > 0 && this.ahead(figure) * way < ARMS_LENGTH).sort((a, b) => Math.abs(this.ahead(a)) - Math.abs(this.ahead(b)))[0]);
    if (!this.attack?.strikes[0]?.move.touches || this.attack.phase === 'recover') this.flanks = front && back ? { front, back, apart: (this.ahead(front) - this.ahead(back)) / 2 } : null;
    this.stalked = sides.length > 0 && sides.every(off => off * this.ragdoll.facing < 0);

    this.shadowed = this.enemies(around).some(figure => !figure.dead && figure.action !== 'down' && this.closeBehind(figure));
    const facing = others.filter(figure => figure.upright && this.ahead(figure) > 0 && this.ahead(figure) < SLOPE.distance && !this.shutOff(figure, around)).sort((a, b) => this.ahead(a) - this.ahead(b))[0];
    this.nearest = facing ? this.ahead(facing) : Infinity;
    this.higher = facing && this.grounded && Math.abs(this.feet().y - facing.feet().y) < SLOPE.most ? this.feet().y - facing.feet().y : 0;
    this.watch(around);
    this.lookUp(around);

    this.survey(around);
    this.airborneTime = this.footing || this.ragdoll.standing() ? 0 : this.airborneTime + dt;
    this.grounded = this.airborneTime < COYOTE_SECONDS || (this.action !== 'air' && this.ragdoll.clearance() < (this.gait > 0 && !this.crouching ? RUNNING_HOVER : HOVER_TOLERANCE));
    if (this.action !== 'air' || this.airborneTime === 0) this.leftAt = this.ragdoll.lowest();
    const caught = this.snatches(interactPressed, dt, around);
    if (!caught && (this.plunge || this.plunges(downPressed ? 'down' : struck ?? this.queued[0] ?? null, around))) return this.plungeOn(steer !== 0 || jumpPressed || input.down, dt, around);
    if (this.rung) return this.scale(input, steer, interactPressed && !caught, kickPressed, struck === 'lightPunch', dt, around);
    if (this.clinging) return this.cling(input, dt, around);
    this.unhook(dt, around);
    this.sitsThere(dt);
    // he gets up off his heels to see to a kit, whatever he holds
    this.advanceAction(this.errand(steer), jumpPressed && !this.tossing, (input.down && !this.patient) || (this.reaching !== null && !this.reaching.high), around);
    this.sinceDown = input.down ? 0 : this.sinceDown + dt;
    this.handling = interactPressed ? HANDLING_SECONDS : Math.max(0, this.handling - dt);
    this.advancePocket(dt, around);
    this.advanceBoarding(dt, around);
    this.advanceSmash(dt, around);
    if (this.handling > 0 && !this.lob && !this.pocketing) this.interact(interactPressed, around);
    this.advanceReach(dt, around);
    this.mend(dt, around);
    this.advanceFlip(dt, around);
    this.advanceShow(dt, around);
    this.advanceTurn(this.reaching || this.patient || this.smashing || this.boarding ? this.errand(0) : (this.queued.length > 0 && this.queuedSide) || steer || this.wished, dt);
    this.advanceAttack(dt, around);
    if (this.action === 'walk') this.advanceStride(dt, around);
    if (this.action === 'crawl') this.advanceCrawl(dt, around);
    const [blow] = this.attack?.strikes ?? [];
    if (this.holding?.kind === 'gun') {
      if (this.holding.facing !== this.ragdoll.facing) this.holding.attach(this.ragdoll);
    }
    if (this.holding && this.lob) this.holding.wrist = null;
    else if (this.holding && this.attack?.duel) {
      const beat = beatOf(this.attack.duel);
      this.holding.wrist = this.duelWrist(beat);
      if (beat.blade !== undefined || beat.tip !== undefined) this.holding.settle(beat.tip === undefined ? 90 : 0, beat.tip === undefined || this.attack.duel.beat > 0);
      else if (beat.spike) this.holding.settle(this.spikeOf(this.attack.duel, beat.spike).angle, true);
    }
    // level before it touches anybody
    else if (blow?.move.thrusts && blow.weapon === 'sword' && this.attack!.phase !== 'recover') {
      this.holding!.wrist = -wrapped(this.ragdoll.pose().nearForearm);
      this.holding!.settle(90, false);
    }
    else if (this.holding && this.showing && (this.showing.taunt.wrist ?? this.showing.taunt.wrists) !== undefined) this.holding.wrist = this.twirl(this.showing);
    else if (this.holding?.fore() && (this.attack ? this.shooting() : this.scoping || (this.watched && !this.turning))) this.holding.wrist = this.shouldering();
    else if (this.holding) this.holding.wrist = this.attack && this.attack.phase !== 'recover' ? this.bladeWrist() : null;
    if (this.holding?.fore() && this.kick > 0) this.holding.wrist = (this.holding.wrist ?? ITEMS[this.holding.kind].angle) + this.kick * ITEMS[this.holding.kind].fires!.recoil.climb;
    // nor does he rest on whoever he climbs, rolls over or has just kicked
    const past = Boolean(blow?.move.aloft) && (blow!.move.flips === true || (blow!.landed && !this.attack!.pressing));
    this.ragdoll.dropping = this.action === 'air' && (!blow || past || blow.move.rapid === true || blow.move.vaults === true || this.climbs >= RAPID_KICKS);
    // no guard keeps him off somebody he has by the neck
    // sliding, it is the blade that takes them down and not his feet
    this.ragdoll.swinging = blow?.move.touches || (blow?.move.joint && !blow.landed) ? BONE_NAMES : this.action === 'slide' && blow?.weapon && !isGun(blow.weapon) ? BONE_NAMES : !this.attack?.duel && this.shooting() ? SWINGING.arm : !blow || !(this.attack!.foe || blow.weapon === 'sword' || blow.move.melee) ? [] : blow.move.pulls || this.attack!.duel ? BONE_NAMES : blow.move.low ? [...SWINGING[limbOf(blow.kind)], 'head'] : SWINGING[limbOf(blow.kind)];
    // head over heels in a doorway his feet would catch on the frame
    this.cramped = blow?.move.flips === true && around.doors.some(({ x }) => this.ragdoll.within(DOORWAY, x));
    this.move(dt);
    this.lift();
    this.hover();
    this.standFirm();
    this.steer(this.errand(steer));
    this.clap();
  }

  private bladeWrist(): number | null {
    const { strikes, phase } = this.attack!, move = strikes.find(({ weapon }) => weapon)?.move;
    if (!move?.blade || phase !== 'strike') return move?.wrist ?? null;
    const at = Math.min(this.attack!.time / phaseSeconds(this.attack!) * move.blade.length, move.blade.length - 1), i = Math.floor(at), from = move.blade[i]!;
    return from + ((move.blade[i + 1] ?? from) - from) * (at - i) + IN_LINE - this.ragdoll.pose().nearForearm;
  }

  // which way a blow is going right now, for one that is meant for both sides in turn
  get aimedBehind(): boolean | null {
    const behind = this.attack?.strikes[0]?.move.behind;
    return behind === undefined ? null : this.attack!.time / phaseSeconds(this.attack!) >= behind;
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
    if (this.attack?.strikes[0]!.move.hangs && this.attack.phase === 'windUp' && this.action === 'air') this.ragdoll.push(0, this.ragdoll.mass * (GRAVITY - HANGING_DRAG * this.ragdoll.velocity().y));
    const foe = this.attack?.foe, first = this.attack?.strikes[0]!.move;
    // or he would jump past him, or fall short
    if (first?.leaps && this.attack!.phase === 'strike' && this.action === 'air' && foe) this.drift(this.ragdoll.facing * clamp((this.ragdoll.facing * (foe.ragdoll.centre().x - this.ragdoll.centre().x) - HOVERING_GAP) * FOOTWORK_GAIN, FOOTWORK_SPEED));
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
    if (this.action !== 'idle' || !this.grounded || this.footing || (!this.attack && !this.toppling())) {
      this.standing = {};
      this.stepping = null;
      return;
    }
    const kicks = this.kicking, { facing } = this.ragdoll, hips = this.ragdoll.end('torso', 'end').x, shuffles = this.attack?.duel?.plan.floored !== undefined;
    if (kicks) delete this.standing.nearFoot;
    const feet = (kicks ? ['farFoot'] as const : ['farFoot', 'nearFoot'] as const).map(foot => {
      const wanted = hips + facing * (kicks ? -STANCE : heelAhead(this.target, foot)) + (kicks ? 0 : this.heading * STEP_AHEAD_SECONDS), heel = this.ragdoll.end(foot, 'start');
      const at = this.standing[foot] ??= heel.y - this.ragdoll.floor().height < HEEL_DOWN ? heel.x : wanted;
      const stepping = Math.abs(at - heel.x) > SKIP_DISTANCE;
      // his body may be well past where the step was going
      if (shuffles && stepping) this.standing[foot] = wanted;
      return { foot, wanted, behind: Math.abs(at - wanted), stepping };
    });
    const last = feet.reduce((a, b) => b.behind > a.behind ? b : a);
    if (last.behind > (shuffles ? SHUFFLE : kicks ? LONGEST_STANCE - STANCE : LONGEST_STEP) && !(kicks && !shuffles && this.attack!.phase !== 'windUp') && !feet.some(({ stepping }) => stepping)) this.standing[last.foot] = last.wanted;
    this.stepping = feet.find(({ foot }) => Math.abs(this.standing[foot]! - this.ragdoll.end(foot, 'start').x) > SKIP_DISTANCE)?.foot ?? null;
    for (const { foot } of feet) this.ragdoll.plant(foot, this.standing[foot]!);
  }

  // whether the ground under and just ahead of him is uneven, and low enough to step onto or off
  private survey(around: Surroundings): void {
    const { ragdoll } = this, { x } = ragdoll.end('torso', 'end'), level = this.footing?.under ?? ragdoll.floor().height;
    const tread = (at: number): number => around.treadAt(at, level + HEADROOM), under = tread(x), speed = Math.abs(ragdoll.velocity().x);
    const able = (this.action === 'walk' || this.action === 'idle') && (this.grounded || this.footing) && !this.kicking && !this.attack?.duel && !this.lame && !this.legless;
    // with nothing at all below him the difference is no number
    if (!able || !(Math.abs(under - level) <= STEP_MOST)) return void (this.footing = null);
    // outwards from him, up to whatever is too high or too deep
    const near = [under], within = [under], reach = STEPPING.under + STEPPING.sooner * speed;
    for (const way of [1, -1]) for (let off = SAMPLE, last = under; off < reach + (way === ragdoll.facing ? STEPPING.ahead : 0); off += SAMPLE) {
      const height = tread(x + way * off);
      if (Math.abs(height - last) > STEP_MOST) break;
      last = height;
      within.push(height);
      if (off < reach) near.push(height);
    }
    if (Math.max(...within) - Math.min(...within) < LEVEL) return void (this.footing = null);
    const heel = (foot: 'nearFoot' | 'farFoot'): Tread => ({ x: ragdoll.end(foot, 'start').x, y: ragdoll.end(foot, 'start').y - LIMB_RADIUS, stands: null, ahead: 0, faces: ragdoll.facing, step: null });
    this.footing ??= { under, height: ragdoll.end('torso', 'end').y - hipHeight(this.target) - LIMB_RADIUS, wanted: 0, hips: 0, stays: null, near: heel('nearFoot'), far: heel('farFoot'), tread };
    Object.assign(this.footing, { under, tread, wanted: near.reduce((sum, height) => sum + height, 0) / near.length });
  }

  // each foot onto whatever is under it, and up in time for what is ahead of it
  private treadingOn(drawn: Pose, dt: number): Pose {
    const { footing, ragdoll } = this, { facing } = ragdoll;
    if (!footing) return drawn;
    const walks = this.action === 'walk', { x } = ragdoll.end('torso', 'end'), ease = (rate: number): number => 1 - Math.exp(-rate * dt), speed = Math.abs(ragdoll.velocity().x);
    const hips = hipHeight(drawn), rises = walks ? hips + (runHipHeight(this.stridePhase) - LIMB_RADIUS - hips) * this.gait : hips;
    let goal = drawn;
    for (const side of ['near', 'far'] as const) {
      const foot = footing[side], ahead = heelAhead(drawn, `${side}Foot`), at = x + facing * ahead, swings = walks && ahead > foot.ahead;
      foot.ahead = ahead;
      if (swings || foot.faces !== facing) foot.stands = null;
      foot.faces = facing;
      if (!swings && (foot.stands === null || Math.abs(foot.stands - at) > STEPPING.stretch)) {
        foot.step = null;
        foot.stands = this.squared(foot, at, footing);
      }
      const to = foot.stands ?? this.squared(foot, at, footing), lands = Math.max(...(swings ? STEPPING.swing : STEPPING.stand).map(off => footing.tread(to + facing * off)).filter(height => Math.abs(height - footing.under) < STEP_MOST), Math.min(footing.near.y, footing.far.y, footing.under));
      foot.x += (to - foot.x) * ease(STEPPING.quick + STEPPING.quicker * speed);
      foot.y += (lands - foot.y) * ease(STEPPING.quick + STEPPING.quicker * speed);
      goal = reachFor(goal, ragdoll, side, 'leg', this.legged(side, { x: foot.x, y: foot.y + LIMB_RADIUS + Math.max(0, rises - heelDrop(drawn, side)) }));
    }
    // standing still he sinks onto the lower foot
    const height = walks ? footing.wanted : Math.min(footing.near.y, footing.far.y);
    footing.height += (height - footing.height) * ease(STEPPING.settle + STEPPING.quicker * speed);
    footing.hips = rises + LIMB_RADIUS;
    return goal;
  }

  // with all of the foot on the step it is over, about where the stride would have put it
  private squared(foot: Tread, heel: number, { tread }: Footing): number {
    const half = this.ragdoll.facing * SOLE.half, middle = heel + half, least = SOLE.half + SOLE.spare;
    if (!foot.step || middle < foot.step.from || middle > foot.step.to || Math.abs(middle - foot.step.seen) > SOLE.far / 2) foot.step = stepAt(tread, middle);
    const { from, to } = foot.step, centre = (from + to) / 2, room = Math.max(0, (to - from) / 2 - least);
    // a narrow one has him near its middle, on a wide one he only keeps off the edges
    return (to - from < SOLE.far ? centre + (middle - centre) * 2 / (to - from) * room : Math.max(from + least, Math.min(to - least, middle))) - half;
  }

  // no further than the leg goes
  private legged(side: 'near' | 'far', at: Point): Point {
    const from = this.ragdoll.end(`${side}Thigh`, 'start'), far = Math.hypot(at.x - from.x, at.y - from.y), most = 0.99 * (SKELETON.nearThigh.length + SKELETON.nearShin.length), t = Math.min(1, most / far);
    return { x: from.x + (at.x - from.x) * t, y: from.y + (at.y - from.y) * t };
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
    this.target = nodding(mixPoses(this.blend.from, this.treadingOn(this.lobbing(this.breathed(this.goal())), dt), t * t * (3 - 2 * t)));
    this.dragging = this.caught();
    this.draggingTime = this.dragging ? this.draggingTime + dt : 0;
    this.ragdoll.loose = this.cramped || this.footing !== null || this.draggingTime > JAMMED_SECONDS;
    this.ragdoll.grip((this.action !== 'walk' || this.gait < 0.3) && this.action !== 'crawl' && this.action !== 'slide' && this.action !== 'skid' && this.moonwalk === null && !this.rung && !this.dragging && !(this.low && this.kicking), this.stepping);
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
  private recover(input: Input, dt: number, around: Surroundings): boolean {
    const pushing = input.up || input.left !== input.right, kicking = input.lightKick || input.heavyKick;
    if (this.action === 'hurt' && this.waltzing) {
      if (this.actionTime >= WALTZING.seconds) this.fall();
    } else if (this.action === 'hurt' && this.toppled) {
      if (this.actionTime >= TOPPLED_SECONDS) this.topple();
    } else if (this.action === 'hurt') {
      if (this.actionTime >= (this.doubled ? DOUBLED_SECONDS : this.buckled && !this.rocked ? BUCKLED_SECONDS : HURT_SECONDS)) {
        this.enter('idle', 0.25);
        return true;
      }
    } else if (this.action === 'pinned') {
      if (this.actionTime >= PIN_SECONDS) this.fall();
    } else if (this.action === 'down') {
      if (this.flung) this.fly(dt);
      else if (this.dead || this.legless) this.ragdoll.collapse();
      const { x, y } = this.ragdoll.velocity();
      const flat = this.ragdoll.centre().y - this.ragdoll.floor().height < LYING_HEIGHT;
      const still = Math.hypot(x, y) <= SETTLED_SPEED;
      // the floor stops whoever lies on it, the dead too, slippery as they are, and whoever glides along on his legs
      const gliding = this.downTime > 0 && this.alongFloor(x, y) && this.ragdoll.standing(), drag = Math.min(1, SCRAPING.drag * dt);
      // down the stairs too, lying or on his legs
      if ((flat || gliding) && !this.flung && Math.abs(x) < SCRAPING.below) this.ragdoll.addVelocity(-x * drag, -this.slopeUnder(x) * drag);
      // nobody lies on his head and his feet
      if (this.stillTime > SETTLING_DOWN || this.downTime > 0 || this.gliding(dt)) this.downTime += dt;
      // on stairs the slippery slide down them
      const sloped = Math.abs(this.slopeUnder(1)) > GLIDING.sloped;
      if (still && !(flat && sloped) && (this.dead || (!flat && this.downTime < TIPPING_SECONDS))) this.ragdoll.slump();
      else if ((!this.dead && this.downTime >= TIPPING_SECONDS) || (flat && sloped)) this.ragdoll.steady();
      this.stillTime = still ? this.stillTime + dt : 0;
      if ((flat || this.stillTime > DRAPED_SECONDS) && !this.ragdoll.lying) this.ragdoll.lie();
      this.ragdoll.dropping = !this.ragdoll.lying && Math.abs(x) < DROPPING_DRIFT && y < RESTING_RISE;
      if (!this.ragdoll.lying) this.actionTime = 0;
      else if (!still && this.downTime < LIES_AT_MOST && (this.guard || !pushing)) this.actionTime = Math.max(0, this.actionTime - dt);
      // not with a blade over him
      if (this.captivity) this.actionTime = 0;
      if (this.actionTime < DOWN_FOR[this.guard ? 'guard' : 'hero'][pushing ? 'pushing' : 'waiting'] || this.dead || this.legless || this.beaten) return false;
      this.startGetUp(input, around);
    } else if (this.action === 'rise') {
      // the kick came a moment after the direction
      if (kicking && pushing && !this.getUp.kicks && this.actionTime < LATE_KICK_SECONDS && !this.held.lightKick && !this.held.heavyKick) this.startGetUp(input, around);
      this.kickUp(around);
      this.ragdoll.tense(this.getUp.agile ? 1 : Math.min(1, LIMP + this.actionTime / TENSE_SECONDS));
      if (this.actionTime >= this.getUp.seconds) {
        // it went wrong and he is still lying there
        if (this.ragdoll.end('torso', 'end').y - this.ragdoll.floor().height < UP_AGAIN) {
          this.fall();
          return false;
        }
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
      const { up } = beatOf(this.captivity!);
      // nobody else gets knocked over by his legs
      this.ragdoll.dropping = up !== undefined;
      if (up === undefined) this.holdHips(hipHeight(this.target) + LIMB_RADIUS);
      else this.carriedTo(up);
      this.settle(this.wound!.x);
    }
    if (this.action === 'pinned') {
      this.holdHips(this.pin.height - this.ragdoll.floor().height);
      this.drift(this.pin.direction * PIN_SPEED);
    }
    if (this.action === 'rise') {
      this.holdHips(hipClearance(this.target) + playNumbers(this.getUp.lifts ?? [0], this.actionTime / this.getUp.seconds));
      // not right up against whoever stands there, unless it is to kick him
      const blocked = !this.getUp.kicks && this.others(around).some(figure => figure.upright && this.ahead(figure) > 0 && this.ahead(figure) < KNEEING_DISTANCE);
      this.drift(blocked ? 0 : this.ragdoll.facing * this.getUp.travel / this.getUp.seconds);
    }
    return false;
  }

  // what he hangs from
  get edge(): Ledge | null {
    return this.hold?.ledge ?? null;
  }

  // from 0 to 1
  private roll(): number {
    this.dice = this.dice * 16807 % 2147483647;
    return this.dice / 2147483647;
  }

  // anything but the latest few
  // for looks only, so that they never change what he does. never the same twice in a row
  private vary<T>(choices: readonly T[], last: T | null): T {
    const others = choices.length > 1 ? choices.filter(choice => choice !== last) : choices;
    this.mood = this.mood * 16807 % 2147483647;
    return others[this.mood % others.length]!;
  }

  private pick<T>(choices: readonly T[], suits: (choice: T) => boolean = () => true): T {
    const suitable = choices.filter(suits), recent = this.recent.get(choices) ?? [];
    const fresh = suitable.filter(choice => !recent.includes(choice)), from = [fresh, suitable, choices].find(some => some.length > 0)!;
    const picked = from[Math.floor(this.roll() * from.length)]!;
    this.recent.set(choices, [picked, ...recent].slice(0, Math.floor(choices.length / 2)));
    return picked;
  }

  private startGetUp({ up, left, right, lightKick, heavyKick }: Input, around: Surroundings): void {
    this.blundered = false;
    const headSide = this.ragdoll.end('head', 'end').x > this.ragdoll.end('torso', 'end').x ? 1 : -1;
    const side = Number(right) - Number(left);
    const push: Push = up || side === 0 ? 'up' : side === headSide ? 'head' : 'feet', kicks = (lightKick || heavyKick) && (up || side !== 0) && !this.guard;
    const getUp = !kicks ? this.pick(GET_UPS[push]) : (push === 'up' ? this.sideOfNearest(around) : side) === headSide ? KICK_OVER : KIP_KICK;
    this.booted.clear();
    if (kicks) around.emit({ kind: 'swing', attack: 'heavyKick', weapon: null, round: false, ...this.feet(), strength: 0 });
    this.getUp = this.guard ? getUp : { ...getUp, seconds: getUp.seconds * HERO_RISES };
    this.target = this.ragdoll.gatherSelf(this.getUp.faceDown ? headSide : headSide === 1 ? -1 : 1);
    this.enter('rise', TENSE_SECONDS);
  }

  // where somebody stands who would like to have him stay down, or 0
  private sideOfNearest(around: Surroundings): number {
    const { x } = this.ragdoll.centre(), offs = this.standingOver(around).map(({ ragdoll }) => ragdoll.centre().x - x);
    return offs.length > 0 ? Math.sign(offs.reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a)) : 0;
  }

  private standingOver(around: Surroundings): Stickman[] {
    return around.figures().filter(figure => figure.guard !== this.guard && !figure.dead && figure.action !== 'down' && figure.action !== 'held');
  }

  // propped up and slipping along at a crawl never comes to rest by itself
  private gliding(dt: number): boolean {
    const { x, y } = this.ragdoll.velocity();
    this.glidTime = this.alongFloor(x, y) && Math.hypot(x, y) < GLIDING.fastest ? this.glidTime + dt : 0;
    return this.glidTime > GLIDING.seconds;
  }

  // going no faster up or down than the floor under him does, down stairs too
  private alongFloor(x: number, y: number): boolean {
    return Math.abs(y - this.slopeUnder(x)) < GLIDING.rising;
  }

  // how fast he would rise or sink going that fast along the floor
  private slopeUnder(x: number): number {
    const { x: at } = this.ragdoll.centre(), ahead = this.ragdoll.floorAt(at + Math.sign(x) * GLIDING.ahead), behind = this.ragdoll.floorAt(at - Math.sign(x) * GLIDING.ahead);
    return Number.isFinite(ahead) && Number.isFinite(behind) ? (ahead - behind) / (2 * GLIDING.ahead) * Math.abs(x) : 0;
  }

  // both feet, into whoever is there as he comes up
  private kickUp(around: Surroundings): void {
    const { kicks, seconds } = this.getUp, t = this.actionTime / seconds;
    if (!kicks || t < kicks.from || t > kicks.to) return;
    for (const foot of ['nearFoot', 'farFoot'] as const) for (const figure of this.standingOver(around)) {
      const at = this.ragdoll.end(foot, 'end'), head = figure.ragdoll.bodies.head.getPosition(), body = figure.bodyAt(at.y), direction = Math.sign(body.x - this.ragdoll.end('torso', 'end').x) || 1;
      if (this.booted.has(figure) || at.y > head.y + HEAD_RADIUS || at.y < figure.ragdoll.end('torso', 'end').y - BELOW_THE_BELT || Math.min(Math.abs(body.x - at.x), distanceTo(point(head), at)) > BOOTED_REACH) continue;
      this.booted.add(figure);
      figure.hurt(GET_UP_BLOW, direction, around, at.y);
      around.emit({ kind: 'hit', attack: 'heavyKick', weapon: null, material: 'flesh', thrown: true, ...at, strength: GET_UP_BLOW.launch[0] });
    }
  }

  // after a roll he has gone all the way round
  private unwind(): void {
    this.ragdoll.unwind();
    const turns = Math.round(this.target.torso / 360) * 360;
    if (turns === 0) return;
    this.holding?.turn(-this.ragdoll.facing * turns * Math.PI / 180);
    this.target = { ...this.target };
    for (const name of BONE_NAMES) this.target[name] -= turns;
  }

  // through a drawing seen from the front, where mirroring him doesn't show
  private advanceTurn(steer: number, dt: number): void {
    const { facing } = this.ragdoll, away = steer !== 0 && steer !== facing;
    if (this.action === 'skid') return;
    const busy = this.attack !== null && this.attack.phase !== 'recover';
    if (!busy && this.wished === facing) this.wished = 0;
    if (!this.turning || (this.turning.round && away)) {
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
      this.mirror();
      this.startBlend(TURN_OUT_SECONDS);
    }
  }

  private endTurn(): void {
    this.turning = null;
    this.stridePhase = nearestPhase(this.target, walkPose);
    this.startBlend(0.1);
  }

  private advanceCrawl(dt: number, { emit }: Surroundings): void {
    const before = this.stridePhase;
    this.stridePhase += dt * CRAWL_SPEED / CRAWL_STRIDE;
    if (Math.floor(this.stridePhase * 2) > Math.floor(before * 2)) emit({ kind: 'step', ...this.feet(), strength: CRAWL_SPEED, material: this.ragdoll.floor().material });
  }

  // out of his hands, whatever he was doing with it
  disarm(around: Surroundings): void {
    if (this.attack?.strikes.some(({ weapon }) => weapon)) this.attack = null;
    this.letGo(around);
  }

  private letGo({ emit }: Surroundings, gently = false): void {
    if (!this.holding) return;
    if (gently) this.holding.drop();
    else this.holding.release();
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
    return { kind, strikes: [], phase: 'windUp', time: 0, mirrored: false, fired: 0, kicks: 1, pressing: 0, mark: null, settling: 0, snapping: null, foe: null, hanging: 0, nextShot: 0, turns: 0, duel: null, touched: new Set() };
  }

  // on his behind, in the middle of something he can only do on his feet
  get misplaced(): boolean {
    const meant = this.attack?.duel || this.patient || this.stooping || this.showing?.taunt.sinks || this.legless;
    return !this.dead && !meant && ON_HIS_FEET.includes(this.action) && this.ragdoll.sits();
  }

  private sitsThere(dt: number): void {
    this.seated = this.misplaced ? this.seated + dt : 0;
    if (this.seated < SITS_AT_MOST) return;
    this.seated = 0;
    this.attack = null;
    this.fall();
  }

  // hangs still in the air by something that is no hold of his
  private unhook(dt: number, { ledges }: Surroundings): void {
    const { x, y } = this.ragdoll.velocity(), hips = this.ragdoll.end('torso', 'end');
    const loose = this.action === 'air' && !this.sinks && !this.hold && !this.attack?.duel && !this.attack?.strikes[0]!.move.hangs && this.airborneTime > 0;
    this.hooked = loose && Math.hypot(x, y) < HOOKED.speed ? this.hooked + dt : 0;
    this.wedged = loose && Math.hypot(hips.x - this.wedged.x, hips.y - this.wedged.y) < WEDGED.metres ? { ...this.wedged, seconds: this.wedged.seconds + dt } : { x: hips.x, y: hips.y, seconds: 0 };
    // goes limp, and drops out of it
    if (this.wedged.seconds >= WEDGED.seconds) {
      this.attack = null;
      this.wedged.seconds = 0;
      return this.fall();
    }
    if (this.hooked < HOOKED.seconds) return;
    this.hooked = 0;
    const from = ledges.filter(ledge => Math.hypot(ledge.x - hips.x, ledge.y - hips.y) < HOOKED.within).sort((a, b) => Math.abs(a.x - hips.x) - Math.abs(b.x - hips.x))[0];
    this.ragdoll.unhook(from ? -from.side * HOOKED.push : -this.ragdoll.facing * HOOKED.push);
  }

  private advanceAction(steer: number, jumpPressed: boolean, down: boolean, around: Surroundings): void {
    const onFeet = this.action !== 'air' && this.action !== 'gather';
    // let go of a moment ago, and limp until he gets up
    if (this.attack?.duel || this.action === 'down') return;
    if (this.action === 'air') {
      if (this.sinks) return;
      if (this.passesThrough()) return;
      if (this.divesThrough(steer, DIVING_THROUGH.near, around)) return;
      if (this.meetsWall(steer, around) || this.catches(steer, around)) return;
      if (this.risesFromAir(steer, around)) return;
      if (this.ragdoll.ghost && !this.hold && this.actionTime > KICKED_OFF_SECONDS) this.ragdoll.ghost = false;
      // missed it, is past it, or has his hands full, and must not go through whatever is above
      if (this.hold && (this.attack || this.fromEdge(this.hold.ledge).x > 0 || this.ragdoll.velocity().y < -CATCHING_LEDGE.fastest)) this.release();
      const dived = (this.leap?.lands === 'hands' || this.attack?.strikes[0]!.move.dives) && this.ragdoll.velocity().y < 0 && this.ragdoll.end('torso', 'end').y - this.ragdoll.floor().height < DIVING_HIPS;
      if (dived || (this.actionTime > COYOTE_SECONDS && this.airborneTime === 0 && this.ragdoll.velocity().y < 0.5)) return this.touchDown(around);
      this.fallSpeed = Math.max(0, -this.ragdoll.velocity().y);
      if (jumpPressed && !this.hold && around.wallBehind(this, this.ragdoll.facing)) this.flipOff(around);
    } else if (this.action === 'gather' && this.actionTime >= GATHER_SECONDS) {
      if (this.leap) return this.leapOff(this.leap, around);
      if (this.hold) return this.jumpFor(this.hold.ledge, around);
      this.ragdoll.addVelocity(0, JUMP_SPEED - this.ragdoll.velocity().y);
      around.emit({ kind: 'jump', ...this.feet(), strength: JUMP_SPEED });
      this.enter('air', 0.1);
    } else if (onFeet && !this.grounded) {
      if (this.action === 'walk' && this.gait > SLIDING_GAIT && !this.hunting && this.deepAhead(this.ragdoll.end('torso', 'end').y - STANDING_HIPS, around) && this.roll() < TUMBLE_CHANCE) return this.leapOff(this.pick(TUMBLES), around);
      this.enter('air', 0.15);
    } else if (onFeet && jumpPressed && this.divesThrough(steer || this.ragdoll.facing, DIVING_THROUGH.from, around)) {
      return;
    } else if (onFeet && this.risesAhead(steer, jumpPressed, around)) {
      return;
    } else if (onFeet && (jumpPressed || (this.held.up && steer === this.ragdoll.facing && this.ledgeAhead(steer, around)))) {
      const ledge = this.ledgeAhead(steer, around);
      if (ledge?.wall) return this.runUp(ledge, around);
      if (ledge) this.hold = { ledge, climb: null, from: { x: 0, y: 0 }, tempo: 1 };
      else if (!this.hunting && this.dropsAhead(around)) this.leap = this.pick(LEAPS);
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
      const next = steer !== 0 && !this.attack ? 'crawl' : 'duck';
      if (next === this.action) return;
      if (next === 'crawl') this.stridePhase = 0;
      this.enter(next, 0.2, this.crouching);
    } else if (this.action === 'land' && this.actionTime < (this.kneels ? KNEEL_SECONDS : LAND_SECONDS)) {
      if (this.ragdoll.sits()) this.fall();
      return;
    } else if (onFeet) {
      const next = (steer === 0 || this.kicking) && (this.lunging() || Math.abs(this.ragdoll.velocity().x) < STOPPING_SPEED) ? 'idle' : 'walk';
      if (next === this.action) return;
      if (next === 'walk') {
        this.stridePhase = nearestPhase(this.target, walkPose);
        this.gait = 0;
      }
      // no longer running, or getting up would throw him in the air
      if (this.action === 'slide' || (next === 'idle' && (this.crouching || this.gait < BARELY_RUNNING))) this.gait = 0;
      if (next === 'idle') this.stance = legDistance(this.target, POSES.idle) <= legDistance(this.target, OTHER_IDLE) ? POSES.idle : OTHER_IDLE;
      this.enter(next, this.crouching || this.action === 'land' || this.action === 'slide' ? 0.28 : 0.16);
    }
  }

  // the top of the wall in front of him, if he can get up there
  private ledgeAhead(steer: number, { ledges }: Surroundings): Ledge | null {
    const { x } = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor(), { facing } = this.ragdoll, speed = facing * this.ragdoll.velocity().x;
    if (this.attack || this.armless || (steer !== 0 && steer !== facing)) return null;
    // a wall lower than his chest is got up as a rise, once he has finished turning
    const distance = (high: boolean): number => LEDGE.distance + (high && speed > RUNNING_UP.speed ? RUNNING_UP.sooner * speed : 0);
    return ledges.find(({ x: edge, y, side, wall }) => side === facing && side * (edge - x) > 0 && side * (edge - x) < distance(wall && y - height >= LEDGE.chest) && y - height > LEDGE.lowest && y - height < LEDGE.highest && !(wall && this.turning && y - height < LEDGE.chest)) ?? null;
  }

  // far down, and nothing on the other side that he could jump to or run into
  private deepAhead(height: number, around: Surroundings): boolean {
    const { x, y } = this.ragdoll.end('torso', 'end'), { facing } = this.ragdoll;
    return !this.attack && !this.lame && [LEAPING.ahead * 1.4, LEAPING.across / 2, LEAPING.across].every(ahead => height - around.floorAt(x + facing * ahead, y) > LEAPING.drop);
  }

  private edgeBehind({ ragdoll }: Stickman, around: Surroundings): boolean {
    const { x, y } = ragdoll.centre();
    return ragdoll.floor().height - around.floorAt(x + this.ragdoll.facing * PUSHED_OVER.across, y) > PUSHED_OVER.drop;
  }

  // an edge at his feet worth jumping off
  private dropsAhead(around: Surroundings): boolean {
    const { x } = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor(), { facing } = this.ragdoll;
    return this.deepAhead(height, around) && around.ledges.some(({ x: edge, y, side }) => side === -facing && Math.abs(y - height) < 0.2 && facing * (edge - x) > -0.2 && facing * (edge - x) < LEAPING.ahead);
  }

  // up the wall, off the foot that is on the floor or both of them
  private runUp(ledge: Ledge, around: Surroundings): void {
    const { ragdoll } = this, { side } = ledge, floor = ragdoll.floor().height, fast = side * ragdoll.velocity().x > RUNNING_UP.speed;
    const feet = (['near', 'far'] as const).map(foot => ({ foot, ...ragdoll.end(`${foot}Foot`, 'end') })).sort((a, b) => a.y - b.y), planted = fast ? feet.slice(0, 1) : feet;
    const holds = Object.fromEntries(planted.map(({ foot, x }) => [`${foot}Leg`, { floor: side * (x - ledge.x) }]));
    around.emit({ kind: 'jump', ...this.feet(), strength: JUMP_SPEED });
    this.takeOff();
    this.ascend(ledge, reachUp({ ...this.startAt(ledge, fast, floor), holds }), fast, 0.05);
  }

  // comes flying at a wall: a foot goes up against it, or straight on top if he is high enough
  private meetsWall(steer: number, around: Surroundings): boolean {
    const { facing } = this.ragdoll, v = this.ragdoll.velocity(), { height } = this.ragdoll.floor(), speed = facing * v.x;
    if (this.attack || this.leap || this.armless || this.hold || steer !== facing || v.y < MEETING_WALL.falling || this.sinceHold < LET_GO_OF_LEDGE_SECONDS) return false;
    const ledge = around.ledges.find(ledge => {
      const { x, y } = this.fromEdge(ledge), seconds = -x / Math.max(speed, 1), over = y + v.y * seconds - GRAVITY / 2 * seconds * seconds;
      return ledge.wall && ledge.side === facing && x < 0 && -x < MEETING_WALL.reach + MEETING_WALL.seconds * Math.max(0, speed) && ledge.y - height >= LEDGE.chest && ledge.y - height < LEDGE.highest && over < MEETING_WALL.over;
    });
    if (!ledge) return false;
    const fast = speed > RUNNING_UP.speed, start = this.startAt(ledge, fast, height);
    this.ascend(ledge, start.hips.y < MEETING_WALL.top ? reachUp(start) : this.pickTop(start, around, ledge), fast, 0.05);
    return true;
  }

  private startAt(ledge: Ledge, fast: boolean, floor: number): Start {
    const { side } = ledge, v = this.ragdoll.velocity(), on = this.running && !this.lame && this.held[side === 1 ? 'right' : 'left'];
    return { hips: this.fromEdge(ledge), speed: { x: side * v.x, y: v.y }, drawing: this.target, holds: {}, room: ledge.y - floor, on, fast };
  }

  private ascend(ledge: Ledge, climb: Ascent, fast: boolean, blend: number): void {
    this.hold = { ledge, climb, from: { x: 0, y: 0 }, tempo: 1 + spread(this.roll(), RUNNING_UP.tempo), fast, touched: this.hold?.touched ?? {} };
    this.queued = [];
    this.ragdoll.ghost = true;
    this.enter('climb', blend);
  }

  // from the edge and over it
  private goOver(ledge: Ledge, holds: Climbing['holds'], fast: boolean, blend: number, around: Surroundings): void {
    if (!fast && this.unwatched(ledge, around) && around.roomOn(ledge).over > HANDSTAND_ROOM && this.roll() < HANDSTAND_CHANCE) return this.climb(ledge, HANDSTAND, around);
    this.ascend(ledge, this.pickTop({ ...this.startAt(ledge, fast, this.ragdoll.floor().height), holds }, around, ledge), fast, blend);
  }

  private pickTop(start: Start, around: Surroundings, ledge: Ledge): Ascent {
    const alone = this.unwatched(ledge, around), { over: high, ahead } = around.roomOn(ledge);
    const suits = ({ fast, still, plain, showy, hangs, least = 0, over = 0, lands = 0 }: Top): boolean => Boolean((start.fast ? fast : still) && (plain || !this.guard) && (alone || !showy) && (!hangs || start.holds.farArm)) && start.room >= least && high > over && ahead > lands;
    return this.weighed(TOPS.filter(suits)).build({ ...start, on: start.on && ahead > RUNNING_UP.ahead });
  }

  // both hands go for it, and just high enough to get there
  private jumpFor(ledge: Ledge, around: Surroundings): void {
    const { hips } = hanging(ledge.y - this.ragdoll.floor().height, 0), short = ledge.y + hips.y - this.ragdoll.end('torso', 'end').y, up = Math.sqrt(2 * GRAVITY * Math.max(0.35, short + 0.06));
    this.ragdoll.addVelocity(-this.ragdoll.velocity().x, up - this.ragdoll.velocity().y);
    around.emit({ kind: 'jump', ...this.feet(), strength: up });
    this.queued = [];
    // his arms would push him off the wall
    this.ragdoll.ghost = true;
    this.enter('air', 0.1);
  }

  // an edge within reach of his hands, on the way up or on the way past. never one he has just let go of
  private catches(steer: number, { ledges, emit }: Surroundings): boolean {
    const { facing } = this.ragdoll, shoulder = this.ragdoll.end('torso', 'start'), hips = this.ragdoll.end('torso', 'end'), { y: rising } = this.ragdoll.velocity();
    if (this.attack || this.leap || this.armless || rising > CATCHING_LEDGE.fastest || this.sinceHold < LET_GO_OF_LEDGE_SECONDS || (!this.hold && steer === -facing)) return false;
    const ledge = ledges.find(({ x, y, side }) => side === facing && side * (x - hips.x) > 0 && side * (x - hips.x) < CATCHING_LEDGE.distance && y - shoulder.y < CATCHING_LEDGE.above && y - shoulder.y > CATCHING_LEDGE.below && y - this.ragdoll.floor().height > LEDGE.chest);
    if (!ledge) return false;
    this.hold = { ledge, climb: null, from: this.fromEdge(ledge), tempo: 1 };
    this.queued = [];
    this.ragdoll.ghost = true;
    this.enter('hang', 0.12);
    emit({ kind: 'impact', material: 'leather', x: ledge.x, y: ledge.y, strength: 1 });
    return true;
  }

  // the edge of something no higher than his chest, when he jumps for it or cannot help running into it
  private risesAhead(steer: number, jumpPressed: boolean, around: Surroundings): boolean {
    const { facing } = this.ragdoll, { x } = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor(), runs = facing * this.ragdoll.velocity().x > RISING.running && !this.lame, { unasked } = RISING;
    if (this.attack || this.armless || this.turning || (steer !== 0 && steer !== facing)) return false;
    const jumps = jumpPressed || (this.held.up && steer === facing), walks = steer === facing && (this.action === 'walk' || (this.action === 'land' && runs));
    const ledge = around.ledges.find(({ x: edge, y, side, wall, loose }) => {
      const off = side * (edge - x), up = y - height;
      if (side !== facing || off <= 0 || up < RISING.lowest || up >= LEDGE.chest) return false;
      return (jumps && off < (runs ? RISING.runUp : RISING.reach)) || (walks && wall && !loose && up > (runs ? unasked.lowest : STEP_MOST) && off < (runs ? unasked.ahead + unasked.higher * up : unasked.touching));
    });
    if (!ledge) return false;
    this.rise(ledge, ledge.y - height, runs, height, around);
    return true;
  }

  // jumped too early or too late to come down on top of it, and about to run into an edge he could just as well put a foot or his hands on
  private risesFromAir(steer: number, around: Surroundings): boolean {
    const { facing } = this.ragdoll, shoulder = this.ragdoll.end('torso', 'start'), hips = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor(), v = this.ragdoll.velocity(), speed = facing * v.x, runs = speed > RISING.running;
    if (this.attack || this.leap || this.armless || this.hold || steer !== facing || this.sinceHold < LET_GO_OF_LEDGE_SECONDS) return false;
    // how high his hips will be over it when he gets there, or are now if that takes too long
    const over = ({ x, y, side }: Ledge): number => {
      const seconds = runs ? side * (x - hips.x) / speed : 0;
      return hips.y + v.y * seconds - GRAVITY * seconds * seconds / 2 - y;
    };
    const ledge = around.ledges.find(ledge => {
      const { x, y, side, wall } = ledge, off = side * (x - hips.x);
      if (!wall || side !== facing || off <= 0) return false;
      if (y - height >= LEDGE.chest) return off < CATCHING_LEDGE.chest && v.y <= CATCHING_LEDGE.fastest && y > this.feet().y + CATCHING_LEDGE.clear && y - shoulder.y <= CATCHING_LEDGE.below;
      return y - height > RISING.lowest && off < (runs ? RISING.flying : RISING.reach) && (runs || v.y <= CATCHING_LEDGE.fastest) && over(ledge) < STANDING_HIPS - RISING.short && over(ledge) > STANDING_HIPS - LEDGE.chest;
    });
    if (!ledge) return false;
    this.rise(ledge, STANDING_HIPS - over(ledge), runs, null, around);
    return true;
  }

  private fromEdge(ledge: Ledge, at = this.ragdoll.end('torso', 'end')): Point {
    return this.fromCorner(ledge, at);
  }

  // ahead of it and above it, or back from there
  private fromCorner({ x, y, side }: Ledge, at: Point, back = false): Point {
    return back ? { x: x + side * at.x, y: y + at.y } : { x: side * (at.x - x), y: at.y - y };
  }

  // showing off is for him alone, and only with nobody up there to see it
  private unwatched({ x, y }: Ledge, around: Surroundings): boolean {
    return !this.guard && !around.figures().some(figure => {
      const at = figure.ragdoll.centre();
      return figure !== this && !figure.dead && Math.abs(at.x - x) < SHOW_OFF.alone && at.y > y - SHOW_OFF.below;
    });
  }

  private pickClimb(climbs: Climb[]): Climb {
    return this.weighed(climbs);
  }

  private weighed<T extends { weight: number }>(choices: T[]): T {
    let left = this.roll() * choices.reduce((sum, { weight }) => sum + weight, 0);
    return choices.find(({ weight }) => (left -= weight) < 0)!;
  }

  private rise(ledge: Ledge, up: number, runs: boolean, floor: number | null, around: Surroundings): void {
    const { facing } = this.ragdoll, v = this.ragdoll.velocity(), rise = this.pickRise(ledge, up, runs, around), ankle = (side: 'near' | 'far'): Point => this.fromCorner(ledge, this.ragdoll.end(`${side}Shin`, 'end'));
    const start = { hips: this.fromEdge(ledge), velocity: { x: facing * v.x, y: v.y }, floor: floor === null ? null : floor - ledge.y, feet: { near: ankle('near'), far: ankle('far') }, drawing: this.target };
    this.rising = { ledge, course: courseOf(rise, start, Math.max(RISING.slowest, facing * v.x)), landed: false };
    this.hold = this.leap = null;
    this.ragdoll.ghost = true;
    this.enter('climb', 0);
    around.emit({ kind: 'jump', ...this.feet(), strength: 2 });
  }

  // whatever suits how high it is and how fast he goes, and not the same as last time
  private pickRise(ledge: Ledge, up: number, runs: boolean, around: Surroundings): Rise {
    const { x, y, side } = ledge, unwatched = this.unwatched(ledge, around) && this.ragdoll.floor().height + around.ceiling(this) - y > RISING.headroom, off = ({ rises: [least, most] }: Rise): number => Math.max(least - up, up - most, 0);
    const able = RISES.filter(rise => Boolean(rise.runs) === runs && !(rise.bare && this.holding) && !(rise.shy && !unwatched) && !(rise.room && Math.abs(around.floorAt(x + side * rise.room, y + 0.5) - y) > LEVEL));
    const nearest = Math.min(...able.map(off)), suited = able.filter(rise => off(rise) <= nearest), fresh = suited.filter(rise => rise !== this.risen), from = fresh.length > 0 ? fresh : suited;
    let left = this.roll() * from.reduce((sum, { weight }) => sum + weight, 0);
    return this.risen = from.find(({ weight }) => (left -= weight) < 0)!;
  }

  // nothing to hold on for, he is up there in a moment
  private riseOn(input: Input, dt: number, around: Surroundings): void {
    const { ledge, course } = this.rising!, { facing } = this.ragdoll;
    this.grounded = false;
    this.airborneTime = 0;
    if (!around.ledges.includes(ledge)) {
      if (course.rise.round) this.unwind();
      return this.dropDown();
    }
    // with all of him out of the ground
    const late = this.actionTime - course.seconds;
    if (late >= 0 && (late > RISING.late || this.ragdoll.deep().length === 0)) return this.arrive(facing === 1 ? input.right && !input.left : input.left && !input.right);
    this.ragdoll.dropping = false;
    this.ragdoll.swinging = [];
    this.standing = {};
    if (this.holding) this.holding.wrist = null;
    this.move(dt);
    const at = risingAt(course, this.actionTime), to = this.fromCorner(ledge, at.hips, true), hips = this.ragdoll.end('torso', 'end'), v = this.ragdoll.velocity();
    const pull = (off: number, speed: number): number => clamp(off * RISING_PULL.stiffness + speed * RISING_PULL.damping, RISING_PULL.most);
    this.ragdoll.push(this.ragdoll.mass * pull(to.x - hips.x, facing * at.speed.x - v.x), this.ragdoll.mass * (GRAVITY + pull(to.y - hips.y, at.speed.y - v.y)));
    for (const foot of ['nearFoot', 'farFoot'] as const) {
      const side = foot === 'nearFoot' ? 'near' : 'far', sole = (['start', 'end'] as const).map(end => this.fromCorner(ledge, this.ragdoll.end(foot, end)));
      if (at.firm[side] > 0) this.ragdoll.pinHeel(foot, this.fromCorner(ledge, at.feet[side]!, true), at.firm[side]);
      // swung low over the edge, and it would go through it
      else if (sole.some(({ x, y }) => x > -LIMB_RADIUS && y < LIMB_RADIUS && y > -WITHIN_STEP)) this.ragdoll.pinHeel(foot, { y: ledge.y + STEP_HEIGHT }, LIFTING);
    }
    this.ragdoll.roundCorner(ledge, ledge.side, [...at.planted.map(side => `${side}Leg` as const), ...(['near', 'far'] as const).filter(side => at.hands[side] && this.gripping(side, this.fromCorner(ledge, at.hands[side], true))).map(side => `${side}Arm` as const)]);
    if (this.rising!.landed || !at.planted.some(side => at.feet[side]!.x > 0)) return;
    this.rising!.landed = true;
    around.emit({ kind: 'step', x: hips.x, y: ledge.y, strength: Math.max(2, course.speed), material: this.ragdoll.floor().material });
  }

  private gripping(side: 'near' | 'far', at: Point): boolean {
    const { x, y } = this.ragdoll.end(`${side}Forearm`, 'end');
    return Math.hypot(at.x - x, at.y - y) < TOUCHES;
  }

  private arrive(onwards: boolean): void {
    const { course: { rise } } = this.rising!;
    if (rise.round) this.unwind();
    this.release();
    this.airborneTime = 0;
    this.grounded = true;
    if (!rise.runs) this.gait = 0;
    if (rise.runs || onwards) {
      this.stridePhase = this.gait > 0 ? nearestPhase(this.target, runPose) : nearestPhase(this.target, walkPose);
      return this.enter('walk', 0.1);
    }
    this.stance = legDistance(this.target, POSES.idle) <= legDistance(this.target, OTHER_IDLE) ? POSES.idle : OTHER_IDLE;
    this.enter('idle', 0.12);
  }

  private risingPose(): Pose {
    const { ledge, course } = this.rising!, { drawing, feet, hands } = risingAt(course, this.actionTime);
    const [upper, lower] = this.holding ? ITEMS[this.holding.kind].carry : [0, 0], armed = this.holding ? withNearArm(drawing, [upper, lower + (this.holding.fore() ? MUZZLE_UP : 0)]) : drawing, sides = ['near', 'far'] as const;
    const stood = sides.reduce((p, side) => feet[side] ? reachFor(p, this.ragdoll, side, 'leg', this.fromCorner(ledge, feet[side], true)) : p, armed);
    return sides.reduce((p, side) => {
      if (!hands[side] || (side === 'near' && this.holding)) return p;
      // up in front of the wall first
      const hand = this.fromCorner(ledge, this.ragdoll.end(`${side}Forearm`, 'end')), under = hand.y < 0 && this.fromEdge(ledge).x < -IN_FRONT.x;
      return reachFor(p, this.ragdoll, side, 'arm', this.fromCorner(ledge, under ? { x: -IN_FRONT.x, y: Math.min(hands[side].y, 0) + IN_FRONT.y } : hands[side], true));
    }, stood);
  }

  private climb(ledge: Ledge, climb: Climb, { emit }: Surroundings): void {
    this.hold = { ledge, climb, from: this.fromEdge(ledge), tempo: 1 + spread(this.roll(), TEMPO_SPREAD) };
    this.ragdoll.ghost = true;
    this.enter('climb', 0.1);
    emit({ kind: 'jump', ...this.feet(), strength: 2 });
  }

  // hangs there, or hauls himself up for as long as nobody stops him
  private cling(input: Input, dt: number, around: Surroundings): void {
    if (this.rising) return this.riseOn(input, dt, around);
    // whatever he was turning or reaching for, his hands are on the edge now
    this.turning = this.reaching = null;
    const { ledge, climb, tempo } = this.hold!, kicks = this.queued[0] === 'heavyKick';
    this.grounded = false;
    this.airborneTime = 0;
    this.queued = [];
    // smashed under his hands
    if (!around.ledges.includes(ledge)) {
      if (climb?.round) this.unwind();
      return this.dropDown();
    }
    if (this.action === 'hang') {
      if (input.down) return this.dropDown();
      if (kicks) {
        this.release();
        // until his knees are out of the wall
        this.ragdoll.ghost = true;
        return this.flipOff(around);
      }
      if (input.up && this.actionTime > HANG_SECONDS && ledge.wall) this.goOver(ledge, bracing(this.actionTime).holds, false, 0.1, around);
      else if (input.up && this.actionTime > HANG_SECONDS) return this.climb(ledge, this.pickClimb(this.unwatched(ledge, around) ? CLIMBS : CLIMBS.filter(climb => climb !== HANDSTAND)), around);
    } else if ('moments' in climb!) {
      if (this.upTheWall(climb, input, around)) return;
    } else if (this.actionTime >= climb!.seconds * tempo) {
      if (climb!.round) this.unwind();
      this.release();
      around.emit({ kind: 'step', ...this.feet(), strength: 2, material: this.ragdoll.floor().material });
      this.gait = 0;
      this.stance = POSES.idle;
      this.airborneTime = 0;
      this.grounded = true;
      return this.enter('idle', 0.12);
    }
    this.ragdoll.dropping = false;
    this.ragdoll.swinging = [];
    this.standing = {};
    if (this.holding) this.holding.wrist = this.scaling ? this.wristOnWall() : null;
    this.move(dt);
    const at = this.clung();
    this.hoist(at);
    if (this.hold?.ledge.wall) this.ragdoll.roundCorner(this.hold.ledge, this.hold.ledge.side, this.onTop());
    // the hoist takes his weight off them
    for (const { foot, at: { x } } of at.feet) this.ragdoll.plant(`${foot}Foot`, x);
  }

  // space in the air is for a ladder, if there is one here or coming up
  private snatches(pressed: boolean, dt: number, around: Surroundings): boolean {
    this.snatching = this.action === 'air' ? Math.max(0, this.snatching - dt) : 0;
    if (this.action !== 'air' || (this.plunge && this.plunge.beat >= 0) || (!pressed && this.snatching === 0)) return false;
    if (this.takeHold(around)) return true;
    const { x, y } = this.ragdoll.end('torso', 'end'), { x: speed } = this.ragdoll.velocity();
    if (pressed && around.ladders.some(ladder => within(ladder, y) && (ladder.x - x) * speed > 0 && Math.abs(ladder.x - x) < Math.abs(speed) * SNATCHING.early)) this.snatching = SNATCHING.early;
    return false;
  }

  // a ladder further off, with nothing nearer to do and nothing in between
  private stretchFor(around: Surroundings, nearest: number): boolean {
    const { x, y } = this.ragdoll.end('torso', 'end');
    return !this.guard && around.ladders.some(ladder => within(ladder, y, LADDER.over) && Math.abs(ladder.x - x) < nearest && around.open({ x, y }, { x: ladder.x, y })) && this.takeHold(around, Math.min(nearest, LADDER.stretch));
  }

  private takeHold(around: Surroundings, reach = LADDER.reach, ladders: readonly Ladder[] = around.ladders): boolean {
    const flying = this.action === 'air';
    if ((this.attack && (!flying || this.attack.duel)) || this.armless || this.sinceHold < LET_GO_OF_LEDGE_SECONDS) return false;
    const { x, y } = this.ragdoll.end('torso', 'end'), { x: speed, y: rising } = this.ragdoll.velocity(), rushes = flying && Math.abs(speed) > SNATCHING.rushing;
    const near = ladders.filter(ladder => {
      const ahead = (ladder.x - x) * (rushes ? Math.sign(speed) : 1);
      if (!within(ladder, y, flying ? LADDER.end : LADDER.over)) return false;
      return rushes ? ahead < SNATCHING.ahead && ahead > -LADDER.reach - Math.abs(speed) * SNATCHING.late && around.open({ x, y }, { x: ladder.x, y }) : Math.abs(ahead) < reach;
    });
    // up rather than down, where one ends and another begins
    const ladder = near.sort((a, b) => b.to - a.to)[0];
    if (!ladder) return false;
    if (this.plunge) this.unwind();
    this.attack = this.plunge = null;
    this.snatching = 0;
    this.release();
    this.queued = [];
    this.turning = this.showing = this.leap = null;
    this.rung = { ladder, hips: y, off: x - ladder.x, speed: { x: speed, y: flying ? rising : 0 }, steered: null, blow: null, sliding: 0, aim: null };
    this.ragdoll.ghost = true;
    this.enter('ladder', 0.14);
    return true;
  }

  // from the top of it straight down, unless he would rather have what lies there
  private slidesAway(around: Surroundings): boolean {
    const { x } = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor(), below = around.ladders.filter(({ to }) => Math.abs(to - height) < 0.3);
    if (!this.held.down || !this.grounded || !below.some(ladder => Math.abs(ladder.x - x) < LADDER.reach) || (!this.holding && this.lyingBy(around)) || !this.takeHold(around, LADDER.reach, below)) return false;
    this.slide(this.rung!, around);
    return true;
  }

  private slide(rung: NonNullable<Stickman['rung']>, around: Surroundings): void {
    rung.sliding = LADDER.speed;
    around.emit({ kind: 'ladderSlide', ...this.feet(), strength: 0 });
  }

  // hand over hand, or feet on the outside of it and down in one go
  private scale(input: Input, steer: number, letsGo: boolean, kicks: boolean, shoots: boolean, dt: number, around: Surroundings): void {
    const rung = this.rung!, { ladder } = rung, standing = hipHeight(this.stance) + LIMB_RADIUS, bottom = ladder.from + standing, top = ladder.to + standing, before = rungsPassed(ladder, rung.hips);
    const climbs = Number(input.up) - Number(input.down), slides = climbs < 0 && (letsGo || rung.sliding > 0);
    this.grounded = false;
    this.airborneTime = 0;
    this.queued = [];
    this.standing = {};
    if (steer !== 0 && (letsGo || (rung.steered !== null && steer !== rung.steered)) && this.leavesThrough(steer, letsGo ? DIVING_THROUGH.ladder.pressed : DIVING_THROUGH.ladder.level, around)) return;
    if (letsGo && !slides) return this.dropDown();
    if (letsGo && rung.sliding === 0) this.slide(rung, around);
    rung.sliding = slides ? Math.min(LADDER.sliding, rung.sliding + LADDER.gathers * dt) : 0;
    rung.steered = steer === (rung.steered ?? steer) ? steer : 0;
    const { speed } = rung, quick = this.fightOn(rung, climbs, kicks, steer, top, bottom, dt, around), settled = Math.abs(speed.y) < LADDER.speed;
    speed.x -= SNATCHING.settles * (2 * speed.x + SNATCHING.settles * rung.off) * dt;
    speed.y -= SNATCHING.settles * speed.y * dt;
    rung.off += speed.x * dt;
    const goes = speed.y * dt + (quick ? quick * dt : !settled ? 0 : climbs === 0 ? clamp(this.footed(rung, bottom, top) - rung.hips, dt * LADDER.speed) : climbs * dt * (slides ? rung.sliding : this.running ? LADDER.quick : LADDER.speed));
    rung.hips = Math.max(Math.min(bottom, rung.hips), Math.min(Math.max(top, rung.hips - LADDER.quick * dt), rung.hips + goes));
    if (((climbs > 0 || quick) && rung.hips >= top) || ((climbs < 0 || quick) && rung.hips <= bottom) || (climbs === 0 && steer !== rung.steered && steer !== 0 && Math.min(Math.abs(top - rung.hips), Math.abs(bottom - rung.hips)) < LADDER.end)) return this.stepOff(around);
    this.aimFrom(rung, climbs === 0 && !quick && settled, shoots, dt, around);
    if (!slides && rungsPassed(ladder, rung.hips) !== before) around.emit({ kind: 'step', ...this.feet(), y: rung.hips - standing, strength: 1.5, material: 'steel' });
    this.ragdoll.dropping = false;
    this.ragdoll.swinging = [];
    if (this.holding) this.holding.wrist = null;
    this.move(dt);
    this.hoist({ hips: { x: ladder.x + rung.off, y: rung.hips }, speed });
  }

  // Standing still he has a hand free for a gun that only takes one, on whichever side somebody is
  private aimFrom(rung: NonNullable<Stickman['rung']>, still: boolean, shoots: boolean, dt: number, around: Surroundings): void {
    const gun = this.oneHander, shoulder = this.ragdoll.end('torso', 'start');
    if (!still || rung.blow || !gun) {
      rung.aim = null;
      return;
    }
    const figure = this.guard ? null : this.besideLadder(rung.aim?.figure ?? null, around), at = this.guard ? this.sights : figure?.aimPoint('chest');
    if (!at && !shoots && !rung.aim?.fires) {
      rung.aim = null;
      return;
    }
    rung.aim ??= { figure, time: 0, fires: false };
    const { aim } = rung;
    if (at && (at.x - shoulder.x) * this.ragdoll.facing < 0) {
      this.ragdoll.turn();
      gun.attach(this.ragdoll);
      aim.time = 0;
    }
    aim.figure = figure;
    aim.time += dt;
    aim.fires ||= shoots;
    if (!aim.fires || aim.time < RUNG_SHOTS.raised || this.sinceShot < RUNG_SHOTS.between) return;
    aim.fires = false;
    const target = this.guard ? this.enemies(around)[0] : figure, attack = { ...this.newAttack('lightPunch'), mark: target && at ? { figure: target, spot: this.guard ? 'chest' as const : this.uncovered(target, 'chest', around), ...(this.guard && { at }) } : null };
    gun.aimAt(attack.mark ? markedAt(attack.mark) : { x: shoulder.x + this.ragdoll.facing * SNIPED_FROM, y: shoulder.y });
    this.shoot(attack, around);
  }

  // the nearest one with nothing in between. it takes a little to make him look the other way
  private besideLadder(before: Stickman | null, around: Surroundings): Stickman | null {
    const { x, y } = this.ragdoll.end('torso', 'start'), away = (figure: Stickman): number => Math.hypot(figure.ragdoll.centre().x - x, figure.ragdoll.centre().y - y) - (figure === before ? RUNG_SHOTS.nearer : 0);
    const seen = [1, -1].flatMap(way => around.inSights(this, way) ?? []).filter(figure => around.open({ x, y }, figure.aimPoint(this.uncovered(figure, 'chest', around))));
    return seen.sort((a, b) => away(a) - away(b))[0] ?? null;
  }

  // a gun he can fire with the other hand busy
  get oneHander(): Item | null {
    const { holding } = this;
    return holding && isGun(holding.kind) && !holding.spent && ITEMS[holding.kind].fires!.fore === undefined ? holding : null;
  }

  // Whoever waits at either end gets him in a hurry. How fast he goes meanwhile, or 0 when he is just climbing.
  private fightOn(rung: NonNullable<Stickman['rung']>, climbs: number, kicks: boolean, steer: number, top: number, bottom: number, dt: number, around: Surroundings): number {
    const { ladder, hips } = rung, others = around.figures().filter(figure => figure !== this && figure.guard !== this.guard && !figure.dead && figure.action !== 'down' && (!figure.rung || figure.rung.ladder === ladder));
    const off = (figure: Stickman): number => figure.ragdoll.centre().x - ladder.x;
    // on the ladder as well, above him or below him
    const meets = ({ rung: other }: Stickman, way: number): boolean => other !== null && way * (other.hips - hips) > 0 && way * (other.hips - hips) < LADDER_FIGHT.meets;
    const waits = (figure: Stickman, floor: number): boolean => !figure.rung && Math.abs(off(figure)) < IN_THE_WAY && Math.abs(figure.ragdoll.floor().height - floor) < 0.3;
    const start = (kind: LadderBlow): void => { rung.blow = { kind, time: 0, struck: new Set() }; };
    const aside = kicks ? others.filter(figure => Math.abs(off(figure)) < KICKED_FROM && Math.abs(figure.ragdoll.centre().y - hips) < 1).sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0] : undefined;
    if (!rung.blow && this.actionTime > 0.15) {
      if (kicks) {
        start('kick');
        const side = aside ? Math.sign(off(aside)) : steer;
        if (side !== 0 && side !== this.ragdoll.facing) this.ragdoll.turn();
      }
      else {
        const below = climbs < 0 && others.find(figure => meets(figure, -1) || (hips > ladder.from + LADDER_FIGHT.over && waits(figure, ladder.from)));
        const above = climbs > 0 && hips < top - LADDER_FIGHT.done && others.find(figure => meets(figure, 1) || (hips > ladder.to - LADDER_FIGHT.under && waits(figure, ladder.to)));
        const at = below || above;
        if (at) {
          start(below ? 'stamp' : 'burst');
          // the boots and the fist come down or up in front of him
          if (off(at) * this.ragdoll.facing < 0) this.ragdoll.turn();
        }
      }
    }
    const { blow } = rung;
    if (!blow) return 0;
    blow.time += dt;
    const { seconds, hits } = LADDER_BLOWS[blow.kind], { kind } = blow, limbs = kind === 'burst' ? ['nearForearm', 'farForearm'] as const : ['nearFoot', 'farFoot'] as const;
    for (const figure of others) {
      // whichever of the two is on his side of the ladder
      const at = limbs.map(limb => this.ragdoll.end(limb, 'end')).sort((a, b) => Math.abs(a.x - figure.ragdoll.centre().x) - Math.abs(b.x - figure.ragdoll.centre().x))[0]!, head = figure.ragdoll.end('head', 'end').y, feet = figure.ragdoll.floor().height;
      const met = kind === 'kick' ? blow.time > seconds * 0.4 && Math.abs(off(figure)) < KICKED_FROM && off(figure) * this.ragdoll.facing > 0 && at.y > feet && at.y < head + 0.2
        : figure.ragdoll.within(LADDER_FIGHT.reach, at.x) && (kind === 'stamp' ? (meets(figure, -1) || waits(figure, ladder.from)) && at.y < head + 0.1 && figure.ragdoll.nearestTo(at) < LADDER_FIGHT.touch
          : meets(figure, 1) ? at.y > figure.feet().y : waits(figure, ladder.to) && at.y > feet + LADDER_FIGHT.chin);
      if (!met || blow.struck.has(figure)) continue;
      blow.struck.add(figure);
      figure.hurt({ ...hits, damage: hits.damage * figure.feels }, Math.sign(off(figure)) || this.ragdoll.facing, around);
      around.emit({ kind: 'hit', attack: kind === 'burst' ? 'heavyPunch' : 'heavyKick', weapon: null, material: 'flesh', thrown: true, ...at, strength: 6 });
    }
    if (kind === 'kick') {
      if (blow.time > seconds) rung.blow = null;
      return 0;
    }
    if (kind === 'burst' && blow.time < seconds * 0.5) return 0.001;
    return kind === 'stamp' ? (hips > bottom ? -LADDER_FIGHT.stamps : 0) : LADDER_FIGHT.bursts;
  }

  private stepOff(around: Surroundings): void {
    this.release();
    // he has arrived, and what is in the floor of him comes up out of it
    this.sinks = this.ragdoll.ghost = false;
    around.emit({ kind: 'step', ...this.feet(), strength: 2, material: this.ragdoll.floor().material });
    this.gait = 0;
    this.grounded = true;
    this.enter('idle', 0.16);
  }

  private onRungs(): Pose {
    const { blow } = this.rung!;
    if (blow) {
      const { drawings, seconds } = LADDER_BLOWS[blow.kind], hung = playDrawings(drawings, clamp01(blow.time / seconds))!;
      // one hand stays on it
      return blow.kind === 'stamp' ? hung : { ...hung, farUpperArm: LADDER_POSE.farUpperArm, farForearm: LADDER_POSE.farForearm };
    }
    const hips = this.ragdoll.end('torso', 'end'), { facing } = this.ragdoll;
    const { ladder, sliding, aim } = this.rung!;
    return (sliding > 0 ? slidesOn(hips, facing) : aim ? hangsOff(ladder, hips, facing) : holdsOn(ladder, hips, facing)).reduce((p, { side, limb, at }) => reachFor(p, this.ragdoll, side, limb, at), LADDER_POSE);
  }

  // the nearest height with both feet on a rung
  private footed({ ladder, hips }: { ladder: Ladder; hips: number }, bottom: number, top: number): number {
    return Math.max(Math.min(bottom, hips), Math.min(top, restingHips(ladder, hips)));
  }

  // from a ladder with a floor around him he goes on down until he is out of it
  private dropDown(): void {
    this.release();
    this.enter('air', 0.15);
  }

  private release(): void {
    if (this.ragdoll.ghost) this.sinceHold = 0;
    // half through the floor at the top of a ladder he falls the rest of the way, whatever made him let go
    if (this.rung) this.sinksFrom = this.rung.ladder.to;
    this.sinks = this.ragdoll.ghost = this.rung !== null && this.ragdoll.end('torso', 'end').y > this.rung.ladder.from + THROUGH_THE_TOP && this.ragdoll.embedded;
    this.hold = this.rung = this.rising = this.opening = null;
  }

  // the drawing he is at, and where his hips and hands belong
  private clung(): { drawing: Pose; hips: Point; speed?: Point; hands: Point | null; feet: { foot: 'near' | 'far'; at: Point }[] } {
    const { ledge, climb, from, tempo } = this.hold!, { x, y, side } = ledge;
    if (climb && 'moments' in climb) {
      const { drawing, hips, speed } = ascending(climb, this.actionTime / tempo);
      return { drawing, hips: { x: x + side * hips.x, y: y + hips.y }, speed: { x: side * speed.x / tempo, y: speed.y / tempo }, hands: null, feet: [] };
    }
    const at = climb ? climbingAt(climb, this.actionTime / (climb.seconds * tempo)) : ledge.wall ? { ...bracing(this.actionTime), hands: null, feet: [] } : { ...hanging(y - this.ragdoll.floor().height, this.actionTime), hands: { x: 0.06, y: LIMB_RADIUS }, feet: [] };
    // from wherever he was when he took hold
    const t = clamp01(this.actionTime / 0.14), world = (p: Point): Point => ({ x: x + side * p.x, y: y + p.y });
    return { drawing: at.drawing, hips: world({ x: from.x + (at.hips.x - from.x) * t, y: from.y + (at.hips.y - from.y) * t }), hands: at.hands && world(at.hands), feet: at.feet.map(({ foot, at: spot }) => ({ foot, at: world(spot) })) };
  }

  private hoist(at: { hips: Point; speed?: Point }): void {
    const hips = this.ragdoll.end('torso', 'end'), v = at.speed ? this.ragdoll.hipSpeed() : this.ragdoll.velocity(), pull = (off: number, speed: number): number => clamp(off * HAULING.stiffness - speed * HAULING.damping, HAULING.most);
    this.ragdoll.push(this.ragdoll.mass * pull(at.hips.x - hips.x, v.x - (at.speed?.x ?? 0)), this.ragdoll.mass * (GRAVITY + pull(at.hips.y - hips.y, v.y - (at.speed?.y ?? 0))));
  }

  // where a foot has to be lifted to, if it would go through the edge on its way
  private overEdge(p: Pose, foot: 'near' | 'far'): Point | null {
    const { x: edge, y: top, side } = this.hold!.ledge, hips = this.ragdoll.end('torso', 'end'), lifted = top + LIMB_RADIUS + CLEARANCE;
    if (!this.hold!.climb || hips.y < top - WITHIN_STEP) return null;
    const legs = [`${foot}Thigh`, `${foot}Shin`] as const, along = (f: (radians: number) => number): number => legs.reduce((sum, bone) => sum + f(p[bone] * Math.PI / 180) * SKELETON[bone].length, 0);
    const x = hips.x + this.ragdoll.facing * along(Math.sin), y = hips.y - along(Math.cos);
    return side * (x - edge) > -LIMB_RADIUS && y < lifted && y > top - WITHIN_STEP ? { x, y: lifted } : null;
  }

  // up against a wall or on his way over it, and needs both hands for that
  private get scaling(): boolean {
    return this.hold !== null && this.hold.ledge.wall && (this.action === 'hang' || (this.hold.climb !== null && 'moments' in this.hold.climb));
  }

  // the hands and feet that hold on up there by now
  private onTop(): Holding[] {
    const { climb, tempo } = this.hold!, { holds } = climb && 'moments' in climb ? ascending(climb, this.actionTime / tempo) : bracing(this.actionTime);
    return (Object.entries(holds) as [Holding, object][]).filter(([, hold]) => 'top' in hold || 'elbow' in hold).map(([limb]) => limb);
  }

  // what he holds points up as long as the wall is in the way, and lies down on top under his hand as he comes up
  private wristOnWall(): number | null {
    const { climb, tempo, ledge } = this.hold!, { holds } = climb && 'moments' in climb ? ascending(climb, this.actionTime / tempo) : bracing(this.actionTime), { y } = this.fromEdge(ledge);
    if (!holds.nearArm && y > LAID_DOWN.until) return null;
    return UPRIGHT + (FLAT - UPRIGHT) * clamp01((y - LAID_DOWN.from) / (LAID_DOWN.to - LAID_DOWN.from)) + IN_LINE - this.ragdoll.pose().nearForearm;
  }

  // done with it at the edge or on top, or he has let go. true once he is on to something else
  private upTheWall(climb: Ascent, input: Input, around: Surroundings): boolean {
    const { ledge, tempo, fast = false } = this.hold!, now = ascending(climb, this.actionTime / tempo), { touched = {} } = this.hold!, kept: Climbing['holds'] = {};
    for (const [limb, hold] of Object.entries(now.holds) as [Holding, NonNullable<Climbing['holds'][Holding]>][]) {
      const which = limb.startsWith('near') ? 'near' : 'far', { x, y } = this.ragdoll.end(`${which}${limb.endsWith('Leg') ? 'Shin' : 'elbow' in hold ? 'UpperArm' : 'Forearm'}`, 'end'), known = JSON.stringify(touched[limb]) === JSON.stringify(hold);
      const at = holdAt(hold, climb.room, this.ragdoll.pose()[`${which}Foot`]), from = this.fromEdge(ledge, { x, y });
      // not until he gets there
      if (!known && Math.hypot(from.x - at.x, from.y - at.y) > TOUCHES) continue;
      Object.assign(kept, { [limb]: hold });
      if (known) continue;
      if (limb === 'nearArm') around.emit({ kind: 'impact', material: 'leather', x, y, strength: 1 });
      else if ('wall' in hold || 'top' in hold) around.emit({ kind: 'step', x, y, strength: 2, material: this.ragdoll.floor().material });
    }
    this.hold!.touched = kept;
    if (input.down && this.fromEdge(ledge).y < LETS_GO_BELOW) {
      this.dropDown();
      return true;
    }
    if (this.actionTime < climb.seconds * tempo) return false;
    if (climb.ends === 'edge') {
      if (!input.up) {
        this.hold = { ledge, climb: null, from: this.fromEdge(ledge), tempo: 1 };
        this.enter('hang', 0.12);
        return false;
      }
      this.goOver(ledge, now.holds, fast, 0, around);
      return false;
    }
    if (climb.round) this.unwind();
    this.release();
    this.airborneTime = 0;
    this.grounded = true;
    this.stance = POSES.idle;
    this.gait = climb.ends === 'running' ? 1 : 0;
    if (this.gait) this.stridePhase = nearestPhase(this.target, runPose);
    this.enter(this.gait ? 'walk' : 'idle', 0.12);
    return true;
  }

  // his hands and feet where they have hold of something, whatever the rest of him does
  private holdingOn(climbing: Climbing): Pose {
    const pose = this.upInFront(this.reachingOut(climbing), climbing.holds), lag = pose.torso - this.ragdoll.pose().torso, behind = { ...pose };
    // his limbs hang from the back he has, not the one in the drawing
    for (const bone of BONE_NAMES) if (bone !== 'torso' && bone !== 'head') behind[bone] += lag;
    return behind;
  }

  // a hand on its way over the edge goes up in front of the wall first
  private upInFront(aimed: Pose, holds: Climbing['holds']): Pose {
    const { ledge, touched = {} } = this.hold!, leans = (hold?: object): boolean => hold !== undefined && 'elbow' in hold;
    return (['near', 'far'] as const).filter(side => !touched[`${side}Arm`] && !leans(holds[`${side}Arm`])).reduce((p, side) => {
      const [upper, lower] = [`${side}UpperArm`, `${side}Forearm`] as const, hand = this.fromEdge(ledge, this.ragdoll.end(lower, 'end')), root = this.fromEdge(ledge, this.ragdoll.end(upper, 'start'));
      const x = root.x + [upper, lower].reduce((sum, bone) => sum + Math.sin(p[bone] * Math.PI / 180) * SKELETON[bone].length, 0);
      return hand.y < 0 && x > -LIMB_RADIUS && root.x < 0 ? reachFor(p, this.ragdoll, side, 'arm', this.fromCorner(ledge, { x: -LIMB_RADIUS, y: LIMB_RADIUS + CLEARANCE }, true)) : p;
    }, aimed);
  }

  private reachingOut({ drawing, holds }: Climbing): Pose {
    const { ledge: { x, y, side } } = this.hold!, room = y - this.ragdoll.floor().height, neck = this.ragdoll.end('torso', 'start');
    return (Object.entries(holds) as [Holding, NonNullable<Climbing['holds'][Holding]>][]).reduce((p, [limb, hold]) => {
      const which = limb.startsWith('near') ? 'near' : 'far', at = holdAt(hold, room, p[`${which}Foot`]), spot = { x: x + side * at.x, y: y + at.y };
      if (!('elbow' in hold)) return reachFor(p, this.ragdoll, which, limb.endsWith('Arm') ? 'arm' : 'leg', spot);
      const upper = Math.atan2(side * (spot.x - neck.x), neck.y - spot.y) * 180 / Math.PI;
      return { ...p, [`${which}UpperArm`]: upper + 360 * Math.round((p[`${which}UpperArm`] - upper) / 360) };
    }, drawing);
  }

  private clingingPose(): Pose {
    const { climb, tempo } = this.hold!;
    if (climb && 'moments' in climb) return this.holdingOn(ascending(climb, this.actionTime / tempo));
    if (!climb && this.hold!.ledge.wall) return this.holdingOn(bracing(this.actionTime));
    const { drawing, hands, feet } = this.clung();
    const { side } = this.hold!.ledge, placed = (p: Pose, which: 'near' | 'far', limb: 'arm' | 'leg', at: Point): Pose => reachFor(p, this.ragdoll, which, limb, at);
    // comes down on its spot from above
    const planted = feet.reduce((p, { foot, at }) => placed(p, foot, 'leg', { x: at.x, y: at.y + Math.min(STEP_HEIGHT, Math.abs(this.ragdoll.end(`${foot}Shin`, 'end').x - at.x) / 3) }), drawing);
    const over = (['near', 'far'] as const).filter(foot => !feet.some(down => down.foot === foot)).reduce((p, foot) => {
      const at = this.overEdge(p, foot);
      return at ? placed(p, foot, 'leg', at) : p;
    }, planted);
    if (!hands) return over;
    return placed(placed(over, 'near', 'arm', hands), 'far', 'arm', { x: hands.x + side * OTHER_HAND, y: hands.y });
  }

  // Down, any time he is in the air, or a blow once he has left a ledge behind
  private plunges(key: Plunge['key'] | null, around: Surroundings): boolean {
    const free = this.action === 'air' && !this.guard && !this.lame && !this.armless && !this.hold && !this.rung && !this.rising && !this.sinks && !this.attack?.duel;
    if (!free || !key) return false;
    const spots = this.landingSpots(this.comingDown(around).x, around).filter(({ floor, seconds }) => seconds > (key === 'down' ? PLUNGING.least : PLUNGING.blow) && (key === 'down' || this.leftAt - floor > PLUNGING.drop));
    if (spots.length === 0) return false;
    const spent = this.holding?.spent, held = spent ? null : this.holding?.kind ?? null;
    const speed = this.ragdoll.facing * this.ragdoll.velocity().x, headroom = around.headroom(this);
    const goals = new Map(plungesWith(held, key).map(plan => [plan, this.landingSpot(plan, spots)]));
    const fits = [...goals.keys()].filter(plan => (goals.get(plan)?.seconds ?? -1) >= (plan.seconds ?? 0) && (plan.headroom ?? 0) < headroom && (!plan.flies || speed > PLUNGING.flies));
    if (fits.length === 0) return false;
    const fresh = fits.filter(({ name }) => !this.lately.includes(name)), plan = this.pick(fresh.length > 0 ? fresh : fits);
    this.lately = [...this.lately.slice(-3), plan.name];
    this.unwind();
    this.attack = this.leap = this.turning = this.showing = this.chain = null;
    this.queued = [];
    this.standing = {};
    this.ragdoll.ghost = false;
    this.fallSpeed = 0;
    this.plunge = { plan, beat: -1, time: 0, total: goals.get(plan)!.seconds, down: 0, goal: goals.get(plan)!.x, spun: 0, stuck: 0, struck: new Set(), dealt: new Map(), fired: new Set(), shot: new Set() };
    this.startBlend(0.08);
    around.emit({ kind: 'swing', attack: key === 'down' ? 'heavyKick' : key, weapon: held && !isGun(held) ? held : null, round: plan.fall.spins !== undefined, ...point(this.ragdoll.centre()), strength: 0 });
    return true;
  }

  private enemies(around: Surroundings): Stickman[] {
    return around.figures().filter(figure => figure !== this && figure.guard !== this.guard);
  }

  // when and where his feet get to the floor, if nothing changes
  private comingDown(around: Surroundings): { seconds: number; x: number; floor: number } {
    const hips = this.ragdoll.end('torso', 'end'), v = this.ragdoll.velocity();
    let x = hips.x, floor = -Infinity, seconds = 0;
    for (let i = 0; i < 3; i++) {
      floor = around.floorAt(x, hips.y);
      seconds = this.fallsFor(floor);
      if (floor === -Infinity) break;
      x = hips.x + v.x * seconds;
    }
    return { seconds, x, floor };
  }

  // seconds until he stands on that floor
  private fallsFor(floor: number): number {
    const { y } = this.ragdoll.velocity(), drop = this.ragdoll.end('torso', 'end').y - floor - STANDING_HIPS;
    return Math.max(0, (y + Math.sqrt(Math.max(0, y * y + 2 * GRAVITY * drop))) / GRAVITY);
  }

  // everywhere he can get to from here, level and with nothing in the way, and who is there. off is how far he has to steer for it
  private landingSpots(x: number, around: Surroundings): LandingSpot[] {
    const hips = this.ragdoll.end('torso', 'end'), { y: up } = this.ragdoll.velocity(), foes = this.enemies(around).filter(({ dead, action }) => !dead && action !== 'down');
    const reach = Math.min(PLUNGING.aside, PLUNGING.fastest * this.fallsFor(around.floorAt(x, hips.y)));
    return Array.from({ length: 21 }, (_, i) => x + (i - 10) / 10 * reach).flatMap(at => {
      const floor = around.floorAt(at, hips.y), seconds = this.fallsFor(floor);
      if (floor === -Infinity || Math.abs(at - hips.x) > PLUNGING.fastest * seconds) return [];
      const arc = Array.from({ length: 7 }, (_, step) => step / 6 * seconds).map(time => ({ x: hips.x + (at - hips.x) * time / seconds, y: hips.y + up * time - GRAVITY * time * time / 2 }));
      const clear = arc.slice(1).every((to, step) => around.open(arc[step]!, to)) && [-0.3, 0.3].every(side => Math.abs(around.floorAt(at + side, hips.y) - floor) < 0.2);
      return clear ? [{ x: at, floor, seconds, off: Math.abs(at - x), crowd: foes.filter(figure => figure.level({ x: at, y: floor + STANDING_HIPS })).map(({ ragdoll }) => ragdoll.end('torso', 'end').x).filter(his => Math.abs(his - at) < PLUNGING.minds) }] : [];
    });
  }

  // in the thick of them. null if this one does not suit them
  private landingSpot({ between, short }: Plunge, spots: LandingSpot[]): LandingSpot | null {
    const { facing } = this.ragdoll, within = ({ crowd }: LandingSpot, at: number, reach: number): number => crowd.filter(his => Math.abs(his - at) < reach).length;
    const best = (score: (spot: LandingSpot) => number): LandingSpot => spots.reduce((a, b) => score(b) - b.off * 0.25 > score(a) - a.off * 0.25 ? b : a);
    if (between) {
      const evenly = (spot: LandingSpot): number => Math.min(...[1, -1].map(side => within(spot, spot.x + side * 0.6, 0.45))), spot = best(evenly);
      return evenly(spot) > 0 ? spot : null;
    }
    if (short === undefined || spots.every(({ crowd }) => crowd.length === 0)) return best(spot => within(spot, spot.x, 1.4) + 0.3 * within(spot, spot.x, 2.8));
    const from = (spot: LandingSpot): number => Math.min(...spot.crowd.map(his => facing * (his - spot.x)).filter(ahead => ahead > 0)), spot = best(at => -4 * Math.min(9, Math.abs(from(at) - short)));
    return Math.abs(from(spot) - short) < 0.4 ? spot : null;
  }

  private plungeOn(impatient: boolean, dt: number, around: Surroundings): void {
    const plunge = this.plunge!, { plan } = plunge;
    plunge.time += dt;
    if (plunge.beat < 0) this.plummet(plunge, dt, around);
    else {
      const beat = plan.lands[plunge.beat]!, last = plunge.beat === plan.lands.length - 1;
      if (!last) this.queued = [];
      if (plunge.time >= beat.seconds || (last && plunge.time > beat.seconds * PLUNGING.patience && (impatient || this.queued.length > 0))) {
        if (last) return this.riseAgain();
        this.nextBeat(plunge, plunge.beat + 1);
      }
    }
    const landing = plan.lands[plunge.beat];
    this.grounded = landing !== undefined;
    this.airborneTime = landing ? 0 : this.airborneTime;
    for (const shot of landing?.shots ?? plan.fall.shots ?? []) if (!plunge.fired.has(shot) && (landing ? plunge.time : plunge.down) >= shot.at) this.shootFrom(plunge, shot, around);
    for (const shock of landing?.shocks ?? plan.fall.shocks ?? []) this.shake(plunge, shock, around);
    this.ragdoll.dropping = true;
    this.ragdoll.swinging = BONE_NAMES;
    const blade = landing ? landing.blade : plan.fall.blade && playNumbers(plan.fall.blade, plunge.down);
    if (this.holding) this.holding.wrist = blade === undefined ? null : blade + IN_LINE - this.ragdoll.pose().nearForearm;
    this.move(dt);
    if (!landing) return;
    if (!landing.hops) this.holdHips(hipClearance(this.target));
    this.drift(this.ragdoll.facing * (landing.skids ?? 0) * (1 - clamp01(plunge.time / landing.seconds) / 2), STEER_GAIN, DUEL_FORCE);
  }

  private plummet(plunge: Plunging, dt: number, around: Surroundings): void {
    const { seconds } = this.comingDown(around), hips = this.ragdoll.end('torso', 'end'), v = this.ragdoll.velocity(), { height } = this.ragdoll.floor();
    plunge.down = Math.max(plunge.down, 1 - seconds / plunge.total);
    const caught = this.fallSpeed > PLUNGING.falling && this.fallSpeed + v.y > PLUNGING.caught && hips.y - height < PLUNGING.low, fell = Math.max(this.fallSpeed, -v.y);
    this.fallSpeed = caught ? fell : Math.max(0, -v.y);
    this.ragdoll.addVelocity(clamp((plunge.goal - hips.x) / Math.max(seconds, 0.1), PLUNGING.fastest) - v.x, 0);
    plunge.stuck = Math.hypot(v.x, v.y) < HOOKED.speed ? plunge.stuck + dt : 0;
    // whichever gets there first, his hips to where they belong or some part of him to the floor
    const short = Math.min(hips.y - height - hipClearance(plunge.plan.lands[0]!.drawing), this.ragdoll.lowest() - height);
    // or something loose is in the way, or he is on his way up past the edge he jumped from
    if (!caught && (v.y > 0.5 || (short > this.fallSpeed * PLUNGING.early && plunge.stuck < PLUNGING.stuck))) return;
    this.enter('land', 0);
    this.nextBeat(plunge, 0);
    const { material } = this.ragdoll.floor(), at = { x: hips.x, y: height };
    around.emit({ kind: 'land', ...at, strength: this.fallSpeed, material });
    around.emit({ kind: 'slam', ...at, strength: this.fallSpeed });
    around.quake(this, PLUNGING.quake);
  }

  private nextBeat(plunge: Plunging, beat: number): void {
    const { fall, lands } = plunge.plan, before = lands[plunge.beat], next = lands[beat]!;
    plunge.spun += before ? before.spins ?? 0 : turnsIn(fall.spins, plunge.total);
    Object.assign(plunge, { beat, time: 0, struck: new Set() });
    this.startBlend(next.arrives ?? 0.1);
    if (next.hops) this.ragdoll.addVelocity(0, next.hops - this.ragdoll.velocity().y);
  }

  // on his feet again, and fair game
  private riseAgain(): void {
    this.plunge = null;
    this.unwind();
    this.gait = 0;
    this.stance = POSES.idle;
    this.ragdoll.dropping = false;
    this.ragdoll.swinging = [];
    this.enter('idle', 0.2);
  }

  private plunging({ plan: { fall, lands }, beat, time, down }: Plunging): Pose {
    const landing = lands[beat];
    if (landing) return landing.drawing;
    if (time < PLUNGING.windUp) return fall.windUp;
    return fall.every ? fall.drawings[Math.floor(time / fall.every) % fall.drawings.length]! : playDrawings(fall.drawings, down)!;
  }

  private whirled({ plan: { fall, lands }, beat, time, down, spun, total }: Plunging): number {
    const landing: Landing | undefined = lands[beat];
    return 2 * Math.PI * (spun + (landing ? (landing.spins ?? 0) * clamp01(time / landing.seconds) : turnsIn(fall.spins, total) * down));
  }

  private shake(plunge: Plunging, shock: Shock, around: Surroundings): void {
    const { at = 0, ripples = Infinity, from = 0, to, side, most = Infinity, aloft } = shock, { struck, dealt, time, beat, plan } = plunge;
    if (beat >= 0 && time < at) return;
    const middle = this.ragdoll.end('torso', 'end'), floor = this.ragdoll.floor().height, lowest = this.ragdoll.lowest(), off = ({ ragdoll }: Stickman): number => this.ragdoll.facing * (ragdoll.centre().x - middle.x);
    const inReach = (figure: Stickman): boolean => {
      const ahead = off(figure), away = Math.abs(ahead), his = figure.ragdoll.centre().y;
      if (figure.dead || struck.has(figure) || away > to || away < from || (side && (ahead > 0) !== (side === 'front')) || time < at + away / ripples) return false;
      if (beat < 0 && (figure.action === 'down' || lowest > figure.ragdoll.end('head', 'end').y + 0.2 || his > middle.y + 1)) return false;
      if (Math.abs(figure.ragdoll.floor().height - floor) > 0.6 && beat >= 0) return false;
      if (aloft && figure.floored) return false;
      return around.open({ x: middle.x, y: Math.max(middle.y, floor + 0.5) }, figure.ragdoll.centre());
    };
    for (const figure of this.enemies(around).filter(inReach).sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))) {
      const already = dealt.get(shock) ?? 0;
      if (already >= most) return;
      dealt.set(shock, already + 1);
      struck.add(figure);
      this.shock(figure, shock, plan.key, around);
    }
  }

  private shock(figure: Stickman, { blow, stuns, cuts, halves }: Shock, key: Plunge['key'], around: Surroundings): void {
    if (stuns) figure.stun(stuns);
    if (!blow) return;
    const at = figure.ragdoll.centre(), direction = Math.sign(at.x - this.ragdoll.end('torso', 'end').x) || this.ragdoll.facing, dealt = { ...blow, damage: blow.damage * figure.feels };
    const weapon = this.holding && !isGun(this.holding.kind) && key !== 'down' && limbOf(key) === 'arm' ? this.holding.kind : null, whole = figure.ragdoll.lost.length === 0;
    if (figure.floored) figure.trodden(dealt, direction);
    else figure.hurt(dealt, direction, around);
    if (halves && figure.dead && whole) figure.halve(around);
    else if (cuts && whole) figure.sever(cuts === 'head' ? 'head' : cuts === 'leg' ? 'nearShin' : this.roll() < 0.5 ? 'nearForearm' : 'farUpperArm', direction, around);
    around.emit({ kind: 'hit', attack: key === 'down' ? 'heavyKick' : key, weapon, material: 'flesh', thrown: blow.knockdown, ...point(at), strength: Math.hypot(...blow.launch) + 3 });
  }

  // forgets what he was doing
  stun(seconds: number): void {
    if (this.dead || this.helpless) return;
    if (this.attack?.duel) return;
    this.attack = null;
    this.queued = [];
    this.stunned = seconds;
  }

  // at somebody who is there, or not at all. he does not have to look
  private shootFrom(plunge: Plunging, shot: Shot, around: Surroundings): void {
    plunge.fired.add(shot);
    const gun = this.holding;
    if (!gun || gun.spent) return;
    const { x, y } = this.ragdoll.end('torso', 'start'), off = ({ ragdoll }: Stickman): number => this.ragdoll.facing * (ragdoll.centre().x - x), away = (figure: Stickman): number => Math.abs(off(figure)) + (plunge.shot.has(figure) ? 10 : 0) + (figure.action === 'down' ? 5 : 0);
    const seen = this.enemies(around).filter(figure => !figure.dead && (shot.to === 'under' ? Math.abs(off(figure)) < PLUNGING.under : off(figure) * (shot.to === 'front' ? 1 : -1) > 0.1) && Math.abs(off(figure)) < SNIPED_FROM && around.open({ x, y }, figure.aimPoint('chest')));
    const [figure] = seen.sort((a, b) => away(a) - away(b));
    if (!figure) return;
    plunge.shot.add(figure);
    const attack = { ...this.newAttack('lightPunch'), mark: { figure, spot: figure.action === 'down' ? 'chest' as const : shot.spot } };
    gun.aimAt(figure.aimPoint(attack.mark.spot));
    this.shoot(attack, around);
    if (plunge.plan.fall.brakes !== undefined && plunge.beat < 0) {
      this.ragdoll.addVelocity(0, plunge.plan.fall.brakes - this.ragdoll.velocity().y);
      this.fallSpeed = 0;
    }
  }

  // off a ladder and into the window next to it, whichever way he hangs there
  private leavesThrough(steer: number, level: number, around: Surroundings): boolean {
    if (!this.windowAhead(steer, DIVING_THROUGH.ladder.from, level, around) || this.armless || this.lame) return false;
    this.release();
    this.sinks = false;
    if (this.ragdoll.facing !== steer) {
      this.ragdoll.turn();
      this.holding?.attach(this.ragdoll);
    }
    return this.divesThrough(steer, DIVING_THROUGH.ladder.from, around, level);
  }

  private windowAhead(way: number, reach: number, level: number, around: Surroundings): Opening | undefined {
    const { x, y } = this.ragdoll.centre(), off = (opening: Opening): number => way * (opening.x - x);
    return around.windows.filter(one => off(one) > 0.1 && off(one) < reach && Math.abs((one.low + one.high) / 2 - y) < level).sort((a, b) => off(a) - off(b))[0];
  }

  // through the window he is heading for, glass or no glass
  private divesThrough(steer: number, reach: number, around: Surroundings, level?: number): boolean {
    const { x, y } = this.ragdoll.centre(), { facing } = this.ragdoll;
    if (steer !== facing || (this.attack && !this.leap) || this.hold || this.lame || this.helpless || this.armless || (this.action === 'air' && facing * this.ragdoll.velocity().x < 1)) return false;
    const opening = this.windowAhead(facing, reach, level ?? DIVING_THROUGH.off, around);
    if (!opening || (opening.whole && level === undefined && !this.hunting)) return false;
    this.leapOff(THROUGH_WINDOW, around);
    this.opening = opening;
    this.ragdoll.ghost = true;
    // so that he is in the middle of it when he gets there
    const { x: across, y: rising } = this.ragdoll.velocity(), seconds = facing * (opening.x - x) / Math.abs(across);
    this.ragdoll.addVelocity(0, clamp(((opening.low + opening.high) / 2 - y) / seconds + GRAVITY * seconds / 2, DIVING_THROUGH.steepest) - rising);
    return true;
  }

  private passesThrough(): boolean {
    if (!this.opening) return false;
    const { x, y } = this.ragdoll.centre(), past = this.ragdoll.facing * (x - this.opening.x);
    // or past it with the floor coming up, where a ghost would sink into it
    const beyond = past > DIVING_THROUGH.clear || (past > DIVING_THROUGH.landing && this.feet().y - this.ragdoll.floor().height < DIVING_THROUGH.landing);
    // or he never got there, and falls back down on this side
    const missed = !beyond && this.ragdoll.facing * this.ragdoll.velocity().x < 0.5 && y < this.opening.low;
    if (beyond || missed) {
      this.opening = null;
      this.ragdoll.ghost = false;
    }
    return !beyond && !missed;
  }

  // jumps off for show, and is down when it is over
  private leapOff(leap: Leap, around: Surroundings): void {
    const { move, up, away } = leap, { facing } = this.ragdoll, v = this.ragdoll.velocity(), high = Math.max(0.2, this.ragdoll.end('torso', 'end').y - this.floorAhead(around) - STANDING_HIPS);
    this.leap = leap;
    this.ragdoll.addVelocity(facing * Math.max(away, facing * v.x) - v.x, up - v.y);
    around.emit({ kind: 'jump', ...this.feet(), strength: up });
    const seconds = (up + Math.sqrt(up * up + 2 * GRAVITY * high)) / GRAVITY;
    this.queued = [];
    this.attack = { ...this.newAttack('lightKick'), strikes: [{ ...this.strikeWith('lightKick'), move, landed: true, tempo: LEAP_HELD * seconds / (move.seconds.windUp + move.seconds.strike) }] };
    this.enter('air', 0.06);
  }

  // how low it is where he is going
  private floorAhead(around: Surroundings): number {
    return around.floorAt(this.ragdoll.end('torso', 'end').x + this.ragdoll.facing, this.ragdoll.end('torso', 'end').y);
  }

  private touchDown(around: Surroundings): void {
    around.emit({ kind: 'land', ...this.feet(), strength: this.fallSpeed, material: this.ragdoll.floor().material });
    const { leap } = this, hard = this.fallSpeed > HARD_LANDING, moving = this.ragdoll.facing * this.ragdoll.velocity().x > ROLLING_SPEED;
    this.leap = this.hold = null;
    if (this.attack?.strikes[0]!.move.dives) {
      this.attack = null;
      return this.rollOut(DIVE_ROLL);
    }
    if (leap && this.attack) {
      if (this.attack.strikes[0]!.move.flips) this.unwind();
      this.attack = null;
    }
    const busy = this.attack !== null || this.lame !== null;
    if (!busy && leap?.lands === 'hands') return this.rollOut(DIVE_ROLL);
    if (!this.attack && (this.fallSpeed > LONG_FALL || (!busy && (leap ? leap.lands === 'roll' : hard && moving)))) return this.rollOut(ROLL_OUT);
    // on one foot, and he runs on
    if (!busy && !leap && !hard && moving && this.gait > SLIDING_GAIT && (this.ragdoll.facing === 1 ? this.held.right : this.held.left)) {
      this.stridePhase = nearestPhase(this.target, runPose);
      return this.enter('walk', 0.1);
    }
    this.kneels = !busy && hard && leap?.lands !== 'feet';
    // down on one knee he has stopped running, or straightening up would throw him in the air
    if (this.kneels) this.gait = 0;
    this.landing = this.vary(LANDINGS, this.landing);
    this.enter('land', 0.06);
  }

  private rollOut(roll: GetUp): void {
    this.getUp = roll;
    this.ragdoll.lie();
    this.target = this.ragdoll.gatherSelf(this.ragdoll.facing);
    this.enter('rise', 0.07);
  }

  // whether space is for what he holds and what lies on the floor
  get handles(): boolean {
    return this.crouching || this.sinceDown < HANDLING_SECONDS;
  }

  // one button: with down it handles things on the floor, without it opens doors and gets on ladders
  private interact(pressed: boolean, around: Surroundings): void {
    if (this.reaching || this.flipped || this.patient || this.smashing || this.boarding) return;
    if (pressed && this.slidesAway(around)) {
      this.handling = 0;
      return;
    }
    if (this.handles) return this.handle(around);
    if (pressed && this.useStanding(around)) this.handling = 0;
  }

  private useStanding(around: Surroundings): boolean {
    if (this.action === 'air') return this.snatching > 0 || this.vault(around);
    if (!this.grounded) return false;
    if (this.grab(around) || this.useElevator(around) || this.takeHold(around) || this.kneelBy(around) || this.smashIn(around) || this.reachIn(around) || this.reachForPills(around) || this.takeDown(around)) return true;
    const { x } = this.ragdoll.centre(), { y } = this.feet();
    const door = around.doors.find(d => !d.fallen && Math.abs(d.x - x) < DOOR_REACH && Math.abs(d.y - y) < 1 && Math.sign(d.x - x) === this.ragdoll.facing);
    if (this.stretchFor(around, door ? Math.abs(door.x - x) : LADDER.stretch)) return true;
    if (!door) return this.throwSword(around);
    if (door.barred && door.barred !== this.ragdoll.facing) around.unbar(door);
    if (door.barred) {
      around.emit({ kind: 'thud', x: door.x, y: door.y + 1, strength: 3, material: 'wood' });
      return true;
    }
    if (!door.toggle(around.figures(), this.ragdoll.facing)) return false;
    around.emit({ kind: 'door', open: door.open, kicked: false, x: door.x, y: door.y + 1, strength: 0 });
    return true;
  }

  // in, if the doors are open, or else the button
  private useElevator({ elevators, emit }: Surroundings): boolean {
    if (this.guard || this.attack || this.armless) return false;
    const { x } = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor();
    for (const elevator of elevators) {
      const { lift } = elevator, floor = [lift.low, lift.high].find(y => Math.abs(y - height) < 0.3), button = { x: lift.x + LIFT.button.x, y: height + LIFT.button.y };
      if (floor === undefined) continue;
      if (elevator.opensOn(floor) && Math.abs(lift.x - x) < LIFT.within) {
        this.boarding = { elevator, waited: 0 };
        return true;
      }
      if (Math.abs(button.x - x) > LIFT.reach) continue;
      elevator.press(floor, does => emit({ kind: 'elevator', does, ...button, strength: 0 }));
      this.pressing = { at: button, time: 0 };
      this.startBlend(0.1);
      return true;
    }
    return false;
  }

  // to the middle of the car, and once he stands still it takes over
  private advanceBoarding(dt: number, { emit }: Surroundings): void {
    if (this.pressing && (this.pressing.time += dt) > PRESSES_FOR) {
      this.pressing = null;
      this.startBlend(0.2);
    }
    if (!this.boarding) return;
    const { elevator } = this.boarding, { ragdoll } = this;
    this.boarding.waited += dt;
    if (this.attack || this.lob || !this.afoot || this.boarding.waited > BOARDING.gives || elevator.state !== 'open') {
      this.boarding = null;
      return;
    }
    elevator.hold();
    if (this.errand(0) !== 0 || this.turning || Math.abs(ragdoll.velocity().x) > BOARDING.still || this.action !== 'idle' || this.actionTime < BOARDING.settles) return;
    this.interrupt();
    this.enter('idle', 0.1);
    this.getIn(elevator);
    elevator.board();
    emit({ kind: 'elevator', does: 'music', x: elevator.lift.x, y: elevator.y + LIFT.height, strength: 0 });
  }

  // nothing in the car is solid, so the mirror is all there is to it
  private turnInside(way: number): void {
    if (way === this.ragdoll.facing) return;
    this.ragdoll.turn();
    this.holding?.attach(this.ragdoll);
    this.holding?.body.setActive(false);
  }

  getIn(elevator: Elevator): void {
    this.riding = elevator;
    this.ragdoll.ride(elevator.y);
    this.holding?.body.setActive(false);
  }

  // as far as the car or the escalator has gone, with every place on it that he has in mind
  ride(up: number, along = 0): void {
    this.ragdoll.carry(up, along);
    const item = this.holding?.body, { footing, standing, attack } = this;
    if (item) place(item, new Vec2(item.getPosition().x + along, item.getPosition().y + up), item.getAngle());
    this.leftAt += up;
    for (const foot of Object.keys(standing) as (keyof typeof standing)[]) standing[foot]! += along;
    if (attack?.duel) for (const victim of victimsOf(attack.duel)) victim.x += along;
    if (!footing) return;
    footing.under += up;
    footing.height += up;
    footing.wanted += up;
    if (footing.stays !== null) footing.stays += along;
    for (const foot of [footing.near, footing.far]) {
      foot.x += along;
      foot.y += up;
      if (foot.stands !== null) foot.stands += along;
      if (foot.step) foot.step = { from: foot.step.from + along, to: foot.step.to + along, seen: foot.step.seen + along };
    }
  }

  alight(): void {
    this.riding?.leave();
    this.riding = null;
    this.ragdoll.ride(null);
    this.holding?.body.setActive(true);
  }

  private takeDown(around: Surroundings): boolean {
    if (this.holding || this.attack) return false;
    const hips = this.ragdoll.end('torso', 'end'), item = around.items.find(one => one.propped && !one.shelved && one.distance(hips.x) < TAKING_REACH && Math.abs(one.position().y - hips.y) < 1) ?? around.unhook(this);
    if (!item) return false;
    this.reachFor(item);
    return true;
  }

  private reachFor(item: Item): void {
    this.reaching = { item, time: 0, there: 0, high: true };
    this.startBlend(REACH_SECONDS);
  }

  // his hands have to be free for a gun, but not for grenades
  private smashIn(around: Surroundings): boolean {
    const cabinet = this.attack || this.armless ? null : around.cabinetBy(this);
    if (!cabinet || (!cabinet.holds && this.grenades >= GRENADE.most)) return false;
    if (cabinet.holds && this.holding) this.letGo(around, true);
    const luck = this.roll(), how = this.holding || luck < SMASHING.elbow ? 'elbow' : luck < SMASHING.elbow + SMASHING.fist ? 'fist' : 'boot';
    this.smashing = { cabinet, how, time: 0, waited: 0 };
    this.startBlend(0.08);
    return true;
  }

  private advanceSmash(dt: number, around: Surroundings): void {
    if (!this.smashing) return;
    const { cabinet, how, waited } = this.smashing;
    if (this.attack || this.lob || !this.afoot || cabinet.broken || waited > REACHING_SECONDS) {
      this.smashing = null;
      return this.startBlend(0.15);
    }
    this.smashing.waited += dt;
    if (this.towardsItem() !== 0 || this.turning) return;
    if ((this.smashing.time += dt) < SMASHING.lands[how]) return;
    around.smash(cabinet, this.ragdoll.facing);
    this.smashing = null;
    if (cabinet.holds) this.reachFor(cabinet.holds);
    else this.reachIn(around);
    this.startBlend(SMASHING.returns);
  }

  // whether he is about to take it
  wants(item: Item): boolean {
    return this.reaching?.item === item;
  }

  private reachIn(around: Surroundings): boolean {
    const cabinet = this.attack || this.armless || this.grenades >= GRENADE.most ? null : around.stash(this);
    if (!cabinet) return false;
    this.pocketing = { from: cabinet, at: cabinet.middle, time: 0 };
    this.startBlend(REACH_SECONDS);
    return true;
  }

  private reachForPills(around: Surroundings): boolean {
    const cabinet = this.guard || this.attack || this.armless || this.painkillers >= PAINKILLERS.most ? null : around.medicine(this);
    if (!cabinet) return false;
    if (!cabinet.open && !cabinet.broken) around.emit({ kind: 'pills', does: 'open', ...cabinet.middle, strength: 0 });
    cabinet.open = true;
    this.pocketing = { from: cabinet, at: cabinet.middle, time: 0 };
    this.startBlend(REACH_SECONDS);
    return true;
  }

  private swallow(around: Surroundings): void {
    if (this.painkillers === 0 || this.dead || this.helpless || this.armless || this.lob || this.health + this.relief > MAX_HEALTH - 1) return;
    this.painkillers--;
    this.relief += PAINKILLERS.heals;
    this.swallowed = 0;
    this.startBlend(0.12);
    around.emit({ kind: 'pills', does: 'swallow', ...point(this.ragdoll.end('head', 'start')), strength: 0 });
  }

  // a little at a time, up to where it gets him
  private ease(dt: number): void {
    const before = this.swallowed;
    this.swallowed += dt;
    if (before < PAINKILLERS.swallows && this.swallowed >= PAINKILLERS.swallows) this.startBlend(0.2);
    this.relief = this.dead ? 0 : Math.max(0, Math.min(this.relief, MAX_HEALTH - this.health));
    const dose = Math.min(this.relief, PAINKILLERS.pace * dt);
    this.health += dose;
    this.relief -= dose;
  }

  // the bottle is at his mouth, in the hand with nothing in it
  get swallowing(): 'near' | 'far' | null {
    if (this.swallowed >= PAINKILLERS.swallows || this.dead || this.attack || this.lob || this.clinging || this.pocketing || this.smashing || this.patient || this.helpless) return null;
    return this.holding ? 'far' : 'near';
  }

  // onto his belt, as many as there is room for
  private advancePocket(dt: number, around: Surroundings): void {
    if (!this.pocketing) return;
    const { from, at } = this.pocketing;
    if ((this.pocketing.time += dt) < POCKETING_SECONDS && !this.attack && !this.lob && this.action !== 'air') return;
    this.pocketing = null;
    this.startBlend(0.2);
    if (this.attack || this.lob || this.action === 'air') return;
    if (from instanceof Keepsake) {
      around.puts(from);
      if (from.kind === 'hat') this.hat = 'head';
      else this.cigarette = { lit: true, burnt: from.burnt };
      return around.emit({ kind: 'idle', does: 'wear', ...at, strength: 0 });
    }
    if (!Array.isArray(from) && from.pills > 0) {
      const bottles = Math.min(from.pills, PAINKILLERS.most - this.painkillers);
      from.pills -= bottles;
      this.painkillers += bottles;
      return around.emit({ kind: 'pills', does: 'take', ...at, strength: 0 });
    }
    const room = GRENADE.most - this.grenades, taken = Array.isArray(from) ? from.slice(0, room) : Math.min(from.grenades, room);
    if (Array.isArray(taken)) for (const grenade of taken) around.pocket(grenade);
    else (from as Decor).grenades -= taken;
    this.grenades += Array.isArray(taken) ? taken.length : taken;
    around.emit({ kind: 'grenade', does: 'take', ...at, strength: 0 });
  }

  // busy with a grenade
  get lobs(): boolean {
    return this.lob !== null;
  }

  // how long he has had one ready in his hand, seconds
  get cooking(): number | null {
    return this.lob?.since === null ? this.lob.time : null;
  }

  private advanceLob(input: Input, dt: number, around: Surroundings): void {
    this.tossing = this.lob || input.grenade ? this.pastLadder(Number(input.up) - Number(input.down), around) ?? (this.lob ? this.tossing : null) : null;
    this.fumbling = input.grenade && !this.held.grenade ? LOB.waits : Math.max(0, this.fumbling - dt);
    if (!this.lob) {
      if (this.fumbling > 0 && this.grenades > 0 && !this.armless && LOBBING_FROM.includes(this.action) && !this.plunge && (!this.attack || this.attack.phase === 'recover') && !this.attack?.duel) this.pullPin(around);
      return;
    }
    const { lob } = this;
    lob.time += dt;
    if (lob.since === null) {
      if (!input.grenade && lob.time >= LOB.cocks) lob.since = 0;
      return;
    }
    lob.since += dt;
    if (lob.grenade && lob.since >= LOB.lets) {
      const { x, y } = this.ragdoll.end('nearForearm', 'end'), chest = this.aimPoint('chest');
      // not from the far side of a wall
      lob.grenade.carry(around.open(chest, { x, y }) ? { x, y } : chest);
      const from = point(lob.grenade.body.getPosition());
      lob.grenade.fly(this.tossing ? this.throwPast(from, this.tossing, around) : this.throwAt(from, lob.grenade.left, around), -this.ragdoll.facing * LOB.spin);
      if (this.tossing) lob.grenade.slip(this.tossing.way, this.tossing.ladder.to + (this.tossing.way > 0 ? TOSSING.over : -TOSSING.under));
      lob.grenade = null;
      around.emit({ kind: 'grenade', does: 'throw', x, y, strength: 0 });
    }
    if (lob.since >= LOB.ends) this.endLob();
  }

  private pullPin(around: Surroundings): void {
    this.fumbling = 0;
    this.grenades--;
    this.attack = this.reaching = this.smashing = this.showing = this.pocketing = null;
    this.queued = [];
    this.lob = { grenade: around.pull(this), time: 0, since: null };
    this.holding?.attach(this.ragdoll, this.ragdoll.facing, 'farForearm');
    this.startBlend(LOB.cocks);
    around.emit({ kind: 'grenade', does: 'pin', ...point(this.ragdoll.end('nearForearm', 'end')), strength: 0 });
  }

  private endLob(): void {
    this.lob = null;
    this.startBlend(0.2);
    if (this.holding?.arm === 'farForearm') this.holding.attach(this.ragdoll, this.ragdoll.facing, 'nearForearm');
  }

  // it slips out of his hand, and burns on where it lands
  fumble(): void {
    if (!this.lob) return;
    const { x, y } = this.ragdoll.velocity();
    this.lob.grenade?.fly({ x: x / 2, y: y / 2 }, 0);
    this.endLob();
  }

  // a ladder beside him that goes that way, and room for a grenade to get past it
  private pastLadder(way: number, { ladders }: Surroundings): Tossing | null {
    const { x } = this.ragdoll.centre(), { height } = this.ragdoll.floor();
    const ladder = way === 0 ? undefined : ladders.filter(one => Math.abs(one.x - x) < TOSSING.reach && Math.abs((way > 0 ? one.from : one.to) - height) < 0.3).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    return ladder ? { ladder, way } : null;
  }

  // through the hole beside the ladder, and a little further that way once it is there
  private throwPast(from: Point, { ladder, way }: Tossing, around: Surroundings): Point {
    const foe = this.enemies(around).filter(figure => !figure.dead && way * (figure.ragdoll.centre().y - this.ragdoll.centre().y) > OTHER_FLOOR).sort((a, b) => Math.abs(a.ragdoll.centre().x - ladder.x) - Math.abs(b.ragdoll.centre().x - ladder.x))[0];
    const aside = foe ? Math.sign(foe.ragdoll.centre().x - ladder.x) || 1 : this.ragdoll.facing, rises = way > 0 ? Math.sqrt(2 * GRAVITY * Math.max(0.1, ladder.to + TOSSING.peaks - from.y)) : -TOSSING.down;
    const seconds = way > 0 ? (rises - Math.sqrt(2 * GRAVITY * TOSSING.peaks)) / GRAVITY : (rises + Math.sqrt(rises * rises + 2 * GRAVITY * Math.max(0.05, from.y - ladder.to))) / GRAVITY;
    return { x: clamp((ladder.x + aside * TOSSING.aside - from.x) / Math.max(0.08, seconds), TOSSING.fastest), y: rises };
  }

  // to the feet of the nearest one ahead, under the ceiling, and there before it goes off if it can be
  private throwAt(from: Point, left: number, around: Surroundings): Point {
    const { facing } = this.ragdoll, ahead = (figure: Stickman): number => facing * (figure.ragdoll.centre().x - from.x);
    const foe = this.enemies(around).filter(figure => !figure.dead && ahead(figure) > 0 && ahead(figure) < LOB.farthest && around.open(from, figure.aimPoint('chest'))).sort((a, b) => ahead(a) - ahead(b))[0];
    const at = foe ? { x: foe.ragdoll.centre().x, y: foe.feet().y } : { x: from.x + facing * (this.crouching ? LOB.rolled : LOB.blind), y: this.feet().y };
    const off = Math.abs(at.x - from.x), room = Math.max(0.05, around.headroom(this) - (from.y - this.ragdoll.floor().height) - LOB.clears), rises = (seconds: number): number => (at.y - from.y) / seconds + GRAVITY * seconds / 2;
    let seconds = Math.min(LOB.least + off * LOB.each, Math.max(LOB.least, left)) * (this.crouching ? 0.6 : 1);
    while (seconds > 0.15 && squared(Math.max(0, rises(seconds))) / (2 * GRAVITY) > room) seconds *= 0.9;
    const x = foe ? at.x + foe.ragdoll.velocity().x * seconds : at.x;
    return this.throughGlass(from, { x: (x - from.x) / seconds, y: rises(seconds) }, around);
  }

  // a shut door in the way with glass in it, and it goes through the middle of that
  private throughGlass(from: Point, velocity: Point, around: Surroundings): Point {
    const { facing } = this.ragdoll, middle = Door.height * (Door.glass.low + Door.glass.high) / 2;
    const door = around.doors.filter(one => !one.open && one.glazed && facing * (one.x - from.x) > 0.2 && facing * (one.x - from.x) < LOB.farthest && Math.abs(one.y - this.ragdoll.floor().height) < 0.3)
      .sort((a, b) => facing * (a.x - b.x))[0];
    if (!door || facing * velocity.x <= 0) return velocity;
    const seconds = (door.x - from.x) / velocity.x, height = from.y + velocity.y * seconds - GRAVITY * seconds * seconds / 2 - door.y;
    if (door.inGlass(height) && Math.abs(height - middle) < GLASS_MARGIN) return velocity;
    // flatter and faster, so that it gets there on its way down
    const flies = Math.abs(door.x - from.x) / GLASS_SPEED;
    return { x: (door.x - from.x) / flies, y: (door.y + middle - from.y) / flies + GRAVITY * flies / 2 };
  }

  // a grenade in the one hand, and whatever he had in the other
  private lobbing(pose: Pose): Pose {
    if (this.smashing && this.towardsItem() === 0) {
      const { how, time } = this.smashing, drawing = playDrawings(SMASHES[how], time / SMASHING.lands[how])!;
      return how === 'boot' ? drawing : { ...withNearArm(pose, [drawing.nearUpperArm, drawing.nearForearm]), torso: drawing.torso, head: drawing.head };
    }
    if (this.pressing) return reachFor(pose, this.ragdoll, this.holding ? 'far' : 'near', 'arm', this.pressing.at);
    if (this.pocketing) return reachFor(pose, this.ragdoll, this.holding ? 'far' : 'near', 'arm', this.pocketing.at);
    if (this.swallowing) return reachFor(pose, this.ragdoll, this.swallowing, 'arm', this.mouth().at);
    if (!this.lob) return pose;
    const { since } = this.lob, low = this.crouching ? 'low' : 'high', near = LOB_ARMS[low][since === null ? 0 : since < LOB.lets * 1.4 ? 1 : 2]!;
    const [farUpperArm, farForearm] = this.holding ? ITEMS[this.holding.kind].carry : FREE_ARM;
    return { ...withNearArm(pose, near), farUpperArm, farForearm };
  }

  // flat on the floor, that way, and as easy to finish there as anybody else
  hitTheDeck(direction: number, around: Pick<Surroundings, 'emit'>): void {
    if (this.helpless || !this.grounded || this.untouchable) return;
    this.interrupt();
    this.fumble();
    const [away, up] = TAKING_COVER;
    this.ragdoll.launch(direction * away, up, -direction * 4.5);
    this.fall();
    around.emit({ kind: 'jump', ...this.feet(), strength: 2 });
  }

  // the blast of a grenade. force is 1 right beside it
  blast(force: number, direction: number, around: Surroundings): void {
    if (this.untouchable) return;
    const low = this.action === 'down', torn = force >= 1 && !low, whole = this.ragdoll.lost.length === 0;
    const blow = { damage: torn ? MAX_HEALTH : BLASTED.damage * force * this.feels * (low ? BLASTED.prone : 1), launch: [2 + 5 * force, 1.5 + 4 * force], spin: 5 * force, knockdown: force > BLASTED.floors } satisfies Blow;
    // and what an earlier one took off him a moment ago, or he catches up with it
    const hips = this.ragdoll.end('torso', 'end'), [away, up] = blow.launch;
    for (const body of this.ragdoll.lost.map(name => this.ragdoll.bodies[name])) {
      const { x, y } = body.getPosition(), v = body.getLinearVelocity();
      if (Math.hypot(x - hips.x, y - hips.y) < STILL_CLOSE) body.setLinearVelocity(new Vec2(v.x + direction * away, v.y + up));
    }
    if (low || this.dead) this.trodden(blow, direction);
    else this.hurt(blow, direction, around);
    if (!torn || !whole) return;
    for (const bone of this.pick(BLOWN_OFF)) this.sever(bone, direction, around);
    // off faster than the rest of him, or it looks as if it were still on
    for (const name of this.ragdoll.lost) {
      const body = this.ragdoll.bodies[name];
      body.setLinearVelocity(body.getLinearVelocity().clone().add(new Vec2(direction * BLOWN_AWAY[0], BLOWN_AWAY[1])));
    }
  }

  // at somebody too far away to cut
  private throwSword(around: Surroundings): boolean {
    if (this.guard || this.holding?.kind !== 'sword' || this.attack) return false;
    const foe = this.thrownAt(around);
    if (!foe || this.within(foe, SWORD_THROW_DISTANCE)) return false;
    this.hurlIt();
    return true;
  }

  private hurlIt(): void {
    this.attack = { ...this.newAttack('lightPunch'), strikes: [{ ...this.strikeWith('lightPunch'), move: GUN_THROW, weapon: null, tempo: 1 }] };
  }

  // drops what he has, or goes for what lies next to him
  private handle(around: Surroundings): void {
    // not halfway through using it
    if (this.attack && this.attack.phase !== 'recover' && this.attack.strikes[0]!.move !== SLIDE_KICK) return;
    const [keepsake] = this.guard ? [] : around.keepsakes(this).filter(({ kind }) => !this[kind]);
    if (keepsake) {
      this.handling = 0;
      this.pocketing = { from: keepsake, at: point(keepsake.body.getPosition()), time: 0 };
      return this.startBlend(REACH_SECONDS);
    }
    const duds = this.grenades < GRENADE.most ? around.duds(this) : [];
    if (duds.length > 0) {
      this.handling = 0;
      this.pocketing = { from: duds, at: point(duds[0]!.body.getPosition()), time: 0 };
      return this.startBlend(REACH_SECONDS);
    }
    // a first aid kit on the floor is opened from the crouch as well as standing
    if (this.grounded && this.kneelBy(around, true)) {
      this.handling = 0;
      return;
    }
    if (this.holding) {
      this.handling = 0;
      this.putDown = [...this.putDown.filter(item => item !== this.holding && item.distance(this.ragdoll.end('torso', 'end').x) < SAME_SPOT), this.holding];
      // nothing left to finish the blow with
      if (this.attack?.strikes.some(({ weapon }) => weapon)) this.attack = null;
      this.letGo(around, true);
      return this.startBlend(0.12);
    }
    const nearest = this.action === 'air' ? undefined : this.lyingBy(around);
    if (!nearest) return;
    this.handling = 0;
    if (this.action === 'slide') this.flipped = { item: nearest, time: 0 };
    else {
      this.reaching = { item: nearest, time: 0, there: 0 };
      this.startBlend(REACH_SECONDS);
    }
  }

  // what he put down last comes last
  private lyingBy({ items }: Surroundings): Item | undefined {
    const { x, y } = this.ragdoll.end('torso', 'end'), distance = (item: Item): number => item.distance(x);
    return items.filter(item => !item.spent && !item.held && distance(item) < ITEM_REACH && item.position().y < y && item.position().y > y - ITEM_DEPTH).sort((a, b) => this.putDown.indexOf(a) - this.putDown.indexOf(b) || distance(a) - distance(b))[0];
  }

  // running, as far as his legs go: he walks into an elevator whatever shift says
  private get sprinting(): boolean {
    return this.running && !this.lame && !this.boarding;
  }

  private errand(steer: number): number {
    if (this.boarding) {
      const off = this.boarding.elevator.lift.x - this.ragdoll.end('torso', 'end').x;
      return Math.abs(off) > BOARDING.within ? Math.sign(off) : 0;
    }
    return this.reaching || this.patient || this.smashing ? this.towardsItem() : steer;
  }

  get mending(): boolean {
    return this.patient !== null;
  }

  // a health kit within reach, on the wall or already on the floor
  private kneelBy({ kits }: Surroundings, fallen = false): boolean {
    if (this.guard || this.attack || this.armless || this.health >= MAX_HEALTH) return false;
    const { x } = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor(), away = ({ at }: HealthKit): number => Math.abs(at.x - x);
    // on the wall, on the floor, or on something he can reach from it, and not under it
    const kit = kits.filter(one => one.left > 0 && (!fallen || !one.hangs) && away(one) < TAKING_REACH + (one.hangs ? 0 : MENDING.ahead) && one.floor - height > -0.5 && one.floor - height < MENDING.reaches).sort((a, b) => away(a) - away(b))[0];
    if (!kit) return false;
    this.showing = null;
    this.patient = { kit, from: kit.at, to: kit.at, time: 0, walked: 0 };
    this.startBlend(REACH_SECONDS);
    return true;
  }

  // leaves it where it is, with whatever is left in it
  private packUp(): void {
    if (!this.patient) return;
    this.patient.kit.held = false;
    this.patient = null;
    this.startBlend(0.2);
  }

  private mend(dt: number, around: Surroundings): void {
    const { patient } = this;
    if (!patient) return;
    const { kit } = patient, { takes, lowers, opens, rustles, heals, rummages, ahead, gettingThere } = MENDING;
    if (!['idle', 'walk', 'duck'].includes(this.action) || this.attack || this.queued.length > 0 || patient.walked > gettingThere) return this.packUp();
    if (patient.time === 0) {
      patient.walked += dt;
      if (this.towardsItem() !== 0 || this.turning || this.action !== 'idle') return;
      const { x, y } = this.ragdoll.end('torso', 'end'), { height } = this.ragdoll.floor(), to = x + this.ragdoll.facing * ahead;
      patient.from = kit.at;
      // one on his own floor he opens where it is, anything else he takes down to it
      const lying = !kit.hangs && Math.abs(kit.floor - height) < 0.1;
      patient.to = lying ? kit.at : { x: Math.abs(around.floorAt(to, y) - height) < 0.1 ? to : x, y: height };
      kit.floor = height;
      if (lying) patient.time = takes;
    }
    const before = patient.time, at = patient.time += dt, passes = (moment: number): boolean => before < moment && at >= moment;
    if (at >= takes) kit.hangs = false;
    kit.held = at < takes + lowers;
    if (kit.held) {
      const { from, to } = patient, share = clamp01((at - takes) / lowers);
      kit.at = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
    }
    if (passes(takes + lowers)) {
      kit.at = patient.to;
      kit.open = true;
      around.emit({ kind: 'kit', does: 'open', ...kit.at, strength: 0 });
    }
    const busy = at - takes - lowers - opens;
    if (busy < 0) return;
    if (Math.floor(busy / rummages) !== Math.floor((busy - dt) / rummages)) around.emit({ kind: 'kit', does: 'rummage', ...kit.at, strength: 0 });
    if (busy < rustles) return;
    const dose = Math.min(heals * dt, kit.left, MAX_HEALTH - this.health);
    kit.left -= dose;
    this.health += dose;
    if (kit.left > 0 && this.health < MAX_HEALTH) return;
    this.lame = this.ragdoll.numb = null;
    around.emit({ kind: 'kit', does: 'done', ...kit.at, strength: 0 });
    this.packUp();
  }

  // one hand on it until it is on the floor
  private patching({ kit, time }: { kit: HealthKit; time: number }): Pose {
    const base = time < MENDING.takes ? this.basePose() : playDrawings(PATCHING.drawings, Math.max(0, time - MENDING.takes - MENDING.lowers) / PATCHING.seconds % 1)!;
    const grip = { x: kit.at.x, y: kit.at.y + HEALTH_KIT.height }, side = this.holding ? 'far' : 'near', reaching = time < MENDING.takes + MENDING.lowers ? reachFor(base, this.ragdoll, side, 'arm', grip) : base;
    return this.holding ? withNearArm(reaching, ITEMS[this.holding.kind].carry) : reaching;
  }

  // which way he has to shuffle, or turn, before his hand gets there
  private towardsItem(): number {
    const hips = this.ragdoll.end('torso', 'end').x, toward = (this.reaching ? this.reaching.item.position() : this.smashing ? this.smashing.cabinet.middle : this.patient!.kit.at).x - hips, side = Math.sign(toward);
    // as far as the nearest end of it, as it was chosen
    const ahead = this.reaching ? side * this.reaching.item.distance(hips) : toward;
    // he has it in his hands by now
    if (this.patient && this.patient.time > 0) return 0;
    // once he swings at the glass he goes through with it
    if (!this.reaching && this.smashing && this.smashing.time > 0) return 0;
    return Math.abs(ahead) > (this.patient ? MENDING.within : STOOPING_REACH) || (side !== this.ragdoll.facing && Math.abs(ahead) > BEHIND) ? side : 0;
  }

  aim(at: Point | null): void {
    if ((at === null) !== (this.sights === null)) this.startBlend(0.2);
    this.sights = at;
  }

  // bent over something he is about to pick up
  get stooping(): boolean {
    return this.reaching !== null;
  }

  get taunting(): boolean {
    return this.showing !== null;
  }

  private showOff(around: Surroundings): void {
    const kind = !this.holding ? 'fists' : this.holding.kind === 'sword' ? 'blade' : this.holding.kind === 'gun' ? 'pistol' : null;
    const aimedAt = !this.guard && around.figures().some(({ guard, sights }) => guard && sights !== null);
    if (!(kind || aimedAt) || this.showing || this.action !== 'idle' || this.attack || this.turning || this.lame) return;
    this.showing = { taunt: aimedAt ? BULLET_LEAN : this.pick(TAUNTS[kind!]), time: 0 };
    this.startBlend(0.18);
  }

  // whoever swings him round by the collar, so that he goes round with him
  get slungBy(): Stickman | null {
    const attack = this.slinger?.attack;
    return attack?.foe === this && attack.phase !== 'recover' && attack.strikes[0]!.move.grabs && attack.strikes[0]!.move.spins ? this.slinger : null;
  }

  // once the last of them is down he may blow the smoke off his gun. so may whoever shot him
  private coolOff(dt: number, around: Surroundings): void {
    if (!this.smoking) return;
    const { victim } = this.smoking, gun = this.holding;
    this.smoking.time += dt;
    if (!gun || !isGun(gun.kind) || gun.spent || this.smoking.time > SMOKING_SECONDS) this.smoking = null;
    else if (victim.dead && victim.action === 'down' && this.smoking.time > SAVOURING_SECONDS && this.action === 'idle' && this.grounded && !this.attack && !this.turning && !this.showing && !this.lame) {
      this.smoking = null;
      const at = this.ragdoll.centre();
      const next = !this.guard && around.figures().some(({ guard, dead, ragdoll }) => guard && !dead && Math.abs(ragdoll.centre().x - at.x) < ONSCREEN.x && Math.abs(ragdoll.centre().y - at.y) < ONSCREEN.y);
      if (next || this.roll() >= SMOKE_BLOWING_CHANCE * this.unblown++) return;
      this.unblown = 0;
      this.showing = { taunt: SMOKE_BLOWN[gun.kind === 'gun' ? 'short' : 'long'], time: 0 };
      this.startBlend(0.2);
    }
  }

  // a thread of it, until he blows
  private smoke(time: number, dt: number, blown: boolean, around: Surroundings): void {
    const { facing } = this.ragdoll;
    if (blown) around.emit({ kind: 'smoke', ...point(this.holding!.muzzle()), drift: { x: facing * 1.5, y: 0.15 }, blown, strength: 0 });
    else if (Math.floor(time / WISP_SECONDS) !== Math.floor((time - dt) / WISP_SECONDS)) around.emit({ kind: 'smoke', ...point(this.holding!.muzzle()), drift: { x: 0, y: 0.45 }, blown, strength: 0 });
  }

  private fidget(dt: number, around: Surroundings): void {
    const busy = this.guard || this.showing || this.patient || this.action !== 'idle' || this.attack || this.turning || this.lame || this.wary;
    if (busy || !this.alone(around, ALONE)) {
      this.bored = Math.min(this.bored, 0);
      return;
    }
    this.bored += dt;
    if (this.bored < BORED_SECONDS) return;
    this.bored = BORED_SECONDS - FIDGET_SECONDS;
    const now = { bareheaded: !this.hat, hatted: this.hat !== null, smoking: this.cigarette !== null, notSmoking: this.cigarette === null };
    this.fidgeted = this.vary(idlesFor(this.holding?.kind).filter(idle => (!idle.when || now[idle.when]) && this.roomFor(idle, around)), this.fidgeted);
    this.showing = { taunt: this.fidgeted, time: 0 };
    this.startBlend(0.18);
  }

  // one of his pastimes, without waiting to get bored
  amuse(name: string): void {
    const idle = idlesFor(this.holding?.kind).find(pastime => pastime.name === name);
    if (!idle || this.showing || this.action !== 'idle') return;
    this.showing = { taunt: idle, time: 0 };
    this.startBlend(0.18);
  }

  private run(errand: Errand, around: Surroundings): void {
    const { emit } = around;
    if (errand === 'hat' || errand === 'hatOff') this.hat = 'hand';
    else if (errand === 'hatOn') this.hat = 'head';
    else if (errand === 'cigarette') this.cigarette = { lit: false, burnt: 0 };
    else if (errand === 'exhale') emit({ kind: 'smoke', ...this.mouth().at, drift: { x: this.ragdoll.facing * 0.8, y: 0.5 }, blown: true, strength: 0 });
    else if (errand === 'rack') emit({ kind: 'rack', ...point(this.holding!.position()), strength: 0 });
    else {
      if (errand === 'light') this.cigarette!.lit = true;
      emit({ kind: 'idle', does: errand, ...this.mouth().at, strength: 0 });
    }
  }

  // where it is, and which way he looks
  mouth(): { at: Point; ahead: Point } {
    const { facing } = this.ragdoll, neck = this.ragdoll.end('head', 'start'), { x, y } = this.ragdoll.end('head', 'end'), long = Math.hypot(x - neck.x, y - neck.y);
    const up = { x: (x - neck.x) / long, y: (y - neck.y) / long }, ahead = { x: facing * up.y, y: -facing * up.x };
    return { at: { x: x + (ahead.x * 0.85 - up.x * 0.4) * HEAD_RADIUS, y: y + (ahead.y * 0.85 - up.y * 0.4) * HEAD_RADIUS }, ahead };
  }

  get ember(): Point {
    const { at, ahead } = this.mouth(), long = cigaretteLength(this.cigarette!.burnt);
    return { x: at.x + ahead.x * long, y: at.y + ahead.y * long };
  }

  // a hat stays on, and a cigarette in his mouth, until somebody knocks it off
  private wear(around: Surroundings): void {
    const loses = this.rattled || this.dead || this.ragdoll.headless, { facing } = this.ragdoll, v = this.ragdoll.velocity();
    this.rattled = false;
    if (this.hat && (loses || (this.hat === 'hand' && !this.showing))) {
      const { x, y } = this.hat === 'hand' ? this.ragdoll.end('nearForearm', 'end') : this.ragdoll.end('head', 'end');
      around.emit({ kind: 'hat', x, y, strength: 0 });
      around.loses('hat', { x, y: y + HEAD_RADIUS / 2 }, { x: v.x * 0.6 - facing * 0.6, y: 2 });
      this.hat = null;
    }
    if (this.cigarette?.lit && loses) {
      around.loses('cigarette', this.mouth().at, { x: v.x * 0.6 + facing * 0.7, y: 1 }, this.cigarette.burnt);
      this.cigarette = null;
    }
  }

  // lit, it lasts until somebody knocks it out of him or there is nothing left of it, whatever he does in the meantime
  private burn(dt: number, { emit }: Surroundings): void {
    if (!this.cigarette) return;
    if (this.cigarette.burnt > CIGARETTE_SECONDS || !(this.cigarette.lit || this.showing)) this.cigarette = null;
    else if (this.cigarette.lit) {
      const before = this.cigarette.burnt;
      this.cigarette.burnt += dt;
      if (Math.floor(before / CURL_SECONDS) !== Math.floor(this.cigarette.burnt / CURL_SECONDS)) emit({ kind: 'smoke', ...this.ember, drift: { x: 0, y: 0.45 }, blown: false, strength: 0 });
    }
  }

  // how he holds it by now
  private twirl({ taunt: { wrist, wrists, seconds }, time }: { taunt: Taunt & Partial<Idle>; time: number }): number {
    if (!wrists) return wrist!;
    const at = Math.min(time / seconds * wrists.length, wrists.length - 1), from = wrists[Math.floor(at)]!;
    return from + ((wrists[Math.floor(at) + 1] ?? from) - from) * (at % 1);
  }

  // how fast he slides along the floor on his heels, forwards, while showing off
  private get moonwalk(): number | null {
    const glides = this.showing?.taunt.glides;
    if (!glides) return null;
    return glides[Math.min(glides.length - 1, Math.floor(this.showing!.time / this.showing!.taunt.seconds * glides.length))]!;
  }

  // nothing in the way of how far he slides either way, a bit further off than that
  private roomFor({ glides, seconds }: Idle, around: Surroundings): boolean {
    if (!glides) return true;
    let at = 0, back = 0, ahead = 0;
    for (const speed of glides) {
      at += speed * seconds / glides.length;
      back = Math.min(back, at);
      ahead = Math.max(ahead, at);
    }
    const { x } = this.ragdoll.end('torso', 'end'), { facing } = this.ragdoll, floor = this.ragdoll.floor().height;
    return [0.3, 1.2].every(up => [back - GLIDING_ROOM, ahead + GLIDING_ROOM].every(to => around.open({ x, y: floor + up }, { x: x + facing * to, y: floor + up })))
      && [back - GLIDING_ROOM, ahead + GLIDING_ROOM].every(to => Math.abs(this.ragdoll.floorAt(x + facing * to) - floor) < 0.05);
  }

  // what he plays with, and for how long he has
  get trinket(): { what: Trinket; time: number; seconds: number } | null {
    const prop = this.showing?.taunt.prop, time = this.showing?.time ?? 0;
    return prop && time > prop.from && time < prop.to ? { what: prop.what, time: time - prop.from, seconds: prop.to - prop.from } : null;
  }

  // anything else he does comes first
  private advanceShow(dt: number, around: Surroundings): void {
    this.fidget(dt, around);
    this.coolOff(dt, around);
    if (!this.showing) return;
    this.showing.time += dt;
    const { taunt: { puffs, does = [] }, time } = this.showing;
    for (const [at, errand] of does) if (time >= at && time < at + dt) this.run(errand, around);
    if (puffs && time < puffs + dt) this.smoke(time, dt, time >= puffs, around);
    if (this.showing.time < this.showing.taunt.seconds && this.action === 'idle' && !this.attack && !this.turning && this.queued.length === 0) return;
    this.showing = null;
    this.startBlend(0.18);
  }

  private within(figure: Stickman | null, distance: number): boolean {
    return figure !== null && Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) < distance;
  }

  // with somebody at his back he throws the one at the other
  private grab(around: Surroundings): boolean {
    const foe = around.inSights(this);
    if (this.holding || !foe || foe.action === 'rise' || Math.abs(foe.ragdoll.centre().x - this.ragdoll.centre().x) > GRABBING_DISTANCE || Math.abs(foe.ragdoll.centre().y - this.ragdoll.centre().y) > OTHER_FLOOR) return false;
    if (this.attack && this.attack.phase !== 'recover') return true;
    this.queued = [];
    this.chain = null;
    if (this.grapple(foe, around)) return true;
    this.attack = { ...this.newAttack('heavyPunch'), foe, strikes: [{ kind: 'heavyPunch', move: this.pick(THROWS, ({ blow }) => blow!.launch[0] > 0 || !this.within(around.inSights(this, -this.ragdoll.facing), BOWLING)), weapon: null, landed: false, aim: 0, tempo: 1, chain: null, struck: new Set() }] };
    this.startBlend(0.06);
    foe.hurt({ damage: 0, launch: [0, 0], spin: 0, knockdown: false }, this.ragdoll.facing, around);
    foe.slinger = this;
    return true;
  }

  // now and then something else than a throw, and nearly always with a wall to use
  private grapple(foe: Stickman, around: Surroundings): boolean {
    const walled = around.wallBehind(foe, this.ragdoll.facing), faced = foe.ragdoll.facing !== this.ragdoll.facing, level = Math.abs(this.feet().y - foe.feet().y) < SLOPE.least;
    if (!this.upright || !foe.upright || !faced || !level || foe.ragdoll.lost.length > 0 || this.roll() > (walled ? GRAPPLING.walled : GRAPPLING.free)) return false;
    const plan = this.pick(walled ? WALL_GRAPPLES : GRAPPLES, one => headroomFor(one) < around.headroom(foe));
    this.attack = { ...this.newAttack('heavyPunch'), foe, strikes: [this.strikeOf('heavyPunch', THROW, false)] };
    this.engage(plan, foe, plan.end as Blow, foe.aimPoint('chest').y, around);
    return true;
  }

  // off his head and round, to end up behind him
  private vault(around: Surroundings): boolean {
    const { facing } = this.ragdoll, foe = around.inSights(this), v = this.ragdoll.velocity(), x = this.ragdoll.centre().x;
    const another = this.attack?.strikes[0]!.move.vaults && this.attack.foe !== foe && this.attack.phase === 'strike' && this.attack.time > VAULTING.again;
    if (!foe || (this.attack && !another) || Math.abs(foe.ragdoll.centre().x - x) > VAULTING.distance) return false;
    if (this.ragdoll.end('torso', 'end').y - this.ragdoll.floor().height + squared(VAULTING.up) / (2 * GRAVITY) + VAULTING.above > Math.min(around.headroom(this), around.headroom(foe))) return false;
    const over = foe.ragdoll.centre().x + facing * VAULTING.beyond - x, seconds = 2 * VAULTING.up / GRAVITY;
    this.ragdoll.addVelocity(clamp(over / seconds, VAULTING.fastest) - v.x, VAULTING.up - v.y);
    around.emit({ kind: 'jump', ...this.feet(), strength: VAULTING.up });
    this.queued = [];
    if (another) this.unwind();
    this.attack = { ...this.newAttack('lightKick'), foe, strikes: [{ ...this.strikeWith('lightKick'), move: VAULT, landed: true, tempo: 1 }] };
    this.startBlend(0.05);
    return true;
  }

  // back on his feet with his face to him
  private comeRound(): void {
    this.unwind();
    if (!this.attack!.strikes[0]!.move.vaults) return;
    this.mirror();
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
    const wanted = this.sprinting ? clamp01((speed - WALK_SPEED) / (RUN_SPEED * 0.6 - WALK_SPEED)) : 0;
    this.gait += clamp(wanted - this.gait, dt / GAIT_CHANGE_SECONDS);
    const strideLength = WALK_STRIDE + (RUN_STRIDE - WALK_STRIDE) * this.gait;
    const before = this.stridePhase;
    this.stridePhase += dt * Math.max(this.pace * WALK_SPEED / WALK_STRIDE, this.gait > 0 ? speed / strideLength : 0);
    // a foot comes down every half cycle, except when he walks into a wall
    if (Math.floor(this.stridePhase * 2) > Math.floor(before * 2) && this.grounded && speed > 0.2) {
      emit({ kind: 'step', ...this.feet(), strength: speed, material: this.ragdoll.floor().material });
    }
  }

  private advanceReach(dt: number, around: Surroundings): void {
    const { emit } = around;
    if (this.found && this.action === 'idle') this.holdUp(around);
    if (!this.reaching) return;
    this.reaching.time += dt;
    // low enough to take from the crouch, if that is where he is
    if (this.reaching.high && this.crouching && this.reaching.item.position().y - this.ragdoll.floor().height < LOW_ITEM) this.reaching.high = false;
    if (this.towardsItem() !== 0 || this.crouching === (this.reaching.high === true)) this.reaching.there = 0;
    else this.reaching.there += dt;
    const { item, time, there } = this.reaching;
    // no nearer for a while: somebody is in the way
    const off = Math.abs(item.position().x - this.ragdoll.centre().x), reaching = this.reaching;
    if (off < (reaching.nearest ?? Infinity) - REACHING.closer) Object.assign(reaching, { nearest: off, since: time });
    const blocked = this.towardsItem() !== 0 && time - (reaching.since ?? 0) > REACHING.blocked;
    if (time > REACHING_SECONDS || blocked || item.held || !around.items.includes(item) || this.action === 'air' || this.action === 'gather' || this.action === 'slide') {
      this.reaching = null;
      this.startBlend(0.2);
    } else if (there >= REACH_SECONDS && (this.reaching.high || this.actionTime >= CROUCHED_SECONDS) && !this.turning) {
      this.holding = this.reaching.item;
      this.holding.attach(this.ragdoll);
      emit({ kind: 'pickup', item: this.holding.kind, ...point(this.holding.position()), strength: 0 });
      this.reaching = null;
      this.startBlend(0.2);
      this.found = !this.guard && !this.holding.fore() && this.alone(around, FOUND_ALONE) && this.vary([...Array(FOUND_ONE_IN).keys()], null) === 0;
    }
  }

  // over his head, once he is on his feet
  private holdUp({ emit }: Surroundings): void {
    this.found = false;
    if (!this.holding || this.attack || this.turning || this.showing) return;
    this.showing = { taunt: FOUND, time: 0 };
    this.startBlend(0.2);
    emit({ kind: 'idle', does: 'found', ...point(this.ragdoll.centre()), strength: 0 });
  }

  private alone(around: Surroundings, distance: number): boolean {
    return !this.others(around).some(figure => Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) < distance);
  }

  // his foot goes under a gun on the way past
  private advanceFlip(dt: number, { items, emit }: Surroundings): void {
    if (!this.flipped) {
      if (this.action !== 'slide' || this.holding) return;
      const toe = this.ragdoll.end('nearFoot', 'end'), item = items.find(gun => isGun(gun.kind) && !gun.spent && !gun.held && gun.body.getLinearVelocity().length() < SETTLED_SPEED && distanceTo(gun.position(), toe) < SCOOP);
      if (!item) return;
      this.flipped = { item, time: 0 };
      emit({ kind: 'impact', material: 'steel', ...point(item.position()), strength: 2 });
    }
    const { item } = this.flipped, left = FLIPPED_SECONDS - (this.flipped.time += dt);
    // somebody else was quicker
    if (item.held) {
      this.flipped = null;
      return this.startBlend(0.08);
    }
    if (left > dt) return item.flyTo(this.ragdoll.end('nearForearm', 'end'), left, this.ragdoll.facing);
    this.flipped = null;
    this.take(item);
    emit({ kind: 'pickup', item: item.kind, ...point(item.position()), strength: 0 });
    this.startBlend(0.08);
  }

  // the kick, or the uppercut, came a moment before the jump, and belongs in the air
  private takeOff(): void {
    const { attack } = this;
    this.jumping = this.vary(JUMPS, this.jumping);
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
    if (attack?.phase === 'windUp' && !attack.strikes[0]!.move.touches && !attack.strikes[0]!.chain?.step && sameWay && attack.strikes.length === 1 && limbOf(attack.kind) !== limbOf(kind)) {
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

  // the barrel would be past him, which never happens with a pistol. once he has been shoved, the next press is a shot however near he is
  private tooClose(): boolean {
    if (!this.holding?.fore() || this.holding.spent || this.crouching || !this.grounded || this.sinceShove < SHOVED_SECONDS) return false;
    const { facing } = this.ragdoll, muzzle = facing * (this.holding.muzzle().x - this.ragdoll.centre().x);
    return this.facedAt < TOO_CLOSE || (this.watched !== null && muzzle > this.facedAt - LIMB_RADIUS);
  }

  // what he can do to the two of them with that key and what he has in his hands
  private crowded(kind: AttackKind): CrowdedMove[] {
    const gone = this.flanks && [this.flanks.front, this.flanks.back].some(({ dead, action }) => dead || action === 'down');
    if (!this.flanks || gone || this.guard || !this.grounded || this.queued.length > 1 || this.action === 'slide' || this.action === 'land' || this.holding?.spent) return [];
    const { apart } = this.flanks, held = this.holding;
    return CROWDED_MOVES.filter(({ key, arms, low, apart: [least, most], move }) => key === kind && !!low === this.crouching && apart >= least && apart <= most
      && (arms === 'any' || (held ? !!arms?.includes(held.kind) : !arms)) && (!held || arms === 'any' || highest(move, held.kind) < this.ceiling)
      && (!held || !isGun(held.kind) || move.touches!.filter(({ with: using }) => using === 'shot').length <= held.rounds));
  }

  // from high enough up there that it is no ordinary jump
  private descending(kind: AttackKind): Move[] {
    if (!this.guard || this.action !== 'air' || this.holding?.spent || this.ragdoll.end('torso', 'end').y - this.ragdoll.floor().height < DESCENDING) return [];
    return descentsWith(this.holding?.kind ?? null).filter(({ key }) => key === kind).map(({ move }) => move);
  }

  private strikeWith(kind: AttackKind): Strike {
    const descents = this.descending(kind);
    if (descents.length > 0) return this.strikeOf(kind, this.pick(descents), this.holding !== null);
    const crowded = this.crowded(kind);
    if (crowded.length > 0) return { ...this.strikeOf(kind, this.varied(crowded).move, this.holding !== null), aim: 0, tempo: 1 };
    if (this.kneesAt(kind)) return this.strikeOf(kind, this.pick(KNEES[kind]), false);
    const armed = this.holding && ITEMS[this.holding.kind].moves[kind];
    if (armed && kind === 'lightPunch' && this.tooClose()) {
      this.sinceShove = 0;
      const { with: using, move } = this.pick(GUN_SHOVES);
      return this.strikeOf(using, move, !!move.melee);
    }
    if (armed && kind === 'lightPunch' && isGun(this.holding!.kind) && this.action === 'air' && this.ragdoll.facing * this.ragdoll.velocity().x > DIVE_SPEED) {
      if (this.clearShot && this.clearWay && this.ragdoll.velocity().y > -BULLET_TIME.falling && (this.roll() < BULLET_TIME.chance || this.flair)) return this.strikeOf(kind, BULLET_DIVE, true);
      if (this.holding!.kind === 'gun' && this.clearWay) return this.strikeOf(kind, DIVE_SHOT, true);
    }
    const club = armed && !isGun(this.holding!.kind) && this.holding!.kind !== 'sword';
    const moves = this.holding?.kind === 'sword' ? this.swordMoves(kind) : this.gunFu(kind) ?? this.clubMoves(kind) ?? armed ?? this.movesFor(kind), fits = (move: Move): boolean => !armed || highest(move, this.holding!.kind) < this.ceiling;
    const cramped = this.upright && !moves.every(fits) && (!moves.some(fits) || this.roll() < CRAMPED_CHANCE) ? CRAMPED[this.holding!.kind] : undefined;
    const move = this.pick(cramped ?? moves, one => (cramped !== undefined || fits(one)) && (!one.late || club || !this.charged) && (!one.wants || this.nearest < AT_HAND));
    return this.strikeOf(kind, move, Boolean(armed) && !move.hurls);
  }

  private clubMoves(kind: AttackKind): Move[] | null {
    if (!isClub(this.holding?.kind ?? null) || limbOf(kind) === 'leg') return null;
    return this.action === 'air' ? CLUB_DROPS : this.action === 'slide' ? CLUB_SLIDES : null;
  }

  // not one of the last few, if there is anything else
  private varied(crowded: CrowdedMove[]): CrowdedMove {
    const fresh = crowded.filter(({ name }) => !this.lately.includes(name)), from = fresh.length > 0 ? fresh : crowded, chosen = from[Math.floor(this.roll() * from.length)]!;
    this.lately = [...this.lately.slice(-3), chosen.name];
    return chosen;
  }

  // no room for a foot between them, and neither of them further up the stairs
  private kneesAt(kind: AttackKind): kind is 'lightKick' | 'heavyKick' {
    return limbOf(kind) === 'leg' && this.nearest < KNEEING_DISTANCE && Math.abs(this.higher) < UNEVEN.least && this.grounded && !this.crouching && (this.action === 'idle' || this.action === 'walk') && !(this.attack && this.attack.hanging > 0);
  }

  // nor for a fist, and nobody else about to use the moment
  private buttsAt(kind: AttackKind, around: Surroundings): boolean {
    const near = (figure: Stickman): boolean => figure !== this && !figure.dead && this.ragdoll.within(BUTTING.alone, figure.ragdoll.centre().x) && Math.abs(figure.feet().y - this.feet().y) < OTHER_FLOOR;
    return kind === 'lightPunch' && !this.guard && !this.holding && this.nearest < KNEEING_DISTANCE && this.grounded && !this.crouching && (this.action === 'idle' || this.action === 'walk')
      && around.figures().filter(near).length === 1 && this.roll() < BUTTING.chance;
  }

  private strikeOf(kind: AttackKind, move: Move, armed: boolean): Strike {
    return { kind, move, weapon: armed ? this.holding!.kind : null, landed: false, aim: spread(this.roll(), AIM_SPREAD), tempo: 1 + spread(this.roll(), TEMPO_SPREAD), chain: null, struck: new Set() };
  }

  private gunFu(kind: AttackKind): Move[] | null {
    if (this.holding?.kind !== 'gun' || kind !== 'heavyPunch' || this.guard) return null;
    return this.surrounded && this.action === 'idle' && this.crowdedBy > WHIPPING_DISTANCE ? GUN_KATAS : null;
  }

  // everybody alive on the same floor as him
  private others(around: Surroundings): Stickman[] {
    const { y } = this.ragdoll.centre();
    return around.figures().filter(figure => figure !== this && !figure.dead && !figure.riding && Math.abs(figure.ragdoll.centre().y - y) < OTHER_FLOOR);
  }

  private closeBehind({ ragdoll }: Stickman): boolean {
    const at = ragdoll.centre(), { x, y } = this.ragdoll.centre(), behind = this.ragdoll.facing * (x - at.x);
    return behind > 0 && behind < BLADE_REACH && Math.abs(at.y - y) < SAME_HEIGHT;
  }

  // the gun follows whoever he would shoot, so everybody can see who that is
  private watch(around: Surroundings): void {
    const before = this.watched;
    this.watched = !this.guard && isGun(this.holding?.kind) && !this.holding!.spent && !this.clinging && !this.reaching ? around.inSights(this) ?? around.downed(this) : null;
    const hipped = this.watched !== null && !this.watched.floored && Math.abs(this.watched.ragdoll.centre().x - this.ragdoll.centre().x) < (this.hipped ? HIP_RANGE.farthest : HIP_RANGE.nearest);
    if (this.watched !== before || (hipped !== this.hipped && this.holding?.fore())) this.startBlend(WATCHING_SECONDS);
    this.hipped = hipped;
    this.sighted = this.watched ? this.uncovered(this.watched, 'chest', around) : 'chest';
    this.clearShot = this.watched !== null && !this.watched.floored && this.uncovered(this.watched, 'head', around) === 'head' && around.open(this.ragdoll.end('torso', 'start'), this.watched.aimPoint('head'));
    const { x, y } = this.ragdoll.end('torso', 'end');
    this.clearWay = this.action === 'air' && around.open({ x, y }, { x: x + this.ragdoll.facing * BULLET_TIME.room, y });
  }

  // up at him, whatever his legs are doing
  private watching(base: Pose): Pose {
    if (!this.watched || !this.holding || this.turning) return base;
    return this.holding.fore() ? this.levelled(base) : this.pointTo(this.watched.aimPoint(this.sighted), this.oneHanded(base));
  }

  // the nearest one, if he is about to come down within a step of him
  private lookUp(around: Surroundings): void {
    const { x } = this.ragdoll.centre(), off = (figure: Stickman): number => Math.hypot(figure.ragdoll.centre().x - x, figure.ragdoll.centre().y - this.ragdoll.centre().y);
    const nearest = this.holding?.kind === 'sword' ? around.figures().filter(figure => figure !== this && !figure.dead && figure.action !== 'down').sort((a, b) => off(a) - off(b))[0] : undefined;
    this.diver = nearest?.action === 'air' && Math.abs(this.landingOf(nearest) - x) < DIVING.step ? nearest : null;
  }

  // where he will be when he gets down to the point of a raised blade. nowhere, if he never was above it
  private landingOf({ ragdoll }: Stickman): number {
    const { x, y } = ragdoll.velocity(), drop = ragdoll.end('torso', 'end').y - this.ragdoll.floor().height - DIVING.height;
    return drop > 0 ? ragdoll.end('torso', 'end').x + x * (y + Math.sqrt(y * y + 2 * GRAVITY * drop)) / GRAVITY : Infinity;
  }

  // the point of a blade held up for whoever comes down on it
  awaiting(): Point | null {
    if (!this.attack?.strikes[0]!.move.awaits || this.attack.duel || this.attack.phase !== 'strike' || !this.holding) return null;
    const { x, y } = this.holding.position(), along = this.holding.direction();
    return { x: x + along.x * ITEMS.sword.length / 2, y: y + along.y * ITEMS.sword.length / 2 };
  }

  catchOnBlade(foe: Stickman, around: Surroundings): void {
    const plan = this.pick(RAISED_BLADE_KILLS), hips = foe.ragdoll.end('torso', 'end').y;
    // they are drawn face to face
    if (foe.ragdoll.facing === this.ragdoll.facing) foe.mirror();
    this.engage(plan, foe, DROPS, plan.seated ? hips : (hips + foe.ragdoll.end('torso', 'start').y) / 2, around);
  }

  private ahead(foe: Stickman): number {
    return this.ragdoll.facing * (foe.ragdoll.centre().x - this.ragdoll.centre().x);
  }

  // behind a shut door, which is what he hits first
  private shutOff(figure: Stickman, { doors }: Surroundings): boolean {
    const { x, y } = this.ragdoll.centre(), far = figure.ragdoll.centre().x;
    return doors.some(door => !door.open && !door.fallen && (door.x - x) * (door.x - far) < 0 && y > door.y && y < door.y + Door.height);
  }

  // a sword on its way to somebody
  get swinging(): boolean {
    return this.holding?.kind === 'sword' && this.attack?.phase === 'strike' && !this.attack.duel && this.attack.strikes.some(({ weapon, landed, move }) => weapon === 'sword' && !landed && !move.awaits);
  }

  // whether he gets his own blade in the way of that one. easier from above
  fends(foe: Stickman): boolean {
    if (this.holding?.kind !== 'sword' || this.attack?.duel || this.turning || this.helpless || !this.upright || this.ahead(foe) <= 0) return false;
    if (this.swinging) return true;
    return this.roll() < (this.guard ? FENDING.enemy : FENDING.hero) + (this.higher > SLOPE.least ? FENDING.higher : 0);
  }

  // steel on steel: that was his blow, and both of them give way a little
  rebound(from: Stickman, speed: number): void {
    const away = -Math.sign(from.ragdoll.centre().x - this.ragdoll.centre().x) || -this.ragdoll.facing;
    this.chain = null;
    this.queued = [];
    this.parried = !this.swinging;
    if (this.swinging) {
      for (const strike of this.attack!.strikes) strike.landed = true;
      this.enterAttack('recover', 0.1);
    } else {
      this.attack = null;
      this.showing = { taunt: this.pick(GUARDS), time: 0 };
      this.enter('idle', 0.05);
    }
    this.ragdoll.addVelocity(away * speed, 0);
  }

  private swordMoves(kind: AttackKind): Move[] {
    const { sword } = ITEMS;
    if (!sword.moves[kind]) return this.movesFor(kind);
    if (this.action === 'air') return SWORD_DROPS;
    if (this.action === 'slide' && (kind === 'lightPunch' || kind === 'heavyPunch')) return SWORD_SLIDES[kind].filter(({ round }) => !round || this.shadowed);
    const slope = this.crouching || this.shadowed ? null : this.higher > SLOPE.least ? DOWNHILL : this.higher < -SLOPE.least ? UPHILL : null;
    if (kind === 'lightPunch' && slope && this.roll() < SLOPE.chance) return slope[kind];
    if (kind !== 'heavyPunch') return sword.moves[kind];
    if (this.crouching) return this.shadowed ? [CROUCHED_SPIN] : sword.moves[kind];
    if (slope && this.roll() < SLOPE.chance) return slope[kind];
    if (this.surrounded && this.shadowed) return [BLIND_THRUST, BLIND_THRUST, ...SWORD_SPINS];
    if (this.diver && this.upright && this.roll() < AWAITING_CHANCE) return [RAISED_BLADE];
    return sword.moves[kind];
  }

  // he only kicks in the air if he jumped, forwards if that is where he is going
  private movesFor(kind: AttackKind): Move[] {
    if (this.sprung && kind === 'heavyPunch' && this.action === 'air' && this.actionTime < SPRINGING_SECONDS) return [RISING_UPPERCUT];
    if (this.crouching && kind === 'heavyKick' && this.stalked) return [MULE_KICK];
    if (this.crouching) return { ...LOW_KICKS, ...LOW_PUNCHES }[kind];
    if (kind === 'lightPunch' || kind === 'heavyPunch') return this.action === 'air' ? AIR_PUNCHES[kind] : ATTACKS[kind].moves;
    if (this.action !== 'air') return kind === 'heavyKick' && this.stalked ? [BACK_KICK] : ATTACKS[kind].moves;
    const { facing } = this.ragdoll;
    return this.queuedSide === facing || facing * this.ragdoll.velocity().x > WALK_SPEED ? FLYING_KICKS : JUMP_KICKS;
  }

  // somebody he can reach with one step, if he is about to kick from the ground
  // on the floor in front of him, with nobody left standing to worry about. for his feet, or a sword from the crouch
  private fallenAt(around: Surroundings): Stickman | null {
    const [kind] = this.queued, { x } = this.ragdoll.centre();
    if (!kind || this.queued.length > 1 || (limbOf(kind) === 'arm') !== this.crouching || (this.crouching && this.holding?.kind !== 'sword' && !(this.holding?.kind === 'shotgun' && !this.holding.spent && kind === 'heavyPunch')) || this.action === 'air' || !this.grounded) return null;
    const others = around.figures().filter(figure => figure !== this && figure.guard !== this.guard && !figure.dead);
    if (others.some(({ action, ragdoll }) => action !== 'down' && Math.abs(ragdoll.centre().x - x) < COMBO_DISTANCE)) return null;
    return others.find(figure => this.above(figure) && Math.abs(figure.underfoot(x).x - x) < FLOORED_DISTANCE && this.ragdoll.facing * (figure.ragdoll.centre().x - x) > -TURNED_DISTANCE) ?? null;
  }

  // lying at his feet, rather than draped over something or still on his way down
  above(figure: Stickman): boolean {
    return figure.floored && Math.abs(figure.ragdoll.end('torso', 'end').y - this.ragdoll.floor().height) < AT_HIS_FEET;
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

  // into a wall or the floor, with nothing he could do about it
  crashed(damage: number): void {
    if (this.untouchable) return;
    this.health = Math.max(0, this.health - (this.blundered ? this.bearable(damage) : damage));
    this.rattled ||= damage >= HARD_KNOCK;
  }

  // hit where he lies
  trodden({ damage, launch: [away, up] }: Blow, direction: number): void {
    if (this.untouchable) return;
    this.health = Math.max(0, this.health - damage);
    this.rattled = true;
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
  private link(around: Surroundings): Strike | null {
    const [kind] = this.queued;
    if (!kind || this.queued.length > 1 || this.holding || this.crouching || this.action === 'air' || !this.grounded) return null;
    const figure = around.inSights(this), done = this.chained(figure);
    // something for both of them is better than turning his back on one
    if (this.crowded(kind).length > 0) return null;
    if (!figure || this.shutOff(figure, around) || Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) > (done > 0 ? CHASING_DISTANCE : COMBO_DISTANCE)) return null;
    const keys = [...(done > 0 ? this.chain!.combo.keys.slice(0, done) : []), kind];
    const goesOn = ({ keys: wanted }: Combo): boolean => keys.every((key, i) => key === wanted[i]);
    const fitting = COMBOS.filter(goesOn);
    if (fitting.length === 0) {
      this.chain = null;
      return null;
    }
    const combo = done > 0 && goesOn(this.chain!.combo) ? this.chain!.combo : fitting[Math.floor(this.roll() * fitting.length)]!;
    this.chain = { figure, combo, punches: (done > 0 ? this.chain!.punches : 0) + Number(limbOf(kind) === 'arm'), landed: done, idle: 0 };
    const last = done === combo.keys.length - 1, aim = spread(this.roll(), AIM_SPREAD / 2);
    // the last one is no time to be careless
    const move = combo.moves[done]!, closer = done > 0 ? null : this.kneesAt(kind) ? KNEES[kind] : this.buttsAt(kind, around) ? HEADBUTTS : null;
    return { kind, move: closer ? this.pick(closer) : move, weapon: null, landed: false, aim: last ? 0 : aim, tempo: 1 + spread(this.roll(), TEMPO_SPREAD), chain: { combo, step: done, last }, struck: new Set() };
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
    const figure = around.inSights(this) ?? (this.guard ? null : around.downed(this));
    if (!figure) return null;
    if (this.guard) return { figure, spot: 'chest', ...(this.sights && { at: this.sights }) };
    if (this.drill?.figure !== figure || this.drill.idle > DRILL_SECONDS) this.drill = { figure, spots: this.planShots(figure), hits: 0, idle: 0 };
    const spot = this.drill.spots[this.drill.hits % this.drill.spots.length]!;
    return { figure, spot: this.uncovered(figure, spot, around) };
  }

  // whatever of him can be hit from here, if something covers the rest
  private uncovered(figure: Stickman, spot: Spot, around: Surroundings): Spot {
    const { x, y } = this.ragdoll.end('torso', 'start'), from = { x, y: y + (this.holding!.fore() ? (this.hipped ? AT_HIP : SIGHTED).y : 0) };
    return ([spot, 'chest', 'head'] as const).find(one => around.open(from, figure.aimPoint(one))) ?? spot;
  }

  // a long gun takes a moment to swing round
  private onTarget({ mark }: AttackState): boolean {
    return !mark || !this.holding!.fore() || Math.abs(this.offTarget()) < BARREL_DEGREES;
  }

  // degrees the barrel is above the line to whoever he is shooting at
  private offTarget(): number {
    const { x, y } = this.holding!.direction();
    return Math.atan2(y, this.ragdoll.facing * x) * 180 / Math.PI - this.elevation();
  }

  // a long gun swings about in his hands, so it is turned onto the line and held there
  private bringToBear(attack: AttackState): void {
    if (attack.mark && attack.fired === 0 && this.holding!.fore()) this.holding!.body.setAngularVelocity(-this.ragdoll.facing * Math.max(-BRINGING.most, Math.min(BRINGING.most, BRINGING.gain * this.offTarget() * Math.PI / 180)));
  }

  // the arm swings past its mark first. he waits for that, but not for ever
  private steady(attack: AttackState): boolean {
    if (!attack.mark || attack.time > phaseSeconds(attack) - LAST_CHANCE_SECONDS) return true;
    return Math.abs(this.ragdoll.pose().nearForearm - this.target.nearForearm) < STEADY_DEGREES;
  }

  private planShots(figure: Stickman): Spot[] {
    const far = Math.abs(figure.ragdoll.centre().x - this.ragdoll.centre().x) > FAR_SHOT, drills = DRILLS[figure.floored ? 'floored' : far && !figure.lame ? 'far' : 'close'];
    let left = this.roll() * drills.reduce((sum, { weight }) => sum + weight, 0);
    return drills.find(({ weight }) => (left -= weight) < 0)!.spots;
  }

  private shoot(attack: AttackState, around: Surroundings): void {
    const gun = this.holding!, hurried = attack.fired > 0 || this.sinceShot < HURRIED_SECONDS;
    attack.fired++;
    gun.rounds--;
    this.sinceShot = 0;
    const struck = around.fire(gun, attack.mark);
    if (struck) this.smoking = { victim: struck, time: 0 };
    // enemies only ever drop theirs
    if (gun.spent) this.emptied = { time: 0, throws: !this.guard && hurried && this.thrownAt(around) !== null && this.roll() < THROWN_CHANCE };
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
    this.attack = null;
    if (throws) this.hurlIt();
    else this.letGo(around);
  }

  private hurl(around: Surroundings): void {
    const gun = this.holding!, from = gun.position(), ahead = { x: from.x + this.ragdoll.facing * 3, y: from.y };
    const at = this.thrownAt(around)?.ragdoll.bodies.head.getPosition() ?? ahead;
    this.letGo(around);
    gun.hurl(this.ragdoll, at, THROW_SPEED, ITEMS[gun.kind].thrown.spin);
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

  private kata(attack: AttackState, around: Surroundings): void {
    const progress = attack.time / phaseSeconds(attack);
    if (progress >= KATA_TURNS[attack.turns]!) {
      attack.turns++;
      if (around.inSights(this, -this.ragdoll.facing)) {
        this.mirror();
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

  private shootHead(attack: AttackState, around: Surroundings): void {
    if (attack.time < BULLET_TIME.fires) return;
    if (attack.mark) {
      attack.mark.spot = 'head';
      this.holding!.aimAt(attack.mark.figure.aimPoint('head'));
    }
    this.shoot(attack, around);
    attack.nextShot = attack.time + TAP_SECONDS;
  }

  // the world slows down with him while he dives, and catches up as he lands
  private slowTime({ emit }: Surroundings): void {
    // not while he slides down whatever he flew into
    const slow = this.action === 'air' && this.attack?.strikes[0]!.move.slows === true && Math.abs(this.ragdoll.velocity().x) > BULLET_TIME.drifting;
    if (slow === this.slowed) return;
    this.slowed = slow;
    emit({ kind: 'bulletTime', does: slow ? 'slow' : 'fast', ...point(this.ragdoll.centre()), strength: 0 });
  }

  private pullTrigger(attack: AttackState, dt: number, around: Surroundings): void {
    if (this.holding!.spent) return;
    if (attack.fired === 0) attack.mark ??= this.takeAim(around);
    this.bringToBear(attack);
    const { auto = 0 } = ITEMS[this.holding!.kind].fires!, { move } = attack.strikes[0]!;
    if (move.kata) this.kata(attack, around);
    else if (move.slows && attack.fired === 0) this.shootHead(attack, around);
    else if (move.dives && attack.fired > 0) {
      if (this.queued[0] !== 'lightPunch' || attack.time < attack.nextShot) return;
      this.queued = [];
      attack.mark = this.takeAim(around);
      this.shoot(attack, around);
      attack.nextShot = attack.time + TAP_SECONDS;
    }
    else if (attack.fired === 0 && attack.settling < SETTLING_SECONDS && !this.onTarget(attack)) {
      attack.settling += dt;
      attack.time = Math.min(attack.time, AIM_SECONDS);
    }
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
    if (attack?.phase === 'recover' && attack.strikes[0]!.move.flips) this.ragdoll.steadyHead();
    if (attack?.duel) return this.advanceDuel(attack.duel, dt, around);
    if (attack) this.hang(attack, dt);
    if (this.chain && (!attack || (attack.phase === 'recover' && attack.hanging === 0))) this.chain.idle += dt;
    if (attack) {
      if (attack.phase === 'windUp' && !attack.mark && this.shooting('lightPunch')) attack.mark = this.takeAim(around);
      // keeps leaning on whoever is against the wall
      attack.pressing = Math.max(0, attack.pressing - dt);
      if (attack.pressing === 0 && attack.hanging === 0) attack.time += dt;
      const touchedDown = attack.strikes[0]!.move.aloft !== undefined && attack.phase === 'strike' && this.action !== 'air';
      // nobody up there any more
      if (attack.phase === 'strike' && attack.strikes[0]!.move.awaits && !this.diver) attack.time = Math.max(attack.time, phaseSeconds(attack) - LOWERING);
      if (attack.phase === 'strike' && attack.strikes[0]!.move.touches) this.shootBoth(attack, attack.strikes[0]!.move.touches, attack.strikes[0]!.move.halfTurns ?? [], around);
      else if (attack.phase === 'strike' && this.shooting()) this.pullTrigger(attack, dt, around);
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
          if (move.flips) this.comeRound();
          if (move.rapid) this.climbs += Math.round(attack.time / RAPID_SECONDS);
          this.enterAttack('recover', touchedDown ? 0.25 : 0.12);
        }
        else {
          if (attack.strikes[0]!.move.flips) this.unwind();
          this.attack = null;
          this.startBlend(move.low ? 0.28 : 0.12);
        }
      }
    }
    const comingRound = this.turning ? !this.turning.round : this.queuedSide === -this.ragdoll.facing;
    if (this.queued.length > 0 && this.action !== 'gather' && !this.hold && !this.reaching && !this.flipped && !comingRound && !(this.queued[0] === 'lightPunch' && this.bolting) && (this.attack === null || this.attack.phase === 'recover' || (this.action === 'slide' && this.holding && this.attack.strikes[0]!.move === SLIDE_KICK && limbOf(this.queued[0]!) === 'arm'))) {
      this.attackCount++;
      const hanging = (this.attack?.hanging ?? 0) > 0 && this.queued.length === 1 && this.queued[0] === 'lightKick';
      // fists alternate, a weapon stays in its hand
      const fallen = this.fallenAt(around), link = fallen ? null : this.link(around), secondHand = link ? this.chain!.punches % 2 === 0 : this.attackCount % 2 === 0;
      this.attack = { ...this.newAttack(this.queued[0]!), mirrored: secondHand && !this.holding, foe: fallen ?? (link ? this.chain!.figure : this.withinKick(around)) };
      this.setStrikes(this.attack, link ? [link] : this.queued.map(kind => this.strikeWith(kind)));
      if (fallen && this.crouching) this.finishOff(this.pick(this.holding!.kind === 'shotgun' ? SHOTGUN_COUPS : this.attack.kind === 'heavyPunch' ? COUPS_DE_GRACE : FLOOR_STABS, ({ over }) => !over || this.ragdoll.facing * (fallen.ragdoll.end('torso', 'start').x - fallen.ragdoll.end('torso', 'end').x) > 0), fallen);
      else if (fallen) this.attack.strikes[0]!.move = this.attack.kind === 'heavyKick' ? STOMP : FLOOR_KICK;
      else if (!link?.chain?.step && this.attack.kind === 'heavyKick' && this.attack.foe && this.action === 'idle' && this.edgeBehind(this.attack.foe, around)) {
        this.chain = null;
        Object.assign(this.attack.strikes[0]!, { move: PUSHED_OFF, chain: null });
      }
      else if (hanging && !link?.chain?.last) this.attack.strikes[0]!.move = this.pick(HANGING_KICKS);
      else if (!link && !this.attack.foe && this.upright && this.grounded && limbOf(this.attack.kind) === 'leg' && this.nearest > COMBO_DISTANCE && around.ballBy(this)) this.attack.strikes[0]!.move = FLOOR_KICK;
      const ahead = this.action === 'air' && this.queued.length === 1 && this.queued[0] === 'lightKick' && this.climbs < RAPID_KICKS ? around.inSights(this) : null;
      if (ahead && Math.abs(ahead.ragdoll.centre().x - this.ragdoll.centre().x) < CLIMBING_DISTANCE) {
        this.attack.foe = ahead;
        Object.assign(this.attack.strikes[0]!, { move: CLIMBING_KICKS, tempo: 1 });
      }
      const [first] = this.attack.strikes;
      // a kick instead of a shot
      if (this.queued[0] === 'lightPunch' && limbOf(first!.kind) === 'leg') this.attack.foe ??= this.inReach(around);
      if ((first!.move.spot || first!.move.joint) && limbOf(first!.kind) === 'arm') this.attack.foe ??= this.inReach(around);
      this.queued = [];
      this.startBlend(0.07);
    }
  }

  private strike(attack: AttackState, around: Surroundings): void {
    const { strikes } = attack, { emit } = around, { aloft } = strikes[0]!.move, { facing } = this.ragdoll;
    if (aloft && this.action === 'air') this.ragdoll.addVelocity(facing * Math.max(0, aloft - facing * this.ragdoll.velocity().x), 0);
    if (strikes[0]!.move.lands !== undefined && this.action === 'air') this.homeIn(strikes[0]!.move.lands, around);
    if (strikes[0]!.move.pulls) attack.foe?.haul(-facing * strikes[0]!.move.pulls);
    if (aloft && this.action === 'air' && (limbOf(strikes[0]!.kind) === 'leg' || (strikes[0]!.move.joint && strikes[0]!.move.lands !== undefined))) attack.foe ??= this.flownAt(around);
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

  // seconds until his feet are as low as that man's head
  dropTo(foe: Stickman): number {
    const { y } = this.ragdoll.velocity(), drop = Math.min(this.ragdoll.end('nearFoot', 'end').y, this.ragdoll.end('farFoot', 'end').y) - foe.ragdoll.end('head', 'end').y;
    return drop > 0 || y > 0 ? (y + Math.sqrt(Math.max(0, y * y + 2 * GRAVITY * drop))) / GRAVITY : 0;
  }

  // at whatever speed gets him there by the time his feet are at that man's head
  private homeIn(lands: number, around: Surroundings): void {
    const foe = this.flownAt(around);
    if (!foe) return;
    const { x } = this.ragdoll.velocity(), { facing } = this.ragdoll, seconds = Math.max(HOMING.soonest, this.dropTo(foe)), off = facing * (foe.ragdoll.centre().x - this.ragdoll.centre().x) - lands;
    this.ragdoll.addVelocity(facing * Math.max(0, Math.min(HOMING.fastest, off / seconds)) - x, 0);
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
    return this.attack?.strikes.some(({ kind, weapon, move }) => isGun(weapon) && !move.melee && !move.touches && (!using || kind === using)) ?? false;
  }

  // the bodies that hurt whatever they touch right now, which up close starts with the wind-up
  // whether what he strikes with is that close to something
  nears({ kind, weapon, move }: Strike, { x, y }: Point, within: number): boolean {
    if (weapon && this.holding) {
      const { body, kind: held } = this.holding, half = ITEMS[held].length / 2, along = Math.max(-half, Math.min(half, body.getLocalPoint(new Vec2(x, y)).x)), at = body.getWorldPoint(new Vec2(along, 0));
      return (!isGun(held) || move.melee === true) && Math.hypot(at.x - x, at.y - y) < within;
    }
    return (limbOf(kind) === 'leg' ? ['nearFoot', 'farFoot', 'nearShin', 'farShin'] as const : ['nearForearm', 'farForearm'] as const).some(bone => {
      const at = this.ragdoll.end(bone, 'end');
      return Math.hypot(at.x - x, at.y - y) < within;
    });
  }

  strikers(): Map<Body, Strike> {
    const hurting = new Map<Body, Strike>();
    if (!this.attack || this.attack.phase === 'recover' || this.attack.duel) return hurting;
    for (const strike of this.attack.strikes) {
      // a shin brushing past on the way up is not one of his climbing kicks
      if (strike.landed || strike.move.touches || strike.move.floored !== undefined || strike.move.rapid || strike.move.hurls || strike.move.grabs || strike.move.whirls || strike.move.awaits || (strike.move.spot && this.attack.foe) || (isGun(strike.weapon) && !strike.move.melee)) continue;
      const bodies = strike.weapon ? [this.holding!.body] : (strike.move.round && limbOf(strike.kind) === 'leg' ? [...STRIKERS.leg, 'farShin', 'farFoot'] as const : STRIKERS[limbOf(strike.kind)]).map(bone => this.ragdoll.bodies[bone]);
      for (const body of bodies) hurting.set(body, strike);
    }
    return hurting;
  }

  // what his sword goes through on its way, also once the blow itself is over
  // which side the blade is on as it goes round with him, if it is on either
  whirling(): { side: number; strike: Strike; blade: Body } | null {
    const strike = this.attack?.strikes[0], across = Math.cos(this.yaw);
    if (!strike?.move.whirls || strike.weapon !== 'sword' || this.attack!.phase !== 'strike' || !this.holding || Math.abs(across) < ACROSS) return null;
    return { side: this.ragdoll.facing * Math.sign(across), strike, blade: this.holding.body };
  }

  // the world mirrors him at once, and he is seen coming round
  private mirror(): void {
    this.ragdoll.turn();
    this.holding?.attach(this.ragdoll);
    this.yaw -= Math.PI;
  }

  private advanceTwist(dt: number): void {
    const { attack, holding } = this, beat = attack?.duel && beatOf(attack.duel), crosses = beat ? beat.crosses : attack?.strikes[0]!.move.crosses;
    if (!crosses || !holding || attack!.phase === 'recover') {
      this.twist -= clamp(this.twist, UNTWISTING * dt);
      this.swept.shift();
      return;
    }
    const t = beat ? clamp01(attack!.duel!.time / beat.seconds) : clamp01(attack!.time / phaseSeconds(attack!)), along = t * (crosses.length - 1), i = Math.min(Math.floor(along), crosses.length - 2);
    const from = crosses[i]!, to = crosses[i + 1]!, cut = beat ? along - i : clamp01((along - i) / CROSSED);
    // back from wherever the last one left him, to be there in time
    if (attack!.phase === 'windUp') this.twist += (crosses[0] * Math.PI / 180 - this.twist) * Math.min(1, dt / Math.max(dt, phaseSeconds(attack!) - attack!.time));
    else this.twist = (from + (to - from) * cut * cut * (3 - 2 * cut)) * Math.PI / 180;
    if (attack!.phase !== 'strike') return;
    const { x, y } = holding.position(), points = holding.direction(), at = (reach: number): Point => ({ x: x + points.x * reach, y: y + points.y * reach });
    this.swept = [...this.swept.slice(1 - SWEPT_STEPS), { from: at(-0.1), to: at(ITEMS[holding.kind].length / 2), turn: this.yaw + this.twist }];
  }

  // about his own axis: half of a turn before he is mirrored, and what is left of it after
  private advanceYaw(dt: number): void {
    this.advanceTwist(dt);
    const attack = this.attack, move = attack?.duel ? undefined : attack?.strikes[0]!.move;
    if (this.plunge) this.yaw = this.whirled(this.plunge);
    else if (move?.whirls && attack!.phase === 'strike') this.yaw = 2 * Math.PI * move.whirls * clamp01(attack!.time / phaseSeconds(attack!));
    else if (move?.yaws && attack!.phase === 'strike') this.yaw = playNumbers(move.yaws, attack!.time / phaseSeconds(attack!)) * Math.PI / 180;
    else if (move?.spins && attack!.phase !== 'recover') {
      const [from, to] = move.spins;
      this.yaw = 2 * Math.PI * (move.turns ?? 1) * clamp01((attack!.time + (attack!.phase === 'strike' ? move.seconds.windUp : 0) - from) / (to - from));
    }
    else if (this.showing?.taunt.looksOut) this.yaw = Math.PI / 2 * clamp01(Math.min(this.showing.time, this.showing.taunt.seconds - this.showing.time) / TURN_SECONDS / 2);
    else if (this.hold?.climb && 'moments' in this.hold.climb && this.hold.climb.whirl) this.yaw = 2 * Math.PI * ascending(this.hold.climb, this.actionTime / this.hold.tempo).whirled;
    else if (this.rung) this.yaw += clamp((this.rung.aim ? 0 : BACK_TURNED) - this.yaw, UNWINDING * dt);
    else if (this.boarding && Math.abs(this.boarding.elevator.lift.x - this.ragdoll.centre().x) < LIFT.width / 2) this.yaw += clamp(BACK_TURNED - this.yaw, UNWINDING * dt);
    else if (this.turning && !this.turning.round) this.yaw = Math.PI / 2 * clamp01(this.turning.time / TURN_SECONDS);
    else {
      const left = wrapped(this.yaw * 180 / Math.PI) * Math.PI / 180;
      this.yaw = Math.abs(left) < 0.01 ? 0 : left - clamp(left, UNWINDING * dt);
    }
  }

  sweeping(): { blade: Body; strike: Strike } | null {
    const strike = this.attack && !this.attack.duel && this.attack.phase !== 'windUp' && this.attack.strikes.find(({ weapon, move }) => weapon === 'sword' && !move.whirls);
    return strike && this.holding ? { blade: this.holding.body, strike } : null;
  }

  early({ late, twice }: Move): boolean {
    const { phase, time, fired } = this.attack!;
    return late !== undefined && (phase === 'windUp' || time - (twice && fired ? phaseSeconds(this.attack!) / 2 : 0) < late);
  }

  // whom the blow of a combo has got to: stretched out, and as high as it was meant to go
  reached(): { strike: Strike; figure: Stickman; limb: Body; at: Point } | null {
    const { attack } = this, strike = attack?.phase === 'strike' ? attack.strikes[0]! : null;
    if (strike?.move.touches) return this.touching(strike, strike.move.touches);
    if (!attack?.foe || !strike || strike.landed || this.early(strike.move) || strike.move.grabs || attack.duel) return null;
    if (strike.move.floored !== undefined) return this.treads(attack.foe, strike);
    const figure = attack.foe, kicks = limbOf(strike.kind) === 'leg', { spot, rapid, aloft, joint, lands } = strike.move;
    // all of him is behind it, so any foot will do, stretched or not
    const flying = (kicks || (joint !== undefined && lands !== undefined)) && this.action === 'air' && !rapid && Boolean(aloft);
    const limb = kicks ? flying ? this.foremostFoot() : 'nearFoot' : this.farHanded ? 'farForearm' : 'nearForearm', at = this.ragdoll.end(joint ?? limb, 'end');
    // one that goes up past him either hits on the way or not at all
    const lastChance = (kicks || !aloft) && attack.time > phaseSeconds(attack) - LAST_CHANCE_SECONDS;
    const neck = figure.ragdoll.end('torso', 'start').y, high = at.y > neck, { x } = high ? figure.ragdoll.bodies.head.getPosition() : figure.bodyAt(at.y);
    if (!figure.level(at) || figure.dead || figure.action === 'down' || strike.struck.has(figure) || this.ragdoll.facing * (x - at.x) > (high ? HEAD_SIZE : FIST_SIZE) + (lastChance || flying ? LAST_STRETCH : 0)) return null;
    const bone = joint ?? (kicks ? 'nearShin' : limb), drawn = this.ragdoll.pose()[bone], goal = this.target[bone];
    const stretched = flying || Math.abs(drawn - goal) < STRETCHED_DEGREES || lastChance;
    const aim = rapid ? this.climbingAt(figure) : spot && figure.kickPoint(spot);
    if (aim && !lastChance && Math.abs(at.y - aim.y) > FOOT_ERROR) return null;
    // an uppercut is on its way past
    const rising = high && this.ragdoll.bodies[limb].getLinearVelocity().y > RISING_SPEED;
    return (stretched || rising) && (flying || attack.time > BLOW_SECONDS) ? { strike, figure, limb: this.ragdoll.bodies[limb], at } : null;
  }

  // somewhere between his feet and the top of his head, give or take, rather than on another floor
  level({ y }: Point): boolean {
    return y < this.ragdoll.bodies.head.getPosition().y + HEAD_RADIUS + LAST_STRETCH && y > this.feet().y - LAST_STRETCH;
  }

  // the next of the two beside him it has got to, or has to get to by now
  private touching(strike: Strike, touches: Touch[]): ReturnType<Stickman['reached']> {
    const { touched, time } = this.attack!, progress = time / phaseSeconds(this.attack!);
    for (const [i, touch] of touches.entries()) {
      if (touch.with === 'shot' || touched.has(touch) || progress < touch.at - TOUCHING.early) continue;
      const figure = this.flanks![touch.side];
      if (figure.dead || figure.action === 'down') {
        touched.add(touch);
        continue;
      }
      const at = this.endOf(touch, figure), high = at.y > figure.ragdoll.end('torso', 'start').y, { x } = high ? figure.ragdoll.bodies.head.getPosition() : figure.bodyAt(at.y);
      const away = Math.abs(x - at.x), aim = touch.spot && figure.kickPoint(touch.spot), late = progress > touch.at + TOUCHING.late;
      const near = away < TOUCHING.near || Math.sign(x - this.ragdoll.centre().x) * (x - at.x) < 0;
      if (!late && (!near || !figure.level(at) || (aim && Math.abs(aim.y - at.y) > TOUCHING.high))) continue;
      touched.add(touch);
      if (touch.hops) {
        const v = this.ragdoll.velocity(), [back, up] = touch.hops;
        this.ragdoll.addVelocity(Math.sign(this.ragdoll.centre().x - x) * back - v.x, up - v.y);
      }
      strike.struck.delete(figure);
      const armed = this.holding && (touch.with === 'tip' || (touch.with === 'butt' && isGun(this.holding.kind)));
      const limb = touch.with === 'tip' || touch.with === 'butt' ? this.holding!.body : this.ragdoll.bodies[touch.with];
      return { strike: { ...strike, touch, last: !touches.slice(i + 1).some(({ side }) => side === touch.side), weapon: armed ? this.holding!.kind : null }, figure, limb, at };
    }
    return null;
  }

  // turned half round, he is seen the other way than the world has him
  private seen({ x, y }: Point): Point {
    const hips = this.ragdoll.end('torso', 'end').x;
    return Math.cos(this.yaw) < 0 && !this.attack?.strikes[0]?.move.halfTurns ? { x: 2 * hips - x, y } : { x, y };
  }

  // no room to stretch an arm, so it is the elbow. until he has hit one he is on his way to the middle
  private elbows({ with: using, holds, spot, side }: Touch): boolean {
    return (using === 'nearForearm' || using === 'farForearm') && !holds && spot !== 'groin' && (this.attack!.touched.size > 0 ? Math.abs(this.ahead(this.flanks![side])) : this.flanks!.apart) < ELBOWING_DISTANCE[side];
  }

  private endOf(touch: Touch, figure: Stickman): Point {
    if (touch.with !== 'tip' && touch.with !== 'butt' && touch.with !== 'shot') return this.seen(this.ragdoll.end(touch.with, this.elbows(touch) ? 'start' : 'end'));
    const { x, y } = this.holding!.position(), along = this.holding!.direction(), half = ITEMS[this.holding!.kind].length / 2, body = figure.aimPoint('chest').x;
    const at = (t: number): Point => this.seen({ x: x + along.x * half * t, y: y + along.y * half * t });
    // anywhere along it will do, but for the blunt end
    return touch.with === 'butt' ? at(-1) : [-0.6, -0.3, 0, 0.3, 0.6, 1].map(at).reduce((a, b) => Math.abs(b.x - body) < Math.abs(a.x - body) ? b : a);
  }

  private shootBoth(attack: AttackState, touches: Touch[], halfTurns: number[], around: Surroundings): void {
    const progress = attack.time / phaseSeconds(attack);
    if (progress >= (halfTurns[attack.turns] ?? Infinity)) {
      attack.turns++;
      this.mirror();
      this.startBlend(TURN_OUT_SECONDS);
    }
    for (const touch of touches) if (touch.with === 'shot' && !attack.touched.has(touch) && progress >= touch.at) {
      attack.touched.add(touch);
      const figure = this.flanks![touch.side], spot = touch.spot ?? 'chest';
      if (figure.dead || figure.action === 'down' || this.holding!.spent) continue;
      attack.mark = { figure, spot };
      this.holding!.aimAt(figure.aimPoint(spot));
      this.shoot(attack, around);
      attack.mark = null;
    }
  }

  // whose head he has hold of, from the moment he gets it until he hits that man for the last time
  private clutched(): { figure: Stickman; side: Touch['side']; touch: Touch }[] {
    const { touches, heads } = this.attack?.phase === 'strike' ? this.attack.strikes[0]!.move : {};
    if (!touches || !heads) return [];
    return (['front', 'back'] as const).flatMap(side => {
      const his = touches.filter(touch => touch.side === side), touch = his[0]!, figure = this.flanks![side];
      return this.attack!.touched.has(touch) && !this.attack!.touched.has(his.at(-1)!) && figure.action !== 'down' && !figure.dead ? [{ figure, side, touch }] : [];
    });
  }

  // their heads go where his hands go, and the rest of them comes along
  private clap(): void {
    const { heads } = this.attack?.strikes[0]?.move ?? {};
    if (!heads) return;
    const progress = this.attack!.time / phaseSeconds(this.attack!), apart = playNumbers(heads.apart, progress), up = this.ragdoll.floor().height + playNumbers(heads.up, progress);
    for (const { figure, side } of this.clutched()) {
      const { head, torso } = figure.ragdoll.bodies, { x, y } = head.getPosition(), way = side === 'front' ? this.ragdoll.facing : -this.ragdoll.facing;
      const wanted = new Vec2(this.ragdoll.centre().x + way * apart - x, up - y).mul(CLUTCHING.gain), speed = wanted.length();
      if (speed > CLUTCHING.speed) wanted.mul(CLUTCHING.speed / speed);
      // his shoulders too, or his neck takes all of it
      for (const body of [head, torso]) body.setLinearVelocity(wanted);
    }
  }

  // a hand or a foot on the spot it is meant for, for as long as it takes
  private atBoth(goal: Pose, touches: Touch[], progress: number, turns: boolean): Pose {
    return touches.reduce((p, touch) => {
      const { at, side, with: using, spot } = touch, figure = this.flanks![side], away = Math.cos(this.yaw) < 0;
      if (!spot || !/Forearm|Foot/.test(using) || this.attack!.touched.has(touch) || Math.abs(progress - at) > TOUCHING.reaches || figure.action === 'down' || (turns && away !== (side === 'back'))) return p;
      const limb = using.startsWith('near') ? 'near' : 'far', to = this.seen(figure.kickPoint(spot));
      if (!this.elbows(touch)) return reachFor(p, this.ragdoll, limb, using.endsWith('Foot') ? 'leg' : 'arm', to);
      const [upper, lower] = this.ragdoll.facing * (to.x - this.ragdoll.centre().x) > 0 ? ELBOW_OUT : ELBOW_BACK;
      return { ...p, [`${limb}UpperArm`]: upper, [`${limb}Forearm`]: lower };
    }, this.clutched().filter(({ figure }) => Math.abs(this.ahead(figure)) > CLUTCHING.folded).reduce((p, { figure, touch }) => reachFor(p, this.ragdoll, touch.with.startsWith('near') ? 'near' : 'far', 'arm', figure.kickPoint('head')), goal));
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
    if (strike.move.round || strike.move.rapid || strike.move.touches) return;
    strike.landed = true;
    if (strike.chain && this.chain) {
      if (strike.chain.last) this.chain = null;
      else this.chain.landed++;
      if (!strike.chain.last && !pins) this.attack!.snapping = 0;
    }
    if (!strike.weapon && !strike.move.joint) strike.contact = { body: target, at: target.getLocalPoint(new Vec2(at.x, at.y)), side: limb === this.ragdoll.bodies.farForearm || limb === this.ragdoll.bodies.farFoot ? 'far' : 'near' };
    if (pins) this.attack!.pressing = PIN_SECONDS;
  }

  feet(): Point {
    return { x: this.ragdoll.end('torso', 'end').x, y: this.ragdoll.floor().height };
  }

  private enter(action: Action, blendSeconds: number, carryOn = false): void {
    this.action = action;
    this.downTime = 0;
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
    const goal = this.jolted(this.drawn()), fore = !this.patient && !this.scaling && !this.rising?.course.rise.marks.some(({ hands }) => hands) && this.holding?.fore();
    return fore && !this.attack?.duel?.plan.oneHanded ? reachFor(goal, this.ragdoll, 'far', 'arm', fore) : goal;
  }

  // how far a shot has thrown the gun up and back right now, from 0 to 1
  private get kick(): number {
    const seconds = this.holding && ITEMS[this.holding.kind].fires?.recoil.seconds;
    if (!seconds || this.sinceShot > seconds) return 0;
    return this.sinceShot < KICKING_SECONDS ? this.sinceShot / KICKING_SECONDS : squared(1 - (this.sinceShot - KICKING_SECONDS) / (seconds - KICKING_SECONDS));
  }

  // the rest of him takes it up. a long gun is thrown about in his hands, a pistol takes the arm along
  private jolted(goal: Pose): Pose {
    const { kick } = this;
    if (kick === 0) return goal;
    const { climb, back } = ITEMS[this.holding!.kind].fires!.recoil, rocked = { ...goal, torso: goal.torso + kick * back * ROCKING, head: goal.head + kick * back * ROCKING / 2 };
    if (this.holding!.fore()) {
      const { x, y } = this.ragdoll.end('torso', 'start'), arm = goal.nearUpperArm * Math.PI / 180, fore = goal.nearForearm * Math.PI / 180, { length } = SKELETON.nearUpperArm;
      const ahead = length * (Math.sin(arm) + Math.sin(fore)) - kick * back, down = length * (Math.cos(arm) + Math.cos(fore));
      return reachFor(rocked, this.ragdoll, 'near', 'arm', { x: x + this.ragdoll.facing * ahead, y: y - down });
    }
    return withNearArm(rocked, [goal.nearUpperArm + kick * climb * 0.3, goal.nearForearm + kick * climb]);
  }

  // Both hands on it: along his cheek and down the sights, or at his hip for somebody close
  private levelled(base: Pose, hipped = this.hipped): Pose {
    const { x, y } = this.ragdoll.end('torso', 'start'), up = hipped ? 0 : this.elevation() * Math.PI / 180, { x: ahead, y: above } = hipped ? AT_HIP : SIGHTED;
    const held = reachFor(base, this.ragdoll, 'near', 'arm', { x: x + this.ragdoll.facing * (ahead * Math.cos(up) - above * Math.sin(up)), y: y + ahead * Math.sin(up) + above * Math.cos(up) });
    return hipped ? held : { ...held, head: SIGHTING_HEAD + this.elevation() / 2 };
  }

  // nothing in the chamber yet
  private get bolting(): boolean {
    return isGun(this.holding?.kind) && this.sinceShot < (ITEMS[this.holding!.kind].fires!.bolt ?? 0);
  }

  // an enemy with his eye to the scope
  get scoping(): boolean {
    return this.guard && this.sights !== null && (!this.attack || (this.shooting() && this.attack.fired === 0)) && isGun(this.holding?.kind) && !this.holding!.spent && ITEMS[this.holding!.kind].fires!.scoped === true;
  }

  // which way a gun held in both hands points, from the forearm
  private shouldering(): number {
    return this.elevation() - wrapped(this.ragdoll.pose().nearForearm);
  }

  // how far over level whoever he aims at is, degrees
  private elevation(): number {
    const mark = this.attack?.mark, at = mark ? markedAt(mark) : this.watched?.aimPoint(this.sighted) ?? this.sights, from = this.holding!.position();
    return at ? Math.atan2(at.y - from.y, Math.max(0.05, Math.abs(at.x - from.x))) * 180 / Math.PI : 0;
  }

  private drawn(): Pose {
    if (this.plunge) return this.plunging(this.plunge);
    const base = this.watching(this.carry(this.basePose()));
    if (this.turning) return this.crouching ? this.carry(this.turning.round ? base : POSES.lowTurn) : this.carry(this.turning.round ? POSES.turnOut : playDrawings([POSES.turnIn, POSES.turn], this.turning.time / TURN_SECONDS)!);
    if (this.patient) return this.patching(this.patient);
    if (this.showing) {
      const { taunt: { drawings, seconds, whole }, time } = this.showing, drawing = playDrawings(drawings, time / seconds)!;
      return whole ? drawing : { ...drawing, ...legs(base) };
    }
    if (this.rung) {
      const { aim, blow } = this.rung, shoulder = this.ragdoll.end('torso', 'start');
      return aim && !blow ? this.pointTo(this.sights ?? aim.figure?.aimPoint('chest') ?? { x: shoulder.x + this.ragdoll.facing * SNIPED_FROM, y: shoulder.y }, base) : base;
    }
    if (this.scoping && !this.attack) return this.levelled(base, false);
    if (!this.attack) return this.sights ? this.pointTo(this.sights, this.oneHanded(base)) : base;
    if (this.attack.duel) return this.duelling(this.attack.duel);
    const { strikes, phase, time, mirrored, mark } = this.attack;
    if (this.attack.hanging > 0) return this.armed(hangingAt(this.actionTime));
    const progress = time / phaseSeconds(this.attack);
    let goal = base;
    for (const { kind, move, weapon, aim } of strikes) {
      const drawn = drawingAt(move, phase, progress);
      const drawing = drawn && phase === 'strike' && !weapon ? aimed(drawn, limbOf(kind), aim) : drawn;
      if (move.touches) goal = !drawing ? base : this.holding && !move.blade ? this.armed(drawing) : drawing;
      else if (limbOf(kind) === 'leg') goal = drawing ? this.armed(drawing) : base;
      else if (drawing && move.whole) goal = drawing;
      else if (drawing && move.low) goal = mirrored ? swapArms(drawing) : drawing;
      else if (drawing) goal = this.withFists(goal, mirrored ? swapArms(drawing) : drawing, strikes.length > 1);
    }
    if (this.shooting() && this.holding!.fore()) goal = this.levelled(goal);
    if (this.shooting() && this.holding!.kind === 'gun' && !strikes[0]!.move.kata) goal = this.oneHanded(goal);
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
    goal = this.sloped(goal, phase, progress);
    const { touches, yaws } = strikes[0]!.move;
    if (phase === 'strike' && touches) goal = this.atBoth(goal, touches, progress, yaws !== undefined);
    if (phase === 'strike') for (const { kind, contact, move } of strikes) {
      // a leg on its way round goes on through
      if (contact && !move.turns && !(move.spot && this.attack.foe && limbOf(kind) === 'arm')) goal = reachFor(goal, this.ragdoll, contact.side, limbOf(kind), contact.body.getWorldPoint(contact.at));
    }
    return goal;
  }

  // how much higher than he the man he is hitting stands, on stairs or an escalator, with a blow that is drawn for level ground
  get uneven(): number {
    const { attack } = this, move = attack?.strikes[0]?.move;
    if (!attack?.foe || !move || attack.duel || this.action !== 'idle' || !this.grounded || attack.strikes[0]!.weapon || move.low || move.touches || move.rapid || move.joint || move.grabs || move.leaps || move.floored !== undefined) return 0;
    const off = attack.foe.ragdoll.floor().height - this.ragdoll.floor().height;
    return Math.abs(off) > UNEVEN.least && Math.abs(off) < SLOPE.most ? off : 0;
  }

  get kicksOver(): boolean {
    return this.kicking && this.uneven !== 0;
  }

  // the knee over the next step first, and then as much higher or lower as he stands, as far as he can reach
  private sloped(goal: Pose, phase: AttackPhase, progress: number): Pose {
    const { uneven } = this;
    if (uneven === 0 || phase === 'recover') return goal;
    const { kind } = this.attack!.strikes[0]!, foe = this.attack!.foe!, limb = limbOf(kind), side = limb === 'arm' && this.farHanded ? 'far' : 'near';
    if (phase === 'windUp') {
      if (limb === 'arm' || uneven < 0) return goal;
      const [thigh, shin, foot] = UNEVEN.knee, lifted = clamp01(progress * 2);
      return { ...goal, nearThigh: goal.nearThigh + (Math.max(goal.nearThigh, thigh) - goal.nearThigh) * lifted, nearShin: goal.nearShin + (shin - goal.nearShin) * lifted, nearFoot: goal.nearFoot + (foot - goal.nearFoot) * lifted };
    }
    const [upper, lower] = limb === 'leg' ? ['nearThigh', 'nearShin'] as const : [`${side}UpperArm`, `${side}Forearm`] as const, from = this.ragdoll.end(upper, 'start');
    const drop = (bone: BoneName): number => Math.cos(goal[bone] * Math.PI / 180) * SKELETON[bone].length, out = Math.sin(goal[lower] * Math.PI / 180);
    // still on its way round
    if (out < UNEVEN.out) return goal;
    const hips = foe.ragdoll.end('torso', 'end').y, head = foe.ragdoll.bodies.head.getPosition(), most = SKELETON[upper].length + SKELETON[lower].length;
    const y = Math.max(hips - UNEVEN.under, Math.min(head.y, from.y + most * UNEVEN.up, from.y - drop(upper) - drop(lower) + uneven)), { x } = y > foe.ragdoll.end('torso', 'start').y ? head : foe.bodyAt(y);
    const far = Math.hypot(x - from.x, y - from.y), t = Math.min(1, UNEVEN.stretched * most / far);
    return reachFor(goal, this.ragdoll, side, limb, { x: from.x + (x - from.x) * t, y: from.y + (y - from.y) * t });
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
    const { facing } = this.ragdoll, { x } = foe.ragdoll.centre();
    // the blows before it have knocked his head back
    const reeling = strike.chain?.last ? Math.max(0, facing * (foe.ragdoll.bodies.head.getPosition().x - x) - REELING) : 0;
    const gap = facing * (x - this.ragdoll.centre().x) + reeling, wanted = FIGHTING_GAP[limbOf(strike.kind)] - (strike.move.close ?? 0);
    return Math.max(0, Math.min(FOOTWORK_SPEED, (gap - wanted) * FOOTWORK_GAIN));
  }

  // something that long takes room to swing, and he makes some if there is none
  private stepIn(): number {
    const lunge = lungeOf(this.attack!), room = SWINGING_ROOM[this.attack!.strikes.find(({ weapon }) => weapon)?.weapon ?? 'sword'];
    return room ? Math.max(-BACKING_OFF, Math.min(lunge, (this.nearest - room) * FOOTWORK_GAIN)) : lunge;
  }

  // how fast he gets about, with a leg that does not work
  get pace(): number {
    return !this.lame ? 1 : this.lame.drags ? DRAG_PACE : LIMP_PACE;
  }

  // the gun is in line with a straight arm
  private pointAt(mark: Mark, base: Pose): Pose {
    return this.pointTo(markedAt(mark), base);
  }

  private pointTo(at: Point, base: Pose): Pose {
    const shoulder = this.ragdoll.end('torso', 'start'), ahead = this.ragdoll.facing * (at.x - shoulder.x);
    if (ahead <= 0) return base;
    const towards = (from: Point): number => Math.atan2(this.ragdoll.facing * (at.x - from.x), from.y - at.y) * 180 / Math.PI;
    // the arm hangs on his chest, which may lean
    const lean = this.ragdoll.pose().torso - base.torso, { length } = SKELETON.nearUpperArm, straight = towards(shoulder);
    // the closer he is, the further back the elbow goes, so the muzzle never gets past him
    const back = Math.asin(Math.max(-1, Math.min(1, (Math.hypot(ahead, at.y - shoulder.y) - PISTOL_LENGTH) / length - 1))) * 180 / Math.PI, out = clamp01((back - TUCKED_ELBOW) / (90 - TUCKED_ELBOW));
    const upper = TUCKED_ELBOW + (straight - TUCKED_ELBOW) * out, tucked = upper * Math.PI / 180;
    return withNearArm(base, [upper - (out === 1 ? lean : 0), towards({ x: shoulder.x + this.ragdoll.facing * length * Math.sin(tucked), y: shoulder.y - length * Math.cos(tucked) }) - lean]);
  }

  private caught(): boolean {
    if (!this.grounded || this.attack || (this.action !== 'walk' && this.action !== 'idle')) return false;
    const pose = this.ragdoll.pose(), limit = this.dragging && this.action === 'idle' ? RECOVERED_DEGREES : DRAGGING_DEGREES[this.action];
    return LEG_BONES.some(bone => Math.abs(pose[bone] - this.target[bone]) > limit);
  }

  private armed(kick: Pose): Pose {
    if (this.flipped) return withNearArm(kick, CATCHING);
    // behind him it would never get past the floor again
    if (this.action === 'slide' && this.holding) return withNearArm(kick, SLIDING_ARMED);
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
    if (this.rung || this.rising || this.scaling) return base;
    if (this.holding?.kind === 'gun' && this.sinceShot < GUN_UP_SECONDS && !this.crouching) return this.oneHanded(withNearArm(base, GUN_UP));
    if (this.holding?.fore() && this.gait > 0) {
      // up and down with every step
      const [upper, lower] = ITEMS[this.holding.kind].carry, swing = Math.sin(this.stridePhase * 4 * Math.PI) * this.gait;
      return withNearArm(base, [upper + GUN_SWING.upper * swing, lower + GUN_SWING.raised * this.gait + GUN_SWING.lower * swing]);
    }
    if (this.holding) return withNearArm(base, ITEMS[this.holding.kind].carry);
    if (this.flipped) return withNearArm(base, CATCHING);
    return this.reaching ? reachFor(base, this.ragdoll, 'near', 'arm', this.reaching.high ? this.reaching.item.handle() : this.reaching.item.position()) : base;
  }

  private basePose(): Pose {
    if (this.action === 'walk') {
      const stride = this.guarded(mixPoses(walkPose(this.stridePhase), runPose(this.stridePhase, !!this.holding?.fore()), this.gait));
      return this.lame ? limp(stride, this.lame.side, this.lame.drags) : stride;
    }
    if (this.action === 'hurt') return this.reaction();
    if (this.action === 'held') return this.suffering(this.captivity!);
    if (this.action === 'idle' && this.guard && !this.holding && this.health < TOTTERING_HEALTH) return { ...mixPoses(...TOTTERING, 0.5 + 0.5 * Math.sin(this.actionTime * TOTTERING_PACE)), ...legs(this.stance) };
    if (this.action === 'idle') return this.guarded({ ...mixPoses(POSES.idle, POSES.ready, this.readiness), ...legs(this.stance) });
    if (this.action === 'crawl') return crouchWalkPose(this.stridePhase);
    if (this.action === 'duck' && this.reaching) return POSES.stoop;
    if (this.action === 'down') return this.target;
    if (this.action === 'rise') return playDrawings(this.getUp.drawings, this.actionTime / this.getUp.seconds)!;
    if (this.action === 'ladder') return this.onRungs();
    if (this.rising) return this.risingPose();
    if (this.action === 'hang' || this.action === 'climb') return this.clingingPose();
    if (this.action === 'land') return this.kneels ? KNELT : this.landing;
    if (this.action === 'air' && this.hold) return this.reachingUp();
    if (this.action !== 'air') return POSES[this.action];
    // jump poses follow vertical speed, so any fall looks right
    const vy = this.ragdoll.velocity().y;
    const t = Math.max(-1, Math.min(1, vy / 2.5));
    if (vy < -PEDALLING_SPEED) return playDrawings(PEDALLING, this.actionTime / PEDALLING_SECONDS % 1)!;
    const { rise, apex, fall } = this.jumping;
    return t > 0 ? mixPoses(apex, rise, t) : mixPoses(apex, fall, -t);
  }

  // both arms up for the edge he jumped for
  private reachingUp(): Pose {
    const { x, y } = this.hold!.ledge, at = { x, y: y + LIMB_RADIUS }, up = { ...POSES.rise, nearUpperArm: 150, nearForearm: 166, farUpperArm: 156, farForearm: 172 };
    return reachFor(reachFor(up, this.ragdoll, 'near', 'arm', at), this.ragdoll, 'far', 'arm', at);
  }

  // snaps to the full pose, then starts to come back, so the next blow shows
  private reaction(): Pose {
    if (this.waltzing) return playDrawings(LAST_WALTZ, this.actionTime / WALTZING.seconds)!;
    if (this.toppled) return this.actionTime < LIFTED_SECONDS ? POSES.lifted : POSES.doubled;
    if (this.doubled) return POSES.doubled;
    if (this.buckled) return mixPoses(POSES.buckled, this.guarded(POSES.ready), 0.5 * clamp01((this.actionTime - BUCKLED_SECONDS / 2) / HURT_SECONDS));
    if (!this.rocked) return this.reel;
    return mixPoses(this.reel, this.guarded(POSES.ready), 0.6 * clamp01((this.actionTime - SNAPPED_SECONDS) / HURT_SECONDS));
  }

  private guarded(base: Pose): Pose {
    if (!this.guard) return base;
    const { nearUpperArm, nearForearm, farUpperArm, farForearm, torso, head } = POSES.guard;
    return { ...base, nearUpperArm, nearForearm, farUpperArm, farForearm, torso, head };
  }

  private balance(): void {
    const torso = this.ragdoll.bodies.torso;
    const [strike] = this.attack?.strikes ?? [], flips = strike?.move.flips === true || (this.captivity !== null && beatOf(this.captivity).up !== undefined) || this.scaling || this.hold?.climb?.round === true || this.rising !== null || this.plunge !== null;
    const spin = flips ? this.ragdoll.facing * this.turned : 0;
    const torque = this.ragdoll.leanError(this.target) * BALANCE_STIFFNESS + (spin - torso.getAngularVelocity()) * BALANCE_DAMPING;
    torso.applyTorque(clamp(torque, flips ? FLIPPING_MAX_TORQUE : BALANCE_MAX_TORQUE), true);
  }

  // keeps his weight following the pose: straightening legs don't launch him, folding legs don't leave him hovering.
  // only ever pulls down.
  private brace(poseRise: number): void {
    // not onto a leg that is folded under him
    if ((this.footing && this.gait > 0) || LEG_BONES.some(bone => this.ragdoll.gap(bone) > TANGLED_GAP)) return;
    const low = this.ragdoll.end('torso', 'end').y - this.ragdoll.floor().height < STANDING_HIPS * 0.85;
    if (this.action === 'air' || !this.grounded || (this.gait > 0 && !low && !BRACED_AT_SPEED.includes(this.action))) return;
    // up onto a box is no business of the drawing's, as long as he does not take off
    const excess = this.ragdoll.velocity().y - (this.footing ? STANDING_UP : this.action === 'idle' || this.action === 'walk' ? Math.min(poseRise, STANDING_UP) : poseRise);
    if (excess <= 0) return;
    const torso = this.ragdoll.bodies.torso, hopping = this.afoot && this.action !== 'hurt' && this.action !== 'gather' && !this.attack ? Math.max(0, excess - HOPPING_SPEED) : 0;
    torso.applyForce(new Vec2(0, -Math.min(BRACE_MAX_FORCE, this.ragdoll.mass * (BRACE_GAIN * excess + HOPPING_GAIN * hopping))), torso.getWorldCenter(), true);
  }

  // running legs only touch down for an instant, so his hips get help following the rise and fall of the drawings
  private lift(): void {
    const sits = this.attack?.duel ? beatOf(this.attack.duel).sits : (this.showing?.taunt.sinks || (this.patient && this.patient.time > MENDING.takes)) && hipClearance(this.target);
    if (sits) return this.holdHips(sits);
    // up from his knees already, and fast enough
    const rushes = this.gait === 0 && this.ragdoll.velocity().y > STANDING_UP;
    if (this.footing) {
      this.stayPut(this.footing);
      return rushes ? undefined : this.holdHips(this.footing.hips, 1, this.footing.height);
    }
    if (this.dragging && this.gait === 0) return rushes ? undefined : this.holdHips(hipHeight(this.target) + LIMB_RADIUS);
    // a blow never takes him down on his knees
    // and whatever comes up between his legs, a box tumbling about, lifts him off neither foot
    if (this.attack && this.action === 'idle' && this.grounded && !this.lame) return this.holdHips(hipHeight(this.target) + LIMB_RADIUS, STRIKING_SUPPORT, Math.min(this.ragdoll.floor().height, this.ragdoll.underFeet()));
    if (this.low && this.grounded) return this.holdHips(Math.min(hipHeight(this.target) + LIMB_RADIUS, this.kicking ? this.leaningHips() : Infinity));
    if (this.action === 'slide') return this.holdHips(SLIDING_HIPS);
    if (this.action === 'skid') return this.holdHips(hipHeight(this.ragdoll.pose()) + LIMB_RADIUS);
    if (this.action !== 'walk' || this.gait === 0) return;
    this.holdHips(runHipHeight(this.stridePhase), this.gait);
  }

  // his feet have no hold on a box, and with one up he would slowly slide off
  private stayPut(footing: Footing): void {
    const { x } = this.ragdoll.end('torso', 'end');
    if (this.action !== 'idle' || this.attack || this.captivity || Math.abs(this.ragdoll.velocity().x) > AT_REST) footing.stays = null;
    else this.drift(((footing.stays ??= x) - x) * STAYING_GAIN);
  }

  // no higher than lets his hand reach the floor
  private leaningHips(): number {
    const arm = SKELETON.farUpperArm.length + SKELETON.farForearm.length;
    return Math.max(SQUATTING_HIPS, arm - (this.ragdoll.end('torso', 'start').y - this.ragdoll.end('torso', 'end').y));
  }

  // off his feet, by somebody else, whatever he is carried over
  private carriedTo(height: number): void {
    const short = (this.captor ?? this).ragdoll.floor().height + height - this.ragdoll.end('torso', 'end').y;
    this.ragdoll.push(0, this.ragdoll.mass * (GRAVITY + clamp(short * 220 - this.ragdoll.velocity().y * 24, CARRYING)));
  }

  private holdHips(height: number, share = 1, floor = this.ragdoll.floor().height): void {
    const sunk = floor + height - this.ragdoll.end('torso', 'end').y;
    if (Math.abs(sunk) > LIFT_MAX_DEPTH) return;
    const force = this.ragdoll.mass * share * (GRAVITY + LIFT_STIFFNESS * sunk - LIFT_DAMPING * this.ragdoll.velocity().y);
    this.ragdoll.push(0, clamp(force, LIFT_MAX_FORCE));
  }

  private steer(direction: number): void {
    const airborne = this.action === 'air', duel = this.attack?.duel;
    if (duel) return this.settle(duel.x - this.ragdoll.facing * gapOf(duel));
    // in between them until he has hit one, so he reaches them both
    if (this.attack?.strikes[0]!.move.touches && this.flanks && !airborne) {
      const middle = (this.flanks.front.ragdoll.centre().x + this.flanks.back.ragdoll.centre().x) / 2, off = this.attack.touched.size > 0 ? 0 : middle - this.ragdoll.centre().x;
      return this.drift(clamp(off * DUEL_GAIN, TOUCHING.slides), 4 * DUEL_GAIN, DUEL_FORCE);
    }
    if (airborne ? direction === 0 : !this.grounded) return;
    if (this.action === 'skid') return this.drift(0, SKID_GRIP);
    if (this.moonwalk !== null) return this.drift(this.ragdoll.facing * this.moonwalk);
    if (this.attack?.phase !== 'recover' && this.attack?.strikes[0]!.move.whirls && !airborne && this.action !== 'slide') return this.drift(this.ragdoll.facing * lungeOf(this.attack));
    if (this.attack?.strikes[0]!.move.awaits && this.attack.phase !== 'recover') return this.settle(this.diver ? this.landingOf(this.diver) : this.ragdoll.end('torso', 'end').x);
    if (this.action === 'slide') return this.drift(this.ragdoll.facing * RUN_SPEED * (1 - 0.8 * clamp01(this.actionTime / SLIDE_SECONDS)));
    const planted = this.action === 'duck' || this.action === 'land' || this.kicking;
    const speed = this.action === 'crawl' ? CRAWL_SPEED : this.sprinting ? RUN_SPEED : WALK_SPEED * this.pace;
    const shuffling = this.action === 'duck' && this.low && !this.kicking;
    const wanted = this.turning && !airborne ? 0 : shuffling ? this.ragdoll.facing * (this.footwork() ?? 0) : (this.action === 'idle' && this.footwork()) || this.lunging() ? this.ragdoll.facing * (this.lead() > WIDEST_STANCE ? 0 : this.footwork() ?? (this.extending() ? HIP_DRIVE : this.stepIn())) : this.low && this.extending() ? this.ragdoll.facing * HIP_DRIVE : planted ? 0 : direction * speed;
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

// from down there to standing where it ends
const within = ({ from, to }: Ladder, hips: number, over = LADDER.end): boolean => hips > from && hips < to + STANDING_HIPS + over;
const turnsIn = (perSecond: number | undefined, seconds: number): number => perSecond ? Math.max(1, Math.round(perSecond * seconds)) : 0;
const limbOf = (kind: AttackKind): 'arm' | 'leg' => ATTACKS[kind].limb;
const lungeOf = ({ strikes: [first] }: AttackState): number => first!.landed ? 0 : first!.move.lunge ?? 0;
const phaseSeconds = ({ strikes: [first], phase }: AttackState): number => first!.move.seconds[phase] * first!.tempo;
const spread = (roll: number, most: number): number => (2 * roll - 1) * most;
const aimed = (p: Pose, limb: 'arm' | 'leg', by: number): Pose => limb === 'arm'
  ? { ...p, nearUpperArm: p.nearUpperArm + by, nearForearm: p.nearForearm + by } : { ...p, nearThigh: p.nearThigh + by, nearShin: p.nearShin + by };
const point = ({ x, y }: Point): Point => ({ x, y });
const eased = (t: number): number => t * t * (3 - 2 * t);
const beatsOf = ({ beats, after = [] }: Duel): Beat[] => [...beats, ...after];
const beatOf = ({ plan, beat }: DuelState): Beat => beatsOf(plan)[beat]!;
// where a beat that moves him has got to
const gapOf = (duel: DuelState): number => {
  const { gap, moves = 0, seconds } = beatOf(duel);
  return gap - moves * (1 - clamp01(duel.time / seconds));
};
const wrapped = (degrees: number): number => degrees - 360 * Math.round(degrees / 360);
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

// how far in front of the hips a pose puts a heel
function heelAhead(p: Pose, foot: 'nearFoot' | 'farFoot'): number {
  const side = foot === 'nearFoot' ? 'near' : 'far', along = (bone: BoneName): number => Math.sin(p[bone] * Math.PI / 180) * SKELETON[bone].length;
  return along(`${side}Thigh`) + along(`${side}Shin`);
}

function heelDrop(p: Pose, side: 'near' | 'far'): number {
  return SKELETON[`${side}Thigh`].length * Math.cos(p[`${side}Thigh`] * Math.PI / 180) + SKELETON[`${side}Shin`].length * Math.cos(p[`${side}Shin`] * Math.PI / 180);
}

// how high the hips sit when this pose stands on its lowest joint
// how far over the floor the weapon gets on its way
function highest({ drawings: { windUp, strike }, blade, wrist }: Move, weapon: Item['kind']): number {
  const up = (degrees: number, length: number): number => -length * Math.cos(degrees * Math.PI / 180), { length, height, grip, angle } = ITEMS[weapon];
  return Math.max(...[...windUp, ...strike].flatMap((pose, i) => {
    const hand = LIMB_RADIUS + hipHeight(pose) - up(pose.torso, SKELETON.torso.length) + up(pose.nearUpperArm, SKELETON.nearUpperArm.length) + up(pose.nearForearm, SKELETON.nearForearm.length);
    const held = pose.nearForearm + (wrist ?? angle) - IN_LINE, along = i < windUp.length ? [held] : blade ?? [held];
    return [hand, ...along.map(at => hand + up(at, length / 2 + grip) + height / 2)];
  }));
}

function hipHeight(p: Pose): number {
  const drop = (['near', 'far'] as const).flatMap(side => {
    const down = (bone: 'Thigh' | 'Shin' | 'Foot'): number => SKELETON[`${side}${bone}`].length * Math.cos(p[`${side}${bone}`] * Math.PI / 180);
    const knee = down('Thigh'), heel = knee + down('Shin');
    return [knee, heel, heel + down('Foot')];
  });
  return Math.max(...drop);
}

// how high the hips are when any part of him, head and hands too, rests on the floor
// the same as playDrawings, for one number in each
function playNumbers(numbers: number[], progress: number): number {
  const at = Math.min(progress * numbers.length, numbers.length - 1), i = Math.floor(at), from = numbers[i]!;
  return from + ((numbers[i + 1] ?? from) - from) * (at - i);
}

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
const NECK = [-36, 42] as const;
const nodding = (pose: Pose): Pose => ({ ...pose, head: pose.torso + Math.max(NECK[0], Math.min(NECK[1], wrapped(pose.head - pose.torso))) });
const distanceTo = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const victimsOf = (duel: DuelState): Victim[] => duel.second ? [duel, duel.second] : [duel];

function woundedAt(foe: Stickman, y: number): Victim {
  const { x, y: height } = foe.bodyAt(y);
  return { foe, wound: foe.ragdoll.bodies.torso.getLocalPoint(new Vec2(x, height)).clone(), x: foe.ragdoll.end('torso', 'end').x };
}

function nearestPhase(from: Pose, cycle: (phase: number) => Pose): number {
  const phases = Array.from({ length: 40 }, (_, i) => i / 40);
  const distances = phases.map(phase => legDistance(from, cycle(phase)));
  return phases[distances.indexOf(Math.min(...distances))]!;
}

const squared = (x: number): number => x * x;

const legDistance = (a: Pose, b: Pose): number =>
  LEG_BONES.reduce((sum, bone) => sum + squared(a[bone] - b[bone]), 0);

function legs(p: Pose): Pick<Pose, 'nearThigh' | 'nearShin' | 'nearFoot' | 'farThigh' | 'farShin' | 'farFoot'> {
  return { nearThigh: p.nearThigh, nearShin: p.nearShin, nearFoot: p.nearFoot, farThigh: p.farThigh, farShin: p.farShin, farFoot: p.farFoot };
}

function stepAt(tread: (x: number) => number, x: number): Step {
  const height = tread(x), edge = (way: number): number => {
    let off = SAMPLE;
    while (off < SOLE.far && Math.abs(tread(x + way * off) - height) < LEVEL) off += SAMPLE;
    if (off >= SOLE.far) return way * Infinity;
    // somewhere in the last bit
    for (let half = SAMPLE / 2; half > 0.004; half /= 2) off += Math.abs(tread(x + way * (off - half)) - height) < LEVEL ? 0 : -half;
    return x + way * off;
  };
  return { from: edge(-1), to: edge(1), seen: x };
}
