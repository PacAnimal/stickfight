import { PIPE_KINDS, PIPES, isWired, type PipeKind, type Run } from './piping.ts';
import type { DecorKind } from './scenery.ts';

// What a building runs on. The same pipes and cables go through every room and up through every floor, in the same order under the ceiling,
// and whatever needs them has them brought down to it.

interface Span { from: number; to: number }
interface Room extends Span { y: number; top: number }
interface Storey extends Room { mains: Map<PipeKind, number> }
export interface Consumer { kind: DecorKind; x: number; top: number }

const UNDER_CEILING = { below: 0.1, apart: 0.05, lowest: 2.42 };
// beside each other on their way up, and how far that is from doors and ladders
const RISER = { apart: 0.06, clear: 0.45, wall: 0.6 };
// where it goes in, from the middle, and how far down behind the front of it
const FED: Partial<Record<DecorKind, { by: 'power' | 'water'; at: number[]; behind: number }>> = {
  fusebox: { by: 'power', at: [0], behind: 0 }, junction: { by: 'power', at: [0], behind: 0 }, transformer: { by: 'power', at: [-0.3, 0.3], behind: 0.3 }, machine: { by: 'power', at: [0.37], behind: 0.4 },
  pipes: { by: 'water', at: [-0.5, 0.5], behind: 0.12 }, pump: { by: 'water', at: [0.3], behind: 0.4 }, shower: { by: 'water', at: [0.3], behind: 0.3 },
};
export const feedOf = (kind: DecorKind): 'power' | 'water' | null => FED[kind]?.by ?? null;

// thin enough to fit in every building there is
const SUPPLIES = PIPE_KINDS.filter(kind => isWired(kind) && kind !== 'telephone' && PIPES[kind].radius < 0.08);
const WATER = PIPE_KINDS.filter(kind => !isWired(kind) && PIPES[kind].radius < 0.1);

export class Services {
  private storeys: Storey[] = [];
  // from the ceiling down, water first and power last
  private readonly kinds: PipeKind[];
  private readonly oneOf: <T>(choices: readonly T[]) => T;

  constructor(oneOf: <T>(choices: readonly T[]) => T, piped: boolean, more: number) {
    this.oneOf = oneOf;
    const power = oneOf(SUPPLIES);
    this.kinds = piped ? [oneOf(WATER), power] : [power];
    for (let i = 0; piped && i < more; i++) this.kinds.splice(-1, 0, this.another());
  }

  // one of them stays outside from here on, and something else comes in
  renew(): void {
    if (this.kinds.length > 2) this.kinds.splice(1, 1, this.another());
  }

  // floors that have not been served before. blocked is what nothing can go up past on a floor
  serve(rooms: readonly Room[], blocked: (storey: Room) => Span[], consumers: readonly Consumer[]): Run[] {
    const fresh = storeysOf(rooms).map(room => ({ ...room, mains: this.under(room) })), runs: Run[] = [];
    this.storeys.push(...fresh);
    for (const { from, to, mains } of fresh) for (const [kind, y] of mains) runs.push({ kind, points: [{ x: from, y }, { x: to, y }] });
    for (const low of this.storeys) for (const high of this.above(low)) if (fresh.includes(low) || fresh.includes(high)) runs.push(...this.risers(low, high, blocked));
    for (const { kind, x, top } of consumers) {
      const { by, at, behind } = FED[kind]!, storey = fresh.find(room => x > room.from && x < room.to && top > room.y && top < room.top);
      const lane = storey && [...storey.mains].find(([main]) => main === (by === 'power' ? this.kinds.at(-1) : this.kinds[0]));
      if (lane) for (const off of at) runs.push({ kind: lane[0], points: [{ x: x + off, y: top - behind }, { x: x + off, y: lane[1] }] });
    }
    return runs;
  }

  // as many as there is room for over his head, but always the power
  private under({ y, top }: Room): Map<PipeKind, number> {
    const mains = new Map<PipeKind, number>(), power = this.kinds.at(-1)!, tall = (kind: PipeKind): number => PIPES[kind].radius * 2;
    let high = top - UNDER_CEILING.below;
    for (const kind of this.kinds) {
      const spare = kind === power ? 0 : tall(power) + UNDER_CEILING.apart;
      if (kind !== power && high - tall(kind) - spare < y + UNDER_CEILING.lowest - 1e-6) continue;
      mains.set(kind, high - PIPES[kind].radius);
      high -= tall(kind) + UNDER_CEILING.apart;
    }
    return mains;
  }

  // the next floor up, with nothing but slab or rock between them. there may be two houses on top of one tunnel
  private above(low: Storey): Storey[] {
    const over = this.storeys.filter(high => high.y >= low.top && overlap(low, high) > 0), next = Math.min(...over.map(({ y }) => y));
    return over.filter(({ y }) => y === next);
  }

  // all of them side by side, right over the ones below if they can be
  private risers(low: Storey, high: Storey, blocked: (storey: Room) => Span[]): Run[] {
    const kinds = [...low.mains.keys()].filter(kind => high.mains.has(kind)), wide = kinds.reduce((sum, kind) => sum + PIPES[kind].radius * 2 + RISER.apart, 0);
    const from = Math.max(low.from, high.from) + RISER.wall, to = Math.min(low.to, high.to) - RISER.wall - wide, tower = this.storeys.filter(one => overlap(one, high) > 0);
    // the same place on every floor, or else wherever it works on this one
    const left = clear(from, to, wide, tower.flatMap(blocked)) ?? clear(from, to, wide, blocked(high));
    if (left === null) return [];
    let x = left;
    return kinds.map(kind => {
      const { radius } = PIPES[kind], at = x + radius;
      x += radius * 2 + RISER.apart;
      return { kind, points: [{ x: at, y: low.mains.get(kind)! }, { x: at, y: high.mains.get(kind)! }] };
    });
  }

  private another(): PipeKind {
    return this.oneOf(PIPE_KINDS.filter(kind => !this.kinds.includes(kind)));
  }
}

const overlap = (a: Span, b: Span): number => Math.min(a.to, b.to) - Math.max(a.from, b.from) - 2 * RISER.wall;
const clear = (from: number, to: number, wide: number, others: Span[]): number | null => {
  for (let x = from; x <= to; x += 0.1) if (others.every(other => x + wide <= other.from - RISER.clear || x >= other.to + RISER.clear)) return x;
  return null;
};

// rooms next to each other are one floor, also across a bridge
function storeysOf(rooms: readonly Room[]): Room[] {
  const storeys: Room[] = [];
  for (const { from, to, y, top } of [...rooms].sort((a, b) => a.y - b.y || a.top - b.top || a.from - b.from)) {
    const last = storeys.at(-1);
    if (last && last.y === y && last.top === top && from - last.to < 0.2) last.to = Math.max(last.to, to);
    else storeys.push({ from, to, y, top });
  }
  return storeys;
}
