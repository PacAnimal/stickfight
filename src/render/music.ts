import { hitsAt, LAYERS, notesAt, TEMPO, volumeOf, type Drum, type Hit, type Layer, type Note } from './score.ts';

const ROW_SECONDS = 60 / TEMPO / 4;
// scheduled this far ahead, so that a slow picture is not heard
const AHEAD_SECONDS = 0.25;
const BEAT_ROWS = 4;
const VOLUME = 0.25;
// a layer swells and dies away, beginning on the beat
const COMES_SECONDS = 0.9, GOES_SECONDS = 2.5;
// but the guitars kick the door in
const KICKS_IN_SECONDS = 0.05;
// a crash as it takes off, and never again until it has been calm
const TAKES_OFF = 0.5, CALM = 0.1;
const ECHO = { rows: 3, feedback: 0.34, wet: 0.3 };
// as if through a wall, while time is slow or he is dead
const MUFFLED = 520, CLEAR = 16000, MUFFLING_SECONDS = 0.12;

// one turn of a wave, played round and round
const CYCLE = 512;
type Wave = (turn: number) => number;
const saw: Wave = turn => 1 - 2 * turn, sine: Wave = turn => Math.sin(2 * Math.PI * turn), triangle: Wave = turn => 1 - 4 * Math.abs(turn - 0.5);
interface Instrument { wave: Wave; volume: number; attack: number; decay: number; sustain: number; release: number; echo?: true; detuned: number[]; filter?: { opens: number; settles: number; seconds: number; sharp: number } }
const INSTRUMENTS: Record<Exclude<Layer, 'snares' | 'drums'>, Instrument> = {
  drone: { wave: saw, volume: 0.13, attack: 0.5, decay: 0.8, sustain: 0.85, release: 0.45, detuned: [-8, 7], filter: { opens: 340, settles: 260, seconds: 1, sharp: 0.7 } },
  horn: { wave: saw, volume: 0.24, attack: 0.13, decay: 0.7, sustain: 0.7, release: 0.35, echo: true, detuned: [-4, 4], filter: { opens: 620, settles: 420, seconds: 0.5, sharp: 0.7 } },
  sub: { wave: sine, volume: 0.6, attack: 0.03, decay: 1.2, sustain: 0.5, release: 0.25, detuned: [0] },
  bass: { wave: turn => 0.55 * saw(turn) + 0.6 * triangle(turn), volume: 0.6, attack: 0.006, decay: 0.2, sustain: 0.65, release: 0.05, detuned: [-5, 5], filter: { opens: 1300, settles: 400, seconds: 0.12, sharp: 1.5 } },
  strings: { wave: saw, volume: 0.13, attack: 0.012, decay: 0.09, sustain: 0.35, release: 0.05, detuned: [-9, 0, 9], filter: { opens: 1500, settles: 700, seconds: 0.09, sharp: 0.8 } },
  brass: { wave: saw, volume: 0.2, attack: 0.05, decay: 0.35, sustain: 0.75, release: 0.14, echo: true, detuned: [-7, 0, 6], filter: { opens: 1700, settles: 850, seconds: 0.3, sharp: 0.8 } },
  guitar: { wave: saw, volume: 0.3, attack: 0.002, decay: 0.5, sustain: 0.6, release: 0.02, detuned: [0], filter: { opens: 5000, settles: 2600, seconds: 0.35, sharp: 0.7 } },
};
// Two guitars, one on either side and a little out of tune with each other. Each goes through an amplifier turned up too far, and a loudspeaker that only has a middle
const AMPLIFIER = { sides: [-0.7, 0.7], detuned: 7, drive: 14, tight: 110, bark: { at: 900, gain: 5 }, dull: 4200, volume: 0.42 };
// how fast a string under the palm dies, and how dark it is
const PALM = { decay: 0.045, sustain: 0.06, opens: 1500, settles: 300, seconds: 0.03 };
const DRUMS: Record<Drum, { volume: number; seconds: number; sample: (time: number, noise: number) => number }> = {
  // the big drum, a sine that falls
  kick: { volume: 0.95, seconds: 0.6, sample: (time, noise) => Math.sin(2 * Math.PI * (42 * time + 2.6 * (1 - Math.exp(-time * 26)))) * Math.exp(-time * 7) + noise * 0.2 * Math.exp(-time * 200) },
  // tight, with the wires rattling
  snare: { volume: 0.34, seconds: 0.2, sample: (time, noise) => noise * 0.8 * Math.exp(-time * 26) + Math.sin(2 * Math.PI * 205 * time) * 0.5 * Math.exp(-time * 40) },
  // kettle drums
  tom: { volume: 0.6, seconds: 0.9, sample: (time, noise) => (Math.sin(2 * Math.PI * 73.4 * time) + 0.45 * Math.sin(2 * Math.PI * 110 * time)) * 0.7 * Math.exp(-time * 5) + noise * 0.15 * Math.exp(-time * 90) },
  crash: { volume: 0.22, seconds: 2.2, sample: (time, noise) => noise * Math.exp(-time * 2.4) },
};

// Plays the score, a little ahead of time, with samples made here.
export class Music {
  private readonly context: BaseAudioContext;
  private readonly out: GainNode;
  private readonly muffler: BiquadFilterNode;
  private readonly echo: DelayNode;
  private readonly layers: Record<Layer, GainNode>;
  private readonly amplifiers: AudioNode[];
  private readonly waves = new Map<Layer, AudioBuffer>();
  private readonly drums = new Map<Drum, AudioBuffer>();
  private readonly heard = new Map<Layer, number>();
  private row = 0;
  private next = 0;
  private calm = true;
  private muffled = false;
  on = true;

  constructor(context: BaseAudioContext, destination: AudioNode) {
    this.context = context;
    this.out = context.createGain();
    this.out.gain.value = VOLUME;
    this.muffler = context.createBiquadFilter();
    this.muffler.frequency.value = CLEAR;
    this.muffler.connect(this.out).connect(destination);
    this.echo = context.createDelay(1);
    this.echo.delayTime.value = ECHO.rows * ROW_SECONDS;
    const feedback = context.createGain(), wet = context.createGain();
    feedback.gain.value = ECHO.feedback;
    wet.gain.value = ECHO.wet;
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(wet).connect(this.muffler);
    this.layers = Object.fromEntries(LAYERS.map(layer => {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(this.muffler);
      if (layer !== 'snares' && layer !== 'drums') {
        this.waves.set(layer, this.sampled(CYCLE, i => INSTRUMENTS[layer].wave(i / CYCLE)));
        if (INSTRUMENTS[layer].echo) gain.connect(this.echo);
      }
      return [layer, gain];
    })) as Record<Layer, GainNode>;
    this.amplifiers = AMPLIFIER.sides.map(side => this.amplifier(side));
    for (const [drum, { seconds, sample }] of Object.entries(DRUMS) as [Drum, (typeof DRUMS)[Drum]][]) {
      let dice = 1;
      this.drums.set(drum, this.sampled(Math.ceil(seconds * context.sampleRate), i => sample(i / context.sampleRate, (dice = dice * 48271 % 2147483647) / 1073741824 - 1)));
    }
  }

  // as often as there is a picture
  update(tension: number, fury: number, muffled: boolean, now = this.context.currentTime): void {
    if (muffled !== this.muffled) this.muffler.frequency.setTargetAtTime(muffled ? MUFFLED : CLEAR, now, MUFFLING_SECONDS);
    this.muffled = muffled;
    // away for a while, or just started
    if (this.next < now) this.next = now + 0.05;
    for (; this.next < now + AHEAD_SECONDS; this.next += ROW_SECONDS, this.row++) {
      if (this.row % BEAT_ROWS === 0) this.blend(this.on ? tension : null, fury, this.next);
      if (!this.on) continue;
      for (const note of notesAt(this.row)) if (this.audible(note.layer)) this.play(note, this.next);
      for (const hit of hitsAt(this.row)) if (this.audible(hit.layer)) this.strike(hit, this.next);
    }
  }

  private audible(layer: Layer): boolean {
    return (this.heard.get(layer) ?? 0) > 0.01;
  }

  private blend(tension: number | null, fury: number, at: number): void {
    for (const layer of LAYERS) {
      const wanted = tension === null ? 0 : volumeOf(layer, tension, fury), was = this.heard.get(layer) ?? 0;
      if (wanted !== was) this.layers[layer].gain.setTargetAtTime(wanted, at, wanted < was ? GOES_SECONDS : layer === 'guitar' ? KICKS_IN_SECONDS : COMES_SECONDS);
      this.heard.set(layer, wanted);
    }
    if (tension !== null && tension > TAKES_OFF && this.calm) this.strike({ layer: 'drums', drum: 'crash', volume: 1 }, at);
    this.calm = tension === null || tension < CALM || (this.calm && tension <= TAKES_OFF);
  }

  private amplifier(side: number): AudioNode {
    const { context } = this, tight = context.createBiquadFilter(), tube = context.createWaveShaper(), bark = context.createBiquadFilter(), speaker = context.createBiquadFilter(), pan = context.createStereoPanner();
    tight.type = 'highpass';
    tight.frequency.value = AMPLIFIER.tight;
    // flatter on one side than on the other, as a tube is
    tube.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(AMPLIFIER.drive * (i / 1024 - 1) + 0.3) - Math.tanh(0.3));
    tube.oversample = '4x';
    bark.type = 'peaking';
    bark.frequency.value = AMPLIFIER.bark.at;
    bark.gain.value = AMPLIFIER.bark.gain;
    speaker.frequency.value = AMPLIFIER.dull;
    pan.pan.value = side;
    const loudness = context.createGain();
    loudness.gain.value = AMPLIFIER.volume;
    tight.connect(tube).connect(bark).connect(speaker).connect(loudness).connect(pan).connect(this.layers.guitar);
    return tight;
  }

  private play(note: Note, at: number): void {
    if (note.layer !== 'guitar') return this.sound(note, at, this.layers[note.layer]);
    for (const [i, into] of this.amplifiers.entries()) this.sound(note, at, into, AMPLIFIER.detuned * (i - 0.5));
  }

  private sound({ layer, pitch, rows, muted }: Note, at: number, out: AudioNode, off = 0): void {
    const instrument = INSTRUMENTS[layer as keyof typeof INSTRUMENTS], { context } = this, { volume, attack, release, detuned } = instrument, { decay, sustain } = muted ? PALM : instrument, filter = muted ? { ...instrument.filter!, ...PALM } : instrument.filter, end = at + rows * ROW_SECONDS, gone = end + release * 4;
    const loudness = context.createGain();
    loudness.gain.setValueAtTime(0, at);
    loudness.gain.linearRampToValueAtTime(volume, at + attack);
    loudness.gain.setTargetAtTime(volume * sustain, at + attack, decay);
    loudness.gain.setTargetAtTime(0, end - 0.005, release);
    loudness.connect(out);
    let into: AudioNode = loudness;
    if (filter) {
      const lowpass = context.createBiquadFilter();
      lowpass.Q.value = filter.sharp;
      lowpass.frequency.setValueAtTime(filter.opens, at);
      lowpass.frequency.setTargetAtTime(filter.settles, at, filter.seconds);
      into = lowpass;
      lowpass.connect(loudness);
    }
    for (const detune of detuned) {
      const source = context.createBufferSource();
      source.buffer = this.waves.get(layer)!;
      source.loop = true;
      source.playbackRate.value = 440 * 2 ** ((pitch - 69) / 12) * CYCLE / context.sampleRate;
      source.detune.value = detune + off;
      source.connect(into);
      source.start(at);
      source.stop(gone);
    }
  }

  private strike({ layer, drum, volume }: Hit, at: number): void {
    const source = this.context.createBufferSource(), loudness = this.context.createGain();
    source.buffer = this.drums.get(drum)!;
    loudness.gain.value = volume * DRUMS[drum].volume;
    source.connect(loudness).connect(this.layers[layer]);
    source.start(at);
  }

  private sampled(length: number, sample: (i: number) => number): AudioBuffer {
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = sample(i);
    return buffer;
  }
}
