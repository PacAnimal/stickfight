import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ATTACK_KINDS } from '../../src/sim/attacks.ts';
import type { Gore, Material, SimEvent, Surface } from '../../src/sim/events.ts';
import { ITEMS, type ItemKind } from '../../src/sim/items.ts';
import { DECOR, type DecorKind } from '../../src/sim/scenery.ts';
import { cueFor, fresh, layersOf, GORE, SOUNDS } from '../../src/render/sounds.ts';
import { alone, eventsOf, withProps } from './helpers.ts';

describe('footsteps', () => {
  it('come at walking pace', () => {
    const steps = eventsOf(alone().hold('right', 5), 'step');
    expect(steps.length).toBeGreaterThanOrEqual(8);
    expect(steps.length).toBeLessThanOrEqual(10);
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
  const materials: Material[] = ['concrete', 'wood', 'leather', 'rubber', 'steel', 'brass', 'glass'];
  const ARMED = ['sword', 'bat', 'extinguisher'] as const;
  const against = (weapon: ItemKind, material: Material): SimEvent & { kind: 'hit' } => ({ ...at, kind: 'hit', attack: 'lightPunch', weapon, material, thrown: false });
  const events: SimEvent[] = [
    ...materials.flatMap(material => (['step', 'land', 'impact', 'thud'] as const).map(kind => ({ ...at, kind, material }))),
    ...ATTACK_KINDS.flatMap(attack => ([null, 'sword'] as const).flatMap(weapon => [
      ...[true, false].map(round => ({ ...at, kind: 'swing' as const, attack, weapon, round })), { ...at, kind: 'hit' as const, attack, weapon, material: 'leather' as const, thrown: false },
    ])),
    ...(['bat', 'extinguisher'] as const).flatMap(weapon => [{ ...at, kind: 'swing' as const, attack: 'heavyPunch' as const, weapon, round: false }, ...[true, false].map(thrown => ({ ...at, kind: 'hit' as const, attack: 'heavyPunch' as const, weapon, material: 'flesh' as const, thrown }))]),
    ...(['groin', 'head'] as const).flatMap(spot => [{ ...at, kind: 'hit' as const, attack: 'lightKick' as const, weapon: null, material: 'flesh' as const, thrown: false, spot }, { ...at, kind: 'impact' as const, material: 'flesh' as const, spot }]),
    ...(['jump', 'skid', 'cry', 'rack', 'laser'] as const).map(kind => ({ ...at, kind })), { ...at, kind: 'sever', bone: 'head' }, ...[true, false].map(out => ({ ...at, kind: 'stab' as const, direction: 1, out })), { ...at, kind: 'thud', material: 'flesh' }, { ...at, kind: 'impact', material: 'flesh', spot: 'chest' },
    { ...at, kind: 'hit', attack: 'heavyKick', weapon: null, material: 'flesh', thrown: true }, { ...at, kind: 'hit', attack: 'heavyKick', weapon: null, material: 'flesh', thrown: true, combo: 'Clinch' },
    ...(['gun', 'shotgun', 'rifle', 'sniper', 'assault'] as const).flatMap(weapon => [
      { ...at, kind: 'shot' as const, weapon, others: [], to: { x: 1, y: 0 } }, { ...at, kind: 'pickup' as const, item: weapon }, { ...at, kind: 'hit' as const, attack: 'heavyPunch' as const, weapon, material: 'flesh' as const, thrown: false },
    ]),
    ...[true, false].map(kicked => ({ ...at, kind: 'door' as const, open: true, kicked })), { ...at, kind: 'door', open: false, kicked: false }, { ...at, kind: 'pickup', item: 'sword' }, { ...at, kind: 'smash', direction: 1, size: 0.5, angle: 0 }, { ...at, kind: 'shatter', direction: 1, middle: { x: 0, y: 0 } }, { ...at, kind: 'smoke', drift: { x: 1, y: 0 }, blown: true },
    ...[...Object.keys(DECOR) as DecorKind[], 'pane' as const, 'cart' as const, 'lamp' as const, 'carWindow' as const, 'tyre' as const].map(what => ({ ...at, kind: 'wreck' as const, what, direction: 1, width: 0.5, height: 0.5, serial: 3 })),
    ...[...Object.keys(DECOR) as DecorKind[], 'crate' as const, 'cart' as const].flatMap(what => [true, false].map(off => ({ ...at, kind: 'chip' as const, what, off, direction: 1, width: 0.5, height: 0.5, serial: 3 }))),
    ...(['catch', 'crackle'] as const).map(what => ({ ...at, kind: 'fire' as const, what })),
    ...(['paper', 'sparks', 'steam'] as const).map(what => ({ ...at, kind: 'shed' as const, what, direction: 1, width: 1, height: 2, serial: 3 })),
    { ...at, kind: 'shed' as const, what: 'sparks' as const, direction: 1, width: 1, height: 2, serial: 3, shorting: true as const },
    ...[{ torn: true as const }, { torn: true as const, blasted: true as const }].map(how => ({ ...at, kind: 'door' as const, open: true, kicked: true, ...how })), { ...at, kind: 'whipcrack' },
    ...(Object.keys(ITEMS) as ItemKind[]).map(item => ({ ...at, kind: 'thud' as const, material: 'steel' as const, item })), ...[1, 6].map(strength => ({ ...at, strength, kind: 'thud' as const, material: 'flesh' as const })),
    ...(Object.keys(GORE) as Gore[]).map(what => ({ ...at, kind: 'gore' as const, what })), { ...at, kind: 'sever', bone: 'nearThigh', how: 'torn' }, { ...at, kind: 'sever', bone: 'torso', how: 'torn' },
    { ...at, kind: 'hit', attack: 'heavyPunch', weapon: null, material: 'flesh', thrown: false, clonks: true },
    ...ARMED.flatMap(weapon => [
      ...[...materials, 'flesh' as const].map(material => against(weapon, material)), ...(['lightPunch', 'heavyPunch'] as const).flatMap(attack => [true, false].flatMap(thrown => ([undefined, 'head', 'groin'] as const).map(spot => ({ ...at, kind: 'hit' as const, attack, weapon, material: 'flesh' as const, thrown, ...(spot && { spot }) })))),
      ...(Object.keys(DECOR) as DecorKind[]).flatMap(what => [{ ...at, kind: 'chip' as const, what, by: weapon, off: true, direction: 1, width: 0.5, height: 0.5, serial: 3 }, { ...at, kind: 'wreck' as const, what, by: weapon, direction: 1, width: 0.5, height: 0.5, serial: 3 }]),
    ]),
    ...(['beheaded', 'headshot', 'other'] as const).map(how => ({ ...at, kind: 'death' as const, how })), { ...at, kind: 'plummet' },
    { ...at, kind: 'hoop', does: 'basket' }, { ...at, kind: 'hoop', does: 'rim' }, { ...at, kind: 'doorFall', way: 1 }, { ...at, kind: 'lampOn' }, { ...at, kind: 'clash' }, { ...at, kind: 'print' },
    ...(['floor', 'carpet', 'parquet', 'tiles', 'grating', 'street', 'wet', 'stairs', 'rung', 'crate'] as Surface[]).flatMap(surface => (['step', 'land'] as const).map(kind => ({ ...at, kind, material: 'concrete' as const, surface }))),
    ...(['open', 'rummage', 'done'] as const).map(does => ({ ...at, kind: 'kit' as const, does })),
    { ...at, kind: 'explosion' }, ...(['take', 'pin', 'throw', 'bounce'] as const).map(does => ({ ...at, kind: 'grenade' as const, does })),
    ...(['roll', 'ram'] as const).map(does => ({ ...at, kind: 'cart' as const, does })),
    ...(['hum', 'halt'] as const).map(does => ({ ...at, kind: 'escalator' as const, does })),
    ...(['press', 'denied', 'start', 'run', 'stop', 'ding', 'open', 'close', 'music'] as const).map(does => ({ ...at, kind: 'elevator' as const, does })),
    ...(['slow', 'fast'] as const).map(does => ({ ...at, kind: 'bulletTime' as const, does })), { ...at, kind: 'revived' }, { ...at, kind: 'ladderSlide' }, { ...at, kind: 'rack', bolt: true }, ...(['open', 'take', 'swallow'] as const).map(does => ({ ...at, kind: 'pills' as const, does })),
    ...(['light', 'spin', 'snore', 'strum', 'knock', 'found', 'wear'] as const).map(does => ({ ...at, kind: 'idle' as const, does })),
  ];

  it.each(events)('$kind $material$attack $weapon has a varied, audible cue', event => {
    for (const cue of layersOf(cueFor(event)!)) {
      expect(cue.sounds.length).toBeGreaterThan(0);
      expect(cue.volume).toBeGreaterThan(0);
      expect(cue.volume).toBeLessThanOrEqual(1);
      expect(cue.spread).toBeGreaterThan(0);
    }
  });

  it('every file exists and is used', () => {
    for (const name of SOUNDS) expect(existsSync(`public/sounds/${name}.wav`), name).toBe(true);
    expect(new Set(events.flatMap(e => layersOf(cueFor(e)!).flatMap(({ sounds }) => sounds)))).toEqual(new Set(SOUNDS));
  });

  it('a door blasted off its hinges is more than one sound', () => {
    expect(layersOf(cueFor({ ...at, kind: 'door', open: true, kicked: true, torn: true, blasted: true })!).map(({ sounds }) => sounds[0])).toEqual(['doorBlast', 'doorHinge']);
  });

  it('a sword, a bat and an extinguisher sound different, and each of them different against everything', () => {
    const heard = ARMED.flatMap(weapon => (['concrete', 'wood', 'leather', 'steel', 'glass', 'flesh'] as const).map(material => cueFor(against(weapon, material))!.sounds.join()));
    expect(new Set(heard).size).toBe(heard.length);
  });

  it.each([['sword', 'locker', 'sliceSteel1'], ['bat', 'locker', 'batSteel'], ['extinguisher', 'cubicle', 'tankStone'], ['sword', 'armchair', 'sliceCloth']] as const)('a %s against a %s is heard as that', (weapon, what, sound) => {
    const player = alone(), { sim } = player;
    sim.stickman.take(sim['lay'](weapon, 0));
    sim.build({ fittings: [{ kind: what, x: 0.7, y: 0 }] });
    const chips = player.play('wait 0.3, lightPunch, wait 0.6, lightPunch, wait 1').flatMap(({ events: happened }) => happened).filter(({ kind }) => kind === 'chip' || kind === 'wreck');
    expect(chips.flatMap(event => layersOf(cueFor(event)!).flatMap(({ sounds }) => sounds))).toContain(sound);
  });

  it('gets louder with force', () => {
    const volume = (strength: number): number => cueFor({ ...at, kind: 'thud', material: 'wood', strength })!.volume;
    expect(volume(5)).toBeGreaterThan(volume(1));
  });
});

it('brings him back with ten kinds of hallelujah, never the same twice in a row', () => {
  const back = cueFor({ kind: 'revived', x: 0, y: 0, strength: 0 })!;
  expect(back.sounds).toHaveLength(10);
  expect(fresh(back, [])).toEqual(back.sounds);
  for (const last of back.sounds) expect(fresh(back, [last, 'step'])).toEqual(back.sounds.filter(name => name !== last));
  expect(fresh({ ...back, sounds: ['hallelujah'] }, ['hallelujah'])).toEqual(['hallelujah']);
});

it('has no blade in it when he uses his hands or a bat', () => {
  const blades = /^(sword|slice|carve|stab)/, heard = (event: SimEvent): string[] => layersOf(cueFor(event)!).flatMap(({ sounds }) => sounds);
  for (const event of [{ kind: 'sever', bone: 'head', how: 'knocked' }, { kind: 'sever', bone: 'torso', how: 'torn' }, { kind: 'sever', bone: 'nearThigh', how: 'torn' }, { kind: 'burst' }, ...(Object.keys(GORE) as Gore[]).map(what => ({ kind: 'gore', what }))]) expect(heard({ ...event, x: 0, y: 1, strength: 0 } as SimEvent).filter(name => blades.test(name))).toEqual([]);
});
