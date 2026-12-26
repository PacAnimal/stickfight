import type { AttackKind, Spot } from '../sim/attacks.ts';
import type { Gore, Material, SimEvent } from '../sim/events.ts';
import type { GunKind, ItemKind } from '../sim/items.ts';
import type { Shed } from '../sim/scenery.ts';

export const SOUNDS = [
  'stepFloor1', 'stepFloor2', 'stepWood', 'leap', 'land', 'skid', 'punchSwing', 'kickSwing', 'spinSwing',
  'punchHit1', 'punchHit2', 'jabHit', 'kickHit', 'bodyHit', 'headHit', 'finisher', 'haymaker', 'groinHit', 'groinCry', 'bodyFall',
  'swordSwing', 'swordSlice', 'swordCut', 'swordPickup', 'swordDraw', 'gunPickup', 'rifleRack', 'shotgunPump', 'weaponDrop', 'pistolWhip', 'batSwing', 'batThud', 'batCrack', 'tankBonk',
  'pistolShot', 'shotgunShot', 'rifleShot', 'casing', 'bulletImpact', 'ricochet', 'bulletFlesh', 'doorOpen', 'doorShut', 'doorKick', 'crate', 'ball', 'glassBreak', 'crateBreak', 'breath',
  'rung', 'doorFall', 'potBreak', 'waterSplash', 'lampOn', 'lampPop', 'printer', 'printerBreak', 'pictureFall', 'extinguisher', 'swordClash',
  'doorBust', 'doorHinge', 'doorBlast', 'doorCreak', 'windowBreak', 'glassRain', 'glassSmall', 'vaseBreak', 'shelfFall', 'screenBreak', 'clockBreak', 'crateBreak2',
  'batDrop', 'tankDrop', 'swordDrop', 'batHomer', 'bodySlam', 'bodyFlop', 'punchHit3', 'rugSnap',
  'heartbeat', 'heartCrush', 'limbTear', 'chestBurst', 'spineSnap', 'balloon', 'corkPop', 'wetSlap',
  'paperBurst', 'sparks', 'steamHiss', 'bookcaseFall', 'machineBreak', 'crockery', 'cansFall',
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
  // seconds after the event
  delay?: number;
  // heard on top of it
  layers?: Cue[];
}

const cue = (sounds: SoundName | SoundName[], volume: number, spread = 1.5, pitch = 0): Cue => ({ sounds: [sounds].flat(), volume, pitch, spread });

const after = (delay: number, late: Cue): Cue => ({ ...late, delay });
const layered = (first: Cue, ...layers: Cue[]): Cue => ({ ...first, layers });
export const layersOf = (whole: Cue): Cue[] => [whole, ...(whole.layers ?? [])];

// louder the harder it hits, up to full volume at this speed
const force = (strength: number, full: number): number => Math.max(0.15, Math.min(1, strength / full));

const THUDS: Record<Material, (strength: number) => Cue> = {
  concrete: s => cue('land', 0.4 * force(s, 5)),
  wood: s => cue('crate', 0.7 * force(s, 5), 2),
  leather: s => cue('punchHit1', 0.4 * force(s, 5), 2, -5),
  rubber: s => cue('ball', 0.8 * force(s, 5), 1),
  steel: s => cue('weaponDrop', 0.6 * force(s, 4), 1.5),
  flesh: s => s < 2.5 ? cue('bodyFlop', 0.7 * force(s, 3), 2) : s < 5 ? cue(['bodyFall', 'bodyFlop'], 0.9 * force(s, 5), 2) : layered(cue('bodySlam', 1, 1.5), cue('bodyFall', 0.7, 2)),
  glass: s => cue('glassBreak', 0.3 * force(s, 6), 2, 4),
  brass: s => cue('casing', 0.45 * force(s, 4), 3, 2),
};

// what each weapon sounds like as it lands
const DROPPED: Record<ItemKind, (strength: number) => Cue> = {
  sword: s => cue('swordDrop', 0.7 * force(s, 4), 1.5),
  bat: s => cue('batDrop', 0.8 * force(s, 4), 2),
  extinguisher: s => cue('tankDrop', 0.8 * force(s, 4), 1.5),
  gun: THUDS.steel, shotgun: s => cue('weaponDrop', 0.7 * force(s, 4), 1.5, -3), rifle: s => cue('weaponDrop', 0.7 * force(s, 4), 1.5, -2),
};

const SWINGS: Record<AttackKind, Cue> = {
  lightPunch: cue('punchSwing', 0.4, 2), heavyPunch: cue('punchSwing', 0.5, 1.5, -3), lightKick: cue('kickSwing', 0.5, 1.5), heavyKick: cue('kickSwing', 0.6, 1.5, -3),
};
const HITS: Record<AttackKind, Cue> = {
  lightPunch: cue(['jabHit', 'punchHit1', 'punchHit2', 'punchHit3'], 0.7, 2), heavyPunch: cue(['punchHit2', 'punchHit3', 'bodyHit'], 0.9, 1.5, -2), lightKick: cue(['kickHit', 'jabHit'], 0.75, 1.5, -1), heavyKick: cue(['kickHit', 'bodyHit'], 0.95, 1.5, -2),
};

const SHOTS: Record<GunKind, Cue> = { gun: cue('pistolShot', 0.8, 0.8), shotgun: cue('shotgunShot', 1, 0.8), rifle: cue('rifleShot', 0.7, 0.8) };
const IDLING = { light: cue('lighter', 0.6, 0.6), spin: cue('gunSpin', 0.5, 1), snore: cue('snore', 0.6, 1), strum: cue('airGuitar', 0.5, 0.3), knock: cue('crate', 0.5, 0.6, 5), found: cue('found', 0.5, 0.3) };
const PICKUPS: Record<ItemKind, Cue> = { sword: cue(['swordDraw', 'swordPickup'], 0.6, 1), gun: cue('gunPickup', 0.6, 1), shotgun: cue('shotgunPump', 0.6, 1), rifle: cue('rifleRack', 0.6, 1), bat: cue('batDrop', 0.4, 1, 3), extinguisher: cue('tankBonk', 0.35, 1, 3) };

const SPLINTERS = cue(['crateBreak', 'crateBreak2'], 0.9, 2);
const TINKLE = cue('glassSmall', 0.6, 2);
const WRECKS: Record<(SimEvent & { kind: 'wreck' })['what'], Cue> = {
  stand: layered(cue('vaseBreak', 0.9, 2), after(0.05, cue('potBreak', 0.4, 2, 3))), plant: layered(cue('potBreak', 0.8, 2, -4), cue('vaseBreak', 0.4, 2, -5)),
  cooler: layered(cue('waterSplash', 0.8, 1.5), cue('crate', 0.4, 1, -4)), aquarium: layered(cue('windowBreak', 0.8, 1.5, 2), after(0.06, cue('waterSplash', 0.9, 1, -3))),
  shelf: layered(cue('shelfFall', 0.9, 1.5), cue('crateBreak', 0.4, 1.5, -3)), picture: layered(cue('pictureFall', 0.7, 2), after(0.08, TINKLE)), clock: cue('clockBreak', 0.8, 2),
  screen: layered(cue('screenBreak', 0.9, 1.5), cue('lampPop', 0.5, 1.5, -5)), extinguisher: cue('extinguisher', 0.8, 1), pane: layered(cue('windowBreak', 1, 1.5), after(0.15, cue('glassRain', 0.7, 1.5))),
  lamp: layered(cue('lampPop', 0.7, 2), after(0.05, TINKLE)),
  bookcase: layered(cue('bookcaseFall', 1, 1.5), after(0.1, cue('shelfFall', 0.6, 1.5, -2))), globe: layered(cue('ball', 0.6, 1.5, 4), cue('crate', 0.5, 2, 3)),
  desk: layered(cue('crateBreak', 0.8, 1.5, -1), after(0.08, cue('screenBreak', 0.6, 1.5))), vending: layered(cue('windowBreak', 0.8, 1.5), after(0.1, cue('cansFall', 0.9, 1.5))),
  armchair: layered(cue('rugSnap', 0.8, 1.5, -4), cue('crateBreak2', 0.6, 1.5, -4)), rack: layered(cue('screenBreak', 0.8, 1.5, -3), cue('machineBreak', 0.5, 1, 4)),
  console: layered(cue('screenBreak', 0.9, 1.5, 2), cue('lampPop', 0.5, 1.5, -3)), machine: cue('machineBreak', 1, 1), barrels: layered(cue('tankDrop', 0.9, 1.5, -5), after(0.12, cue('tankDrop', 0.7, 1.5, -2))),
  bench: layered(cue('glassBreak', 0.8, 1.5, 3), after(0.06, cue('glassRain', 0.6, 1.5))), stove: layered(cue('tankBonk', 0.8, 1.5, -4), after(0.05, cue('crockery', 0.6, 1.5))),
  fridge: layered(cue('tankDrop', 0.9, 1.5, -7), after(0.1, cue('crockery', 0.7, 1.5, 2))),
  tallClock: layered(cue('crateBreak', 0.8, 1.5, -2), after(0.05, cue('clockBreak', 0.9, 1, -6))), statue: layered(cue('potBreak', 1, 1.5, -7), cue('land', 0.6, 1.5, -3)),
  bunk: layered(cue('machineBreak', 0.6, 1.5, 4), cue('rugSnap', 0.5, 1.5, -3)), locker: layered(cue('tankDrop', 0.9, 1.5, 1), cue('machineBreak', 0.5, 1.5, 3)), sandbags: layered(cue('land', 0.9, 1.5, -4), cue('rugSnap', 0.5, 1.5, -6)),
  car: layered(cue('machineBreak', 1, 1, -3), cue('windowBreak', 0.9, 1, -1), after(0.15, cue('tankDrop', 0.8, 1, -6))), tank: layered(cue('windowBreak', 1, 1.5, -2), after(0.05, cue('waterSplash', 1, 1, -5))),
  pump: layered(cue('tankBonk', 0.8, 1.5, -3), cue('steamHiss', 0.6, 1)), transformer: layered(cue('machineBreak', 0.8, 1, 2), cue('sparks', 0.8, 1, -4)), warning: cue('tankBonk', 0.5, 2, 7),
  pipes: cue('tankBonk', 0.8, 1.5, 2), fusebox: cue('lampPop', 0.8, 1.5, -4), cupboard: layered(cue('crockery', 1, 1.5), cue('crate', 0.5, 1.5)),
};
const SHEDDING: Record<Shed, Cue> = { paper: cue('paperBurst', 0.7, 2), sparks: cue('sparks', 0.6, 2.5), steam: cue('steamHiss', 0.5, 1.5) };

export const GORE: Record<Gore, Cue> = {
  pierce: layered(cue('chestBurst', 1, 1), cue('swordSlice', 0.6, 1.5, -7)), withdraw: cue('heartCrush', 0.6, 1.5, -3), heartbeat: cue('heartbeat', 1, 0.3), crush: cue('heartCrush', 1, 1), bonk: layered(cue('headHit', 1, 1), cue('batThud', 0.6, 1, 3)),
  squash: layered(cue('chestBurst', 0.9, 1, 2), after(0.08, cue('corkPop', 0.7, 1, -4))), pop: layered(cue('corkPop', 1, 1), after(0.05, cue('heartCrush', 0.8, 1, 2))), slap: layered(cue('wetSlap', 1, 1.5), cue('headHit', 0.6, 1.5)),
  snap: layered(cue('spineSnap', 1, 1), cue('bodySlam', 0.8, 1)), clank: layered(cue('tankBonk', 0.9, 1.5), cue('bodyHit', 0.7, 1.5)), inflate: layered(cue('balloon', 0.9, 0.5), cue('extinguisher', 0.3, 0.5, 4)), flick: cue('jabHit', 0.4, 1, 9),
};

function hitCue({ attack, weapon, thrown, combo, spot }: SimEvent & { kind: 'hit' }): Cue {
  if (weapon === 'sword') return cue('swordCut', thrown ? 0.95 : 0.7, 2, thrown ? -3 : 0);
  if (weapon === 'bat') return thrown ? layered(cue('batCrack', 1, 1, spot === 'groin' ? 3 : 0), cue('batHomer', 0.8, 1)) : cue('batThud', 0.95, 2);
  if (weapon === 'extinguisher') return cue('tankBonk', 1, 1.5, thrown ? -2 : 0);
  if (weapon) return cue('pistolWhip', 0.9, 1.5, weapon === 'gun' ? 0 : -3);
  if (spot === 'groin') return cue('groinHit', 0.95, 1);
  if (thrown) return combo ? layered(cue('haymaker', 1, 0.8), cue('bodySlam', 0.5, 1)) : cue('finisher', 0.85, 1, 1);
  return spot === 'head' ? cue('headHit', 0.9, 1.5) : HITS[attack];
}

function doorCue({ open, kicked, torn, blasted }: SimEvent & { kind: 'door' }): Cue {
  if (!kicked) return open ? cue(['doorOpen', 'doorCreak'], 0.7, 1.5) : cue('doorShut', 0.7, 1.5);
  const hinges = torn ? [after(0.05, cue('doorHinge', 0.8, 1.5))] : [];
  return blasted ? layered(cue('doorBlast', 1, 1), ...hinges) : layered(cue('doorKick', 1, 1.5), cue('doorBust', torn ? 0.9 : 0.6, 1.5), ...hinges);
}

function impactCue(material: Material, spot?: Spot): Cue {
  if (material === 'flesh') return cue(spot === 'head' ? 'headHit' : 'bulletFlesh', spot === 'head' ? 0.9 : 0.7, 2, spot === 'groin' ? 4 : 0);
  if (material === 'glass') return cue('glassSmall', 0.7, 2);
  return material === 'wood' ? cue('crate', 0.6, 2, 4) : cue(['bulletImpact', 'ricochet'], 0.5, 3);
}

export function cueFor(event: SimEvent): Cue | null {
  const { strength } = event;
  switch (event.kind) {
    case 'step': return event.material === 'steel' ? cue('rung', 0.35, 2) : cue(event.material === 'wood' ? 'stepWood' : ['stepFloor1', 'stepFloor2'], 0.18 + 0.3 * force(strength, 5), 2);
    case 'skid': return cue('skid', 0.6 * force(strength, 5), 2);
    case 'jump': return cue('leap', 0.4, 2);
    case 'land': return cue(event.material === 'wood' ? 'stepWood' : 'land', 0.7 * force(strength, 5), 1.5, event.material === 'wood' ? -4 : 0);
    case 'swing':
      if (event.weapon === 'sword') return cue(['swordSwing', 'swordSlice'], 0.5, 2, event.round ? -3 : 0);
      if (event.weapon === 'bat' || event.weapon === 'extinguisher') return cue('batSwing', event.attack === 'heavyPunch' ? 0.8 : 0.5, 1.5, event.attack === 'heavyPunch' ? -2 : 1);
      return event.round ? cue('spinSwing', 0.6, 1.5) : SWINGS[event.attack];
    case 'hit': return hitCue(event);
    // it takes him a moment to feel it
    case 'cry': return cue('groinCry', 0.8, 2);
    case 'burst': return cue(['swordSlice', 'crateBreak'], 1, 1.5, -9);
    case 'sever': return event.torn ? cue('limbTear', 1, 1) : cue('swordSlice', 1, 1.5, -5);
    case 'gore': return GORE[event.what];
    case 'bleed': return null;
    case 'smoke': return event.blown ? cue('breath', 0.8, 1) : null;
    case 'idle': return IDLING[event.does];
    case 'foam':
    case 'hat': return null;
    case 'stab': return event.out ? cue('swordSlice', 0.6, 2, -7) : cue('bulletFlesh', 1, 1.5, -5);
    case 'rack': return cue('shotgunPump', 0.7, 0.8);
    case 'shot': return SHOTS[event.weapon as GunKind];
    case 'impact': return impactCue(event.material, event.spot);
    case 'thud': return (event.item ? DROPPED[event.item] : THUDS[event.material])(strength);
    case 'door': return doorCue(event);
    case 'clash': return cue('swordClash', 0.9, 2);
    case 'doorFall': return cue('doorFall', 1, 1);
    case 'whipcrack': return cue('rugSnap', 0.9, 1.5);
    case 'smash': return event.printer ? cue('printerBreak', 1, 1) : SPLINTERS;
    case 'wreck': return WRECKS[event.what];
    case 'shed': return SHEDDING[event.what];
    case 'lampOn': return cue('lampOn', 0.6, 1);
    case 'print': return cue('printer', 0.35, 0.5);
    case 'shatter': return layered(cue('glassBreak', 0.9, 1.5), after(0.1, cue('glassRain', 0.6, 1.5)));
    case 'pickup': return PICKUPS[event.item];
    // it is heard when it reaches the floor
    case 'drop': return null;
  }
}
