import type { AttackKind, Blow, Spot } from './attacks.ts';
import type { ItemKind } from './items.ts';
import { pose, swapArms, turned, type Pose } from './poses.ts';

// What he does to a crowd he drops into. Nothing hurts him from the key until he is up again.

// everybody out to so many metres, on one side of him or both. the first of a list that suits somebody is what he gets
export interface Shock {
  // this far into the beat, and later the further off somebody is, at so many metres a second
  at?: number;
  ripples?: number;
  to: number;
  from?: number;
  side?: 'front' | 'back';
  // no more than so many of them, the nearest first
  most?: number;
  // only whoever is off the floor
  aloft?: true;
  blow?: Blow;
  // stands there for so many seconds before it dawns on him
  stuns?: number;
  // what the blade takes, and what it does to somebody it kills
  cuts?: 'head' | 'leg' | 'limb';
  halves?: true;
}
export interface Shot { at: number; to: 'front' | 'back' | 'under'; spot: Spot }

export interface Beat {
  drawing: Pose;
  seconds: number;
  // how long it takes him to get there
  arrives?: number;
  shocks?: Shock[];
  shots?: Shot[];
  // about his own axis, whole turns
  spins?: number;
  // where what he holds points, 90 is ahead
  blade?: number;
  // off the floor, m/s
  hops?: number;
  // forwards along the floor, m/s to begin with
  skids?: number;
}

export interface Plunge {
  name: string;
  // with one of these, with empty hands, or whatever he has
  arms: readonly ItemKind[] | null | 'any';
  key: AttackKind | 'down';
  fall: {
    windUp: Pose;
    // evenly over the rest of the way down
    drawings: Pose[];
    // or over and over, so many seconds each
    every?: number;
    // so many times a second about his own axis, whole turns by the time he is down
    spins?: number;
    blade?: number[];
    // as soon as his feet are among their heads
    shocks?: Shock[];
    // at is how far down he is, 0 to 1
    shots?: Shot[];
    // slows him down like this, m/s
    brakes?: number;
  };
  lands: Beat[];
  // metres above the floor there has to be, and seconds of falling
  headroom?: number;
  seconds?: number;
  // only with somebody on either side of where he lands
  between?: true;
  // comes down this far short of whoever is nearest, metres
  short?: number;
  // only with some speed ahead
  flies?: true;
}

const blow = (damage: number, away: number, up: number, spin = 1.5): Blow => ({ damage, launch: [away, up], spin, knockdown: true });
const reels = (damage: number, away = 1): Blow => ({ damage, launch: [away, 0], spin: 0, knockdown: false });
const FLAT = blow(45, 0.3, 0.6, 1);
// whoever he comes down on, those beside him, and those further off
const ring = (near: Blow, far: Blow, under = FLAT, width = 1.3): Shock[] => [{ to: 0.4, most: 1, blow: under }, { to: width, blow: near, ripples: 14 }, { to: width * 2, blow: far, ripples: 14 }];

// the classic: a knee through the floor
const KNEE_DROPS: Plunge[] = [
  { name: 'Anvil', arms: 'any', key: 'down',
    fall: { windUp: pose(-14, -20, [104, -10, 60], [-34, -124, 0], [-60, -40], [120, 170]), drawings: [pose(-14, -20, [104, -10, 60], [-34, -124, 0], [-60, -40], [120, 170])], blade: [300] },
    lands: [
      { drawing: pose(-38, -54, [101, 39, 90], [-48, -111, 26], [-110, -104], [-2, 9]), seconds: 0.36, arrives: 0.05, blade: 258, shocks: ring(blow(24, 3, 3.5), blow(10, 2, 1.6)) },
      { drawing: pose(-38, -4, [101, 39, 90], [-48, -111, 26], [-134, -130], [-2, 9]), seconds: 0.34, arrives: 0.18, blade: 232 },
    ] },
  // no hand on the floor, but one straight up
  { name: 'Flagpole', arms: 'any', key: 'down', headroom: 2.4,
    fall: { windUp: pose(4, 14, [96, -20, 50], [-10, -118, 0], [176, 178], [40, 90]), drawings: [pose(4, 14, [96, -20, 50], [-10, -118, 0], [176, 178], [40, 90])], blade: [180] },
    lands: [
      { drawing: pose(-20, -34, [100, -4, 90], [-19, -111, 26], [120, 150], [20, 80]), seconds: 0.3, arrives: 0.05, blade: 150, shocks: [{ to: 1.1, side: 'front', blow: blow(24, 1, 3.4, 5) }, ...ring(blow(20, 2.8, 2.4), blow(10, 1.6, 1.4))] },
      { drawing: pose(-6, 10, [100, -4, 90], [-19, -111, 26], [180, 180], [-40, 60]), seconds: 0.4, arrives: 0.14, blade: 180 },
    ] },
  // leans back on the fist behind him
  { name: 'Kickstand', arms: 'any', key: 'down',
    fall: { windUp: pose(14, 4, [92, -10, 60], [10, -110, 0], [80, 90], [-70, -50]), drawings: [pose(14, 4, [92, -10, 60], [10, -110, 0], [80, 90], [-70, -50])], spins: 1.6, blade: [90] },
    lands: [
      { drawing: pose(44, 20, [108, 12, 90], [39, -111, 26], [70, 84], [-7, 1]), seconds: 0.3, arrives: 0.05, blade: 84, shocks: [{ to: 0.35, most: 1, blow: FLAT }, { to: 2, side: 'front', blow: blow(22, 5, 1.8) }, ...ring(blow(22, 2.6, 3), blow(10, 1.8, 1.4))] },
      { drawing: pose(46, 6, [108, 12, 90], [39, -111, 26], [104, 102], [-15, 9]), seconds: 0.4, arrives: 0.12, blade: 102 },
    ] },
  { name: 'Wings', arms: 'any', key: 'down',
    fall: { windUp: pose(6, 10, [96, -20, 50], [-10, -118, 0], [-100, -90], [-84, -74]), drawings: [pose(6, 10, [96, -20, 50], [-10, -118, 0], [-100, -90], [-84, -74])], blade: [270] },
    lands: [
      { drawing: pose(-22, -52, [100, -4, 90], [-19, -111, 26], [-60, -40], [-44, -24]), seconds: 0.36, arrives: 0.05, blade: 280, shocks: ring(blow(22, 4.5, 2.2), blow(12, 2.4, 1.6)) },
      { drawing: pose(0, 14, [100, -4, 90], [-19, -111, 26], [-66, -60], [-52, -46]), seconds: 0.36, arrives: 0.18, blade: 282 },
    ] },
  // both of them, both fists, and then his face to the sky
  { name: 'Both knees', arms: null, key: 'down',
    fall: { windUp: pose(-30, -40, [60, -84, -60], [50, -90, -70], [150, 170], [140, 160]), drawings: [pose(-30, -40, [60, -84, -60], [50, -90, -70], [150, 170], [140, 160])] },
    lands: [
      { drawing: pose(-44, -66, [41, -90, -90], [41, -90, -90], [13, 15], [-15, 1]), seconds: 0.32, arrives: 0.05, shocks: ring(blow(26, 0.8, 5), blow(14, 2.5, 2.5)) },
      { drawing: pose(10, 30, [13, -90, -90], [13, -90, -90], [52, 58], [-52, -46]), seconds: 0.42, arrives: 0.18 },
      { drawing: pose(0, 0, [100, -4, 90], [-19, -111, 26], [20, 50], [-20, 10]), seconds: 0.18, arrives: 0.16 },
    ] },
];

const BALL = pose(-40, -60, [96, -46, 20], [92, -52, 14], [30, 80], [24, 74]);
const JAB = pose(-8, -16, [30, -50, 20], [-10, -80, -10], [90, 90], [-60, 60]);
const PELTS = pose(-32, -40, [56, -64, 10], [14, -94, -10], [34, 34], [-60, 50]);

const FISTS: Plunge[] = [
  // through the floor with it, and a wave runs out from there
  { name: 'Groundbreaker', arms: null, key: 'heavyPunch',
    fall: { windUp: pose(24, 16, [60, -50, 20], [-10, -80, 10], [196, 300], [70, 100]), drawings: [pose(10, 2, [84, -40, 30], [-20, -90, 0], [180, 250], [80, 90]), pose(10, 2, [84, -40, 30], [-20, -90, 0], [180, 250], [80, 90]), pose(-34, -30, [80, -20, 60], [-36, -90, -10], [30, 40], [-120, -110])] },
    lands: [
      { drawing: pose(-72, -84, [73, -33, 90], [-44, -83, 40], [-12, 36], [-140, -136]), seconds: 0.2, arrives: 0.05, shocks: [{ to: 0.4, most: 1, blow: FLAT }, { to: 1.3, blow: blow(28, 3, 5, 4), ripples: 9 }, { to: 3, blow: blow(14, 2, 2.6), ripples: 9 }] },
      { drawing: pose(-68, -34, [75, -33, 90], [-46, -83, 40], [-10, 28], [-180, -180]), seconds: 0.5, arrives: 0.14 },
    ] },
  // on one hand, upside down, like something driven in
  { name: 'Nail', arms: null, key: 'heavyPunch', headroom: 2.4, seconds: 0.45,
    fall: { windUp: pose(-40, -50, [90, -50, 20], [80, -60, 10], [60, 120], [50, 110]), drawings: [pose(-150, -140, [-146, -156, -130], [-158, -170, -140], [26, 30], [-160, -140])] },
    lands: [
      { drawing: pose(-180, -166, [-156, -190, -120], [-210, -240, -160], [0, 0], [-240, -220]), seconds: 0.12, arrives: 0.05, shocks: ring(blow(26, 0.8, 5.5), blow(12, 2.5, 1.8)) },
      { drawing: pose(-176, -160, [-110, -210, -150], [-230, -270, -180], [-2, 0], [-270, -270]), seconds: 0.36, arrives: 0.12 },
      { drawing: pose(-42, -10, [103, -18, 90], [82, -55, 83], [-18, 43], [-60, -20]), seconds: 0.34, arrives: 0.26, shocks: [{ at: 0.16, to: 1, side: 'front', blow: blow(20, 4, 2) }] },
    ] },
  // both palms, up they all go, and he bats them away from there
  { name: 'Depth charge', arms: null, key: 'heavyPunch',
    fall: { windUp: BALL, drawings: [BALL, pose(-6, -14, [104, -20, 60], [70, -66, 10], [150, 176], [140, 166])] },
    lands: [
      { drawing: pose(-78, -70, [51, -55, 83], [23, -83, 55], [19, 37], [-24, 34]), seconds: 0.26, arrives: 0.05, shocks: [{ to: 1.4, blow: blow(18, -0.2, 4.4, 0.6) }, { to: 2.6, blow: blow(10, 0.4, 3, 0.8) }] },
      { drawing: pose(6, 24, [59, -9, 90], [-11, -63, 75], [136, 140], [-122, -118]), seconds: 0.46, arrives: 0.1, shocks: [{ at: 0.06, to: 1.6, aloft: true, blow: blow(24, 6, 2, 5) }] },
    ] },
  // one head in each hand, and down
  { name: 'Bookends', arms: null, key: 'heavyPunch', between: true,
    fall: { windUp: pose(0, 0, [80, -50, 20], [40, -80, 0], [128, 150], [-118, -90]), drawings: [pose(-10, -16, [70, -50, 20], [10, -90, -10], [74, 86], [-74, -60])], shocks: [{ to: 1, side: 'front', most: 1, blow: blow(45, -0.2, -3, 3) }, { to: 1, side: 'back', most: 1, blow: blow(45, -0.2, -3, 3) }] },
    lands: [
      { drawing: pose(-8, -34, [98, 13, 90], [-35, -104, 34], [18, 68], [-63, -31]), seconds: 0.14, arrives: 0.05, shocks: [{ to: 0.4, blow: FLAT }, { to: 1.6, blow: blow(16, 2.5, 2) }] },
      { drawing: pose(-2, -2, [101, 14, 90], [-34, -108, 30], [43, 46], [-48, -41]), seconds: 0.46, arrives: 0.1 },
    ] },
  { name: 'Swing doors', arms: null, key: 'lightPunch',
    fall: { windUp: pose(-14, -24, [84, -40, 30], [60, -70, 0], [40, 150], [30, 140]), drawings: [pose(0, -4, [80, -10, 70], [-50, -80, 0], [60, 150], [-60, 60])] },
    lands: [
      { drawing: pose(0, -4, [65, 24, 90], [-35, -63, 75], [92, 90], [-92, -90]), seconds: 0.12, arrives: 0.05, shocks: [{ to: 0.3, most: 1, blow: blow(30, 1.5, 1) }, { to: 1.3, blow: blow(24, 6.5, 1.8, 2) }, { to: 2, blow: reels(8) }] },
      { drawing: pose(0, -14, [72, 24, 90], [-28, -79, 59], [96, 94], [-96, -94]), seconds: 0.4, arrives: 0.08 },
    ] },
  // a blur on the way past them. nothing happens. then it does
  { name: 'Late delivery', arms: null, key: 'lightPunch',
    fall: { windUp: pose(-10, -14, [50, -60, 10], [10, -86, -10], [70, 150], [60, 140]), drawings: [JAB, swapArms(JAB)], every: 0.06, shocks: [{ to: 1.5, stuns: 1.6 }] },
    lands: [
      { drawing: pose(-20, -34, [87, -25, 90], [12, -107, 31], [20, 150], [10, 140]), seconds: 0.26, arrives: 0.06, shocks: [{ to: 1.8, stuns: 1.4 }] },
      { drawing: pose(-2, -20, [20, -5, 90], [-8, -20, 88], [24, 140], [-14, 60]), seconds: 0.36, arrives: 0.24 },
      { drawing: pose(2, -4, [20, -5, 90], [-8, -20, 88], [-24, -14], [84, 120]), seconds: 0.5, arrives: 0.1, shocks: [{ at: 0.1, to: 2.2, ripples: 12, blow: blow(40, 0.4, 0.3, 0.6) }] },
    ] },
  // rains on the one below, and one comes back up
  { name: 'Hail', arms: null, key: 'lightPunch',
    fall: { windUp: pose(-26, -34, [60, -60, 10], [20, -90, -10], [-40, 60], [40, 40]), drawings: [PELTS, swapArms(PELTS)], every: 0.08, shocks: [{ to: 0.5, most: 1, blow: reels(12, 0) }] },
    lands: [
      { drawing: pose(-36, -34, [100, -18, 90], [33, -109, 29], [-13, 30], [-70, 40]), seconds: 0.18, arrives: 0.05, shocks: [{ to: 0.6, most: 1, blow: FLAT }, { to: 1.6, blow: blow(12, 1.6, 1.4) }] },
      { drawing: pose(8, 10, [54, -15, 90], [4, -67, 60], [60, 100], [150, 172]), seconds: 0.4, arrives: 0.09, shocks: [{ at: 0.05, to: 1.1, side: 'front', most: 1, blow: blow(30, 1.2, 6.5, 5) }] },
    ] },
  { name: 'Weathervane', arms: null, key: 'lightPunch',
    fall: { windUp: pose(0, -4, [60, -60, 10], [30, -86, 0], [-70, -30], [70, 110]), drawings: [pose(2, -2, [14, -20, 30], [20, -90, -20], [90, 90], [-90, -90])], spins: 3, shocks: [{ to: 0.85, blow: blow(18, 3, 1.5, 6) }] },
    lands: [
      { drawing: pose(-30, -24, [103, -18, 90], [62, -87, 51], [96, 96], [-70, -70]), seconds: 0.26, arrives: 0.08, spins: 1, shocks: [{ to: 0.3, most: 1, blow: FLAT }, { at: 0.06, to: 1.4, blow: blow(18, 1.5, 2.6, 6) }] },
      { drawing: pose(-38, -10, [103, -18, 90], [62, -87, 51], [80, 84], [-110, -108]), seconds: 0.3, arrives: 0.06 },
    ] },
];

const PERCHED = pose(0, -22, [104, -4, 60], [2, -4, 60], [118, 140], [-128, -112]);

const FEET: Plunge[] = [
  // up they go, and one round kick clears the air
  { name: 'Hang time', arms: null, key: 'heavyKick',
    fall: { windUp: pose(-30, -6, [96, -40, 30], [70, -70, 0], [-110, -80], [-120, -90]), drawings: [pose(-52, -14, [80, -60, 10], [-20, -100, -60], [-130, -110], [-170, -150])] },
    lands: [
      { drawing: pose(-47, -50, [97, -39, 90], [-40, -90, -88], [1, 25], [-150, -138]), seconds: 0.12, arrives: 0.05, shocks: [{ to: 0.35, most: 1, blow: FLAT }, { to: 1.4, blow: blow(16, -0.6, 4, 0.8) }, { to: 2.4, blow: blow(12, 1.5, 1.8) }] },
      { drawing: pose(-20, -10, [60, -37, 90], [74, -70, -10], [40, 90], [-110, -80]), seconds: 0.09, arrives: 0.09 },
      { drawing: pose(22, -4, [32, -21, 90], [104, 102, 160], [60, 120], [-60, -20]), seconds: 0.28, arrives: 0.07, spins: 1, shocks: [{ at: 0.05, to: 1.5, aloft: true, blow: blow(28, 7, 2.2, 5) }] },
      { drawing: pose(-6, -10, [13, -44, 90], [48, -7, 90], [34, 90], [-30, 0]), seconds: 0.26, arrives: 0.12 },
    ] },
  // light as a bird on one foot, and then he stamps
  { name: 'Aftershock', arms: 'any', key: 'heavyKick',
    fall: { windUp: pose(-6, -10, [110, -20, 40], [80, -50, 20], [70, 120], [60, 110]), drawings: [PERCHED] },
    lands: [
      { drawing: pose(-10, -28, [106, -6, 70], [42, -34, 90], [96, 110], [-110, -100]), seconds: 0.18, arrives: 0.07, shocks: [{ to: 0.35, most: 1, blow: FLAT }, { to: 2.6, stuns: 0.45 }] },
      { drawing: pose(12, -10, [142, 50, 110], [16, -17, 90], [120, 150], [-116, -110]), seconds: 0.15, arrives: 0.13 },
      { drawing: pose(-20, -26, [81, 18, 90], [-3, -95, 45], [-50, 14], [24, 70]), seconds: 0.1, arrives: 0.05, shocks: [{ at: 0.05, to: 0.9, ripples: 20, blow: blow(26, 0.8, 5) }, { at: 0.05, to: 1.8, ripples: 20, blow: blow(18, 1.2, 3.8) }, { at: 0.05, to: 3, ripples: 20, blow: blow(12, 1.5, 2.4) }] },
      { drawing: pose(-4, 4, [63, 20, 90], [-1, -79, 54], [-46, -10], [20, 50]), seconds: 0.36, arrives: 0.14 },
    ] },
  // on his hands, and his legs go round over them
  { name: 'Ceiling fan', arms: null, key: 'heavyKick', headroom: 2.5, seconds: 0.4,
    fall: { windUp: pose(-70, -50, [20, -90, -60], [40, -80, -50], [60, 100], [70, 110]), drawings: [pose(-165, -150, [-190, -215, -200], [-160, -168, -160], [10, 16], [-4, 4])] },
    lands: [
      { drawing: pose(-180, -206, [-172, -250, -200], [-136, -236, -190], [-16, 59], [-49, 35]), seconds: 0.1, arrives: 0.05, shocks: [{ to: 0.35, most: 1, blow: FLAT }] },
      { drawing: pose(-180, -210, [-250, -248, -190], [-110, -112, -60], [8, 12], [-13, -4]), seconds: 0.5, arrives: 0.1, spins: 2, shocks: [{ at: 0.08, to: 1.2, side: 'front', blow: blow(28, 5.5, 2, 6) }, { at: 0.2, to: 1.2, side: 'back', blow: blow(28, 5.5, 2, 6) }, { at: 0.3, to: 2, blow: blow(14, 2, 1.6) }] },
      { drawing: pose(-42, -10, [103, -18, 90], [82, -55, 83], [-18, 43], [-60, -20]), seconds: 0.34, arrives: 0.26 },
    ] },
  // a foot in each face, and down on one knee between them
  { name: 'Both doors', arms: 'any', key: 'lightKick',
    fall: { windUp: pose(-24, -30, [118, -30, 40], [108, -40, 30], [60, 150], [50, 140]), drawings: [pose(-24, -30, [118, -30, 40], [108, -40, 30], [60, 150], [50, 140]), pose(-18, -14, [90, 88, 140], [-88, -90, -30], [140, 150], [-146, -150]), pose(-18, -14, [90, 88, 140], [-60, -90, -60], [140, 150], [-146, -150])], shocks: [{ to: 1.25, blow: blow(28, 6.5, 1.6, 5) }] },
    lands: [
      { drawing: pose(-40, -66, [98, -8, 90], [-14, -90, -86], [20, 30], [-60, -40]), seconds: 0.12, arrives: 0.06, shocks: [{ to: 0.45, most: 1, blow: FLAT }, { to: 1.7, blow: blow(12, 2, 1.4) }] },
      { drawing: pose(-14, -52, [96, -8, 90], [-6, -90, -88], [80, 88], [-94, -86]), seconds: 0.22, arrives: 0.1 },
      { drawing: pose(-6, 4, [96, -8, 90], [-6, -90, -88], [70, 78], [-82, -76]), seconds: 0.3, arrives: 0.14 },
    ] },
  // one straight line from fist to heel, and out through the other side of them
  { name: 'Comet', arms: null, key: 'lightKick', flies: true,
    fall: { windUp: pose(-10, -16, [104, -30, 40], [60, -70, 0], [-60, 20], [40, 120]), drawings: [pose(46, 10, [44, 42, 96], [108, -30, 40], [226, 230], [50, 150])], shocks: [{ to: 1.2, side: 'front', blow: blow(30, 6, 1.6, 4) }] },
    lands: [
      { drawing: pose(30, -6, [78, 24, 90], [54, -76, 40], [-40, -20], [80, 110]), seconds: 0.1, arrives: 0.06, skids: 4.6, shocks: [{ to: 1.3, side: 'front', blow: blow(24, 3, 2.6, 6) }, { to: 1.4, side: 'back', blow: blow(14, 2, 1.4) }] },
      { drawing: pose(52, 14, [84, 44, 130], [84, -57, 60], [-9, -5], [100, 112]), seconds: 0.42, arrives: 0.1, skids: 3.8, shocks: [{ at: 0.05, to: 0.9, side: 'front', blow: blow(18, 1, 3, 6) }] },
      { drawing: pose(-6, -10, [48, -7, 90], [13, -44, 90], [-30, 0], [34, 90]), seconds: 0.2, arrives: 0.18 },
    ] },
  // toes together, and one leg mows the circle
  { name: 'Drill bit', arms: null, key: 'lightKick',
    fall: { windUp: pose(-4, -6, [60, -40, 40], [40, -60, 30], [60, 150], [50, 140]), drawings: [pose(0, 0, [3, 0, 20], [-3, -5, 14], [172, 182], [174, 184]), pose(0, 0, [3, 0, 20], [-3, -5, 14], [120, 130], [-120, -110])], spins: 3, shocks: [{ to: 0.4, most: 1, blow: FLAT }] },
    lands: [
      { drawing: pose(-6, -6, [78, -25, 90], [62, -48, 90], [100, 110], [-100, -90]), seconds: 0.12, arrives: 0.06, spins: 0.5, shocks: [{ to: 0.4, most: 1, blow: FLAT }] },
      { drawing: pose(-24, -8, [80, 63, 140], [75, -75, 65], [70, 90], [-80, -60]), seconds: 0.34, arrives: 0.08, spins: 1.5, shocks: [{ at: 0.05, to: 1.3, blow: blow(24, -0.4, 3, 6) }, { at: 0.1, to: 2.1, blow: blow(8, 1.6, 1.2) }] },
      { drawing: pose(-6, -6, [78, -25, 90], [62, -48, 90], [30, 60], [-40, -10]), seconds: 0.12, arrives: 0.1 },
      { drawing: pose(2, -14, [12, 0, 90], [6, -10, 90], [24, 146], [14, 134]), seconds: 0.3, arrives: 0.14 },
    ] },
];

const WHEEL = pose(-30, -40, [96, -40, 30], [80, -54, 20], [84, 92], [72, 84]);
const FINAL: Blow = blow(200, 0.4, 0.8);

const BLADES: Plunge[] = [
  // one flash all the way round. nobody moves. then nobody is whole
  { name: 'Full stop', arms: ['sword'], key: 'heavyPunch',
    fall: { windUp: pose(-6, -14, [92, -30, 30], [6, -70, -10], [-62, -20], [-30, 30]), drawings: [pose(-6, -14, [92, -30, 30], [6, -70, -10], [-62, -20], [-30, 30])], blade: [246] },
    lands: [
      { drawing: pose(-44, -30, [88, -30, 90], [20, -90, -90], [86, 86], [-110, -90]), seconds: 0.16, arrives: 0.05, spins: 1, blade: 88, shocks: [{ to: 1.9, stuns: 1.4 }, { to: 2.8, blow: blow(14, 2.5, 1.4) }] },
      { drawing: pose(-54, -64, [88, -34, 90], [20, -90, -90], [-104, -104], [6, 4]), seconds: 0.72, arrives: 0.07, blade: 256, shocks: [{ at: 0.36, to: 2.1, side: 'front', most: 1, blow: FINAL, halves: true }, { at: 0.36, to: 2.1, side: 'back', most: 1, blow: FINAL, halves: true }, { at: 0.42, to: 2.1, ripples: 20, blow: blow(70, 0.6, 0.5) }] },
    ] },
  // a wheel with steel on the rim
  { name: 'Buzzsaw', arms: ['sword'], key: 'heavyPunch', headroom: 2.6, seconds: 0.45, short: 0.9,
    fall: { windUp: WHEEL, drawings: [WHEEL, turned(WHEEL, -120), turned(WHEEL, -240), turned(WHEEL, -330), turned(pose(16, 8, [84, -40, 30], [-10, -80, -10], [168, 184], [160, 176]), -360)], blade: [100, -20, -140, -230, -170] },
    lands: [
      { drawing: turned(pose(-44, -24, [82, 6, 90], [-50, -84, -10], [44, 40], [36, 40]), -360), seconds: 0.5, arrives: 0.07, blade: -292, shocks: [{ to: 1.7, side: 'front', most: 1, blow: FINAL, halves: true }, { to: 1.5, blow: blow(40, 2.5, 2), cuts: 'limb' }, { to: 2.2, blow: blow(14, 3, 1.5) }] },
    ] },
  // heads on the way down, legs once he is there
  { name: 'Rotor', arms: ['sword'], key: 'lightPunch',
    fall: { windUp: pose(4, 0, [40, -40, 30], [6, -60, -30], [60, 80], [-70, -50]), drawings: [pose(4, 0, [4, -2, 30], [-6, -60, -30], [90, 90], [-92, -88])], spins: 3.5, blade: [90], shocks: [{ to: 1.5, most: 1, blow: FINAL, cuts: 'head' }, { to: 1.6, blow: blow(30, 1.4, 1) }] },
    lands: [
      { drawing: pose(-30, -20, [92, -34, 90], [84, -40, 90], [58, 66], [-110, -90]), seconds: 0.3, arrives: 0.07, spins: 1, blade: 78, shocks: [{ at: 0.06, to: 1.8, side: 'front', most: 1, blow: blow(40, 1.5, 2.2), cuts: 'leg' }, { at: 0.16, to: 1.8, side: 'back', most: 1, blow: blow(40, 1.5, 2.2), cuts: 'leg' }, { at: 0.16, to: 2.5, blow: blow(20, 1.8, 1.8) }] },
      { drawing: pose(-14, -8, [80, -26, 90], [-62, -72, 20], [96, 98], [-120, -110]), seconds: 0.34, arrives: 0.1, blade: 96 },
    ] },
  // the point goes in and everything else stands still on it
  { name: 'Lightning strike', arms: ['sword'], key: 'lightPunch', short: 0.45,
    fall: { windUp: pose(4, 4, [100, -40, 30], [60, -80, 0], [150, 176], [140, 166]), drawings: [pose(-10, -22, [100, -40, 30], [90, -50, 20], [60, 100], [52, 100])], blade: [0] },
    lands: [
      { drawing: pose(-24, -40, [92, -34, 90], [6, -92, -90], [20, 110], [26, 116]), seconds: 0.4, arrives: 0.05, blade: 0, shocks: [{ to: 0.8, side: 'front', most: 1, blow: blow(200, 0.1, 0) }, ...ring(blow(26, 3.4, 3.2), blow(14, 2.2, 1.8))] },
      { drawing: pose(-18, 2, [90, -4, 90], [6, -90, -90], [20, 112], [26, 118]), seconds: 0.36, arrives: 0.16, blade: 0 },
    ] },
];

const CLUBS: Plunge[] = [
  // everybody up, and out of the park
  { name: 'Pop fly', arms: ['bat', 'extinguisher'], key: 'heavyPunch',
    fall: { windUp: pose(16, 8, [92, -40, 20], [76, -60, 0], [176, 214], [168, 206]), drawings: [pose(16, 8, [92, -40, 20], [76, -60, 0], [176, 214], [168, 206])], blade: [214] },
    lands: [
      { drawing: pose(-50, -22, [84, -14, 90], [-44, -80, -60], [30, 40], [22, 40]), seconds: 0.15, arrives: 0.08, blade: 74, shocks: [{ to: 0.5, most: 1, blow: FLAT }, { to: 2.4, blow: blow(16, -0.3, 4.4, 0.5) }] },
      { drawing: pose(10, 0, [34, 6, 90], [-18, -34, 76], [70, 176], [60, 168]), seconds: 0.18, arrives: 0.16, blade: 200 },
      { drawing: pose(-8, -4, [40, -4, 90], [-34, -40, 60], [86, 90], [74, 92]), seconds: 0.2, arrives: 0.07, spins: 1, blade: 92, shocks: [{ at: 0.04, to: 1.9, side: 'front', aloft: true, blow: blow(34, 8, 3, 6) }, { at: 0.1, to: 1.9, side: 'back', aloft: true, blow: blow(34, 8, 3, 6) }] },
      { drawing: pose(8, 6, [34, 0, 90], [-26, -36, 60], [120, 170], [110, 164]), seconds: 0.32, arrives: 0.12, blade: 200 },
    ] },
  // leaning back against the weight of it
  { name: 'Hammer throw', arms: ['bat', 'extinguisher'], key: 'heavyPunch',
    fall: { windUp: pose(20, 8, [60, -10, 60], [40, -50, 20], [82, 84], [76, 86]), drawings: [pose(30, 14, [40, 10, 80], [20, -40, 30], [82, 84], [76, 86])], spins: 2.8, blade: [92], shocks: [{ to: 1.4, blow: blow(26, 5, 2, 4) }] },
    lands: [
      { drawing: pose(28, 14, [46, 10, 92], [36, -44, 66], [76, 80], [70, 82]), seconds: 0.36, arrives: 0.07, spins: 1, blade: 88, shocks: [{ to: 0.35, most: 1, blow: FLAT }, { at: 0.06, to: 1.6, side: 'front', blow: blow(30, 7.5, 2.6, 4) }, { at: 0.18, to: 1.6, side: 'back', blow: blow(30, 7.5, 2.6, 4) }, { at: 0.2, to: 2.4, blow: blow(12, 2, 1.4) }] },
      { drawing: pose(14, 20, [10, 0, 70], [-18, -30, 50], [124, 130], [118, 130]), seconds: 0.36, arrives: 0.16, blade: 140 },
    ] },
  // knee and fist first. a moment of silence, and then the verdict
  { name: 'Gavel', arms: ['bat', 'extinguisher'], key: 'lightPunch', headroom: 2.5, short: 0.7,
    fall: { windUp: pose(-24, -34, [96, -36, 40], [6, -76, -30], [176, 184], [10, 20]), drawings: [pose(-24, -34, [96, -36, 40], [6, -76, -30], [176, 184], [10, 20])], blade: [186] },
    lands: [
      { drawing: pose(-54, -44, [88, -34, 90], [20, -90, -90], [146, 176], [6, 4]), seconds: 0.4, arrives: 0.05, blade: 184, shocks: ring(blow(18, 2, 2.4), reels(6), FLAT, 1.5) },
      { drawing: pose(-34, -20, [88, -28, 90], [20, -90, -90], [30, 34], [-120, -110]), seconds: 0.4, arrives: 0.09, blade: 70, shocks: [{ at: 0.07, to: 1.7, side: 'front', blow: blow(60, 1.5, 3.4, 4) }] },
    ] },
];

const PISTOLS: Plunge[] = [
  // does not have to look
  { name: 'Blind side', arms: ['gun'], key: 'lightPunch',
    fall: { windUp: pose(-4, -16, [96, -40, 30], [-10, -80, -10], [60, 150], [-30, 20]), drawings: [pose(-14, -20, [104, -20, 40], [-24, -92, -40], [50, 52], [-110, -90])], shots: [{ at: 0.5, to: 'front', spot: 'chest' }] },
    lands: [
      { drawing: pose(-50, -74, [94, -28, 90], [-25, -104, -62], [-120, -114], [6, 6]), seconds: 0.46, arrives: 0.06, shocks: [{ to: 0.4, most: 1, blow: FLAT }, { to: 1.1, blow: blow(14, 2.5, 1.8) }], shots: [{ at: 0.18, to: 'back', spot: 'head' }] },
      { drawing: pose(-47, -16, [94, -28, 90], [-25, -104, -62], [96, 108], [0, 19]), seconds: 0.42, arrives: 0.12, shots: [{ at: 0.14, to: 'front', spot: 'head' }] },
    ] },
  // arm and barrel one plumb line, onto the crown of the one below
  { name: 'Plumb line', arms: ['gun'], key: 'lightPunch', seconds: 0.55, headroom: 2.6,
    fall: { windUp: pose(-60, -40, [30, -60, 0], [-10, -90, -20], [40, 110], [-40, 30]), drawings: [pose(-176, -150, [-150, -215, -130], [-186, -200, -150], [0, 0], [-236, -228]), pose(-176, -150, [-150, -215, -130], [-186, -200, -150], [0, 0], [-236, -228]), pose(-262, -280, [-140, -285, -190], [-152, -296, -200], [-200, -120], [-190, -110]), turned(pose(-10, -14, [84, -20, 70], [-6, -70, 0], [60, 110], [-60, -20]), -360)], shots: [{ at: 0.32, to: 'under', spot: 'head' }] },
    lands: [
      { drawing: turned(pose(-8, -6, [91, 17, 90], [-21, -103, -40], [88, 92], [-94, -88]), -360), seconds: 0.34, arrives: 0.06, shocks: [{ to: 0.4, most: 1, blow: FLAT }, { to: 1.1, side: 'back', most: 1, blow: blow(24, 5, 1.6) }, { to: 1.2, blow: blow(14, 2.5, 1.8) }], shots: [{ at: 0.14, to: 'front', spot: 'chest' }] },
      { drawing: turned(pose(4, -4, [64, 2, 90], [8, -75, 55], [84, 92], [-60, 40]), -360), seconds: 0.24, arrives: 0.14 },
    ] },
  // the grip, all the way through him
  { name: 'Rubber stamp', arms: ['gun'], key: 'heavyPunch', short: 0.55,
    fall: { windUp: pose(12, 0, [80, -40, 30], [10, -80, -10], [150, 250], [70, 90]), drawings: [pose(16, -10, [98, -10, 50], [-36, -104, -60], [176, 270], [84, 86]), pose(-24, -30, [90, -10, 60], [-46, -90, -50], [100, 120], [-20, 10])], blade: [220, 110] },
    lands: [
      { drawing: pose(-52, -34, [89, -33, 90], [-45, -89, -62], [0, 32], [-150, -128]), seconds: 0.36, arrives: 0.05, blade: 90, shocks: [{ to: 0.9, side: 'front', most: 1, blow: FLAT }, ...ring(blow(24, 3.5, 2.4), blow(12, 1.8, 1.3))] },
      { drawing: pose(2, 14, [54, 16, 90], [-5, -74, 40], [112, 142], [-50, -10]), seconds: 0.34, arrives: 0.1, blade: 150, shocks: [{ at: 0.05, to: 1, side: 'front', most: 1, blow: blow(28, 1.6, 5, 4) }] },
    ] },
];

const KNELT_AT = (nearArm: [number, number], farArm: [number, number], torso: number, head: number): Pose => pose(torso, head, [101, -11, 90], [-25, -104, -62], nearArm, farArm);

const LONG_GUNS: Plunge[] = [
  // straight down between his boots, and it holds him up for a moment
  { name: 'Retro-rocket', arms: ['shotgun'], key: 'lightPunch', seconds: 0.5,
    fall: { windUp: pose(-14, -16, [84, -30, 40], [-20, -90, -40], [-78, 61], [-22, 65]), drawings: [pose(-26, -40, [112, 92, 150], [-90, -104, -60], [-72, 47], [-23, 10]), pose(-26, -40, [112, 92, 150], [-90, -104, -60], [-72, 47], [-23, 10]), pose(4, -14, [132, 70, 130], [-64, -110, -60], [-11, 110], [-5, 57])], blade: [0, 0, 0], shots: [{ at: 0.6, to: 'under', spot: 'head' }], brakes: -1.2, shocks: [{ to: 1.1, blow: blow(20, 4, 2.5) }] },
    lands: [
      { drawing: pose(-20, -14, [82, 15, 90], [-26, -92, -40], [-85, 38], [-29, 93]), seconds: 0.24, arrives: 0.08, blade: 92, shocks: [{ to: 0.4, blow: FLAT }, { to: 1.6, blow: blow(12, 1.8, 1.4) }] },
      { drawing: pose(-10, -8, [55, 12, 90], [-5, -74, 40], [-30, 127], [27, 131]), seconds: 0.4, arrives: 0.12, blade: 91, shots: [{ at: 0.14, to: 'front', spot: 'chest' }] },
    ] },
  // round and round on one leg, at whoever comes past
  { name: 'Carousel', arms: ['assault'], key: 'lightPunch',
    fall: { windUp: pose(4, -6, [70, -50, 20], [10, -60, 0], [-45, 98], [12, 104]), drawings: [pose(-6, -20, [98, -30, 40], [2, -6, 30], [-44, 99], [2, 85])], spins: 2.4, blade: [70], shots: [{ at: 0.25, to: 'front', spot: 'chest' }, { at: 0.4, to: 'back', spot: 'chest' }, { at: 0.6, to: 'front', spot: 'chest' }, { at: 0.75, to: 'back', spot: 'chest' }] },
    lands: [
      { drawing: KNELT_AT([-78, 81], [14, 139], -14, -10), seconds: 0.34, arrives: 0.07, blade: 94, shocks: [{ to: 0.4, blow: FLAT }, { to: 1.3, blow: blow(14, 2, 1.8) }], shots: [{ at: 0.12, to: 'front', spot: 'chest' }, { at: 0.22, to: 'front', spot: 'chest' }] },
      { drawing: KNELT_AT([6, 117], [-30, 20], 4, -22), seconds: 0.36, arrives: 0.16, blade: 172 },
    ] },
  { name: 'Shooting star', arms: ['shotgun', 'rifle', 'sniper', 'assault'], key: 'lightPunch',
    fall: { windUp: pose(-6, -10, [104, -20, 40], [-20, -92, -40], [-60, 80], [-10, 90]), drawings: [pose(-10, -20, [104, -20, 40], [-24, -92, -40], [-70, 60], [-14, 66])], blade: [60], shots: [{ at: 0.45, to: 'front', spot: 'chest' }] },
    lands: [
      { drawing: KNELT_AT([-78, 81], [14, 139], -30, -30), seconds: 0.3, arrives: 0.06, blade: 92, shocks: ring(blow(18, 2.6, 2.4), blow(10, 1.6, 1.4)) },
      { drawing: KNELT_AT([-78, 81], [14, 139], -14, -10), seconds: 0.4, arrives: 0.12, blade: 92, shots: [{ at: 0.12, to: 'front', spot: 'head' }] },
    ] },
  // stock first, like a man with a post to put up
  { name: 'Planted', arms: ['shotgun', 'rifle', 'sniper', 'assault'], key: 'heavyPunch', short: 0.5,
    fall: { windUp: pose(6, 0, [90, -40, 20], [60, -70, 0], [-2, 115], [49, 170]), drawings: [pose(-10, -24, [124, -14, 50], [108, -34, 30], [-13, 55], [-22, 107])], blade: [180] },
    lands: [
      { drawing: pose(-40, -66, [94, -28, 90], [-25, -104, -62], [-15, 58], [-21, 110]), seconds: 0.44, arrives: 0.05, blade: 180, shocks: [{ to: 0.8, side: 'front', most: 1, blow: FLAT }, ...ring(blow(24, 3.5, 2.8), blow(12, 2, 1.5))] },
      { drawing: pose(0, 12, [52, 20, 90], [-2, -74, 40], [57, 141], [2, 139]), seconds: 0.34, arrives: 0.13, blade: 302, shocks: [{ at: 0.08, to: 1.1, side: 'front', most: 1, blow: blow(28, 1.8, 4.8, 4) }] },
    ] },
  // onto the heads either side, and two chins on the way back up
  { name: 'Barbell', arms: ['shotgun', 'rifle', 'sniper', 'assault'], key: 'heavyPunch', between: true, headroom: 2.4,
    fall: { windUp: pose(4, 2, [80, -40, 20], [10, -80, -10], [134, 243], [101, 195]), drawings: [pose(0, -4, [96, 0, 60], [-68, -140, -90], [171, 219], [141, 191])], blade: [90] },
    lands: [
      { drawing: pose(-4, -30, [87, 26, 90], [-24, -102, -40], [-91, 28], [-38, 85]), seconds: 0.26, arrives: 0.08, blade: 90, shocks: [{ to: 1, blow: reels(26, 0) }, { to: 2, blow: blow(12, 2, 1.4) }] },
      { drawing: pose(0, 8, [47, 11, 90], [-9, -45, 90], [171, 219], [141, 191]), seconds: 0.46, arrives: 0.12, blade: 90, shocks: [{ at: 0.07, to: 1.2, blow: blow(30, 1.4, 4.6, 3) }] },
    ] },
];

export const PLUNGES: Plunge[] = [...KNEE_DROPS, ...FISTS, ...FEET, ...BLADES, ...CLUBS, ...PISTOLS, ...LONG_GUNS];

// with something in his hand he only kicks in ways that leave it alone
export const plungesWith = (held: ItemKind | null, key: Plunge['key']): Plunge[] => PLUNGES.filter(({ arms, key: pressed }) => pressed === key && (arms === 'any' || (held ? arms?.includes(held) : !arms)));
