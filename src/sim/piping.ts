import type { Point } from './ragdoll.ts';

// half as thick as it is. a bullet lets out steam or sparks
interface Pipe { radius: number; wired?: true }
// What runs along the ceilings and from floor to floor. How each of them looks is in render/piping.ts.
export const PIPES = {
  copper: { radius: 0.045 },
  copperPair: { radius: 0.085 },
  steel: { radius: 0.085 },
  lagged: { radius: 0.12 },
  duct: { radius: 0.17 },
  spiral: { radius: 0.14 },
  gas: { radius: 0.055 },
  water: { radius: 0.065 },
  sewer: { radius: 0.14 },
  sprinkler: { radius: 0.05 },
  chemical: { radius: 0.075 },
  coolant: { radius: 0.08 },
  rusty: { radius: 0.1 },
  plastic: { radius: 0.055 },
  corrugated: { radius: 0.09 },
  riveted: { radius: 0.155 },
  glass: { radius: 0.075 },
  conduit: { radius: 0.03, wired: true },
  tray: { radius: 0.11, wired: true },
  bundle: { radius: 0.07, wired: true },
  heavy: { radius: 0.05, wired: true },
  armoured: { radius: 0.045, wired: true },
  telephone: { radius: 0.05, wired: true },
  busbar: { radius: 0.09, wired: true },
  highVoltage: { radius: 0.06, wired: true },
} satisfies Record<string, Pipe>;
export type PipeKind = keyof typeof PIPES;
export const PIPE_KINDS = Object.keys(PIPES) as PipeKind[];
export const isWired = (kind: PipeKind): boolean => 'wired' in PIPES[kind];

// from corner to corner, every piece of it level or upright
export interface Run { kind: PipeKind; points: Point[] }

// where a bullet goes through it first
export function holeIn({ kind, points }: Run, from: Point, to: Point): Point | null {
  const { radius } = PIPES[kind], holes = points.slice(1).flatMap((b, i) => {
    const a = points[i]!, upright = a.x === b.x, [along, across] = upright ? ['y', 'x'] as const : ['x', 'y'] as const, way = to[across] - from[across], share = (a[across] - from[across]) / way;
    const at = from[along] + (to[along] - from[along]) * share;
    if (!(share >= 0 && share <= 1) || at < Math.min(a[along], b[along]) - radius || at > Math.max(a[along], b[along]) + radius) return [];
    return [{ share, at: upright ? { x: a.x, y: at } : { x: at, y: a.y } }];
  });
  return holes.sort((a, b) => a.share - b.share)[0]?.at ?? null;
}
