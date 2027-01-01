import { describe, expect, it } from 'vitest';
import { CHORDS, hitsAt, LAYERS, notesAt, pitchOf, ROWS, SOLO, SONG, tempoOf, volumeOf, type Layer } from '../../src/render/score.ts';
import { Tension } from '../../src/render/tension.ts';
import { Playtester } from '../../src/sim/playtester.ts';
import { STEP } from '../../src/sim/simulation.ts';

const NAME = /^([A-G]#?\d|[.=])$/;

describe('the score', () => {
  it('has a whole bar in every bar, and nothing in it that is not a note', () => {
    for (const line of [...SONG.flatMap(({ bass, brass }) => [bass, brass]), ...Object.values(CHORDS).flatMap(({ horn, sub }) => [...horn, sub])]) {
      expect(line.split(' ')).toHaveLength(ROWS);
      for (const name of line.split(' ')) expect(name).toMatch(NAME);
    }
  });

  it('has the bass on a note of the chord whenever a bar begins', () => {
    for (const { chord, bass } of SONG) expect(CHORDS[chord].notes.map(name => pitchOf(name) % 12)).toContain(pitchOf(bass.split(' ')[0]!) % 12);
  });

  it('never has more than one note of the tune at a time, and none beyond its bar', () => {
    for (const layer of ['bass', 'brass', 'horn', 'sub'] as Layer[]) {
      let free = 0;
      for (let at = 0; at < SONG.length * ROWS; at++) for (const { rows } of notesAt(at).filter(note => note.layer === layer)) {
        expect(at).toBeGreaterThanOrEqual(free);
        free = at + rows;
        expect(free).toBeLessThanOrEqual((Math.floor(at / ROWS) + 1) * ROWS);
      }
    }
  });

  it('goes round for ever', () => {
    // the calm tune takes turns, so twice through is the same again
    expect(notesAt(2 * SONG.length * ROWS + 5)).toEqual(notesAt(5));
    expect(hitsAt(SONG.length * ROWS)).toEqual(hitsAt(0));
  });

  it('is all low but for the solo: no other tune above the middle of the piano', () => {
    for (let at = 0; at < SONG.length * ROWS; at++) for (const { pitch } of notesAt(at).filter(({ layer }) => layer !== 'solo')) expect(pitch).toBeLessThanOrEqual(pitchOf('F4'));
  });

  it('is quiet without anybody about, and all there in a brawl', () => {
    const heard = (tension: number): Layer[] => LAYERS.filter(layer => volumeOf(layer, tension) > 0);
    expect(heard(0).sort()).toEqual(['drone', 'horn', 'sub']);
    expect(heard(1).sort()).toEqual(['bass', 'brass', 'drone', 'drums', 'snares', 'strings']);
    expect(heard(0.5)).not.toContain('brass');
    expect(heard(0.5)).toContain('bass');
  });

  it('has guitars only for a mob, however tense it is, and less brass under them', () => {
    for (const layer of ['guitar', 'solo', 'frenzy'] as const) {
      expect(volumeOf(layer, 1)).toBe(0);
      expect(volumeOf(layer, 0.6, 1)).toBe(1);
    }
    expect(volumeOf('brass', 1, 1)).toBeLessThan(volumeOf('brass', 1) / 2);
    expect(tempoOf(1)).toBeGreaterThan(tempoOf(0) + 30);
  });

  it('loses the drums first, then the riff, and the solo last', () => {
    const left = (fury: number): number[] => (['frenzy', 'guitar', 'solo'] as const).map(layer => volumeOf(layer, 1, fury));
    for (const fury of [0.9, 0.6, 0.4, 0.2]) {
      const [drums, riff, solo] = left(fury) as [number, number, number];
      expect(drums).toBeLessThanOrEqual(riff);
      expect(riff).toBeLessThan(solo);
    }
    expect(left(0.4)[0]).toBe(0);
    expect(left(0.2)[1]).toBe(0);
  });

  it('has a solo that fills every bar, one note at a time, in the key and high up', () => {
    expect(SOLO).toHaveLength(SONG.length);
    const KEY = ['D', 'E', 'F', 'G', 'A', 'A#', 'C', 'C#'].map(name => pitchOf(`${name}4`) % 12);
    for (const [count, line] of SOLO.entries()) {
      expect(line.split(' '), line).toHaveLength(ROWS);
      let free = 0;
      for (let row = 0; row < ROWS; row++) for (const { layer, pitch, rows, late = 0 } of notesAt(count * ROWS + row)) if (layer === 'solo') {
        expect(row + late, line).toBeCloseTo(free);
        free = row + late + rows;
        expect(KEY).toContain(pitch % 12);
        expect(pitch).toBeGreaterThan(pitchOf('F4'));
      }
      expect(free).toBeCloseTo(ROWS);
    }
  });

  it('has guitars in every bar, with power chords on the root and chugs in between', () => {
    for (let count = 0; count < SONG.length; count++) {
      const notes = Array.from({ length: ROWS }, (_, row) => notesAt(count * ROWS + row).filter(({ layer }) => layer === 'guitar')), root = notes[0]![0]!.pitch;
      expect(root % 12).toBe(pitchOf(CHORDS[SONG[count]!.chord].notes[0]!) % 12);
      expect(notes[0]!.map(({ pitch }) => pitch - root)).toEqual([0, 7, 12]);
      expect(notes.flat().filter(({ muted }) => muted).length).toBeGreaterThan(3);
      for (const [row, strokes] of notes.entries()) for (const { rows } of strokes) expect(row + rows).toBeLessThanOrEqual(ROWS);
    }
  });
});

describe('the tension', () => {
  const watch = (): { player: Playtester; tension: Tension; wait: (seconds: number) => number } => {
    const player = new Playtester({ props: false }), tension = new Tension();
    return { player, tension, wait: seconds => {
      for (let i = 0; i < seconds / STEP; i++) {
        player.hold([], STEP);
        tension.update(player.sim, STEP);
      }
      return tension.value;
    } };
  };

  it('is nothing while he is alone, or with somebody who does not fight', () => {
    const { player, wait } = watch();
    expect(wait(1)).toBe(0);
    player.sim.sendIn({ x: 3, fights: false });
    expect(wait(1)).toBe(0);
  });

  it('rises within a moment as somebody comes for him, and more for several', () => {
    const { player, wait } = watch();
    player.sim.sendIn({ x: 5 });
    const one = wait(2);
    expect(one).toBeGreaterThan(0.45);
    player.sim.sendIn({ x: -5 });
    player.sim.sendIn({ x: 6 });
    expect(wait(2)).toBeGreaterThan(one + 0.1);
  });

  it('holds on for a moment after the last one, and then calms down', () => {
    const { player, wait } = watch();
    player.sim.sendIn({ x: 5 });
    wait(3);
    player.sim.crew[0]!.figure.health = 0;
    const fight = wait(0.5);
    expect(wait(4)).toBeCloseTo(fight, 5);
    // a long way down, never a drop
    const later = wait(4);
    expect(later).toBeLessThan(fight);
    expect(later).toBeGreaterThan(fight * 0.5);
    expect(wait(30)).toBeLessThan(0.05);
  });

  it('does not come and go when the next one turns up a little later', () => {
    const { player, wait } = watch();
    player.sim.sendIn({ x: 5 });
    const fight = wait(3);
    player.sim.crew[0]!.figure.health = 0;
    let least = 1;
    for (let i = 0; i < 80; i++) least = Math.min(least, wait(0.1));
    player.sim.sendIn({ x: 5 });
    for (let i = 0; i < 30; i++) least = Math.min(least, wait(0.1));
    expect(least).toBeGreaterThan(fight * 0.7);
  });

  it('lets the guitars in for five of them after him, and not for four, or for those who have not noticed him', () => {
    const { player, tension, wait } = watch(), { sim } = player;
    sim.stickman.health = 1e6;
    for (const x of [5, 6, -5, -6]) sim.sendIn({ x }).health = 1e6;
    for (const x of [30, 31, 32]) sim.sendIn({ x, alert: false });
    wait(0.5);
    expect(tension.fury).toBe(0);
    sim.sendIn({ x: 7 }).health = 1e6;
    wait(0.1);
    expect(tension.fury).toBe(1);
    // stays a moment when one of them falls, and then fades
    sim.crew.at(-1)!.figure.health = 0;
    wait(2);
    expect(tension.fury).toBe(1);
    wait(3);
    expect(tension.fury).toBeGreaterThan(0);
    expect(tension.fury).toBeLessThan(1);
    wait(17);
    expect(tension.fury).toBe(0);
  });
});
