import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ATTACK_KINDS } from '../../src/sim/attacks.ts';
import type { Material, SimEvent } from '../../src/sim/events.ts';
import { cueFor, SOUNDS } from '../../src/render/sounds.ts';
import { alone, eventsOf, withProps } from './helpers.ts';

describe('footsteps', () => {
  it('come at walking pace', () => {
    const steps = eventsOf(alone().hold('right', 5), 'step');
    expect(steps.length).toBeGreaterThanOrEqual(5);
    expect(steps.length).toBeLessThanOrEqual(7);
    expect(steps.every(s => s.material === 'concrete')).toBe(true);
  });

  it('come faster and harder when running', () => {
    const player = alone();
    const walking = eventsOf(player.hold('right', 2), 'step');
    player.tap('run');
    const running = eventsOf(player.hold('right', 2), 'step');
    expect(running.length).toBeGreaterThan(1.5 * walking.length);
    expect(running.at(-1)!.strength).toBeGreaterThan(2 * walking.at(-1)!.strength);
  });

  it('are silent standing still', () => {
    expect(eventsOf(alone().wait(2), 'step')).toHaveLength(0);
  });

  it('sound of wood on top of a crate', () => {
    const player = withProps();
    const { body } = player.sim.props.find(p => p.kind === 'crate')!;
    body.setTransform({ x: 0, y: -0.24 }, 0);
    body.setStatic();
    expect(player.sim.stickman.ragdoll.floor().material).toBe('wood');
  });
});

it('a jump is heard taking off and landing', () => {
  const frames = alone().play('up, wait 2');
  expect(eventsOf(frames, 'jump')).toHaveLength(1);
  expect(eventsOf(frames, 'land')).toHaveLength(1);
  expect(eventsOf(frames, 'land')[0]!.strength).toBeGreaterThan(2);
});

it('nothing makes a noise while nothing happens', () => {
  expect(withProps().wait(5).flatMap(f => f.events)).toEqual([]);
});

describe('sounds', () => {
  const at = { x: 0, y: 0, strength: 3 };
  const materials: Material[] = ['concrete', 'wood', 'leather', 'rubber', 'steel', 'brass'];
  const events: SimEvent[] = [
    ...materials.flatMap(material => (['step', 'land', 'impact', 'thud'] as const).map(kind => ({ ...at, kind, material }))),
    ...ATTACK_KINDS.flatMap(attack => ([null, 'sword'] as const).flatMap(weapon => [
      { ...at, kind: 'swing' as const, attack, weapon }, { ...at, kind: 'hit' as const, attack, weapon, material: 'leather' as const },
    ])),
    { ...at, kind: 'jump' }, { ...at, kind: 'shot', to: { x: 1, y: 0 } },
    { ...at, kind: 'door', open: true }, { ...at, kind: 'door', open: false }, { ...at, kind: 'pickup', item: 'sword' }, { ...at, kind: 'pickup', item: 'gun' },
  ];

  it.each(events)('$kind $material$attack $weapon has a varied, audible cue', event => {
    const cue = cueFor(event)!;
    expect(cue.sounds.length).toBeGreaterThan(0);
    expect(cue.volume).toBeGreaterThan(0);
    expect(cue.volume).toBeLessThanOrEqual(1);
    expect(cue.spread).toBeGreaterThan(0);
  });

  it('every file exists and is used', () => {
    for (const name of SOUNDS) expect(existsSync(`public/sounds/${name}.wav`), name).toBe(true);
    expect(new Set(events.flatMap(e => cueFor(e)!.sounds))).toEqual(new Set(SOUNDS));
  });

  it('gets louder with force', () => {
    const volume = (strength: number): number => cueFor({ ...at, kind: 'thud', material: 'wood', strength })!.volume;
    expect(volume(5)).toBeGreaterThan(volume(1));
  });
});
