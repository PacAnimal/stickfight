/**
 * Only + - * / and square roots are the same on every machine. The rest of `Math` differs in the last digits
 * between processors and browsers, and a fight soon ends another way. These replace it, also inside planck,
 * so this must be loaded before planck is. Sines and arctangents are those of fdlibm.
 */

const TINY = 1 / 134217728, HALF_PI = 1.5707963267948966, HALF_PI_REST = 6.123233995736766e-17;
// half of pi in three parts, so that whole turns come off without losing digits
const FIRST = 1.57079632673412561417, SECOND = 6.07710050630396597660e-11, THIRD = 2.02226624879595063154e-21;

const sineNearZero = (x: number, rest: number): number => {
  if (Math.abs(x) < TINY) return x;
  const z = x * x, v = z * x;
  const r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10)));
  return x - (z * (0.5 * rest - v * r) - rest + v * 1.66666666666666324348e-01);
};

const cosineNearZero = (x: number, rest: number): number => {
  const z = x * x, half = 0.5 * z, w = 1 - half;
  const r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11)))));
  return w + (1 - w - half + (z * r - x * rest));
};

/** The sine `quarters` of a turn further on. */
const wave = (x: number, quarters: number): number => {
  const n = Math.abs(x) <= HALF_PI / 2 ? 0 : Math.round(x / HALF_PI);
  let near = x, rest = 0;
  if (n) {
    const most = x - n * FIRST, left = most - n * SECOND, lost = n * THIRD - (most - left - n * SECOND);
    near = left - lost;
    rest = left - near - lost;
  }
  const quarter = n + quarters & 3, size = quarter & 1 ? cosineNearZero(near, rest) : sineNearZero(near, rest);
  return quarter & 2 ? -size : size;
};

const sin = (x: number): number => wave(x, 0);
const cos = (x: number): number => wave(x, 1);
const tan = (x: number): number => sin(x) / cos(x);

// below each limit: the angle to measure from, and what that rounds off
const ARCS = [
  { below: 0.4375, from: 0, rest: 0, near: (x: number): number => x },
  { below: 0.6875, from: 4.63647609000806093515e-01, rest: 2.26987774529616870924e-17, near: (x: number): number => (2 * x - 1) / (2 + x) },
  { below: 1.1875, from: 7.85398163397448278999e-01, rest: 3.06161699786838301793e-17, near: (x: number): number => (x - 1) / (x + 1) },
  { below: 2.4375, from: 9.82793723247329054082e-01, rest: 1.39033110312309984516e-17, near: (x: number): number => (x - 1.5) / (1 + 1.5 * x) },
  { below: Infinity, from: HALF_PI, rest: HALF_PI_REST, near: (x: number): number => -1 / x },
];

const atan = (x: number): number => {
  const size = Math.abs(x);
  if (size < TINY || Number.isNaN(x)) return x;
  const { from, rest, near } = ARCS.find(({ below }) => size < below) ?? ARCS[4]!, t = near(size), z = t * t, w = z * z;
  const odd = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02 + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02)))));
  const even = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02 + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
  const angle = from - (t * (odd + even) - rest - t);
  return x < 0 ? -angle : angle;
};

const negative = (x: number): boolean => x < 0 || Object.is(x, -0);

const atan2 = (y: number, x: number): number => {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  const up = Math.abs(y), along = Math.abs(x);
  // the smaller by the larger, so it is never divided by nothing
  const angle = up === 0 ? 0 : up === along ? HALF_PI / 2 : up < along ? atan(up / along) : HALF_PI - (atan(along / up) - HALF_PI_REST);
  const turned = negative(x) ? Math.PI - (angle - 2 * HALF_PI_REST) : angle;
  return negative(y) ? -turned : turned;
};

const across = (x: number): number => Math.sqrt((1 - x) * (1 + x));
const asin = (x: number): number => atan2(x, across(x));
const acos = (x: number): number => atan2(across(x), x);

const exp = (x: number): number => {
  if (Number.isNaN(x)) return x;
  if (x > 709.78) return Infinity;
  if (x < -745.13) return 0;
  const doublings = Math.round(x / Math.LN2), high = x - doublings * 6.93147180369123816490e-01, low = doublings * 1.90821492927058770002e-10;
  const near = high - low, z = near * near;
  const c = near - z * (1.66666666666666019037e-01 + z * (-2.77777777770155933842e-03 + z * (6.61375632143793436117e-05 + z * (-1.65339022054652515390e-06 + z * 4.13813679705723846039e-08))));
  let grown = 1 - (low - near * c / (2 - c) - high);
  for (let i = Math.abs(doublings); i > 0; i--) grown *= doublings > 0 ? 2 : 0.5;
  return grown;
};

const hypot = (...sides: number[]): number => {
  let sum = 0;
  for (const side of sides) sum += side * side;
  return Math.sqrt(sum);
};

Object.assign(Math, { sin, cos, tan, asin, acos, atan, atan2, exp, hypot });
