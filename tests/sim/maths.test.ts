import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const SIM = 'src/sim/';

test('sines, arctangents and powers have the same digits on every machine', () => {
  const sizes = Array.from({ length: 20_000 }, (_, i) => (i * 7919 % 20_011 - 10_000) / 317);
  const { sin, cos, tan, asin, acos, atan, atan2, exp, hypot } = Math;
  const all = sizes.flatMap(x => [sin(x), cos(x), tan(x), asin(x / 32), acos(x / 32), atan(x), atan2(x, x * x - 3), exp(x), hypot(x, 1.7)]);
  expect(all.every(Number.isFinite)).toBe(true);
  expect(createHash('sha256').update(new Float64Array(all)).digest('hex').slice(0, 16)).toBe('e84b092ed7a1f595');
});

test('and are right', () => {
  expect(Math.sin(Math.PI / 6)).toBeCloseTo(0.5, 15);
  expect(Math.cos(100 * Math.PI)).toBe(1);
  expect(Math.tan(Math.PI / 4)).toBeCloseTo(1, 15);
  expect([Math.asin(1), Math.acos(-1), Math.atan2(0, -1), Math.atan2(-0, -1), Math.atan2(-1, 0)]).toEqual([Math.PI / 2, Math.PI, Math.PI, -Math.PI, -Math.PI / 2]);
  expect(Math.exp(1)).toBeCloseTo(Math.E, 14);
  expect([Math.exp(0), Math.exp(-Infinity), Math.hypot(3, 4)]).toEqual([1, 0, 5]);
});

test('the simulation uses nothing else that depends on the machine', () => {
  const exact = /^(abs|max|min|PI|sin|cos|tan|asin|acos|atan|atan2|exp|hypot|sign|floor|ceil|round|trunc|sqrt|imul|fround|LN2)$/;
  for (const file of readdirSync(SIM)) {
    const code = readFileSync(SIM + file, 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*/g, '');
    expect([...code.matchAll(/\bMath\.(\w+)/g)].map(([, name]) => name).filter(name => !exact.test(name!)), file).toEqual([]);
    expect(code, file).not.toContain('**');
  }
});
