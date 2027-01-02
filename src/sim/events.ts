import type { Body } from 'planck';
import type { AttackKind, Spot } from './attacks.ts';
import type { ItemKind } from './items.ts';
import type { Point } from './ragdoll.ts';
import type { DecorKind, PartKind, Shed } from './scenery.ts';
import type { BoneName } from './skeleton.ts';

export type Gore = 'pierce' | 'withdraw' | 'heartbeat' | 'crush' | 'slap' | 'snap' | 'clank' | 'inflate' | 'flick' | 'pulp' | 'thud';
// in his hands, or by something blunt
export type Severing = 'torn' | 'knocked';
export type Material = 'concrete' | 'wood' | 'leather' | 'rubber' | 'steel' | 'brass' | 'glass' | 'flesh';
// what it sounds like to walk there
export type Surface = 'floor' | 'carpet' | 'parquet' | 'tiles' | 'grating' | 'street' | 'wet' | 'stairs' | 'rung' | 'crate';

// What just happened, for sounds and effects. Strength is the speed of the impact in m/s.
export type SimEvent = Point & { strength: number } & (
  | { kind: 'step' | 'land'; material: Material; surface?: Surface }
  // he comes down on a crowd, and the floor gives
  | { kind: 'slam' }
  | { kind: 'impact' | 'thud'; material: Material; spot?: Spot; item?: ItemKind }
  | { kind: 'jump' | 'skid' | 'cry' | 'ladderSlide' | 'laser' }
  | { kind: 'rack'; bolt?: boolean }
  // bleed is a spurt, from a stump or, when it sprays that way in m/s, a nose
  // a blade unless it says otherwise
  | { kind: 'sever'; bone: BoneName; how?: Severing }
  // what is heard of a finishing move, the blood comes with it
  | { kind: 'gore'; what: Gore }
  // nothing left of a head
  | { kind: 'burst' }
  | { kind: 'death'; how: 'beheaded' | 'headshot' | 'other' }
  // knocked off something high
  | { kind: 'plummet' }
  | { kind: 'bleed'; spray?: Point }
  // a blade through somebody, and which way the blood goes
  | { kind: 'stab'; direction: number; out: boolean }
  | { kind: 'swing'; attack: AttackKind; weapon: ItemKind | null; round: boolean }
  | { kind: 'hit'; attack: AttackKind; weapon: ItemKind | null; material: Material; thrown: boolean; combo?: string; spot?: Spot; clonks?: true }
  // blade against blade
  | { kind: 'clash' }
  // others are the rest of a load of shot
  | { kind: 'shot'; weapon: ItemKind; to: Point; others: Point[] }
  // torn is off its hinges, blasted is by a load of shot
  | { kind: 'door'; open: boolean; kicked: boolean; torn?: true; blasted?: true; direction?: number }
  | { kind: 'pickup' | 'drop'; item: ItemKind }
  // a door flat on the floor, off its hinges
  | { kind: 'doorFall'; way: number }
  // a crate to pieces, from its middle
  | { kind: 'smash'; direction: number; size: number; angle: number }
  // something that stood there for show, or a window, from its middle, and the weapon that did it
  | { kind: 'wreck'; what: DecorKind | PartKind | 'pane' | 'cart'; by?: ItemKind; direction: number; width: number; height: number; serial: number }
  // bits of it as it is hit, and whether something larger came off
  | { kind: 'chip'; what: DecorKind | 'crate' | 'cart'; by?: ItemKind; off: boolean; direction: number; width: number; height: number; serial: number }
  // something catches fire, or has not gone out yet
  | { kind: 'fire'; what: 'catch' | 'crackle' }
  // what comes out of it as it is hit, from its middle, whether it breaks or not
  | { kind: 'shed'; what: Shed; direction: number; width: number; height: number; serial: number; shorting?: true }
  // a lamp comes on, and a printer gets to work
  | { kind: 'lampOn' | 'print' }
  // somebody shaken like a carpet, as the wave gets to his feet
  | { kind: 'whipcrack' }
  // off a hot barrel, and how fast it drifts
  | { kind: 'smoke'; drift: Point; blown: boolean }
  // what he gets up to with nobody about
  | { kind: 'idle'; does: 'light' | 'spin' | 'snore' | 'strum' | 'knock' | 'found' | 'wear' }
  // somebody patching himself up
  // a ball through it, or off the ring
  | { kind: 'hoop'; does: 'basket' | 'rim' }
  | { kind: 'explosion' }
  | { kind: 'bulletTime'; does: 'slow' | 'fast' }
  // he gets another go
  | { kind: 'revived' }
  | { kind: 'grenade'; does: 'take' | 'pin' | 'throw' | 'bounce' }
  | { kind: 'elevator'; does: 'press' | 'denied' | 'start' | 'run' | 'stop' | 'ding' | 'open' | 'close' | 'music' }
  // it goes on rattling as it rolls, and stairs that move hum until somebody stops them
  | { kind: 'cart'; does: 'roll' | 'ram' }
  | { kind: 'escalator'; does: 'hum' | 'halt' }
  | { kind: 'pills'; does: 'open' | 'take' | 'swallow' }
  | { kind: 'kit'; does: 'open' | 'rummage' | 'done' }
  // out of a punctured extinguisher, and how fast it goes
  | { kind: 'foam'; drift: Point }
  // off his head, at this speed
  | { kind: 'hat' }
  // an arrow, which way it pointed, radians, and which way the pieces go
  | { kind: 'shatter'; direction: number; middle: Point; angle?: number; sign?: { width: number; height: number } }
);

export const madeOf = (body: Body, material: Material): void => body.setUserData({ material });
export const materialOf = (body: Body): Material | null => (body.getUserData() as { material: Material } | null)?.material ?? null;
