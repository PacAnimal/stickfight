// The music, as a tracker would have it: four beats to a bar, four rows to a beat, a note or nothing in each. Every layer plays along all the time,
// and how tense it is decides which of them are heard.
export const TEMPO = 108, ROWS = 16;

export type Layer = 'drone' | 'horn' | 'sub' | 'bass' | 'strings' | 'brass' | 'guitar' | 'snares' | 'drums';
export type Drum = 'kick' | 'snare' | 'tom' | 'crash';
// rows is how long it lasts, and a muted one has the palm of a hand on the strings
export interface Note { layer: Layer; pitch: number; rows: number; muted?: true }
export interface Hit { layer: 'snares' | 'drums'; drum: Drum; volume: number }

type ChordName = 'Dm' | 'Bb' | 'Gm' | 'A' | 'F' | 'C';
// what the low strings hold, and what goes with it while nothing happens: a horn far off, two ways, and a deep note now and then
interface Chord { notes: string[]; horn: [string, string]; sub: string }
export const CHORDS: Record<ChordName, Chord> = {
  Dm: { notes: ['D2', 'A2', 'F3'], sub: 'D1 . . . . . . . . . . . D1 . . .', horn: ['D3 . . . . . . . A3 . . . . . . .', 'F3 . . . . . E3 . D3 . . . . . . .'] },
  Bb: { notes: ['A#1', 'F2', 'D3'], sub: 'A#1 . . . . . . . . . . . F1 . . .', horn: ['A#3 . . . . . A3 . F3 . . . . . . .', 'D3 . . . . . . . F3 . . . . . . .'] },
  Gm: { notes: ['G1', 'G2', 'A#2'], sub: 'G1 . . . . . . . . . . . D1 . . .', horn: ['G3 . . . . . F3 . D3 . . . . . . .', 'A#3 . . . . . . . G3 . . . . . . .'] },
  A: { notes: ['A1', 'E2', 'C#3'], sub: 'A1 . . . . . . . . . . . E1 . . .', horn: ['E3 . . . . . . . . . . . . . . .', 'C#3 . . . . . . . E3 . . . . . . .'] },
  F: { notes: ['F1', 'C2', 'A2'], sub: 'F1 . . . . . . . . . . . C1 . . .', horn: ['C3 . . . . . . . F3 . . . . . . .', 'A3 . . . . . G3 . F3 . . . . . . .'] },
  C: { notes: ['C2', 'G2', 'E3'], sub: 'C1 . . . . . . . . . . . G1 . . .', horn: ['G3 . . . . . . . E3 . . . . . . .', 'E3 . . . . . . . C3 . . . . . . .'] },
};

interface Bar { chord: ChordName; bass: string; brass: string }
const bar = (chord: ChordName, bass: string, brass: string): Bar => ({ chord, bass, brass });

// boots on gravel: long, short short, long
const DM = 'D1 . . D1 D1 . D2 . D1 . . D1 F1 . E1 .', BB = 'A#1 . . A#1 A#1 . A#2 . A#1 . . A#1 F1 . A1 .', GM = 'G1 . . G1 G1 . G2 . G1 . . G1 A#1 . A1 .', A = 'A1 . . A1 A1 . A2 . A1 . . A1 C#2 . E1 .';
const F = 'F1 . . F1 F1 . F2 . F1 . . F1 C2 . E1 .', C = 'C1 . . C1 C1 . C2 . C1 . . C1 G1 . E1 .', MARCH = 'D1 . D1 D1 D2 . C2 . A#1 . A1 . F1 . E1 .';

export const SONG: Bar[] = [
  // the order of the day
  bar('Dm', DM, 'D3 . . . . . D3 . A3 . . . . . . .'), bar('Bb', BB, 'A#3 . . . . . A3 . F3 . . . . . . .'), bar('Gm', GM, 'G3 . . . . . A3 . A#3 . . . D3 . . .'), bar('A', A, 'A3 . . . . . . . C#3 . . . E3 . . .'),
  bar('Dm', DM, 'D3 . . . . . D3 . A3 . . . . . . .'), bar('F', F, 'C4 . . . . . A3 . F3 . . . A3 . . .'), bar('Gm', GM, 'A#3 . . . . . A3 . G3 . . . F3 . . .'), bar('A', A, 'E3 . . . . . . . A3 . . . = . . .'),
  // only the boots
  bar('Dm', MARCH, '= . . . . . . . . . . . . . . .'), bar('Dm', MARCH, '= . . . . . . . . . . . A2 . C3 .'), bar('Dm', MARCH, 'D3 . . . . . . . . . . . . . . .'), bar('A', A, 'C#3 . . . . . . . E3 . . . = . . .'),
  // over the top
  bar('Bb', BB, 'D4 . . . . . C4 . A#3 . . . . . . .'), bar('C', C, 'C4 . . . . . A#3 . G3 . . . . . . .'), bar('F', F, 'A3 . . . . . C4 . F3 . . . . . . .'), bar('Dm', DM, 'A3 . . . . . . . D3 . . . F3 . . .'),
  bar('Bb', BB, 'D4 . . . . . F4 . D4 . . . . . . .'), bar('Gm', GM, 'A#3 . . . . . D4 . A#3 . . . G3 . . .'), bar('A', A, 'A3 . . . . . . . . . . . C#4 . . .'), bar('A', A, 'E4 . . . . . . . A3 . . . = . . .'),
];

// how hard, a digit a row
const BEAT: Record<Exclude<Drum, 'crash'>, string> = { kick: '9.....6.9.......', snare: '5.336.335.336.63', tom: '....7.......7.5.' };
const FILL: typeof BEAT = { kick: '9.....6.9...9...', snare: '5.336.3344556789', tom: '....7...6.7.8.9.' };
const PHRASE = 4;
// root, fifth or octave
const SAWS = '1.11511.1.118151';

// what the guitars do in each bar of a phrase: X is a power chord that rings, x a chug on the lowest string, and u the chord a semitone up, which wants back down
const RIFFS = ['X.xxxxX.xxxxX.xx', 'X.xxxxX.xxX.X.xx', 'X.xxxxX.xxxxX.xx', 'X..X..X.xxxxX.u.'];
// the lowest string, tuned down
const LOWEST = 33;
const POWER_CHORD = [0, 7, 12];

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// as a MIDI number
export function pitchOf(name: string): number {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name)!;
  return STEPS[letter!]! + sharp!.length + 12 * (Number(octave) + 1);
}

// "=" ends a note, "." lets it ring
function noteAt(row: number, line: string, layer: Layer): Note[] {
  const rows = line.split(' '), name = rows[row]!;
  if (name === '.' || name === '=') return [];
  const next = rows.findIndex((other, i) => i > row && other !== '.');
  return [{ layer, pitch: pitchOf(name), rows: (next < 0 ? ROWS : next) - row }];
}

function riffAt(row: number, riff: string, chord: Chord): Note[] {
  const stroke = riff[row]!;
  if (stroke === '.') return [];
  const root = LOWEST + (pitchOf(chord.notes[0]!) - LOWEST + 12) % 12;
  if (stroke === 'x') return [{ layer: 'guitar', pitch: root, rows: 1, muted: true }];
  const next = [...riff].findIndex((other, i) => i > row && other !== '.');
  return POWER_CHORD.map(up => ({ layer: 'guitar', pitch: root + up + Number(stroke === 'u'), rows: (next < 0 ? ROWS : next) - row }));
}

export function notesAt(at: number): Note[] {
  const row = at % ROWS, count = Math.floor(at / ROWS), { chord, bass, brass } = SONG[count % SONG.length]!, { notes, horn, sub } = CHORDS[chord];
  // the low strings saw away at the root and the fifth, and lean on every beat
  const saws = SAWS[row]!, string = pitchOf(notes[saws === '5' ? 1 : 0]!) % 12 + (saws === '8' ? 48 : 36);
  return [
    ...(row === 0 ? notes.map((name): Note => ({ layer: 'drone', pitch: pitchOf(name), rows: ROWS })) : []),
    ...noteAt(row, horn[Math.floor(count / PHRASE) % 2]!, 'horn'), ...noteAt(row, sub, 'sub'), ...noteAt(row, bass, 'bass'), ...noteAt(row, brass, 'brass'),
    ...riffAt(row, RIFFS[count % PHRASE]!, CHORDS[chord]),
    ...(saws === '.' ? [] : [{ layer: 'strings' as const, pitch: string, rows: 1 }]),
  ];
}

export function hitsAt(at: number): Hit[] {
  const row = at % ROWS, beat = Math.floor(at / ROWS) % PHRASE === PHRASE - 1 ? FILL : BEAT;
  return (Object.keys(beat) as (keyof typeof BEAT)[]).filter(drum => beat[drum][row] !== '.').map(drum => ({ layer: drum === 'snare' ? 'snares' : 'drums', drum, volume: Number(beat[drum][row]) / 9 }));
}

// from where to where on the way from calm (0) to a brawl (1) each layer comes in, or goes
const HEARD: Record<Exclude<Layer, 'guitar'>, { from: number; to: number; least: number; most: number }> = {
  drone: { from: 0.2, to: 1, least: 1, most: 0.55 }, horn: { from: 0.1, to: 0.55, least: 1, most: 0 }, sub: { from: 0.1, to: 0.6, least: 1, most: 0 },
  snares: { from: 0.1, to: 0.85, least: 0, most: 1 }, bass: { from: 0.05, to: 0.6, least: 0, most: 1 }, strings: { from: 0.2, to: 0.75, least: 0, most: 1 }, drums: { from: 0.25, to: 0.8, least: 0, most: 1 }, brass: { from: 0.5, to: 0.95, least: 0, most: 1 },
};
export const LAYERS: Layer[] = [...Object.keys(HEARD) as (keyof typeof HEARD)[], 'guitar'];
// the guitars do not care how tense it is, only whether there is a mob
export function volumeOf(layer: Layer, tension: number, fury = 0): number {
  if (layer === 'guitar') return fury;
  const { from, to, least, most } = HEARD[layer];
  return least + (most - least) * Math.min(1, Math.max(0, (tension - from) / (to - from)));
}
