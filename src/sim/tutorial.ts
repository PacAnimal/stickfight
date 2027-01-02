import { Box } from 'planck';
import { glassHit } from './glass.ts';
import type { Point } from './ragdoll.ts';
import type { Simulation } from './simulation.ts';

export type Lesson = 'move' | 'jump' | 'fight' | 'grenade' | 'pills' | 'noise';

const LESSONS: Record<Lesson, string[]> = {
  move: ['Use ← → to move'],
  jump: ['Press ↑ to jump'],
  fight: ['A quick punch', 'S heavy punch', 'D fast kick', 'F heavy kick'],
  grenade: ['Hold G to pull the pin', 'let go to throw'],
  pills: ['Press B to take a painkiller'],
  noise: ['Noise Meter', 'Making noise alerts enemies'],
};
// how big the letters are, in metres: a line, and a letter across
export const LETTERING = { line: 0.3, letter: 0.13 };
// where the first ones hang, from where he starts: over the arrow, over the first crate and before the first of them
const FIRST: [lesson: Lesson, x: number, height: number][] = [['move', 1.6, 2.5], ['jump', 5.4, 1.9], ['fight', 8.2, 2.6]];
// the others come over his head as it happens, and the noise one only for more than footsteps
const OVERHEAD = 2.3, NOISY = 3;
// seen from this far, and once he has been further off than that it is over
const SEEN = 9;
const FADING_SECONDS = 0.5;
// one that is less to look at than this is not there to be hit
const CLEAR = 0.6;
const BOB = { height: 0.05, speed: 1.6 };

export interface Sign { lesson: Lesson; lines: string[]; at: Point; width: number; height: number; opacity: number; broken: boolean; points: 'meter' | null }
interface Posted extends Sign { x: number; y: number; outline: Box; done: boolean }

// What to press, in glass letters hanging about the start of a level, and the first time he has something new. Each breaks when hit.
export class Tutorial {
  private readonly posted: Posted[] = [];
  private time = 0;

  constructor(sim: Simulation) {
    const { x } = sim.stickman.ragdoll.centre();
    for (const [lesson, along, height] of FIRST) this.post(lesson, x + along, sim.floorAt(x + along, height + 2) + height);
  }

  get signs(): readonly Sign[] {
    return this.posted;
  }

  update(sim: Simulation, seconds: number): void {
    const { stickman, noise } = sim, here = stickman.ragdoll.centre();
    this.time += seconds;
    const overhead = (lesson: Lesson): void => {
      if (!this.posted.some(sign => sign.lesson === lesson)) this.post(lesson, here.x, stickman.ragdoll.floor().height + OVERHEAD);
    };
    if (stickman.grenades > 0) overhead('grenade');
    if (stickman.painkillers > 0) overhead('pills');
    if (noise > NOISY) overhead('noise');
    for (const sign of this.posted) {
      const off = Math.hypot(sign.x - here.x, sign.y - here.y);
      sign.done ||= sign.opacity > 0 && off > SEEN;
      const wanted = !sign.done && !sign.broken && off < SEEN;
      sign.opacity = Math.max(0, Math.min(1, sign.opacity + (wanted ? 1 : -1) * seconds / FADING_SECONDS));
      sign.at = { x: sign.x, y: sign.y + Math.sin(this.time * BOB.speed + sign.x) * BOB.height };
      const hit = sign.opacity > CLEAR ? glassHit(sim, sign.outline, sign.at) : null;
      if (!hit) continue;
      sign.broken = true;
      sign.opacity = 0;
      sim.emit({ kind: 'shatter', x: hit.at.x, y: hit.at.y, strength: hit.strength, direction: hit.direction, middle: sign.at, sign: { width: sign.width, height: sign.height } });
    }
  }

  // higher and higher until it is clear of those that are up
  private post(lesson: Lesson, x: number, low: number): void {
    const lines = LESSONS[lesson], width = Math.max(...lines.map(line => line.length)) * LETTERING.letter, height = lines.length * LETTERING.line;
    const clear = (y: number): boolean => this.posted.every(other => other.broken || other.done || Math.abs(other.x - x) > (other.width + width) / 2 || Math.abs(other.y - y) > (other.height + height) / 2 + BOB.height * 2);
    let y = low;
    while (!clear(y)) y += LETTERING.line;
    this.posted.push({ lesson, lines, x, y, at: { x, y }, width, height, opacity: 0, broken: false, done: false, points: lesson === 'noise' ? 'meter' : null, outline: new Box(width / 2, height / 2) });
  }
}
