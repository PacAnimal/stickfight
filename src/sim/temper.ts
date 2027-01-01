// What somebody is like to meet
export interface Temper {
  // how long he hesitates between blows and shots, 1 is a fair fight
  caution: number;
  // how long he aims before he fires, times the usual
  aims: number;
  // from how far off he sees somebody, metres
  notices: number;
  // from how far off he hears a shot, and a door kicked in
  hears: { loud: number; quiet: number };
  // how far he goes for a weapon, metres, and how likely he is to break into a cabinet
  fetches: number;
  raids: number;
  // how likely he is to slide down a ladder, and to have a grenade on him
  slides: number;
  bombs: number;
  // how likely he is to make a mess of getting over something in his way, each time he tries
  balks: number;
  // from how far off he throws something heavy, and a grenade, metres
  throws: { heavy: number; grenade: number };
  // how long he only looks once he first has a clear view of him, seconds
  stares: number;
  // how likely he is to kick in the last door between them
  kicksIn: number;
}

export const ORDINARY: Temper = { caution: 1, aims: 1, notices: 7, hears: { loud: 8, quiet: 0 }, fetches: 4, raids: 0.25, slides: 0.35, bombs: 0, balks: 0.2, throws: { heavy: 4, grenade: 11 }, stares: 0, kicksIn: 0.75 };

// how many whole difficulties there are from the start of the game to where it is as hard as it gets
export const LEVELS = 7;

// from the start of the game to the end of it, by how far he has come, from 0 to 1
export function temperAt(hardness: number): Temper {
  const ramp = (early: number, late: number): number => early + (late - early) * hardness;
  return { caution: ramp(1.5, 0.5), aims: ramp(1.3, 0.5), notices: ramp(5, 11), hears: { loud: ramp(6, 20), quiet: ramp(0, 10) }, fetches: ramp(3, 7), raids: ramp(0.1, 0.6), slides: ramp(0.1, 0.75), bombs: Math.max(0, ramp(-0.12, 0.32)), balks: ramp(0.5, 0.05), throws: { heavy: ramp(1.8, 5.5), grenade: ramp(5, 13) }, stares: Math.max(0, ramp(1.5, -0.6)), kicksIn: ramp(0.15, 0.95) };
}

// how many are awake and after him at a time
export const mostAwake = (hardness: number): number => Math.round(4 + 4 * hardness);

// 1 to 8, to one decimal. what the corner says and what everything goes by
export const difficultyOf = (hardness: number): number => Math.round((1 + hardness * LEVELS) * 10) / 10;
export const hardnessOf = (difficulty: number): number => (difficulty - 1) / LEVELS;
export const levelOf = (hardness: number): number => Math.floor(difficultyOf(hardness));
