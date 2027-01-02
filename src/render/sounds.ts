import type { AttackKind, Spot } from '../sim/attacks.ts';
import type { Gore, Material, Severing, SimEvent, Surface } from '../sim/events.ts';
import type { GunKind, ItemKind } from '../sim/items.ts';
import type { Shed } from '../sim/scenery.ts';

const takes = <Name extends string>(name: Name, count: number): `${Name}${number}`[] => Array.from({ length: count }, (_, i) => `${name}${i + 1}` as const);
// most people go quietly
const QUIET_DEATHS = takes('dieQuiet', 37), GARGLES = takes('dieGargle', 5), SCREAMS = takes('dieScream', 6);
const WHEEZES = takes('wheeze', 4), SPURTS = takes('spurt', 7), BULLET_HITS = takes('bulletHit', 26), CARVES = takes('carve', 7), MEAT_THUDS = takes('meatThud', 8);

export const SOUNDS = [
  ...QUIET_DEATHS, ...GARGLES, ...SCREAMS, ...WHEEZES, ...SPURTS, ...BULLET_HITS, ...CARVES, ...MEAT_THUDS, 'wilhelm',
  'slowDown', 'speedUp', 'hallelujah', 'hallelujahPreacher', 'hallelujahGospel', 'hallelujahTenor', 'hallelujahMonks',
  'hallelujahDiva', 'hallelujahChildren', 'hallelujahBarbershop', 'hallelujahMetal', 'hallelujahDrunk', 'explosion', 'grenadePin', 'fuse', 'grenadeDrop',
  'stepFloor1', 'stepFloor2', 'stepWood', 'leap', 'land', 'skid', 'punchSwing', 'kickSwing', 'spinSwing',
  'punchHit1', 'punchHit2', 'jabHit', 'kickHit', 'bodyHit', 'headHit', 'clonk', 'finisher', 'haymaker', 'groinCry', 'bodyFall',
  'swordSwing', 'swordSlice', 'swordCut', 'swordPickup', 'swordDraw', 'gunPickup', 'rifleRack', 'shotgunPump', 'weaponDrop', 'pistolWhip', 'batSwing', 'batThud', 'batCrack', 'tankBonk',
  'pistolShot', 'shotgunShot', 'rifleShot', 'casing', 'bulletImpact', 'ricochet', 'bulletFlesh', 'doorOpen', 'doorShut', 'doorKick', 'crate', 'ball', 'glassBreak', 'crateBreak', 'breath',
  'rung', 'doorFall', 'potBreak', 'waterSplash', 'lampOn', 'lampPop', 'printer', 'printerBreak', 'pictureFall', 'extinguisher', 'swordClash',
  'doorBust', 'doorHinge', 'doorBlast', 'doorCreak', 'windowBreak', 'glassRain', 'glassSmall', 'vaseBreak', 'shelfFall', 'screenBreak', 'clockBreak', 'crateBreak2',
  'batDrop', 'tankDrop', 'swordDrop', 'batHomer', 'bodySlam', 'bodyFlop', 'punchHit3', 'rugSnap',
  'heartbeat', 'heartCrush', 'limbTear', 'chestBurst', 'spineSnap', 'balloon', 'wetSlap',
  'paperBurst', 'sparks', 'shorting1', 'shorting2', 'shorting3', 'steamHiss', 'bookcaseFall', 'machineBreak', 'crockery', 'cansFall',
  'stepCarpet1', 'stepCarpet2', 'stepTiles1', 'stepTiles2', 'stepParquet1', 'stepParquet2', 'stepGrating1', 'stepGrating2', 'stepStreet1', 'stepStreet2', 'stepWet1', 'stepWet2', 'stepStairs1', 'stepStairs2', 'rung2',
  'lockerFall', 'carCrush', 'tankBurst', 'transformerBlow', 'pumpBreak', 'sandbagBurst', 'bunkBreak', 'signFall', 'powerDown', 'tyreBlow', 'panelFall', 'boardFall', 'fireCatch', 'fireCrackle', 'kitOpen', 'kitTape', 'kitGauze', 'kitSpray', 'kitPills', 'netSwish', 'hoopClang', 'kitDone',
  'sliceFlesh1', 'sliceFlesh2', 'sliceFlesh3', 'sliceBone1', 'sliceBone2', 'sliceBone3', 'stabIn', 'stabOut',
  'sliceSteel1', 'sliceSteel2', 'sliceSteel3', 'sliceWood1', 'sliceWood2', 'sliceWood3', 'sliceStone1', 'sliceStone2', 'sliceStone3', 'sliceCloth', 'slicePaper', 'sliceGlass',
  'batFlesh1', 'batFlesh2', 'batBone', 'batSkull', 'batSteel', 'batWood', 'batStone', 'batSoft', 'batGlass',
  'tankFlesh1', 'tankFlesh2', 'tankBone', 'tankSkull', 'tankSteel', 'tankWood', 'tankStone', 'tankSoft', 'tankGlass',
  'elevatorPress', 'elevatorDenied', 'elevatorDing', 'elevatorStart', 'elevatorRun1', 'elevatorRun2', 'elevatorRun3', 'elevatorCreak1', 'elevatorCreak2', 'elevatorCreak3', 'elevatorCreak4', 'elevatorStop', 'elevatorOpen', 'elevatorClose', 'elevatorMusic',
  'cartRoll1', 'cartRoll2', 'cartRoll3', 'escalatorRun',
  'ladderSlide', 'medicineOpen', 'pillsRattle', 'pillsTake', 'sniperShot', 'sniperBolt', 'laserOn', 'lighter', 'gunSpin', 'snore', 'airGuitar', 'found',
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
  // how often it is heard at all, always unless it says so
  chance?: number;
  // heard on top of it
  layers?: Cue[];
}

const cue = (sounds: SoundName | SoundName[], volume: number, spread = 1.5, pitch = 0): Cue => ({ sounds: [sounds].flat(), volume, pitch, spread });

const after = (delay: number, late: Cue): Cue => ({ ...late, delay });
const layered = (first: Cue, ...layers: Cue[]): Cue => ({ ...first, layers });
const seldom = (chance: number, rare: Cue): Cue => ({ ...rare, chance });
const HALLELUJAHS = SOUNDS.filter(name => name.startsWith('hallelujah'));
// none of those heard lately, unless there are too few of them to notice anything but the pattern
const LATELY = 200;
export const fresh = ({ sounds }: Cue, heard: readonly string[]): SoundName[] => {
  const lately = heard.slice(-LATELY).filter(name => (sounds as string[]).includes(name)).slice(-Math.floor(sounds.length / 2));
  return sounds.length > 2 ? sounds.filter(name => !lately.includes(name)) : sounds;
};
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

// how loud each one is next to the others
const FOOTSTEPS: Record<Surface, { sounds: SoundName[]; volume: number }> = {
  floor: { sounds: ['stepFloor1', 'stepFloor2'], volume: 1 }, carpet: { sounds: ['stepCarpet1', 'stepCarpet2'], volume: 0.55 }, parquet: { sounds: ['stepParquet1', 'stepParquet2'], volume: 0.9 }, tiles: { sounds: ['stepTiles1', 'stepTiles2'], volume: 1 },
  grating: { sounds: ['stepGrating1', 'stepGrating2'], volume: 0.9 }, street: { sounds: ['stepStreet1', 'stepStreet2'], volume: 1 }, wet: { sounds: ['stepWet1', 'stepWet2'], volume: 1 }, stairs: { sounds: ['stepStairs1', 'stepStairs2'], volume: 1 },
  rung: { sounds: ['rung', 'rung2'], volume: 1 }, crate: { sounds: ['stepWood'], volume: 1 },
};
function footstep(surface: Surface, loud: number, pitch = 0): Cue {
  const { sounds, volume } = FOOTSTEPS[surface];
  return cue(sounds, volume * loud, 2, pitch);
}

// what each weapon sounds like as it lands
const DROPPED: Record<ItemKind, (strength: number) => Cue> = {
  sword: s => cue('swordDrop', 0.7 * force(s, 4), 1.5),
  bat: s => cue('batDrop', 0.8 * force(s, 4), 2),
  extinguisher: s => cue('tankDrop', 0.8 * force(s, 4), 1.5),
  gun: THUDS.steel, shotgun: s => cue('weaponDrop', 0.7 * force(s, 4), 1.5, -3), rifle: s => cue('weaponDrop', 0.7 * force(s, 4), 1.5, -2), assault: s => cue('weaponDrop', 0.7 * force(s, 4), 1.5, -2), sniper: s => cue('weaponDrop', 0.8 * force(s, 4), 1.5, -4),
};

const SWINGS: Record<AttackKind, Cue> = {
  lightPunch: cue('punchSwing', 0.4, 2), heavyPunch: cue('punchSwing', 0.5, 1.5, -3), lightKick: cue('kickSwing', 0.5, 1.5), heavyKick: cue('kickSwing', 0.6, 1.5, -3),
};
const HITS: Record<AttackKind, Cue> = {
  lightPunch: cue(['jabHit', 'punchHit1', 'punchHit2', 'punchHit3'], 0.7, 2), heavyPunch: cue(['punchHit2', 'punchHit3', 'bodyHit'], 0.9, 1.5, -2), lightKick: cue(['kickHit', 'jabHit'], 0.75, 1.5, -1), heavyKick: cue(['kickHit', 'bodyHit'], 0.95, 1.5, -2),
};

const SHOTS: Record<GunKind, Cue> = { gun: cue('pistolShot', 0.8, 0.8), shotgun: cue('shotgunShot', 1, 0.8), rifle: cue('rifleShot', 0.85, 0.8, -3), assault: cue('rifleShot', 0.7, 0.8), sniper: cue('sniperShot', 1, 0.5) };
const IDLING = { light: cue('lighter', 0.6, 0.6), spin: cue('gunSpin', 0.5, 1), snore: cue('snore', 0.6, 1), strum: cue('airGuitar', 0.5, 0.3), knock: cue('crate', 0.5, 0.6, 5), found: cue('found', 0.5, 0.3), wear: cue('rugSnap', 0.25, 1, 5) };
const KIT = { open: cue('kitOpen', 0.7, 1), rummage: cue(['kitTape', 'kitGauze', 'kitSpray', 'kitPills'], 0.6, 1), done: cue('kitDone', 0.4, 0.2) };
const PICKUPS: Record<ItemKind, Cue> = { sword: cue(['swordDraw', 'swordPickup'], 0.6, 1), gun: cue('gunPickup', 0.6, 1), shotgun: cue('shotgunPump', 0.6, 1), rifle: cue('rifleRack', 0.6, 1), assault: cue('rifleRack', 0.6, 1), sniper: cue('sniperBolt', 0.7, 1, -1), bat: cue('batDrop', 0.4, 1, 3), extinguisher: cue('tankBonk', 0.35, 1, 3) };

// what a blade, a bat and a steel bottle each sound like against everything else
type Stuff = 'steel' | 'wood' | 'stone' | 'glass' | 'cloth' | 'paper';
type Armed = 'sword' | 'bat' | 'extinguisher';
const STRUCK: Record<Armed, Record<Stuff, Cue>> = {
  sword: {
    steel: cue(['sliceSteel1', 'sliceSteel2', 'sliceSteel3'], 0.7, 2), wood: cue(['sliceWood1', 'sliceWood2', 'sliceWood3'], 0.9, 2), stone: cue(['sliceStone1', 'sliceStone2', 'sliceStone3'], 0.7, 2),
    glass: cue('sliceGlass', 0.7, 2), cloth: cue('sliceCloth', 0.9, 2), paper: cue('slicePaper', 0.8, 2),
  },
  bat: {
    steel: cue('batSteel', 0.9, 2), wood: layered(cue('batWood', 1, 2), cue('batCrack', 0.3, 2, -4)), stone: layered(cue('batStone', 1, 2), cue('batCrack', 0.3, 2)),
    glass: cue('batGlass', 0.9, 2), cloth: cue('batSoft', 1, 2), paper: cue(['batSoft', 'batWood'], 0.9, 2),
  },
  extinguisher: {
    steel: cue('tankSteel', 0.8, 2), wood: cue('tankWood', 0.8, 2), stone: cue('tankStone', 0.8, 2), glass: cue('tankGlass', 0.8, 2), cloth: cue('tankSoft', 1, 2), paper: cue(['tankSoft', 'tankWood'], 0.8, 2),
  },
};
const STUFF: Record<Exclude<Material, 'flesh'>, Stuff> = { concrete: 'stone', wood: 'wood', leather: 'cloth', rubber: 'cloth', steel: 'steel', brass: 'steel', glass: 'glass' };
const isArmed = (weapon: ItemKind | null | undefined): weapon is Armed => weapon === 'sword' || weapon === 'bat' || weapon === 'extinguisher';
const softer = (whole: Cue, by: number): Cue => ({ ...whole, volume: whole.volume * by, ...(whole.layers && { layers: whole.layers.map(one => softer(one, by)) }) });
const over = (first: Cue, second: Cue): Cue => ({ ...first, layers: [...(first.layers ?? []), ...layersOf(second).map(one => ({ ...one, layers: undefined }))] });

const SPLINTERS = cue(['crateBreak', 'crateBreak2'], 0.9, 2);
const TINKLE = cue('glassSmall', 0.6, 2);
const WRECKS: Record<(SimEvent & { kind: 'wreck' })['what'], Cue> = {
  stand: layered(cue('vaseBreak', 0.9, 2), after(0.05, cue('potBreak', 0.4, 2, 3))), plant: layered(cue('potBreak', 0.8, 2, -4), cue('vaseBreak', 0.4, 2, -5)),
  cooler: layered(cue('waterSplash', 0.8, 1.5), cue('crate', 0.4, 1, -4)), aquarium: layered(cue('windowBreak', 0.8, 1.5, 2), after(0.06, cue('waterSplash', 0.9, 1, -3))),
  shelf: layered(cue('shelfFall', 0.9, 1.5), cue('crateBreak', 0.4, 1.5, -3)), picture: layered(cue('pictureFall', 0.7, 2), after(0.08, TINKLE)), clock: cue('clockBreak', 0.8, 2),
  screen: layered(cue('screenBreak', 0.9, 1.5), cue('lampPop', 0.5, 1.5, -5)), extinguisher: cue('extinguisher', 0.8, 1), pane: layered(cue('windowBreak', 1, 1.5), after(0.15, cue('glassRain', 0.7, 1.5))),
  carWindow: layered(cue('windowBreak', 0.8, 1.5, 3), after(0.1, TINKLE)), tyre: cue('tyreBlow', 0.8, 1),
  lamp: layered(cue('lampPop', 0.7, 2), after(0.05, TINKLE)),
  bookcase: layered(cue('bookcaseFall', 1, 1.5), after(0.1, cue('shelfFall', 0.6, 1.5, -2))), globe: layered(cue('ball', 0.6, 1.5, 4), cue('crate', 0.5, 2, 3)),
  desk: layered(cue('crateBreak', 0.8, 1.5, -1), after(0.08, cue('screenBreak', 0.6, 1.5))), vending: layered(cue('windowBreak', 0.8, 1.5), after(0.1, cue('cansFall', 0.9, 1.5))),
  armchair: layered(cue('rugSnap', 0.8, 1.5, -4), cue('crateBreak2', 0.6, 1.5, -4)), rack: layered(cue('screenBreak', 0.8, 1.5, -3), cue('machineBreak', 0.5, 1, 4)),
  console: layered(cue('screenBreak', 0.9, 1.5, 2), cue('lampPop', 0.5, 1.5, -3)), machine: cue('machineBreak', 1, 1), barrels: layered(cue('tankDrop', 0.9, 1.5, -5), after(0.12, cue('tankDrop', 0.7, 1.5, -2))),
  bench: layered(cue('glassBreak', 0.8, 1.5, 3), after(0.06, cue('glassRain', 0.6, 1.5))), stove: layered(cue('tankBonk', 0.8, 1.5, -4), after(0.05, cue('crockery', 0.6, 1.5))),
  fridge: layered(cue('tankDrop', 0.9, 1.5, -7), after(0.1, cue('crockery', 0.7, 1.5, 2))),
  tallClock: layered(cue('crateBreak', 0.8, 1.5, -2), after(0.05, cue('clockBreak', 0.9, 1, -6))), statue: layered(cue('potBreak', 1, 1.5, -7), cue('land', 0.6, 1.5, -3)),
  bunk: cue('bunkBreak', 1, 1.5), locker: cue('lockerFall', 0.9, 1.5), sandbags: layered(cue('sandbagBurst', 1, 1.5), cue('land', 0.6, 1.5, -4)),
  car: layered(cue('carCrush', 1, 1), after(0.1, cue('windowBreak', 0.5, 1, -1))), tank: cue('tankBurst', 0.9, 1.5),
  pump: layered(cue('pumpBreak', 1, 1.5), cue('steamHiss', 0.3, 1)), transformer: cue('transformerBlow', 0.9, 1), warning: cue('signFall', 0.6, 2),
  cubicle: layered(cue('crateBreak', 0.7, 1.5, -2), after(0.08, cue('potBreak', 1, 1.5, -3)), after(0.16, cue('waterSplash', 0.8, 1.5))), sink: layered(cue('potBreak', 1, 1.5), after(0.06, cue('waterSplash', 0.8, 1.5, 2))),
  mirror: layered(cue('windowBreak', 0.8, 1.5, 3), after(0.12, TINKLE)), urinal: layered(cue('potBreak', 0.9, 1.5, 2), after(0.05, cue('waterSplash', 0.7, 1.5, 3))), shower: layered(cue('windowBreak', 1, 1.5), after(0.1, cue('glassRain', 0.7, 1.5)), after(0.15, cue('waterSplash', 0.6, 1.5, 3))),
  storeShelf: layered(cue('shelfFall', 1, 1.5), after(0.08, cue('cansFall', 1, 1.5)), after(0.25, cue('cansFall', 0.5, 1.5, 3))), freezer: layered(cue('windowBreak', 1, 1.5), after(0.1, cue('tankDrop', 0.8, 1.5, -6)), after(0.2, cue('cansFall', 0.6, 1.5))),
  checkout: layered(cue('crateBreak', 0.8, 1.5, -2), after(0.05, cue('elevatorDing', 0.4, 0.5, 7)), after(0.12, cue('casing', 0.8, 2))), clothesRack: layered(cue('rugSnap', 0.8, 1.5, -2), cue('ladderSlide', 0.4, 1.5, 4)),
  mannequin: layered(cue('crateBreak2', 0.7, 1.5, 3), cue('land', 0.5, 1.5, 3)), shoeWall: layered(cue('shelfFall', 0.8, 1.5, 2), after(0.08, cue('boardFall', 0.7, 1.5))), tvWall: layered(cue('screenBreak', 1, 1.5), after(0.08, cue('screenBreak', 0.8, 1.5, 3)), after(0.14, cue('sparks', 0.7, 2))),
  perfume: layered(cue('glassBreak', 0.8, 1.5, 4), after(0.05, cue('glassRain', 0.6, 1.5, 3))), seat: cue('crateBreak', 0.8, 1.5, -2), palm: layered(cue('potBreak', 1, 1.5, -7), cue('rugSnap', 0.5, 1.5, -3)), directory: layered(cue('screenBreak', 0.9, 1.5), cue('glassRain', 0.4, 1.5)),
  photoBooth: layered(cue('crateBreak', 0.8, 1.5, -3), after(0.06, cue('lampPop', 0.6, 1.5))), arcade: layered(cue('screenBreak', 1, 1.5, -2), after(0.1, cue('casing', 0.8, 2)), after(0.05, cue('powerDown', 0.4, 1, 5))), claw: layered(cue('windowBreak', 0.9, 1.5, 1), after(0.1, cue('ball', 0.4, 2, 5))),
  gumball: layered(cue('vaseBreak', 0.9, 1.5, 3), after(0.08, cue('pillsRattle', 1, 1.5, -4))), atm: layered(cue('lockerFall', 0.8, 1.5), after(0.08, cue('paperBurst', 0.7, 1.5))), burgerBar: layered(cue('tankBonk', 0.7, 1.5, -3), after(0.05, cue('crockery', 0.9, 1.5))),
  menu: layered(cue('screenBreak', 0.8, 1.5, 2), cue('lampPop', 0.6, 1.5)), cafeTable: layered(cue('crateBreak2', 0.6, 1.5, 2), after(0.05, cue('crockery', 0.7, 1.5, 2))), fountain: layered(cue('potBreak', 1, 1, -9), after(0.05, cue('waterSplash', 1, 1.5, -3))),
  rocket: layered(cue('machineBreak', 0.7, 1.5, 4), after(0.1, cue('powerDown', 0.4, 1, 7))), neon: layered(cue('lampPop', 0.9, 1.5, 2), after(0.04, TINKLE), cue('sparks', 0.5, 2)), banner: cue('rugSnap', 0.6, 2, 2),
  toyShelf: layered(cue('shelfFall', 0.8, 1.5, 3), after(0.1, cue('balloon', 0.3, 2, 6))), pallet: layered(cue('crateBreak', 0.9, 1.5, -3), after(0.08, cue('cansFall', 0.5, 1.5, -4))),
  cart: layered(cue('lockerFall', 0.8, 1.5, 5), after(0.06, cue('cansFall', 0.7, 1.5)), cue('tankBonk', 0.5, 1.5, 6)),
  printer: cue('printerBreak', 1, 1), hoop: layered(cue('crateBreak', 0.7, 1.5, 2), cue('hoopClang', 0.8, 1.5)),
  pipes: cue('tankBonk', 0.8, 1.5, 2), fusebox: cue('powerDown', 0.65, 1), junction: layered(cue('lampPop', 0.8, 1.5, -3), cue('lampOn', 0.5, 1.5)), medicineCabinet: layered(cue('windowBreak', 0.6, 1.5, 5), after(0.08, cue('pillsRattle', 0.9, 1.5))), cupboard: layered(cue('crockery', 1, 1.5), cue('crate', 0.5, 1.5)), gunCabinet: layered(cue('windowBreak', 0.9, 1.5, 2), after(0.12, TINKLE)), grenadeCabinet: layered(cue('windowBreak', 0.8, 1.5, 4), after(0.12, TINKLE)),
};
type Chipped = (SimEvent & { kind: 'chip' })['what'];
// whatever is not in here is steel
const MADE_OF: Partial<Record<Chipped | (SimEvent & { kind: 'wreck' })['what'], Stuff>> = {
  shelf: 'wood', bookcase: 'paper', desk: 'wood', tallClock: 'wood', picture: 'wood', cupboard: 'wood', bench: 'wood', crate: 'wood', bunk: 'wood', globe: 'wood', stand: 'stone',
  storeShelf: 'steel', freezer: 'glass', checkout: 'wood', clothesRack: 'cloth', mannequin: 'wood', shoeWall: 'wood', tvWall: 'glass', perfume: 'glass', seat: 'wood', palm: 'stone', directory: 'glass', photoBooth: 'wood', claw: 'glass', gumball: 'glass', burgerBar: 'steel', menu: 'glass', cafeTable: 'wood', fountain: 'stone', neon: 'glass', banner: 'cloth', toyShelf: 'wood', pallet: 'wood',
  statue: 'stone', plant: 'stone', sink: 'stone', urinal: 'stone', cubicle: 'stone', armchair: 'cloth', sandbags: 'cloth', tyre: 'cloth',
  aquarium: 'glass', tank: 'glass', shower: 'glass', mirror: 'glass', screen: 'glass', gunCabinet: 'glass', grenadeCabinet: 'glass', medicineCabinet: 'glass', clock: 'glass', pane: 'glass', lamp: 'glass', carWindow: 'glass',
};
const CHIPS: Record<Stuff, { off: Cue; on: Cue }> = {
  wood: { off: cue('boardFall', 0.8, 2), on: cue('crate', 0.5, 2, 3) }, paper: { off: cue('boardFall', 0.8, 2), on: cue('crate', 0.5, 2, 3) }, stone: { off: cue('potBreak', 0.7, 2, -4), on: cue('potBreak', 0.4, 2, -4) },
  cloth: { off: cue('rugSnap', 0.6, 2, -4), on: cue('rugSnap', 0.4, 2, -4) }, glass: { off: cue('glassSmall', 0.8, 2), on: cue('glassSmall', 0.5, 2) }, steel: { off: cue('panelFall', 0.7, 2), on: cue('tankBonk', 0.35, 2, 2) },
};
function chipCue({ what, off, by }: SimEvent & { kind: 'chip' }): Cue {
  const stuff = MADE_OF[what] ?? 'steel', bits = CHIPS[stuff][off ? 'off' : 'on'];
  if (!isArmed(by)) return bits;
  return off ? over(STRUCK[by][stuff], softer(bits, 0.7)) : STRUCK[by][stuff];
}
const wreckCue = ({ what, by }: SimEvent & { kind: 'wreck' }): Cue => isArmed(by) ? over(WRECKS[what], softer(STRUCK[by][MADE_OF[what] ?? 'steel'], 0.8)) : WRECKS[what];

// a broken fuse box, now and then
const SHORTING = cue(['shorting1', 'shorting2', 'shorting3'], 0.45, 2.5);
const SHEDDING: Record<Shed, Cue> = { paper: cue('paperBurst', 0.7, 2), sparks: cue('sparks', 0.6, 2.5), steam: cue('steamHiss', 0.5, 1.5), water: cue('waterSplash', 0.4, 2, 5), ribbons: cue('paperBurst', 0.4, 2, 5), goods: cue('cansFall', 0.5, 2, 2), coins: cue('casing', 0.7, 2) };

export const GORE: Record<Gore, Cue> = {
  pierce: layered(cue('chestBurst', 1, 1), cue('limbTear', 0.6, 1.5, -4)), withdraw: cue('heartCrush', 0.6, 1.5, -3), heartbeat: cue('heartbeat', 1, 0.3), crush: cue('heartCrush', 1, 1),
  slap: layered(cue('wetSlap', 1, 1.5), cue('headHit', 0.6, 1.5)),
  snap: layered(cue('spineSnap', 1, 1), cue('bodySlam', 0.8, 1)), clank: layered(cue('tankBonk', 0.9, 1.5), cue('bodyHit', 0.7, 1.5)), inflate: layered(cue('balloon', 0.9, 0.5), cue('extinguisher', 0.3, 0.5, 4)), flick: cue('jabHit', 0.4, 1, 9),
  pulp: layered(cue(['batSkull', 'batFlesh1', 'batFlesh2'], 1, 2, -2), cue('wetSlap', 0.9, 2, -4), cue('heartCrush', 0.5, 2, 3)), thud: layered(cue(['batBone', 'batFlesh1', 'batFlesh2'], 1, 2, -2), cue('bodyHit', 0.8, 2, -3)),
};

const SEVERED: Record<Severing | 'cut', Cue> = {
  cut: layered(cue('swordSlice', 0.8, 1.5, -5), cue(['sliceBone1', 'sliceBone3'], 0.9, 1.5, -2), after(0.05, cue(SPURTS, 0.7, 2))),
  torn: layered(cue('limbTear', 1, 1), cue(SPURTS, 0.7, 2)),
  // knocked clean off his neck
  knocked: layered(cue('batSkull', 1, 1, -3), cue('spineSnap', 0.9, 1.5), after(0.03, cue('limbTear', 0.8, 1, 2)), after(0.08, cue(SPURTS, 0.8, 2))),
};
// slower and deeper than an arm: skin and meat first, and then whatever was inside
const TORN_IN_TWO = layered(cue('limbTear', 1, 1, -6), after(0.12, cue('limbTear', 0.9, 1, -2)), after(0.2, cue('chestBurst', 0.8, 1, -3)), after(0.3, cue('wetSlap', 0.7, 1.5, -5)), after(0.1, cue(SPURTS, 0.8, 2)));

// a weapon against somebody. the big ones go through to the bone
function woundCue(weapon: Armed, heavy: boolean, thrown: boolean, spot?: Spot): Cue {
  if (weapon === 'sword') return heavy || thrown ? layered(cue(['swordCut', 'sliceFlesh1', 'sliceFlesh2', ...CARVES], 0.8, 2, thrown ? -3 : -1), cue(['sliceBone1', 'sliceBone2', 'sliceBone3'], 0.7, 2), after(0.05, cue(SPURTS, 0.5, 2))) : cue(['swordCut', 'sliceFlesh1', 'sliceFlesh2', 'sliceFlesh3', ...CARVES], 0.75, 2);
  if (weapon === 'bat') {
    if (thrown) return layered(cue('batCrack', 1, 1, spot === 'groin' ? 3 : 0), cue('batHomer', 0.7, 1), cue('batBone', 0.7, 1.5));
    return spot === 'head' ? layered(cue('batSkull', 1, 1.5), cue(MEAT_THUDS, 0.5, 2)) : layered(cue(['batFlesh1', 'batFlesh2', 'batThud'], 0.9, 2), cue(MEAT_THUDS, 0.8, 2), ...(heavy ? [cue('batBone', 0.5, 2)] : []));
  }
  if (spot === 'head') return layered(cue('tankSkull', 0.9, 1.5, thrown ? -2 : 0), cue('tankBonk', 0.4, 1.5));
  return heavy || thrown ? layered(cue(['tankFlesh1', 'tankBonk'], 0.9, 1.5, thrown ? -2 : 0), cue('tankBone', 0.7, 1.5), cue(MEAT_THUDS, 0.8, 2, -2)) : layered(cue(['tankFlesh1', 'tankFlesh2', 'tankBonk'], 0.8, 1.5), cue(MEAT_THUDS, 0.7, 2, -2));
}

function hitCue({ attack, weapon, material, thrown, combo, spot, clonks }: SimEvent & { kind: 'hit' }): Cue {
  if (clonks) return cue('clonk', 1, 1.5);
  if (isArmed(weapon)) return material === 'flesh' ? woundCue(weapon, attack.startsWith('heavy'), thrown, spot) : STRUCK[weapon][STUFF[material]];
  if (weapon) return cue('pistolWhip', 0.9, 1.5, weapon === 'gun' ? 0 : -3);
  if (thrown) return combo ? layered(cue('haymaker', 1, 0.8), cue('bodySlam', 0.5, 1)) : cue('finisher', 0.85, 1, 1);
  return spot === 'head' ? cue('headHit', 0.9, 1.5) : HITS[attack];
}

function doorCue({ open, kicked, torn, blasted }: SimEvent & { kind: 'door' }): Cue {
  if (!kicked) return open ? cue(['doorOpen', 'doorCreak'], 0.7, 1.5) : cue('doorShut', 0.7, 1.5);
  const hinges = torn ? [after(0.05, cue('doorHinge', 0.8, 1.5))] : [];
  return blasted ? layered(cue('doorBlast', 1, 1), ...hinges) : layered(cue('doorKick', 1, 1.5), cue('doorBust', torn ? 0.9 : 0.6, 1.5), ...hinges);
}

function impactCue(material: Material, spot?: Spot): Cue {
  if (material === 'flesh') return spot === 'head' ? layered(cue(BULLET_HITS, 0.8, 2), cue('headHit', 0.6, 2)) : cue([...BULLET_HITS, 'bulletFlesh'], 0.8, 2.5, spot === 'groin' ? 4 : 0);
  if (material === 'glass') return cue('glassSmall', 0.7, 2);
  return material === 'wood' ? cue('crate', 0.6, 2, 4) : cue(['bulletImpact', 'ricochet'], 0.5, 3);
}

const CART_ROLLS: SoundName[] = ['cartRoll1', 'cartRoll2', 'cartRoll3'];
const ELEVATOR: Record<Extract<SimEvent, { kind: 'elevator' }>['does'], Cue> = {
  press: cue('elevatorPress', 0.8, 0.5), denied: cue('elevatorDenied', 0.5, 0.1), ding: cue('elevatorDing', 0.6, 0.1), start: cue('elevatorStart', 0.7, 0.5), stop: cue('elevatorStop', 0.7, 0.5),
  run: layered(cue(['elevatorRun1', 'elevatorRun2', 'elevatorRun3'], 0.5, 0.2), seldom(0.4, after(0.3, cue(['elevatorCreak1', 'elevatorCreak2', 'elevatorCreak3', 'elevatorCreak4'], 0.4, 1)))),
  open: cue('elevatorOpen', 0.7, 0.4), close: cue('elevatorClose', 0.7, 0.4), music: cue('elevatorMusic', 0.35, 0.1),
};

export function cueFor(event: SimEvent): Cue | null {
  const { strength } = event;
  switch (event.kind) {
    case 'step': return footstep(event.surface ?? 'floor', 0.18 + 0.3 * force(strength, 5));
    case 'skid': return cue('skid', 0.6 * force(strength, 5), 2);
    case 'jump': return cue('leap', 0.4, 2);
    case 'ladderSlide': return cue('ladderSlide', 0.8, 1.5);
    case 'land': return event.surface === 'crate' ? footstep('crate', 0.7 * force(strength, 5), -4) : layered(cue('land', 0.7 * force(strength, 5), 1.5), footstep(event.surface ?? 'floor', 0.6 * force(strength, 5), -2));
    case 'slam': return layered(cue('land', 1, 1, -7), cue('sandbagBurst', 0.8, 1.5, -6), cue('doorBlast', 0.5, 1, -8), after(0.12, cue('crateBreak', 0.25, 2, -4)));
    case 'swing':
      if (event.weapon === 'sword') return cue(['swordSwing', 'swordSlice'], 0.5, 2, event.round ? -3 : 0);
      if (event.weapon === 'bat' || event.weapon === 'extinguisher') return cue('batSwing', event.attack === 'heavyPunch' ? 0.8 : 0.5, 1.5, event.attack === 'heavyPunch' ? -2 : 1);
      return event.round ? cue('spinSwing', 0.6, 1.5) : SWINGS[event.attack];
    case 'hit': return hitCue(event);
    // it takes him a moment to feel it
    case 'cry': return cue('groinCry', 0.8, 2);
    case 'burst': return layered(cue('crateBreak', 0.8, 1.5, -9), cue('limbTear', 0.8, 1.5, -3), cue('heartCrush', 0.7, 1.5));
    case 'sever': return event.how === 'torn' && event.bone === 'torso' ? TORN_IN_TWO : SEVERED[event.how ?? 'cut'];
    case 'death':
      if (event.how === 'beheaded') return layered(cue(WHEEZES, 0.7, 1.5), cue(SPURTS, 0.8, 2), after(0.4, cue(SPURTS, 0.5, 2, -2)));
      if (event.how === 'headshot') return layered(cue(SPURTS, 0.6, 2), seldom(0.35, after(0.1, cue(QUIET_DEATHS, 0.4, 2))));
      return after(0.08, cue([...QUIET_DEATHS, ...GARGLES, ...SCREAMS], 0.5, 2));
    // nobody should wait for it
    case 'plummet': return layered(seldom(0.01, cue('wilhelm', 0.7, 0.2)), seldom(0.2, cue(SCREAMS, 0.35, 2)));
    case 'gore': return GORE[event.what];
    case 'bleed': return null;
    case 'smoke': return event.blown ? cue('breath', 0.8, 1) : null;
    case 'idle': return IDLING[event.does];
    case 'kit': return KIT[event.does];
    case 'bulletTime': return cue(event.does === 'slow' ? 'slowDown' : 'speedUp', 0.8, 0.3);
    case 'revived': return cue(HALLELUJAHS, 1, 0.1);
    case 'explosion': return layered(cue('explosion', 1, 1), cue('doorBlast', 0.7, 1, -6));
    case 'pills': return { open: cue('medicineOpen', 0.8, 1), take: cue('pillsRattle', 0.8, 1.5), swallow: cue('pillsTake', 1, 1) }[event.does];
    case 'elevator': return ELEVATOR[event.does];
    case 'cart': return event.does === 'ram' ? layered(cue('tankFlesh1', 0.8, 1.5, 4), cue('bodySlam', 0.7, 1.5), cue(CART_ROLLS, 0.6, 1, 3)) : cue(CART_ROLLS, 0.5 * force(strength, 5), 1);
    case 'escalator': return event.does === 'hum' ? cue('escalatorRun', 0.3, 0.2) : layered(cue('powerDown', 0.7, 0.5, -4), cue('machineBreak', 0.7, 1, 2));
    case 'grenade': return event.does === 'bounce' ? cue('grenadeDrop', force(strength, 4), 2) : event.does === 'pin' ? layered(cue('grenadePin', 1, 0.5), after(0.1, cue('fuse', 0.7, 0.2))) : event.does === 'take' ? cue('gunPickup', 0.7, 1.5, 3) : cue('batSwing', 0.4, 1.5, 4);
    case 'hoop': return event.does === 'basket' ? cue('netSwish', 0.8, 1) : cue('hoopClang', 0.5 * force(event.strength, 5), 1.5);
    case 'foam':
    case 'hat': return null;
    case 'stab': return event.out ? layered(cue(['stabOut', 'swordSlice'], 0.6, 1.5, -3), cue(SPURTS, 0.6, 2)) : layered(cue('stabIn', 1, 1.5), cue('bulletFlesh', 0.5, 1.5, -5));
    case 'rack': return event.bolt ? cue('sniperBolt', 0.8, 0.8) : cue('shotgunPump', 0.7, 0.8);
    case 'laser': return cue('laserOn', 0.7, 0.5);
    case 'shot': return SHOTS[event.weapon as GunKind];
    case 'impact': return impactCue(event.material, event.spot);
    case 'thud': return (event.item ? DROPPED[event.item] : THUDS[event.material])(strength);
    case 'door': return doorCue(event);
    case 'clash': return cue('swordClash', 0.9, 2);
    case 'doorFall': return cue('doorFall', 1, 1);
    case 'whipcrack': return cue('rugSnap', 0.9, 1.5);
    case 'smash': return SPLINTERS;
    case 'wreck': return wreckCue(event);
    case 'chip': return chipCue(event);
    case 'fire': return event.what === 'catch' ? cue('fireCatch', 0.9, 1) : cue('fireCrackle', 0.4, 1.5);
    case 'shed': return event.shorting ? SHORTING : SHEDDING[event.what];
    case 'lampOn': return cue('lampOn', 0.6, 1);
    case 'print': return cue('printer', 0.35, 0.5);
    case 'shatter': return layered(cue('glassBreak', 0.9, 1.5), after(0.1, cue('glassRain', 0.6, 1.5)));
    case 'pickup': return PICKUPS[event.item];
    // it is heard when it reaches the floor
    case 'drop': return null;
  }
}
