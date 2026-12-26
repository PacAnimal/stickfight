import type { Point } from '../sim/ragdoll.ts';

// What the world looks like, as shapes in metres. A shape is filled, outlined, or both.
export interface Paint { points: Point[]; fill?: number; line?: number; width?: number; opacity?: number; open?: true }

export const BLACK = 0x000000, WHITE = 0xffffff, GREY = 0x999999, PALE = 0xdddddd, WATER = 0xbfe3f2, LEAF = 0x3f8f4f, GLOW = 0xfff2b0;

export const shaded = (colour: number, by: number): number => [16, 8, 0].reduce((sum, shift) => sum + (Math.round((colour >> shift & 255) * by) << shift), 0);

export type Corner = readonly [x: number, y: number];
// no line, no outline. draws around a point, leaning over with whatever it draws
export class Brush {
  readonly paints: Paint[] = [];
  private readonly at: Point;
  private readonly angle: number;

  constructor(at: Point, angle = 0) {
    this.at = at;
    this.angle = angle;
  }

  shape(corners: readonly Corner[], fill: number, line: number | null = BLACK, width = 1.5): this {
    this.paints.push({ points: corners.map(corner => this.place(corner)), fill, ...(line !== null && { line, width }) });
    return this;
  }

  box(left: number, low: number, right: number, high: number, fill: number, line: number | null = BLACK, width = 1.5): this {
    return this.shape([[left, low], [right, low], [right, high], [left, high]], fill, line, width);
  }

  round(x: number, y: number, radius: number, fill: number, line: number | null = BLACK, tall = radius): this {
    return this.shape(Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * Math.PI / 8) * radius, y + Math.sin(i * Math.PI / 8) * tall] as const), fill, line);
  }

  line(corners: readonly Corner[], line: number = BLACK, width = 1.5): this {
    this.paints.push({ points: corners.map(corner => this.place(corner)), line, width, open: true });
    return this;
  }

  private place([x, y]: Corner): Point {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    return { x: this.at.x + x * c - y * s, y: this.at.y + x * s + y * c };
  }
}
