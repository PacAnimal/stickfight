import type { AttackKind } from './attacks.ts';
import type { Door } from './items.ts';
import { MAX_HEALTH, NO_INPUT, type Input, type Stickman } from './stickman.ts';

const NOTICE_DISTANCE = 2.4;
const REACH = 1.1;
const DOOR_DISTANCE = 0.8;
// too close to tell which way to turn
export const ON_TOP = 0.2;
// two quick ones, a kick, then the big one
const COMBO: { attack: AttackKind; rest: number }[] = [
  { attack: 'lightPunch', rest: 0.55 }, { attack: 'lightPunch', rest: 0.8 }, { attack: 'lightKick', rest: 1 }, { attack: 'heavyPunch', rest: 0.9 }, { attack: 'heavyKick', rest: 1.8 },
];
// with an arm gone
const KICK_INSTEAD: Record<AttackKind, AttackKind> = { lightPunch: 'lightKick', heavyPunch: 'heavyKick', lightKick: 'lightKick', heavyKick: 'heavyKick' };
const FIRST_REST = 0.5;
const FLOORED_SECONDS = 0.5;
export const STOMPING_DISTANCE = 0.5;
// where they wait for their turn, and where they stop running
const CIRCLING_DISTANCE = 1.9;
const RUN_UP = 2.6;

// Plays an enemy by pressing the same keys a person has.
export class Fighter {
  // the first one waits to be found, later ones come looking
  private alert: boolean;
  private rest: number;
  private blows = 0;
  private falls = 0;
  private floored = 0;
  // once every time he is down
  private stomped = false;

  private readonly runs: boolean;
  // how long he hesitates between blows, 1 is a fair fight
  private readonly caution: number;

  constructor(alert: boolean, runs = false, caution = 1) {
    this.alert = alert;
    this.runs = runs;
    this.caution = caution;
    this.rest = FIRST_REST * caution;
  }

  think(self: Stickman, foe: Stickman, doors: readonly Door[], dt: number, turn = true): Input {
    const { x } = self.ragdoll.centre(), gap = foe.ragdoll.centre().x - x, side = Math.sign(gap);
    const shut = doors.find(d => !d.open && (d.x - x) * side > 0 && Math.abs(d.x - x) < Math.abs(gap));
    this.alert ||= self.health < MAX_HEALTH || (!shut && Math.abs(gap) < NOTICE_DISTANCE);
    if (self.action === 'down') return this.getUp(self, dt);
    if (foe.action !== 'down') this.stomped = false;
    if (this.alert && turn && !shut && !self.helpless && foe.floored && !foe.dead && !this.stomped) return this.stomp(self, gap);
    if (!this.alert || self.helpless || foe.helpless) {
      this.rest = Math.max(this.rest, FIRST_REST * this.caution);
      return NO_INPUT;
    }
    this.rest -= dt;
    const input = { ...NO_INPUT };
    if (self.running !== (this.runs && Math.abs(gap) > RUN_UP)) input.run = true;
    if (shut && Math.abs(shut.x - x) < DOOR_DISTANCE) input.interact = true;
    else if (Math.abs(gap) > (turn ? REACH : CIRCLING_DISTANCE) || (self.ragdoll.facing !== side && Math.abs(gap) > ON_TOP)) input[side > 0 ? 'right' : 'left'] = true;
    else if (turn && this.rest <= 0) {
      const { attack, rest } = COMBO[this.blows++ % COMBO.length]!;
      input[self.armless ? KICK_INSTEAD[attack] : attack] = true;
      this.rest = rest * this.caution;
    }
    return input;
  }

  // goes up to him, and puts his foot down
  private stomp(self: Stickman, gap: number): Input {
    const input = { ...NO_INPUT }, side = Math.sign(gap);
    if (Math.abs(gap) > STOMPING_DISTANCE || (self.ragdoll.facing !== side && Math.abs(gap) > ON_TOP)) input[side > 0 ? 'right' : 'left'] = true;
    else input.heavyKick = this.stomped = true;
    return input;
  }

  // lies there a moment, then a different way each time
  private getUp({ ragdoll }: Stickman, dt: number): Input {
    this.floored = ragdoll.lying ? this.floored + dt : 0;
    if (this.floored < FLOORED_SECONDS) return NO_INPUT;
    this.floored = 0;
    return { ...NO_INPUT, [(['right', 'up', 'left'] as const)[this.falls++ % 3]!]: true };
  }
}
