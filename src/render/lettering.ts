// The title in fat, leaning letters with flared ends, and the small print in arcade pixels. Drawn here, not from a font file.

interface Glyph { width: number; path: string }

// upright, 100 high, y down
const GLYPHS: Record<string, Glyph> = {
  S: { width: 74, path: 'M72 0 L69 35 Q55 24 42 25 Q34 26 35 32 Q37 38 54 44 Q75 52 74 70 Q71 98 38 100 Q22 100 14 95 L0 103 L3 61 Q18 75 32 76 Q42 76 41 69 Q40 62 24 56 Q2 48 3 29 Q6 3 36 2 Q50 1 58 7 Z' },
  T: { width: 80, path: 'M0 3 Q38 10 83 -3 L78 35 Q67 26 54 27 Q51 62 59 97 L22 101 Q30 60 27 29 Q12 30 2 41 Z' },
  I: { width: 40, path: 'M1 4 L40 0 Q32 50 41 96 L0 101 Q9 50 1 4 Z' },
  C: { width: 74, path: 'M73 -1 L70 38 Q58 26 47 28 Q32 31 32 51 Q33 72 48 73 Q60 72 75 59 L68 94 Q52 102 36 100 Q1 95 1 52 Q2 5 38 2 Q52 1 60 7 Z' },
  K: { width: 84, path: 'M1 4 L37 0 Q32 20 33 38 Q46 22 49 2 L87 -3 Q76 28 57 46 Q67 76 92 95 L52 103 Q40 84 33 62 Q32 80 38 96 L0 101 Q9 50 1 4 Z' },
  F: { width: 70, path: 'M1 4 Q38 8 77 -3 L72 35 Q54 26 34 28 L34 42 Q48 43 62 37 L59 70 Q46 63 34 65 Q34 82 40 96 L0 101 Q9 50 1 4 Z' },
  G: { width: 80, path: 'M74 -1 L71 36 Q58 26 47 28 Q32 31 32 51 Q33 74 48 75 L49 63 L39 65 L41 45 L82 41 Q75 66 80 93 Q58 101 36 100 Q1 95 1 52 Q2 5 38 2 Q53 1 61 7 Z' },
  H: { width: 86, path: 'M1 4 L37 0 Q33 20 33 37 L53 36 Q53 18 48 4 L86 -1 Q77 50 88 96 L49 101 Q53 82 53 64 L33 65 Q33 82 39 96 L0 101 Q9 50 1 4 Z' },
};

const LEAN = 0.2;
const GAP = 13;
// how thick the outlines are around the letters, the widest first
const OUTLINES = [{ width: 25, colour: '#1b2f9e' }, { width: 17, colour: '#ffffff' }, { width: 11, colour: '#3a0508' }];
const DEPTH = { x: 5, y: 9, colour: '#0a1040' };
export const FIRE: [at: number, colour: string][] = [[0, '#fff68a'], [0.3, '#ffd91a'], [0.55, '#ff9a0a'], [0.8, '#f0420a'], [1, '#b80f0f']];
const MARGIN = 30;

export interface Word { text: string; sizes: number[]; hangs: boolean }

// the letters stand on a line, or hang from it
export function drawWord({ text, sizes, hangs }: Word, scale: number): HTMLCanvasElement {
  const tallest = Math.max(...sizes) * 100;
  let x = 0;
  const letters = [...text].map((letter, i) => {
    const glyph = GLYPHS[letter]!, size = sizes[i]!, top = hangs ? 0 : tallest - size * 100, placed = new Path2D();
    placed.addPath(new Path2D(glyph.path), new DOMMatrix([size, 0, -LEAN * size, size, x + LEAN * (tallest - top), top]));
    x += glyph.width * size + GAP;
    return { placed, top, low: top + size * 100 };
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((x + LEAN * tallest + 2 * MARGIN) * scale);
  canvas.height = Math.ceil((tallest + 2 * MARGIN) * scale);
  const pen = canvas.getContext('2d')!;
  pen.scale(scale, scale);
  pen.translate(MARGIN, MARGIN);
  pen.lineJoin = 'miter';
  pen.miterLimit = 3;
  const outline = (width: number, colour: string): void => {
    pen.lineWidth = width;
    pen.strokeStyle = colour;
    for (const { placed } of letters) pen.stroke(placed);
  };
  for (let step = DEPTH.y; step > 0; step -= 0.5) {
    pen.save();
    pen.translate(DEPTH.x * step / DEPTH.y, step);
    outline(OUTLINES[0]!.width, DEPTH.colour);
    pen.restore();
  }
  for (const { width, colour } of OUTLINES) outline(width, colour);
  for (const { placed, top, low } of letters) {
    const fire = pen.createLinearGradient(0, top, 0, low);
    for (const [at, colour] of FIRE) fire.addColorStop(at, colour);
    pen.fillStyle = fire;
    pen.fill(placed);
  }
  return canvas;
}

// lines in an ordinary font, coloured like the title and outlined in black, this many pixels a line
export function drawSign(lines: readonly string[], pixels: number): HTMLCanvasElement {
  const font = `bold ${Math.round(pixels * 0.78)}px sans-serif`, outline = Math.max(2, pixels * 0.14), measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(Math.max(...lines.map(line => measure.measureText(line).width)) + 2 * outline);
  canvas.height = Math.ceil(lines.length * pixels + 2 * outline);
  const pen = canvas.getContext('2d')!;
  pen.font = font;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  pen.lineWidth = outline;
  pen.strokeStyle = '#000000';
  for (const [i, line] of lines.entries()) {
    const y = outline + (i + 0.5) * pixels, fire = pen.createLinearGradient(0, y - pixels * 0.4, 0, y + pixels * 0.4);
    for (const [at, colour] of FIRE) fire.addColorStop(at, colour);
    pen.fillStyle = fire;
    pen.strokeText(line, canvas.width / 2, y);
    pen.fillText(line, canvas.width / 2, y);
  }
  return canvas;
}

// seven rows of seven pixels, a bit each
const PIXELS: Record<string, number[]> = {
  A: [0x1c, 0x36, 0x63, 0x63, 0x7f, 0x63, 0x63],
  C: [0x1e, 0x33, 0x60, 0x60, 0x60, 0x33, 0x1e],
  E: [0x7f, 0x60, 0x60, 0x7e, 0x60, 0x60, 0x7f],
  L: [0x60, 0x60, 0x60, 0x60, 0x60, 0x60, 0x7f],
  O: [0x3e, 0x63, 0x63, 0x63, 0x63, 0x63, 0x3e],
  P: [0x7e, 0x63, 0x63, 0x63, 0x7e, 0x60, 0x60],
  R: [0x7e, 0x63, 0x63, 0x67, 0x7c, 0x6e, 0x67],
  S: [0x3c, 0x66, 0x60, 0x3e, 0x03, 0x63, 0x3e],
  T: [0x3f, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c, 0x0c],
  Y: [0x33, 0x33, 0x33, 0x1e, 0x0c, 0x0c, 0x0c],
  ' ': [],
};

// one canvas pixel for each of its own
export function drawPixels(text: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = text.length * 8 - 1;
  canvas.height = 7;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#fff';
  for (const [i, letter] of [...text].entries()) for (const [y, row] of PIXELS[letter]!.entries()) {
    for (let x = 0; x < 7; x++) if (row >> (6 - x) & 1) pen.fillRect(i * 8 + x, y, 1, 1);
  }
  return canvas;
}
