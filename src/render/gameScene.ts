import Phaser from 'phaser';
import { Simulation, ARENA_HALF_WIDTH, STEP, WALL_TOP } from '../sim/simulation.ts';
import { Door } from '../sim/items.ts';
import type { SimEvent } from '../sim/events.ts';
import { NO_INPUT, type Control } from '../sim/stickman.ts';
import type { Point } from '../sim/ragdoll.ts';
import { cueFor, SOUNDS } from './sounds.ts';
import { castShadow, casingShapes, doorShape, EFFECT_SECONDS, effectLines, figureShape, itemShape, propShape, type Capsule } from './shapes.ts';

const PIXELS_PER_METRE = 100;
const VIEW_HEIGHT_METRES = 6;
const GROUND_FROM_BOTTOM_METRES = 0.85;
// a stalled tab resumes where it left off instead of fast-forwarding
const MAX_CATCH_UP_SECONDS = 0.1;

const KEYS: Record<string, Control> = {
  LEFT: 'left', RIGHT: 'right', UP: 'up', DOWN: 'down', SPACE: 'interact', SHIFT: 'run',
  A: 'punch', S: 'kick', D: 'uppercut', F: 'flyingKick',
};

export interface GameHandle {
  sim: Simulation;
  // with ?manual the clock only moves through here
  advance(seconds: number): Promise<void>;
  toScreen(point: Point): Point;
  // names of the sounds started so far
  heard: string[];
}

declare global {
  interface Window { __game?: GameHandle }
}

export class GameScene extends Phaser.Scene {
  private readonly sim = new Simulation();
  private readonly manual = new URLSearchParams(window.location.search).has('manual');
  private readonly down = new Set<Control>();
  // keys tapped and released between two steps still count once
  private readonly tapped = new Set<Control>();
  private pen!: Phaser.GameObjects.Graphics;
  private pending = 0;
  private effects: { event: SimEvent; born: number }[] = [];
  private readonly heard: string[] = [];

  preload(): void {
    for (const name of SOUNDS) this.load.audio(name, `sounds/${name}.wav`);
  }

  create(): void {
    this.pen = this.add.graphics();
    for (const [code, control] of Object.entries(KEYS)) {
      const key = this.input.keyboard!.addKey(code);
      key.on('down', () => { this.down.add(control); this.tapped.add(control); });
      key.on('up', () => this.down.delete(control));
    }
    this.game.events.on(Phaser.Core.Events.BLUR, () => this.down.clear());
    window.__game = {
      sim: this.sim,
      advance: async seconds => {
        await this.nextFrame();
        for (let i = Math.round(seconds / STEP); i > 0; i--) this.step();
        await this.nextFrame();
      },
      toScreen: p => this.toScreen(p),
      heard: this.heard,
    };
  }

  override update(_time: number, delta: number): void {
    if (!this.manual) {
      this.pending = Math.min(this.pending + delta / 1000, MAX_CATCH_UP_SECONDS);
      for (; this.pending >= STEP; this.pending -= STEP) this.step();
    }
    this.follow();
    this.draw();
  }

  private step(): void {
    const input = { ...NO_INPUT };
    for (const control of [...this.down, ...this.tapped]) input[control] = true;
    this.sim.step(input);
    this.tapped.clear();
    for (const event of this.sim.events) {
      this.effects.push({ event, born: this.sim.time });
      this.playSound(event);
    }
  }

  private playSound(event: SimEvent): void {
    const cue = cueFor(event);
    if (!cue) return;
    const name = Phaser.Math.RND.pick(cue.sounds);
    this.heard.push(name);
    // a locked browser would save them all up for the first key press
    if (this.sound.locked) return;
    this.sound.play(name, {
      volume: cue.volume * Phaser.Math.FloatBetween(0.85, 1),
      detune: 100 * (cue.pitch + Phaser.Math.FloatBetween(-cue.spread, cue.spread)),
      pan: Phaser.Math.Clamp((event.x - this.sim.stickman.ragdoll.centre().x) / VIEW_HEIGHT_METRES, -0.7, 0.7),
    });
  }

  // two frames: one to take in key events, one to draw the result
  private async nextFrame(): Promise<void> {
    for (let i = 0; i < 2; i++) await new Promise(resolve => this.game.events.once(Phaser.Core.Events.POST_RENDER, resolve));
  }

  private follow(): void {
    const camera = this.cameras.main;
    camera.setZoom(camera.height / (VIEW_HEIGHT_METRES * PIXELS_PER_METRE));
    const halfView = camera.width / camera.zoom / 2;
    const limit = Math.max(0, (ARENA_HALF_WIDTH + 0.3) * PIXELS_PER_METRE - halfView);
    const x = this.sim.stickman.ragdoll.centre().x * PIXELS_PER_METRE;
    camera.centerOn(Phaser.Math.Clamp(x, -limit, limit), -(VIEW_HEIGHT_METRES / 2 - GROUND_FROM_BOTTOM_METRES) * PIXELS_PER_METRE);
  }

  // css pixels
  private toScreen({ x, y }: Point): Point {
    const camera = this.cameras.main;
    const scale = camera.zoom * this.scale.zoom;
    const css = (world: number, middle: number, size: number): number => (world - middle) * scale + size * this.scale.zoom / 2;
    return {
      x: css(x * PIXELS_PER_METRE, camera.scrollX + camera.width / 2, camera.width),
      y: css(-y * PIXELS_PER_METRE, camera.scrollY + camera.height / 2, camera.height),
    };
  }

  private draw(): void {
    const { stickman, props, items, doors } = this.sim;
    const figure = figureShape(stickman.ragdoll);
    this.pen.clear();
    for (const bone of figure) this.capsule(castShadow(bone), 0xbbbbbb);
    this.pen.lineStyle(2, 0x000000);
    this.line({ x: -ARENA_HALF_WIDTH, y: 0 }, { x: ARENA_HALF_WIDTH, y: 0 });
    for (const x of [-ARENA_HALF_WIDTH, ARENA_HALF_WIDTH]) this.line({ x, y: 0 }, { x, y: WALL_TOP });
    for (const door of doors) {
      const half = Door.thickness / 2;
      this.polygon([{ x: door.x - half, y: Door.height }, { x: door.x - half, y: WALL_TOP }, { x: door.x + half, y: WALL_TOP }, { x: door.x + half, y: Door.height }], 0xffffff);
      this.polygon(doorShape(door), 0xffffff);
    }
    for (const prop of props) {
      const { outline, centre, angle, radius } = propShape(prop);
      if (prop.kind === 'bag') this.line(prop.hook, { x: (outline![2]!.x + outline![3]!.x) / 2, y: (outline![2]!.y + outline![3]!.y) / 2 });
      if (outline) {
        this.polygon(outline, 0xffffff);
      } else {
        this.pen.fillStyle(0xffffff).fillCircle(centre.x * PIXELS_PER_METRE, -centre.y * PIXELS_PER_METRE, radius * PIXELS_PER_METRE);
        this.pen.strokeCircle(centre.x * PIXELS_PER_METRE, -centre.y * PIXELS_PER_METRE, radius * PIXELS_PER_METRE);
        this.line(centre, { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius });
      }
    }
    for (const item of items) for (const part of itemShape(item)) this.polygon(part, 0x000000);
    for (const casing of casingShapes(this.sim)) this.polygon(casing, 0x000000);
    for (const bone of figure) this.capsule(bone, 0x000000);
    this.effects = this.effects.filter(({ born }) => this.sim.time - born < EFFECT_SECONDS);
    this.pen.lineStyle(4, 0x000000);
    for (const { event, born } of this.effects) for (const [from, to] of effectLines(event, (this.sim.time - born) / EFFECT_SECONDS)) this.line(from, to);
  }

  private capsule({ from, to, radius }: Capsule, colour: number): void {
    const r = radius * PIXELS_PER_METRE;
    this.pen.fillStyle(colour);
    for (const p of [from, to]) this.pen.fillCircle(p.x * PIXELS_PER_METRE, -p.y * PIXELS_PER_METRE, r);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length === 0) return;
    const nx = -(to.y - from.y) / length * radius, ny = (to.x - from.x) / length * radius;
    this.fill([{ x: from.x + nx, y: from.y + ny }, { x: to.x + nx, y: to.y + ny }, { x: to.x - nx, y: to.y - ny }, { x: from.x - nx, y: from.y - ny }]);
  }

  private polygon(points: Point[], colour: number): void {
    this.pen.fillStyle(colour);
    this.fill(points);
    this.pen.strokePoints(points.map(toPixels), true, true);
  }

  private fill(points: Point[]): void {
    this.pen.fillPoints(points.map(toPixels), true);
  }

  private line(a: Point, b: Point): void {
    this.pen.lineBetween(a.x * PIXELS_PER_METRE, -a.y * PIXELS_PER_METRE, b.x * PIXELS_PER_METRE, -b.y * PIXELS_PER_METRE);
  }
}

const toPixels = ({ x, y }: Point): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x * PIXELS_PER_METRE, -y * PIXELS_PER_METRE);
