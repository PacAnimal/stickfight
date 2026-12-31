import { IN_LINE, TAUNTS, type Taunt } from './attacks.ts';
import type { ItemKind } from './items.ts';
import { pose, type Pose } from './poses.ts';

// what comes out of nowhere while he waits, and goes back there. sleep is the letters over his head
export type Trinket = 'yoyo' | 'balls' | 'coin' | 'sleep';
export type Errand = 'hat' | 'hatOn' | 'hatOff' | 'cigarette' | 'light' | 'exhale' | 'rack' | 'spin' | 'snore' | 'strum' | 'knock';
export interface Idle extends Taunt {
  name: string;
  does?: (readonly [at: number, errand: Errand])[];
  prop?: { what: Trinket; from: number; to: number };
  // one for every drawing, for what he holds
  wrists?: number[];
  // sits down on the floor, or lies on his hands
  sinks?: true;
  // turns to whoever is watching
  looksOut?: true;
  // slides him along the floor on his heels, metres a second forwards for every drawing, and only with room for it behind him and before him
  glides?: number[];
  // only like this
  when?: 'bareheaded' | 'hatted' | 'smoking' | 'notSmoking';
}

type Arms = [near: [number, number], far: [number, number]];
const upright = (torso: number, head: number, ...[near, far]: Arms): Pose => pose(torso, head, [20, 6, 88], [-14, -16, 88], near, far);
const twice = <T>(drawing: T): T[] => [drawing, drawing];

const [UP_ON_TOES, SUNK] = [pose(-6, -10, [26, -10, 76], [-8, -30, 66], [24, 150], [0, 130]), pose(-8, -12, [34, -18, 88], [-10, -40, 76], [20, 146], [-4, 126])];
// arms akimbo, a foot that taps, and a look at whoever has the keys
const [WAITING, TAPPING, WELL] = [pose(2, -6, [24, 8, 88], [-6, -8, 88], [24, 140], [-30, 60]), pose(2, -30, [24, 8, 112], [-6, -8, 88], [40, 146], [-30, 60]), pose(6, 30, [24, 8, 88], [-6, -8, 88], [24, 60], [-30, 60])];

const BEHIND_HIM = upright(4, -8, [-44, -14], [-20, 14]), HELD_UP = upright(0, -20, [56, 104], [-20, 14]), ON_HIS_HEAD = upright(-2, -4, [128, 214], [-20, 14]), BRIM = upright(-6, -22, [84, 168], [-30, 50]);
const TO_HIS_LIPS = upright(-2, -8, [36, 158], [-20, 14]), CUPPED = upright(-8, -26, [42, 146], [38, 142]), LEANING_BACK = upright(10, 26, [-6, 16], [-24, 6]), INHALING = upright(2, 6, [38, 160], [-24, 8]);

// one leg, both arms, and not much of a plan
const [POISED, FORWARD, BACK, WHEELING, SAVED, PHEW] = [
  pose(0, -4, [84, -8, 50], [2, -4, 88], [96, 92], [-96, -92]), pose(-20, -4, [70, -30, 30], [4, -6, 88], [150, 164], [-40, -20]), pose(16, 4, [104, 10, 80], [0, -6, 88], [40, 60], [-150, -164]),
  pose(-24, -10, [40, -70, 0], [6, -10, 88], [-60, -40], [160, 176]), pose(-12, -10, [44, -14, 88], [-30, -40, 66], [70, 80], [-60, -50]), pose(4, 20, [20, 6, 88], [-14, -16, 88], [100, 200], [-20, 10]),
];

// knees up, arms round them
const seated = (torso: number, head: number): Pose => pose(torso, head, [132, 45, 100], [124, 52, 104], [60, 84], [54, 80]);
const SQUATTING = pose(-30, -16, [92, -40, 70], [70, -56, 60], [40, 60], [30, 50]);

// what is in the box, some of it round his arm, and the rest on his head
const kneeling = (torso: number, head: number, ...[near, far]: Arms): Pose => pose(torso, head, [92, -40, 70], [70, -56, 60], near, far);
export const PATCHING = {
  drawings: [
    kneeling(-34, -36, [44, 62], [36, 58]), kneeling(-36, -38, [30, 76], [44, 54]), kneeling(-34, -36, [48, 56], [34, 70]), kneeling(-22, -30, [40, 128], [58, 96]), kneeling(-22, -30, [58, 112], [60, 98]),
    kneeling(-22, -30, [40, 128], [58, 96]), kneeling(-34, -36, [44, 62], [36, 58]), kneeling(-16, -8, [98, 186], [36, 64]), kneeling(-16, -14, [92, 178], [36, 64]), kneeling(-34, -36, [44, 62], [36, 58]),
  ],
  seconds: 3.4,
};

// all of him in one line, on his hands and his toes
const plank = (lean: number, arm: [number, number]): Pose => pose(-lean, -lean + 14, [-lean, -lean, 14], [-lean - 2, -lean - 2, 12], arm, arm);
const [UP_HIGH, DOWN_LOW] = [plank(70, [0, 4]), plank(84, [-84, 28])];
// flat on his back with his knees up and his hands behind his head, and up to them
const situp = (torso: number, head: number): Pose => pose(torso, head, [132, 38, 96], [126, 44, 98], [126 + torso, 216 + torso], [120 + torso, 210 + torso]);
const [LAID_BACK, SAT_UP] = [situp(84, 78), situp(-6, -14)];
const times = <T>(n: number, ...drawings: T[]): T[] => Array.from({ length: n }, () => drawings).flat();

const yoyo = (torso: number, fore: number): Pose => upright(torso, -26, [28, fore], [-24, 40]);
const juggling = (near: number, far: number): Pose => upright(4, 18, [10, near], [34, far]);
const [CHORD, STRUMMED, BENT_BACK] = [pose(8, -10, [34, -12, 88], [-22, -40, 74], [-6, 70], [64, 124]), pose(8, 26, [34, -12, 88], [-22, -40, 74], [6, 34], [64, 124]), pose(24, 40, [44, -40, 80], [-10, -70, 50], [10, 40], [96, 140])];
// seen from the front, with his knuckles on the glass
const [LISTENING, KNOCKING] = [upright(-4, -4, [70, 128], [-10, 6]), upright(-8, -6, [82, 100], [-10, 6])];
// up on the toes of one foot, its knee forward, while the other slides back flat, and then the other way round
const [TOES_NEAR, TOES_FAR] = [pose(4, 10, [26, -22, 50], [-10, -10, 88], [10, 30], [-24, -8]), pose(4, 10, [-10, -10, 88], [26, -22, 50], [-20, -6], [14, 34])];
const [CROTCH, HAT_TIP, TOES_UP] = [pose(-2, -14, [16, 6, 88], [-8, -10, 88], [64, 150], [-30, 40]), pose(-4, -20, [16, 6, 88], [-8, -10, 88], [100, 200], [-30, 40]), pose(-4, -10, [18, 26, 60], [16, 26, 60], [70, 160], [-40, 30])];
const MOONWALKING = 0.9;

const SMOKER: Idle[] = [
  // it stays where it is until it has burnt down
  { name: 'Light', when: 'notSmoking', drawings: [BEHIND_HIM, TO_HIS_LIPS, TO_HIS_LIPS, ...twice(CUPPED), CUPPED, ...twice(LEANING_BACK), LEANING_BACK], seconds: 3.6, does: [[0.75, 'cigarette'], [1.7, 'light'], [3, 'exhale']] },
  { name: 'Drag', when: 'smoking', drawings: [...twice(INHALING), INHALING, ...twice(LEANING_BACK), LEANING_BACK], seconds: 2.6, does: [[1.6, 'exhale']] },
];
const HATS: Idle[] = [
  { name: 'Hat', when: 'bareheaded', drawings: [BEHIND_HIM, HELD_UP, HELD_UP, ON_HIS_HEAD, ...twice(BRIM), WELL, ...twice(BRIM), WELL], seconds: 4.4, does: [[0.1, 'hat'], [1.5, 'hatOn']] },
  { name: 'Tip of the hat', when: 'hatted', drawings: [BRIM, ON_HIS_HEAD, HELD_UP, HELD_UP, ON_HIS_HEAD, BRIM], seconds: 2.4, does: [[0.7, 'hatOff'], [1.5, 'hatOn']] },
];

export const IDLES: Record<'fists' | 'blade' | 'pistol' | 'long', Idle[]> = {
  fists: [
    { name: 'Bounce', drawings: [UP_ON_TOES, SUNK, UP_ON_TOES, SUNK, UP_ON_TOES, SUNK], seconds: 1.5, whole: true },
    { name: 'Tapping foot', drawings: [WAITING, TAPPING, WAITING, TAPPING, WAITING, WELL, WELL], seconds: 2.4, whole: true },
    ...HATS, ...SMOKER,
    { name: 'One leg', drawings: [POISED, POISED, FORWARD, BACK, POISED, FORWARD, WHEELING, BACK, WHEELING, SAVED, SAVED, PHEW, PHEW], seconds: 4.6, whole: true },
    { name: 'Yo-yo', drawings: Array.from({ length: 12 }, (_, i) => yoyo(i % 2 ? -4 : 0, i % 2 ? 66 : 92)), seconds: 4.2, prop: { what: 'yoyo', from: 0.2, to: 4 } },
    { name: 'Juggling', drawings: Array.from({ length: 16 }, (_, i) => i % 2 ? juggling(104, 84) : juggling(82, 106)), seconds: 4.4, prop: { what: 'balls', from: 0.25, to: 4.2 } },
    // up, down, and onto the back of the other hand
    { name: 'Heads or tails', drawings: [upright(0, -14, [30, 70], [-20, 20]), upright(6, 28, [40, 100], [-20, 20]), upright(4, 20, [36, 92], [-10, 40]), upright(-4, -24, [44, 100], [40, 92]), upright(-6, -30, [44, 100], [40, 92]), upright(4, 14, [-20, 30], [-30, 20])], seconds: 2.4, prop: { what: 'coin', from: 0.2, to: 1.3 } },
    { name: 'Forty winks', sinks: true, whole: true, drawings: [SQUATTING, seated(6, 0), seated(0, -10), seated(-6, -34), seated(-14, -46), seated(-10, -42), seated(-14, -46), seated(-10, -42), seated(-14, -46), seated(10, 30), seated(4, 0), SQUATTING], seconds: 9, prop: { what: 'sleep', from: 2.8, to: 7 }, does: [[2.9, 'snore'], [4.5, 'snore'], [6, 'snore']] },
    { name: 'Push-ups', sinks: true, whole: true, drawings: [SQUATTING, UP_HIGH, UP_HIGH, ...times(6, DOWN_LOW, DOWN_LOW, UP_HIGH), UP_HIGH, SQUATTING], seconds: 9 },
    { name: 'Sit-ups', sinks: true, whole: true, drawings: [SQUATTING, seated(6, 0), SAT_UP, ...times(5, LAID_BACK, LAID_BACK, SAT_UP), seated(6, 0), SQUATTING], seconds: 10 },
    { name: 'Air guitar', whole: true, drawings: [CHORD, STRUMMED, CHORD, STRUMMED, CHORD, STRUMMED, BENT_BACK, BENT_BACK, BENT_BACK, CHORD], seconds: 2.6, does: [[0.2, 'strum']] },
    { name: 'Anybody there', looksOut: true, drawings: [LISTENING, LISTENING, KNOCKING, LISTENING, KNOCKING, LISTENING, KNOCKING, LISTENING, LISTENING, LISTENING], seconds: 2.8, does: [[0.62, 'knock'], [1.2, 'knock'], [1.75, 'knock']] },
    // a watch he does not have, and then an ear to it
    { name: 'What time is it', drawings: [upright(-6, -32, [-16, 10], [46, 116]), upright(-8, -34, [-16, 10], [48, 120]), upright(-6, -32, [40, 110], [48, 120]), upright(-6, -32, [48, 118], [48, 120]), upright(8, 14, [-16, 10], [60, 176]), upright(8, 14, [-16, 10], [60, 176]), upright(2, -10, [-16, 10], [-10, 10])], seconds: 3 },
    // back, and back again the other way, with a flourish at the end
    {
      name: 'Moonwalk', whole: true, seconds: 5.2,
      drawings: [CROTCH, ...times(4, TOES_NEAR, TOES_FAR), HAT_TIP, ...times(4, TOES_FAR, TOES_NEAR), TOES_UP, CROTCH],
      glides: [0, ...Array<number>(8).fill(-MOONWALKING), 0, ...Array<number>(8).fill(MOONWALKING), 0, 0],
    },
    { name: 'Stretch', whole: true, drawings: [pose(6, 20, [14, 2, 88], [-10, -12, 88], [120, 200], [110, 196]), pose(16, 34, [14, 2, 70], [-10, -12, 66], [172, 184], [166, 180]), pose(18, 38, [14, 2, 66], [-10, -12, 62], [176, 186], [170, 182]), pose(-4, -30, [18, 4, 88], [-12, -14, 88], [-10, 10], [-24, 0]), pose(-2, 24, [18, 4, 88], [-12, -14, 88], [-20, 20], [-30, 10])], seconds: 3 },
  ],
  pistol: [
    // round his finger by the trigger guard, and still as he stops
    { name: 'Gunslinger', drawings: [...twice(upright(0, -14, [26, 86], [-24, 10])), upright(0, -14, [30, 90], [-24, 10]), upright(2, -10, [26, 86], [-24, 10]), upright(4, -4, [30, 96], [-24, 10]), ...twice(upright(6, 8, [-14, 60], [-24, 10])), upright(2, 0, [-14, 60], [-24, 10])], wrists: [IN_LINE, IN_LINE, IN_LINE - 400, IN_LINE - 860, IN_LINE - 1260, IN_LINE - 1440, IN_LINE - 1440, IN_LINE - 1440], seconds: 2.3, does: [[0.3, 'spin'], [0.95, 'spin']] },
    { name: 'Rack', drawings: [upright(-2, -14, [50, 96], [30, 70]), upright(-2, -16, [54, 100], [52, 104]), upright(-2, -16, [54, 100], [20, 104]), upright(-2, -16, [54, 100], [52, 100]), upright(4, -4, [40, 80], [-20, 20])], seconds: 1.4, does: [[0.62, 'rack']] },
  ],
  long: [
    { name: 'Rack', drawings: [upright(0, -10, [-10, 60], [40, 100]), upright(-4, -16, [-6, 64], [40, 100]), upright(4, -8, [-20, 56], [40, 100]), upright(4, 4, [-10, 60], [40, 100])], seconds: 1.4, wrist: -40, does: [[0.6, 'rack']] },
  ],
  blade: [
    ...TAUNTS.blade.map((taunt, i): Idle => ({ ...taunt, name: ['Figure of eight', 'Salute'][i]! })),
    // upright on his open hand, more or less
    { name: 'Balancing act', drawings: [0, 1, -1, 1, -1, 1, 0, 0].map(way => ({ ...upright(way * 5, 24, [52 + way * 8, 96 + way * 6], [-60 - way * 20, -40 - way * 20]) })), wrists: [-6, -10, 0, -14, 4, -12, -4, -70], seconds: 3.4 },
    // the point in the ground, and one foot over the other
    { name: 'At ease', whole: true, drawings: [...Array<Pose>(5).fill(pose(4, -6, [-6, -30, 40], [2, 0, 88], [22, 34], [-24, 130])), pose(4, 26, [-6, -30, 40], [2, 0, 88], [22, 34], [-24, 130]), pose(2, 0, [20, 6, 88], [-14, -16, 88], [22, 34], [-20, 30])], wrist: -88, seconds: 3.6 },
  ],
};

// Up in front of him and leaning away, so that a round going off would miss him, and the smoke off it.
const PUFFING = 0.62;
const [MUZZLE_UP, BLOWING, SATISFIED] = [upright(0, 2, [40, 128], [-24, 4]), upright(-7, -20, [40, 126], [-28, 0]), upright(6, 10, [16, 70], [-20, 8])];
const [LONG_UP, LONG_BLOWING, LONG_SATISFIED] = [upright(0, 2, [-2, 66], [30, 104]), upright(-7, -22, [0, 66], [30, 104]), upright(6, 10, [-24, 70], [10, 80])];
export const SMOKE_BLOWN: Record<'short' | 'long', Taunt> = {
  short: { drawings: [MUZZLE_UP, MUZZLE_UP, BLOWING, BLOWING, SATISFIED], seconds: 1.25, puffs: PUFFING, wrist: IN_LINE + 24 },
  long: { drawings: [LONG_UP, LONG_UP, LONG_BLOWING, LONG_BLOWING, LONG_SATISFIED], seconds: 1.35, puffs: PUFFING, wrist: 8 },
};

export const idlesFor = (holding: ItemKind | undefined): Idle[] => IDLES[holding === undefined ? 'fists' : holding === 'sword' ? 'blade' : holding === 'gun' ? 'pistol' : 'long'];
