import type { SimEvent } from '../sim/events.ts';
import { GRENADE, type Grenade } from '../sim/grenade.ts';
import type { Point } from '../sim/ragdoll.ts';
import { Brush, type Paint } from './brush.ts';

export const EXPLOSION_SECONDS = 1.7;
export const OLIVE = 0x5f7a3a;
const FLASH_SECONDS = 0.09, FIRE_SECONDS = 0.45, SPARK_SECONDS = 0.55;
const FLAMES = [0xffe45a, 0xff9a1f, 0xe8501a, 0x5a3a30];

const scatter = (i: number, by: number): number => Math.abs(Math.sin((i + 1) * by) * 43758.5) % 1;
const faint = ({ paints }: Brush, opacity: number): Paint[] => paints.map(paint => ({ ...paint, opacity }));

// at is where it shows, which is not where it is once he turns
export function grenadeArt({ live, burnt, body }: Grenade, at: Point = body.getPosition()): Paint[] {
  const r = GRENADE.radius, brush = new Brush(at, body.getAngle());
  brush.round(0, 0, r, OLIVE, 0x000000, r * 1.25).line([[-r * 0.9, 0], [r * 0.9, 0]], 0x2f3f1c, 1).box(-r * 0.35, r * 1.1, r * 0.35, r * 1.7, 0x8d989f, 0x000000, 1);
  if (!live) return brush.round(r * 0.75, r * 1.5, r * 0.4, 0xd8c060, 0x000000).paints;
  // quicker and quicker
  if (Math.sin(burnt * burnt * 9) > 0) brush.round(0, 0, r * 0.5, 0xff3020, null);
  const frame = Math.floor(burnt * 40);
  for (let i = 0; i < 6; i++) {
    const angle = scatter(frame + i, 12.99) * Math.PI, far = r * (1.8 + 2.6 * scatter(frame + i, 78.23));
    brush.line([[Math.cos(angle) * r * 0.5, r * 1.7], [Math.cos(angle) * far, r * 1.7 + Math.sin(angle) * far]], i % 2 ? 0xffc020 : 0xff7a10, 2);
  }
  return brush.paints;
}

export function explosion(event: SimEvent, time: number): Paint[] {
  if (event.kind !== 'explosion' || time > EXPLOSION_SECONDS) return [];
  const paints: Paint[] = [], add = (opacity: number, draw: (brush: Brush) => void): void => {
    const brush = new Brush(event);
    draw(brush);
    paints.push(...faint(brush, opacity));
  };
  const age = time / EXPLOSION_SECONDS, spread = 1 - (1 - age) ** 5;
  for (let i = 0; i < 18; i++) {
    const angle = scatter(i, 12.99) * Math.PI, far = 1.6 * scatter(i, 37.72) * spread;
    add(0.55 * (1 - age), brush => brush.round(Math.cos(angle) * far, 0.1 + Math.sin(angle) * far * 0.7 + age * 0.9, 0.14 + 0.4 * spread * (0.5 + scatter(i, 78.23) / 2), i % 3 ? 0x777777 : 0x555555, null));
  }
  if (time < FIRE_SECONDS) for (let i = 0; i < 20; i++) {
    const t = time / FIRE_SECONDS, out = 1 - (1 - t) ** 3, angle = scatter(i, 45.16) * Math.PI * 2, far = 1.15 * scatter(i, 93.98) * out;
    add(1 - t * t, brush => brush.round(Math.cos(angle) * far, Math.max(0, Math.sin(angle) * far) + 0.1, (0.2 + 0.28 * scatter(i, 26.65)) * (0.4 + out) * (1 - t / 2), FLAMES[Math.min(3, Math.floor(t * 3 + scatter(i, 61.7)))]!, null));
  }
  if (time < SPARK_SECONDS) for (let i = 0; i < 22; i++) {
    const angle = Math.PI * (0.04 + 0.92 * scatter(i, 71.3)), speed = 5 + 6 * scatter(i, 19.1), at = (t: number): readonly [number, number] => [Math.cos(angle) * speed * t, Math.max(0, Math.sin(angle) * speed * t - 8 * t * t)];
    add(1 - time / SPARK_SECONDS, brush => brush.line([at(Math.max(0, time - 0.05)), at(time)], i % 2 ? 0xff9a1f : 0x333333, 3));
  }
  if (time < FLASH_SECONDS) add(1 - time / FLASH_SECONDS / 2, brush => brush.shape(Array.from({ length: 24 }, (_, i) => {
    const far = i % 2 ? 0.8 : 1.5 + 0.9 * scatter(i, 33.3), angle = i * Math.PI / 12;
    return [Math.cos(angle) * far, Math.sin(angle) * far] as const;
  }), 0xffffd0, null));
  return paints;
}
