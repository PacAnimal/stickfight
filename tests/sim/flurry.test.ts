import { describe, expect, it } from 'vitest';
import type { AttackKind } from '../../src/sim/attacks.ts';
import { DISENGAGED_DISTANCE, DISENGAGED_SECONDS, Flurry, LIMITS } from '../../src/sim/flurry.ts';

const blowsToThrow = (flurry: Flurry, kind: AttackKind): number => {
  let blows = 1;
  while (!flurry.land(kind)) blows++;
  return blows;
};

describe.each(LIMITS)('taking %i', limit => {
  const flurry = (): Flurry => new Flurry(() => limit);

  it('throws after a few light ones, and sooner with heavy ones', () => {
    expect(blowsToThrow(flurry(), 'lightPunch')).toBe(limit + 1);
    expect(blowsToThrow(flurry(), 'heavyKick')).toBe(Math.ceil(limit / 2) + 1);
  });

  it('starts over after a throw', () => {
    const f = flurry();
    expect(blowsToThrow(f, 'lightKick')).toBe(blowsToThrow(f, 'lightKick'));
  });

  it.each([['stepping away', 0.01, DISENGAGED_DISTANCE + 0.1], ['a pause', DISENGAGED_SECONDS + 0.1, 0.5]])('starts over after %s', (_, seconds, distance) => {
    const f = flurry();
    for (let i = 0; i < limit; i++) f.land('lightPunch');
    f.pass(seconds, distance);
    expect(blowsToThrow(f, 'lightPunch')).toBe(limit + 1);
  });

  it('carries on while they stay close', () => {
    const f = flurry();
    for (let i = 0; i < limit; i++) f.land('lightPunch');
    f.pass(0.5, 1);
    expect(f.land('lightPunch')).toBe(true);
  });
});
