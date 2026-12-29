import Phaser from 'phaser';
import { drawPixels, drawWord, type Word } from './lettering.ts';
import { keepUpToDate, VERSION } from './updates.ts';

// where they end up is in shares of the title's own size, from its middle
const WORDS: (Word & { x: number; y: number; from: number; lands: number })[] = [
  { text: 'STICK', sizes: [1.35, 1.08, 1, 1.08, 1.3], hangs: false, x: -0.04, y: -0.235, from: -1.5, lands: 0.35 },
  { text: 'FIGHT', sizes: [1.3, 1.08, 1, 1.08, 1.35], hangs: true, x: 0.04, y: 0.235, from: 1.5, lands: 0.7 },
];
const PROMPT = { text: 'PRESS SPACE TO PLAY', at: 0.93, wide: 0.42, after: 1.1, blink: 0.55 };
// pixels to a unit of the drawing, enough for a large screen
const SHARPNESS = 4;
const TITLE = { width: 0.8, height: 0.42, at: 0.24, tilt: -0.05 };
// over the fights behind it
const VEIL = { colour: 0x4a4a4a, opacity: 0.6 };
// in the corner, in shares of the height
const SMALL_PRINT = { size: 0.018, least: 11, margin: 0.015, opacity: 0.7 };
const FLIGHT_SECONDS = 0.22;
const FLASH_MILLISECONDS = 180;
const SHAKE = { milliseconds: 180, strength: 0.012 };

export class IntroScene extends Phaser.Scene {
  private words: Phaser.GameObjects.Image[] = [];
  private prompt!: Phaser.GameObjects.Image;
  private veil!: Phaser.GameObjects.Rectangle;
  private version!: Phaser.GameObjects.Text;
  private age = 0;

  constructor() {
    super('intro');
  }

  create(): void {
    this.veil = this.add.rectangle(0, 0, 1, 1, VEIL.colour, VEIL.opacity).setOrigin(0);
    this.words = WORDS.map(word => this.picture(word.text, drawWord(word, SHARPNESS)));
    this.prompt = this.picture('prompt', drawPixels(PROMPT.text));
    this.prompt.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.version = this.add.text(0, 0, VERSION, { fontFamily: 'sans-serif', color: '#fff' }).setOrigin(1, 1).setAlpha(SMALL_PRINT.opacity);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, keepUpToDate());
  }

  override update(_time: number, delta: number): void {
    const before = this.age, { width, height } = this.scale;
    this.age += delta / 1000;
    this.veil.setSize(width, height);
    const across = Math.max(...this.words.map(word => word.width)), tall = this.words[0]!.height * 2;
    const scale = Math.min(width * TITLE.width / across, height * TITLE.height / tall);
    for (const [i, { x, y, from, lands }] of WORDS.entries()) {
      const left = Phaser.Math.Clamp((lands - this.age) / FLIGHT_SECONDS, 0, 1);
      this.words[i]!.setPosition(width / 2 + x * across * scale + from * width * left, height * TITLE.at + y * tall * scale).setScale(scale * (1 + left)).setRotation(TITLE.tilt);
      if (before < lands && this.age >= lands) {
        this.cameras.main.flash(FLASH_MILLISECONDS);
        this.cameras.main.shake(SHAKE.milliseconds, SHAKE.strength);
      }
    }
    const margin = height * SMALL_PRINT.margin;
    this.version.setFontSize(Math.round(Math.max(height * SMALL_PRINT.size, SMALL_PRINT.least * window.devicePixelRatio))).setPosition(width - margin, height - margin);
    const waited = this.age - PROMPT.after, size = Math.max(1, Math.round(Math.max(width * PROMPT.wide, Math.min(width * 0.9, 300)) / this.prompt.width));
    this.prompt.setVisible(waited >= 0 && Math.floor(waited / PROMPT.blink) % 2 === 0).setPosition(Math.round(width / 2), Math.round(height * PROMPT.at)).setScale(size);
  }

  // what it says in the corner
  get shownVersion(): string {
    return this.version.text;
  }

  private picture(key: string, canvas: HTMLCanvasElement): Phaser.GameObjects.Image {
    this.textures.addCanvas(key, canvas);
    return this.add.image(0, 0, key);
  }
}
