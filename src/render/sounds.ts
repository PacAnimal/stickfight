import type { AttackKind, Spot } from '../sim/attacks.ts';
import type { Material, SimEvent } from '../sim/events.ts';
import type { ItemKind } from '../sim/items.ts';

export const SOUNDS = [
  'stepFloor1', 'stepFloor2', 'stepWood', 'leap', 'land', 'skid', 'punchSwing', 'kickSwing', 'spinSwing',
  'punchHit1', 'punchHit2', 'jabHit', 'kickHit', 'bodyHit', 'headHit', 'finisher', 'haymaker', 'groinHit', 'groinCry', 'bodyFall',
  'swordSwing', 'swordSlice', 'swordCut', 'swordPickup', 'swordDraw', 'gunPickup', 'rifleRack', 'shotgunPump', 'weaponDrop', 'pistolWhip',
  'pistolShot', 'shotgunShot', 'rifleShot', 'casing', 'bulletImpact', 'ricochet', 'bulletFlesh', 'doorOpen', 'doorShut', 'doorKick', 'crate', 'ball', 'glassBreak', 'crateBreak', 'breath',
  'lighter', 'gunSpin', 'snore', 'airGuitar', 'found',
] as const;
export type SoundName = (typeof SOUNDS)[number];

export interface Cue {
  // one is picked at random
  sounds: SoundName[];
  volume: number;
  // semitones up or down from the recording
  pitch: number;
  // random semitones either way, so repeats don't sound like a machine
  spread: number;
}

const cue = (sounds: SoundName | SoundName[], volume: number, spread = 1.5, pitch = 0): Cue => ({ sounds: [sounds].flat(), volume, pitch, spread });

// louder the harder it hits, up to full volume at this speed
const force = (strength: number, full: number): number => Math.max(0.15, Math.min(1, strength / full));

const THUDS: Record<Material, (strength: number) => Cue> = {
  concrete: s => cue('land', 0.4 * force(s, 5)),
  wood: s => cue('crate', 0.7 * force(s, 5), 2),
  leather: s => cue('punchHit1', 0.4 * force(s, 5), 2, -5),
  rubber: s => cue('ball', 0.8 * force(s, 5), 1),
  steel: s => cue('weaponDrop', 0.6 * force(s, 4), 1.5),
  flesh: s => cue('bodyFall', 0.9 * force(s, 6), 2),
  brass: s => cue('casing', 0.45 * force(s, 4), 3, 2),
};

const SWINGS: Record<AttackKind, Cue> = {
  lightPunch: cue('punchSwing', 0.4, 2), heavyPunch: cue('punchSwing', 0.5, 1.5, -3), lightKick: cue('kickSwing', 0.5, 1.5), heavyKick: cue('kickSwing', 0.6, 1.5, -3),
};
const HITS: Record<AttackKind, Cue> = {
  lightPunch: cue(['jabHit', 'punchHit1', 'punchHit2'], 0.7, 2), heavyPunch: cue(['punchHit2', 'bodyHit'], 0.9, 1.5, -2), lightKick: cue(['kickHit', 'jabHit'], 0.75, 1.5, -1), heavyKick: cue(['kickHit', 'bodyHit'], 0.95, 1.5, -2),
};

const SHOTS: Record<Exclude<ItemKind, 'sword'>, Cue> = { gun: cue('pistolShot', 0.8, 0.8), shotgun: cue('shotgunShot', 1, 0.8), rifle: cue('rifleShot', 0.7, 0.8) };
const IDLING = { light: cue('lighter', 0.6, 0.6), spin: cue('gunSpin', 0.5, 1), snore: cue('snore', 0.6, 1), strum: cue('airGuitar', 0.5, 0.3), knock: cue('crate', 0.5, 0.6, 5), found: cue('found', 0.5, 0.3) };
const PICKUPS: Record<ItemKind, Cue> = { sword: cue(['swordDraw', 'swordPickup'], 0.6, 1), gun: cue('gunPickup', 0.6, 1), shotgun: cue('shotgunPump', 0.6, 1), rifle: cue('rifleRack', 0.6, 1) };

function hitCue({ attack, weapon, thrown, combo, spot }: SimEvent & { kind: 'hit' }): Cue {
  if (weapon === 'sword') return cue('swordCut', thrown ? 0.95 : 0.7, 2, thrown ? -3 : 0);
  if (weapon) return cue('pistolWhip', 0.9, 1.5, weapon === 'gun' ? 0 : -3);
  if (spot === 'groin') return cue('groinHit', 0.95, 1);
  if (thrown) return combo ? cue('haymaker', 1, 0.8) : cue('finisher', 0.85, 1, 1);
  return spot === 'head' ? cue('headHit', 0.9, 1.5) : HITS[attack];
}

function impactCue(material: Material, spot?: Spot): Cue {
  if (material === 'flesh') return cue(spot === 'head' ? 'headHit' : 'bulletFlesh', spot === 'head' ? 0.9 : 0.7, 2, spot === 'groin' ? 4 : 0);
  return material === 'wood' ? cue('crate', 0.6, 2, 4) : cue(['bulletImpact', 'ricochet'], 0.5, 3);
}

export function cueFor(event: SimEvent): Cue | null {
  const { strength } = event;
  switch (event.kind) {
    case 'step': return cue(event.material === 'wood' ? 'stepWood' : ['stepFloor1', 'stepFloor2'], 0.18 + 0.3 * force(strength, 5), 2);
    case 'skid': return cue('skid', 0.6 * force(strength, 5), 2);
    case 'jump': return cue('leap', 0.4, 2);
    case 'land': return cue(event.material === 'wood' ? 'stepWood' : 'land', 0.7 * force(strength, 5), 1.5, event.material === 'wood' ? -4 : 0);
    case 'swing':
      if (event.weapon === 'sword') return cue(['swordSwing', 'swordSlice'], 0.5, 2, event.round ? -3 : 0);
      return event.round ? cue('spinSwing', 0.6, 1.5) : SWINGS[event.attack];
    case 'hit': return hitCue(event);
    // it takes him a moment to feel it
    case 'cry': return cue('groinCry', 0.8, 2);
    case 'burst': return cue(['swordSlice', 'crateBreak'], 1, 1.5, -9);
    case 'sever': return cue('swordSlice', 1, 1.5, -5);
    case 'bleed': return null;
    case 'smoke': return event.blown ? cue('breath', 0.8, 1) : null;
    case 'idle': return IDLING[event.does];
    case 'hat': return null;
    case 'stab': return event.out ? cue('swordSlice', 0.6, 2, -7) : cue('bulletFlesh', 1, 1.5, -5);
    case 'rack': return cue('shotgunPump', 0.7, 0.8);
    case 'shot': return SHOTS[event.weapon as Exclude<ItemKind, 'sword'>];
    case 'impact': return impactCue(event.material, event.spot);
    case 'thud': return THUDS[event.material](strength);
    case 'door': return event.kicked ? cue('doorKick', 1, 1.5) : cue(event.open ? 'doorOpen' : 'doorShut', 0.7, 1.5);
    case 'smash': return cue('crateBreak', 0.9, 2);
    case 'shatter': return cue('glassBreak', 0.9, 1.5);
    case 'pickup': return PICKUPS[event.item];
    // it is heard when it reaches the floor
    case 'drop': return null;
  }
}
