import type { Material, SimEvent } from '../sim/events.ts';

export const SOUNDS = [
  'stepFloor1', 'stepFloor2', 'stepWood', 'jump', 'land', 'punchSwing', 'kickSwing', 'punchHit1', 'punchHit2', 'kickHit',
  'swordSwing', 'swordHit', 'swordPickup', 'gunPickup', 'weaponDrop', 'gunshot', 'casing', 'bulletImpact', 'doorOpen', 'doorShut', 'crate', 'ball',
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
  brass: s => cue('casing', 0.45 * force(s, 4), 3, 2),
};

export function cueFor(event: SimEvent): Cue | null {
  const { strength } = event;
  switch (event.kind) {
    case 'step': return cue(event.material === 'wood' ? 'stepWood' : ['stepFloor1', 'stepFloor2'], 0.18 + 0.3 * force(strength, 5), 2);
    case 'jump': return cue('jump', 0.35, 2);
    case 'land': return cue(event.material === 'wood' ? 'stepWood' : 'land', 0.7 * force(strength, 5), 1.5, event.material === 'wood' ? -4 : 0);
    case 'swing':
      if (event.weapon === 'sword') return cue('swordSwing', 0.5, 2);
      return event.attack === 'punch' ? cue('punchSwing', 0.4, 2) : event.attack === 'uppercut' ? cue('punchSwing', 0.5, 1.5, -3)
        : cue('kickSwing', 0.6, 1.5, event.attack === 'flyingKick' ? -3 : 0);
    case 'hit':
      if (event.weapon === 'sword') return cue('swordHit', 0.6, 2);
      if (event.attack === 'punch') return cue(['punchHit1', 'punchHit2'], 0.8, 2);
      return event.attack === 'uppercut' ? cue('punchHit2', 0.9, 1.5, -3) : cue('kickHit', 1, 1.5, event.attack === 'flyingKick' ? -3 : 0);
    case 'shot': return cue('gunshot', 0.8, 0.8);
    case 'impact': return event.material === 'wood' ? cue('crate', 0.6, 2, 4) : cue('bulletImpact', 0.5, 3);
    case 'thud': return THUDS[event.material](strength);
    case 'door': return cue(event.open ? 'doorOpen' : 'doorShut', 0.7, 1.5);
    case 'pickup': return cue(event.item === 'sword' ? 'swordPickup' : 'gunPickup', 0.6, 1);
    // it is heard when it reaches the floor
    case 'drop': return null;
  }
}
