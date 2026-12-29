import type { Elevator } from '../sim/elevator.ts';
import type { Escalator } from '../sim/escalator.ts';
import Phaser from 'phaser';
import { blessing, glow, lit } from './blessing.ts';
import { explosion, EXPLOSION_SECONDS, OLIVE } from './explosion.ts';
import { Demo, SCENES, type Scene } from '../sim/demo.ts';
import { Showdown } from '../sim/showdown.ts';
import { LEVEL_START, START_WALL, type Interior } from '../sim/level.ts';
import { Simulation, STEP, WALL_TOP, type Prop, type Rect } from '../sim/simulation.ts';
import { difficultyOf } from '../sim/temper.ts';
import { Door, isGun, type Item } from '../sim/items.ts';
import type { SimEvent } from '../sim/events.ts';
import { BULLET_TIME, MAX_HEALTH, NO_INPUT, type Control, type Stickman } from '../sim/stickman.ts';
import type { Point } from '../sim/ragdoll.ts';
import { Music } from './music.ts';
import type { IntroScene } from './introScene.ts';
import { Tension } from './tension.ts';
import { minimap, Seen, type MapLine } from './minimap.ts';
import { HealthBars, type HealthBar } from './healthBars.ts';
import { healthBarArt, type Gauge, type Place } from './healthBarArt.ts';
import { cueFor, fresh, layersOf, SOUNDS } from './sounds.ts';
import { runShape } from './piping.ts';
import { ballArt, cabinetDoor, pillBottle, hourOf, canisterArt, kitArt, decorShape } from './furniture.ts';
import { flames } from './fire.ts';
import { SHEDDING_SECONDS, shedding } from './shedding.ts';
import { interiorShape, sewage, vista } from './walls.ts';
import { barricade, DARK, doorArt, darkness, inTheDark, ladderShape, lampShape, lightCone, paneArt, wallShape } from './world.ts';
import { Brush, type Paint } from './brush.ts';
import { carArt, elevatorArt, elevatorLights, floorsOf, insideCar, leavesArt, shaftArt } from './elevator.ts';
import { escalatorFront, escalatorShape } from './escalator.ts';
import { cartArt } from './shopping.ts';
import { arrowShape, belongings, BLOOD_SECONDS, bloodSpecks, boneColour, buriedShape, casingShapes, crateArt, dustSpecks, EFFECT_SECONDS, enemyColour, effectLines, enemies, faded, figureShape, FOAM_SECONDS, foamPuffs, hitStar, itemColour, grenadeShape, itemShapes, keepsakeShape, LABEL_OFFSET, landings, muzzleFlash, propShape, shards, skeletonShape, slabShape, SMOKE_SECONDS, smokeWisps, STRAINED_COLOUR, swooshes, terrainShapes, WANTED_COLOUR, unburiedShape, type Capsule } from './shapes.ts';

const PIXELS_PER_METRE = 100;
// of a floor with a ladder through it
const HOLE_OPACITY = 0.6;
const VIEW_HEIGHT_METRES = 6;
const GROUND_FROM_BOTTOM_METRES = 0.85;
// a stalled tab resumes where it left off instead of fast-forwarding
const MAX_CATCH_UP_SECONDS = 0.1;
// behind the door
const ENEMY_X = -4.7;
// the world holds its breath when a blow throws somebody
// how quickly time slows down, and how much lower everything sounds then, semitones
const PACING_SECONDS = 0.12;
const SLOWED_PITCH = -7;
const HIT_STOP_SECONDS = { thrown: 0.09, combo: 0.17, blast: 0.06 };
const SHAKE = { milliseconds: { thrown: 160, combo: 160, blast: 420 }, strength: { thrown: 0.006, combo: 0.013, blast: 0.024 } };
// the film: closer, wider when they spread out, black bars above and below
const FILM = { closest: 4.2, widest: 6.4, bar: 0.09, floor: 0.05, headroom: 2.3, overhead: 1.3, ease: 2.5, reach: 4.5 };
// he can shift this far without the camera minding, metres. breathing and swaying take less
// more when he stands still, so that breathing never reaches the end of it
const SLACK = { x: 0.1, still: 0.2, height: 0.2, ease: 4 };
// outdoors: further back, with more to see ahead of him and below. the camera goes up and down with the floor he is on, or with him when he is far from it
const JOURNEY = { height: 7, floor: 2, ahead: 1.4, ease: 3.5, leash: 2.2, wall: 1 };
const EARTH = 0xf1f1f1;
const ROUND = { width: 0.05, height: 0.2, gap: 0.035, above: 0.1 };
const BAR = { width: 2.4, height: 0.13, own: 0.2, margin: 0.25, gap: 0.25, row: 0.24 };
// all of it, with room to spare. shrinks to fit a narrow window
// the last man in the fight scene. a share of the height of the picture, and seconds
// over him while he is dead, in metres, bobbing up and down
const PROMPT = { text: 'Press any key to resurrect', above: 1.1, bob: 0.06, pace: 2.5, margin: 0.2 };
const TITLE = { name: 'THE DOORMAN', at: 0.7, band: 0.16, opens: 0.12, seconds: 1.8 };
// metres on the screen, and how many metres of the world go into one of them. large is a share of the picture
const MAP = {
  width: 3, height: 1.55, margin: 0.2, scale: 15, smallest: 60, large: 0.86, him: 0.05,
  // over everything he has not seen
  unseen: { colour: 0xb9bcc0, hatch: 0x9da1a6, gap: 0.09 },
  lines: { floor: { colour: 0x222222, width: 2 }, wall: { colour: 0x777777, width: 1.2 }, ladder: { colour: 0x3f7fae, width: 2.5 }, elevator: { colour: 0x35a04a, width: 3.5 }, door: { colour: 0xb86a2a, width: 2.5 }, window: { colour: 0x7fc4e0, width: 2.5 } },
};
const HUD_WIDTH = 3 * BAR.width + 2 * (BAR.gap + BAR.margin);

// between two scenes behind the title, and how quickly the camera goes after him there
const CUT = { milliseconds: 220, colour: [120, 120, 120] as const, ease: 5 };
// into an elevator: how much smaller that makes him, and how long it takes
const AWAY = { smaller: 0.1, seconds: 0.4 };

const KEYS: Record<string, Control> = {
  LEFT: 'left', RIGHT: 'right', UP: 'up', DOWN: 'down', SPACE: 'interact', SHIFT: 'run',
  A: 'lightPunch', S: 'heavyPunch', D: 'lightKick', F: 'heavyKick', T: 'taunt', G: 'grenade', B: 'painkiller',
};

export interface GameHandle {
  readonly sim: Simulation;
  // the fight that shift+Q plays, while it plays
  readonly show: Showdown | null;
  // the scene behind the title, while that is up
  readonly demo: string | null;
  // what the music goes by, from 0 to 1
  readonly tension: number;
  // with ?manual the clock only moves through here
  advance(seconds: number): Promise<void>;
  toScreen(point: Point): Point;
  // names of the sounds started so far
  heard: string[];
  // what the counter says, if it is there
  readonly ammo: string | null;
  // the enemies' health bars, beside his own
  readonly bars: HealthBar[];
  // the arrow that points the way, while it does
  readonly arrow: Point | null;
  // who is being introduced
  readonly title: string | null;
  readonly prompt: string | null;
  // from 1 to 6, in the corner
  readonly difficulty: string | null;
  // in the corner of the title
  readonly version: string | null;
  // what the map shows, and whether it is the large one
  readonly map: { lines: MapLine[]; large: boolean } | null;
  // the angles that shift+W writes beside the joints
  readonly angles: string[];
}

declare global {
  interface Window { __game?: GameHandle }
}

export class GameScene extends Phaser.Scene {
  private readonly options = new URLSearchParams(window.location.search);
  private readonly manual = this.options.has('manual');
  private coming: Scene[] = [];
  // what plays behind the title, until somebody presses space. any option goes straight to the game
  private demo: Demo | null = window.location.search ? null : this.nextDemo(null);
  private sim = this.demo?.sim ?? this.newGame();
  private show: Showdown | null = null;
  private view: View = this.demo ? this.stage() : opening(this.sim);
  private slack = SLACK.still;
  // what the film camera is moving towards
  private shot = this.view;
  private readonly down = new Set<Control>();
  // keys tapped and released between two steps still count once
  private readonly tapped = new Set<Control>();
  private pen!: Phaser.GameObjects.Graphics;
  private ammo!: Phaser.GameObjects.Text;
  private difficulty!: Phaser.GameObjects.Text;
  private title!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private skeletons = false;
  private seen = new Seen();
  private largeMap = false;
  private map: MapLine[] = [];
  private healthBars = new HealthBars();
  private music: Music | null = null;
  private tension = new Tension();
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private pending = 0;
  private stopped = 0;
  private slowness = 1;
  // when he was last brought back
  private blessed = Infinity;
  private depths = new Map<Stickman, number>();
  // on his feet since then
  private risen: number | null = null;
  private effects: { event: SimEvent; born: number; floor: number; floors: number[]; lasts: number }[] = [];
  private readonly heard: string[] = [];

  constructor() {
    super('game');
  }

  preload(): void {
    if (!this.demo) this.loadSounds();
  }

  private loadSounds(): void {
    for (const name of SOUNDS) this.load.audio(name, `sounds/${name}.wav`);
  }

  // from the title to the start of the level
  private begin(): void {
    this.demo = null;
    this.scene.stop('intro');
    this.play(null);
  }

  // all of them in some order, then all of them again
  private nextDemo(last: Demo | null): Demo {
    if (this.coming.length === 0) this.coming = Phaser.Math.RND.shuffle(SCENES.filter(scene => scene !== last?.scene));
    const scene = this.coming.pop()!;
    return new Demo(scene, Phaser.Math.RND.pick(scene.seeds));
  }

  private roll(demo: Demo): void {
    this.demo = demo;
    this.play(null, demo.sim);
    this.cameras.main.flash(CUT.milliseconds, ...CUT.colour);
  }

  create(): void {
    if (this.demo) {
      this.scene.launch('intro');
      // meanwhile, so that nobody waits for them
      this.loadSounds();
      this.load.start();
    }
    this.pen = this.add.graphics();
    this.ammo = this.add.text(0, 0, '', { fontFamily: 'sans-serif', fontStyle: 'bold', fontSize: 28, color: '#000' }).setOrigin(0, 0.5).setVisible(false);
    this.difficulty = this.add.text(0, 0, '', { fontFamily: 'sans-serif', fontStyle: 'bold', fontSize: 22, color: '#000', stroke: '#fff', strokeThickness: 5 }).setOrigin(0, 1).setVisible(false);
    this.title = this.add.text(0, 0, TITLE.name, { fontFamily: 'sans-serif', fontStyle: 'bold italic', fontSize: 64, color: '#fff', padding: { x: 12 } }).setOrigin(0.5).setVisible(false);
    this.prompt = this.add.text(0, 0, PROMPT.text, { fontFamily: 'sans-serif', fontStyle: 'bold', fontSize: 34, color: '#000', stroke: '#fff', strokeThickness: 8 }).setOrigin(0.5).setVisible(false);
    for (const [code, control] of Object.entries(KEYS)) {
      const key = this.input.keyboard!.addKey(code);
      key.on('down', () => { this.down.add(control); this.tapped.add(control); });
      key.on('up', () => this.down.delete(control));
    }
    this.input.keyboard!.on('keydown', ({ key, repeat }: KeyboardEvent) => {
      // not left to the title, which is not there yet for the first few frames
      if (this.demo && key === ' ') return this.begin();
      if (this.demo) return;
      if (!repeat) this.sim.resurrect();
      if (key === 'Q' && !repeat) this.play(this.show ? null : new Showdown(this.seed()));
      if (key === 'W' && !repeat) this.skeletons = !this.skeletons;
      if (key.toLowerCase() === 'n' && !repeat && this.music) this.music.on = !this.music.on;
      if (key.toLowerCase() === 'm' && !repeat) this.largeMap = !this.largeMap;
      if (key === 'Escape' && this.show) this.play(null);
    });
    this.game.events.on(Phaser.Core.Events.BLUR, () => this.down.clear());
    const current = { map: () => this.sim.level ? { lines: this.map, large: this.largeMap } : null, sim: () => this.sim, show: () => this.show, demo: () => this.demo?.scene.name ?? null, tension: () => this.tension.value, ammo: () => this.ammo.visible ? this.ammo.text : null, bars: () => this.healthBars.bars, arrow: () => this.arrow(), title: () => this.title.visible ? this.title.text : null, prompt: () => this.prompt.visible ? this.prompt.text : null, difficulty: () => this.difficulty.visible ? this.difficulty.text : null, version: () => this.scene.isActive('intro') ? this.scene.get<IntroScene>('intro').shownVersion : null, angles: () => this.labels.filter(({ visible }) => visible).map(({ text }) => text) };
    window.__game = {
      get sim() { return current.sim(); },
      get show() { return current.show(); },
      get demo() { return current.demo(); },
      get tension() { return current.tension(); },
      advance: async seconds => {
        await this.nextFrame();
        for (let i = Math.round(seconds / STEP); i > 0; i--) this.step();
        await this.nextFrame();
      },
      toScreen: p => this.toScreen(p),
      heard: this.heard,
      get ammo() { return current.ammo(); },
      get title() { return current.title(); },
      get prompt() { return current.prompt(); },
      get difficulty() { return current.difficulty(); },
      get version() { return current.version(); },
      get map() { return current.map(); },
      get bars() { return current.bars(); },
      get arrow() { return current.arrow(); },
      get angles() { return current.angles(); },
    };
  }

  override update(_time: number, delta: number): void {
    if (!this.manual) {
      const seconds = delta / 1000;
      this.stopped = Math.max(0, this.stopped - seconds);
      if (this.stopped === 0) this.pending = Math.min(this.pending + seconds * this.pace(seconds), MAX_CATCH_UP_SECONDS);
      for (; this.pending >= STEP && this.stopped === 0; this.pending -= STEP) this.step();
    }
    this.playMusic();
    this.follow(delta / 1000);
    // a scene of the demo has to play the way it did when it was picked
    this.sim.framed = this.sim.level && !this.demo ? this.framing() : null;
    this.draw();
  }

  // full speed ahead behind the title. nothing starts before the browser allows it
  private playMusic(): void {
    if (this.manual || this.sound.locked || !(this.sound instanceof Phaser.Sound.WebAudioSoundManager) || this.sound.context.state !== 'running') return;
    this.music ??= new Music(this.sound.context, this.sound.destination);
    const { stickman } = this.sim;
    this.music.update(this.demo ? 1 : this.tension.value, !this.demo && (stickman.slowed || stickman.dead));
  }

  // slows down and picks up again within a moment
  private pace(seconds: number): number {
    const wanted = Math.min(this.sim.stickman.slowed ? BULLET_TIME.pace : 1, this.show?.pace ?? this.demo?.pace ?? 1);
    this.slowness += (wanted - this.slowness) * Math.min(1, seconds / PACING_SECONDS);
    return this.slowness;
  }

  private seed(): number {
    const wanted = Number(this.options.get('seed'));
    if (wanted > 0) return wanted;
    return this.manual ? 1 : Phaser.Math.RND.between(1, 1e5);
  }

  private newGame(): Simulation {
    // the room to practise in, or the way to the right
    return new Simulation({ seed: this.seed(), ...(this.options.has('arena') ? { enemy: { x: ENEMY_X } } : { level: true, ...(this.options.has('buildings') && { buildings: Number(this.options.get('buildings')) }), ...(this.options.get('stage') === 'base' && { stage: 'base' }) }) });
  }

  // the fight takes the stage, or hands it back
  private play(show: Showdown | null, sim = show?.sim ?? this.newGame()): void {
    this.show = show;
    this.sound.stopByKey('elevatorMusic');
    this.sim = sim;
    this.effects = [];
    this.healthBars = new HealthBars();
    this.tension = new Tension();
    this.seen = new Seen();
    this.depths.clear();
    this.tapped.clear();
    this.pending = this.stopped = 0;
    this.blessed = Infinity;
    this.risen = null;
    this.slowness = 1;
    this.view = this.shot = this.demo ? this.stage() : opening(this.sim);
  }

  private step(): void {
    const input = { ...NO_INPUT };
    for (const control of [...this.down, ...this.tapped]) input[control] = true;
    if (this.show) this.show.step();
    else if (this.demo) this.demo.step();
    else this.sim.step(input);
    this.healthBars.update(this.sim, STEP);
    this.tension.update(this.sim, STEP);
    this.stepAway();
    this.tapped.clear();
    const { stickman } = this.sim;
    if (!stickman.dead && !stickman.helpless && stickman.action !== 'rise') this.risen ??= this.sim.time;
    for (const event of this.sim.events) {
      const floor = Math.max(this.sim.floorAt(event.x, event.y + 0.2), event.y - VIEW_HEIGHT_METRES);
      this.effects.push({ event, born: this.sim.time, floor, ...landings(event, floor, { open: (from, to) => this.sim.open(from, to), floorAt: (x, y) => this.sim.floorAt(x, y) }) });
      this.playSound(event);
      if (event.kind === 'revived') {
        this.blessed = this.sim.time;
        this.risen = null;
      }
      if ((event.kind === 'slam' || event.kind === 'explosion' || (event.kind === 'hit' && event.thrown)) && !this.manual) {
        const force = event.kind === 'explosion' ? 'blast' : event.kind === 'slam' || event.combo || event.weapon === 'bat' ? 'combo' : 'thrown';
        this.stopped = HIT_STOP_SECONDS[force];
        this.cameras.main.shake(SHAKE.milliseconds[force], SHAKE.strength[force]);
      }
    }
    if (this.show?.done) this.play(null);
    if (this.demo?.done) this.roll(this.nextDemo(this.demo));
  }

  private playSound(event: SimEvent): void {
    // the title is up, and nobody has asked for any noise yet
    if (this.demo) return;
    const whole = cueFor(event);
    if (!whole) return;
    if (event.kind === 'elevator' && event.does === 'ding' && this.sim.stickman.riding) this.sound.stopByKey('elevatorMusic');
    for (const cue of layersOf(whole)) {
      if (cue.chance !== undefined && Phaser.Math.RND.frac() >= cue.chance) continue;
      const name = Phaser.Math.RND.pick(fresh(cue, this.heard));
      this.heard.push(name);
      // a locked browser would save them all up for the first key press
      if (this.sound.locked || !this.cache.audio.exists(name)) continue;
      this.sound.play(name, {
        volume: cue.volume * Phaser.Math.FloatBetween(0.85, 1),
        detune: 100 * (cue.pitch + (this.sim.stickman.slowed && event.kind !== 'bulletTime' ? SLOWED_PITCH : 0) + Phaser.Math.FloatBetween(-cue.spread, cue.spread)),
        pan: Phaser.Math.Clamp((event.x - this.sim.stickman.ragdoll.centre().x) / VIEW_HEIGHT_METRES, -0.7, 0.7),
        delay: cue.delay ?? 0,
      });
    }
  }

  // two frames: one to take in key events, one to draw the result
  private async nextFrame(): Promise<void> {
    for (let i = 0; i < 2; i++) await new Promise(resolve => this.game.events.once(Phaser.Core.Events.POST_RENDER, resolve));
  }

  private follow(seconds: number): void {
    this.slack += ((this.sim.stickman.action === 'idle' ? SLACK.still : SLACK.x) - this.slack) * (1 - Math.exp(-SLACK.ease * seconds));
    const camera = this.cameras.main, hero = this.sim.stickman.ragdoll.centre().x;
    if (this.show) this.view = this.frame(hero, 1 - Math.exp(-FILM.ease * seconds));
    else if (this.demo) this.view = { ...this.view, x: this.view.x + (within(this.view.x, hero, this.slack) - this.view.x) * (1 - Math.exp(-CUT.ease * seconds)) };
    else if (this.sim.level) this.view = this.travel(1 - Math.exp(-JOURNEY.ease * seconds));
    else this.view = { x: within(this.view.x, hero, this.slack), y: 0, height: VIEW_HEIGHT_METRES };
    camera.setZoom(camera.height / (this.view.height * PIXELS_PER_METRE));
    const halfView = camera.width / camera.zoom / 2;
    const limit = Math.max(0, (this.sim.halfWidth + 0.3) * PIXELS_PER_METRE - halfView);
    const least = this.sim.level ? (LEVEL_START - JOURNEY.wall) * PIXELS_PER_METRE + halfView : -limit;
    camera.centerOn(Phaser.Math.Clamp(this.view.x * PIXELS_PER_METRE, least, limit), -(this.view.y + this.view.height / 2 - this.floorMargin()) * PIXELS_PER_METRE);
  }

  // goes with him, looking a little ahead
  private travel(ease: number): View {
    const { ragdoll } = this.sim.stickman, { x, y } = ragdoll.centre(), { height } = ragdoll.floor();
    this.shot = { ...this.shot, x: within(this.shot.x, x, this.slack) };
    const floor = Phaser.Math.Clamp(height, y - JOURNEY.leash, y);
    return { x: this.shot.x + JOURNEY.ahead, y: this.view.y + (floor - this.view.y) * ease, height: JOURNEY.height };
  }

  // the first picture of a scene
  private stage(): View {
    const { start } = this.demo!.scene.backdrop;
    return { x: start.x, y: start.y, height: this.demo!.scene.view.height };
  }

  private floorMargin(): number {
    if (this.demo) return this.demo.scene.view.below;
    if (this.show) return this.view.height * (FILM.bar + FILM.floor);
    return this.sim.level ? JOURNEY.floor : GROUND_FROM_BOTTOM_METRES;
  }

  // eases towards a shot with him and everybody near him in it
  private frame(hero: number, ease: number): View {
    const xs = [hero, ...this.sim.crew.map(({ figure }) => figure.ragdoll.centre().x).filter(x => Math.abs(x - hero) < FILM.reach)];
    const left = Math.min(...xs), right = Math.max(...xs), { width, height } = this.cameras.main;
    const { clinging, ragdoll } = this.sim.stickman, lifted = this.sim.crew.filter(({ figure }) => figure.action === 'held').map(({ figure }) => figure.ragdoll.centre().y + FILM.overhead);
    const top = Math.max((clinging ? this.sim.balcony!.y : ragdoll.floor().height) + FILM.headroom, ...lifted), seen = 1 - 2 * FILM.bar - FILM.floor;
    const wanted = Phaser.Math.Clamp(Math.max((right - left + 3) * height / width, top / seen), FILM.closest, FILM.widest);
    this.shot = { y: 0, x: within(this.shot.x, (left + right + hero) / 3, this.slack), height: within(this.shot.height, wanted, SLACK.height) };
    return { y: 0, x: this.view.x + (this.shot.x - this.view.x) * ease, height: this.view.height + (this.shot.height - this.view.height) * ease };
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
    const { stickman, props, doors } = this.sim;
    const others = enemies(this.sim), { riding } = stickman;
    this.pen.clear();
    this.drawRooms();
    this.pen.lineStyle(2, 0x000000);
    const { slabs, holes } = this.sim.level ? this.drawTerrain() : { slabs: this.sim.balcony ? [slabShape(this.sim.balcony)] : [], holes: [] };
    if (!this.sim.level) {
      this.line({ x: -this.sim.halfWidth, y: 0 }, { x: this.sim.halfWidth, y: 0 });
      for (const x of [-this.sim.halfWidth, this.sim.halfWidth]) this.line({ x, y: 0 }, { x, y: WALL_TOP });
    }
    this.drawFurniture();
    this.pen.lineStyle(2, 0x000000);
    for (const door of doors) {
      const half = Door.thickness / 2, low = door.y + Door.height, high = door.y + door.top;
      this.polygon([{ x: door.x - half, y: low }, { x: door.x - half, y: high }, { x: door.x + half, y: high }, { x: door.x + half, y: low }], 0xffffff);
      this.paint(doorArt(door));
      this.paint(barricade(door));
      this.pen.lineStyle(2, 0x000000);
    }
    for (const prop of props) {
      const art = prop.kind === 'ball' ? ballArt(prop) : paneArt(prop);
      if (art) {
        this.paint(art);
        this.pen.lineStyle(2, 0x000000);
        continue;
      }
      this.polygon(propShape(prop).outline!, 0xffffff);
      this.drawCrate(prop);
    }
    for (const slab of slabs) this.polygon(slab, EARTH);
    for (const elevator of this.sim.elevators) if (this.inView(elevator.lift.x, 2)) this.paint(shaftArt(elevator, this.sim.level?.interiors));
    this.pen.lineStyle(2, 0x000000);
    const dark = this.roomsInView().filter(room => room.dark), hidden = (at: Point): boolean => dark.some(room => inTheDark(room, this.sim.lamps, at));
    // he sees his own weapons in the dark, and whatever lies about, but not what somebody else is holding
    const stands = (item: Item, holder?: Stickman): boolean => (holder ? holder === stickman : !item.propped) && hidden(item.position()), lurks = (item: Item, holder?: Stickman): boolean => holder !== undefined && holder !== stickman && hidden(item.position());
    // blinks before it goes
    const drawn = itemShapes(this.sim).filter(({ item }) => Math.floor(item.fading * 10) % 2 === 0), drawItems = (front: boolean, rider: Stickman | null = null, which: (item: Item, holder?: Stickman) => boolean = () => true): void => {
      for (const { item, parts, inFront } of drawn) {
        const holder = this.sim.figures().find(({ holding }) => holding === item);
        if (inFront === front && (holder?.riding ? holder : null) === rider && which(item, holder)) for (const [i, part] of parts.entries()) this.polygon(holder ? part.map(point => holder.riding ? insideCar(holder.riding, this.sunk(holder, point)) : this.sunk(holder, point)) : part, itemColour(item, i, stands(item, holder) ? DARK.him : undefined));
      }
    };
    drawItems(false);
    for (const thing of this.sim.decor) if (this.inView(thing.x, 2)) this.paint(cabinetDoor(thing));
    this.pen.lineStyle(2, 0x000000);
    for (const casing of casingShapes(this.sim)) this.polygon(casing, 0x000000);
    const light = glow(this.sim.time - this.blessed, this.risen === null ? null : this.sim.time - this.risen), drawHim = (bones: Capsule[]): void => {
      for (const bone of bones) this.capsule(this.away(stickman, bone), lit(hidden(bone.to) ? DARK.him : this.skeletons ? faded(0x000000) : 0x000000, light));
    };
    // behind everybody else
    for (const elevator of new Set(this.sim.figures().flatMap(({ riding: car }) => car ?? []))) {
      this.paint(carArt(elevator));
      for (const figure of this.sim.figures().filter(({ riding: car }) => car === elevator)) {
        drawItems(false, figure);
        if (figure === stickman) drawHim(figureShape(figure));
        else for (const bone of figureShape(figure)) this.capsule(this.away(figure, bone), enemyColour(figure.number));
        drawItems(true, figure);
        for (const { shape, colour } of belongings(figure)) this.capsule(this.away(figure, shape), colour);
      }
      this.paint(leavesArt(elevator, elevator.y, riding === elevator));
      this.pen.lineStyle(2, 0x000000);
    }
    if (!riding) drawHim(buriedShape(stickman));
    for (const { figure, colour } of others) for (const bone of figureShape(figure)) this.capsule(this.away(figure, bone), this.skeletons ? faded(colour) : colour);
    drawItems(true, null, lurks);
    this.drawDarkness();
    drawItems(false, null, stands);
    for (const [elevator, floor] of this.landings()) this.paint(elevatorLights(elevator, floor));
    if (this.sim.dropped.length > 0) for (const { shape, colour } of this.sim.dropped.flatMap(keepsakeShape)) this.capsule(shape, colour);
    this.paint(blessing(stickman.feet(), this.sim.time - this.blessed));
    if (!riding) drawHim(unburiedShape(stickman));
    drawItems(true, null, (item, holder) => !lurks(item, holder));
    for (const grenade of this.sim.grenades) this.paint(grenadeShape(grenade));
    for (const figure of this.sim.figures()) if (!figure.riding) for (const { shape, colour } of belongings(figure)) this.capsule(this.away(figure, shape), colour);
    for (const { figure } of this.sim.crew) this.drawLaser(this.sim.laser(figure));
    if (stickman.swallowing) this.paint(pillBottle(stickman.ragdoll.end(`${stickman.swallowing}Forearm`, 'end'), 0.17, stickman.ragdoll.facing * 2.2));
    for (const escalator of this.escalatorsInView()) this.paint(escalatorFront(escalator));
    for (const room of this.roomsInView()) this.paint(sewage(room, this.sim.time));
    // over whoever is on his way through
    for (const hole of holes) {
      this.pen.fillStyle(EARTH, HOLE_OPACITY);
      this.fill(hole);
      this.pen.lineStyle(2, 0x000000, HOLE_OPACITY);
      this.pen.strokePoints(hole.map(toPixels), true, true);
    }
    for (const figure of this.sim.figures()) for (const { outline, opacity } of swooshes(figure)) {
      this.pen.fillStyle(0x808080, opacity);
      this.fill(outline);
    }
    this.drawSkeletons();
    this.drawEffects();
    this.pen.lineStyle(2, 0x000000);
    const arrow = this.sim.signpost?.arrow;
    if (arrow && !this.sim.departed && !this.demo) this.polygon(arrowShape(arrow.at, arrow.angle), 0x000000, arrow.opacity);
    if (this.demo) return;
    if (this.show) this.letterbox();
    this.drawHud();
    this.drawMap();
    this.drawDifficulty();
    this.titleCard();
    this.drawPrompt();
  }

  private inView(x: number, margin = 1): boolean {
    const camera = this.cameras.main;
    return Math.abs(x - camera.midPoint.x / PIXELS_PER_METRE) < camera.width / camera.zoom / PIXELS_PER_METRE / 2 + margin;
  }

  // everything there is to see
  private framing(): Rect {
    const low = this.view.y - this.floorMargin();
    return { ...this.across(), low, high: low + this.view.height };
  }

  private across(): { left: number; right: number } {
    const camera = this.cameras.main, half = camera.width / camera.zoom / PIXELS_PER_METRE / 2, x = camera.midPoint.x / PIXELS_PER_METRE;
    return { left: x - half, right: x + half };
  }

  private roomsInView(): Interior[] {
    const { left, right } = this.across();
    return this.sim.level?.interiors.filter(({ from, to, y, top }) => to > left && from < right && top > this.view.y - this.view.height && y < this.view.y + this.view.height) ?? [];
  }

  private drawRooms(): void {
    const { left, right } = this.across();
    if (this.sim.level) this.paint(vista(left, right, this.view.y, this.view.y - this.view.height));
    for (const room of this.roomsInView()) this.paint(interiorShape(room));
    const low = this.view.y - this.view.height, high = this.view.y + this.view.height;
    for (const run of this.sim.level?.runs ?? []) if (run.points.some(({ y }) => y > low && y < high) && run.points.some(({ x }) => x > left) && run.points.some(({ x }) => x < right)) this.paint(runShape(run, left, right));
  }

  // how far into the wall everybody has stepped who is in an elevator, or has just been, 0 to 1
  private stepAway(): void {
    for (const figure of this.sim.figures()) {
      const { riding } = figure, before = this.depths.get(figure) ?? Number(riding !== null && figure !== this.sim.stickman);
      const depth = Phaser.Math.Clamp(before + (riding ? 1 : -1) * STEP / AWAY.seconds, 0, 1);
      if (depth > 0) this.depths.set(figure, depth);
      else this.depths.delete(figure);
    }
  }

  // further from us he is smaller, with his feet higher up and his head lower down
  private sunk(figure: Stickman, { x, y }: Point): Point {
    const depth = this.depths.get(figure);
    if (depth === undefined) return { x, y };
    const middle = figure.ragdoll.centre(), scale = 1 - AWAY.smaller * depth;
    return { x: middle.x + (x - middle.x) * scale, y: middle.y + (y - middle.y) * scale };
  }

  private away(figure: Stickman, { from, to, radius }: Capsule): Capsule {
    return { from: this.sunk(figure, from), to: this.sunk(figure, to), radius: radius * (1 - AWAY.smaller * (this.depths.get(figure) ?? 0)) };
  }

  private landings(): [Elevator, number][] {
    return this.sim.elevators.filter(({ lift }) => this.inView(lift.x, 2)).flatMap(elevator => floorsOf(elevator).filter(y => Math.abs(y - this.view.y) < this.view.height).map((y): [Elevator, number] => [elevator, y]));
  }

  private escalatorsInView(): Escalator[] {
    return this.sim.escalators.filter(({ belt: { from, to } }) => this.inView((from + to) / 2, (to - from) / 2 + 1));
  }

  // what is behind everybody, and the walls between the rooms
  private drawFurniture(): void {
    const { decor, lamps, level } = this.sim, hour = hourOf(new Date());
    const high = (y: number): boolean => Math.abs(y - this.view.y) < this.view.height;
    for (const [elevator, floor] of this.landings()) this.paint(elevatorArt(elevator, floor));
    for (const thing of decor) if (this.inView(thing.x, 2) && high(thing.floor)) {
      this.paint(decorShape(thing, this.sim.time, hour));
      if (thing.fire) this.paint(flames(thing.fire));
    }
    for (const kit of this.sim.kits) if (this.inView(kit.at.x) && high(kit.floor)) this.paint(kitArt(kit));
    for (const canister of this.sim.canisters) this.paint(canisterArt(canister));
    for (const escalator of this.escalatorsInView()) this.paint(escalatorShape(escalator));
    for (const cart of this.sim.carts) if (this.inView(cart.body.getPosition().x, 1)) this.paint(cartArt(cart));
    for (const ladder of level?.ladders ?? []) if (this.inView(ladder.x)) this.paint(ladderShape(ladder));
    for (const lamp of lamps) {
      if (!this.inView(lamp.x, 3) || !high(lamp.floor)) continue;
      const cone = lightCone(lamp);
      if (cone) this.paint([{ points: cone, fill: 0xfff2b0, opacity: 0.22 }]);
      this.paint(lampShape(lamp));
    }
    for (const wall of level?.walls ?? []) if (this.inView(wall.x)) this.paint(wallShape(wall, Door.thickness));
  }

  // lifts a little when the lamps are on, and for a moment when somebody fires
  private drawDarkness(): void {
    const { lamps, time } = this.sim, flash = this.effects.some(({ event, born }) => event.kind === 'shot' && time - born < EFFECT_SECONDS / 2);
    for (const room of this.roomsInView()) {
      const shapes = darkness(room, lamps, this.sim.fires);
      this.pen.fillStyle(DARK.colour, flash ? DARK.flash : shapes.length > 1 ? DARK.lit : DARK.opacity);
      for (const shape of shapes) this.fill(shape);
    }
  }

  private paint(paints: readonly Paint[]): void {
    for (const { points, fill, line, width = 1.5, opacity = 1, open } of paints) {
      if (fill !== undefined) {
        this.pen.fillStyle(fill, opacity);
        this.fill(points);
      }
      if (line === undefined) continue;
      this.pen.lineStyle(width, line, opacity);
      this.pen.strokePoints(points.map(toPixels), !open, !open);
    }
  }

  private drawCrate(prop: Prop): void {
    const art = crateArt(prop);
    if (!art) return;
    this.pen.lineStyle(1, 0x999999);
    for (const [from, to] of art.boards) this.line(from, to);
    this.pen.lineStyle(2, 0x000000);
    for (const [from, to] of art.frame) this.line(from, to);
    this.pen.lineStyle(1, 0x000000);
    for (const hole of art.holes) this.polygon(hole, 0x2b2f33);
    for (const patch of art.solid) this.polygon(patch, 0x000000);
    if (art.paper) this.polygon(art.paper, 0xffffff);
    for (const [from, to] of art.ink) this.line(from, to);
    this.pen.lineStyle(2, 0x000000);
  }

  // the ground as far as he can see. what hangs in the air comes later
  private drawTerrain(): { slabs: Point[][]; holes: Point[][] } {
    const camera = this.cameras.main, half = camera.width / camera.zoom / PIXELS_PER_METRE, x = camera.midPoint.x / PIXELS_PER_METRE;
    const { earth, edges, slabs, holes } = terrainShapes(this.sim.level!, x - half, x + half, this.view.y - this.view.height);
    this.pen.fillStyle(EARTH);
    for (const outline of earth) this.fill(outline);
    const left = LEVEL_START - half, low = this.view.y - this.view.height;
    this.fill([{ x: left, y: START_WALL }, { x: LEVEL_START, y: START_WALL }, { x: LEVEL_START, y: low }, { x: left, y: low }]);
    for (const [from, to] of [...edges, [{ x: left, y: START_WALL }, { x: LEVEL_START, y: START_WALL }], [{ x: LEVEL_START, y: START_WALL }, { x: LEVEL_START, y: 0 }]] as const) this.line(from, to);
    return { slabs, holes };
  }

  private arrow(): Point | null {
    const { signpost } = this.sim;
    return signpost && signpost.opacity > 0 ? signpost.at : null;
  }

  // what shift+W shows
  private drawSkeletons(): void {
    const shapes = this.skeletons ? this.sim.figures().map(skeletonShape) : [];
    for (const { bones, wanted } of shapes) {
      this.pen.lineStyle(1.5, WANTED_COLOUR, 0.6);
      for (const [from, to] of wanted) this.line(from, to);
      for (const { name, line: [from, to] } of bones) {
        this.pen.lineStyle(3, boneColour(name));
        this.line(from, to);
      }
    }
    const joints = shapes.flatMap(shape => shape.joints);
    while (this.labels.length < joints.length) this.labels.push(this.add.text(0, 0, '', { fontFamily: 'sans-serif', fontSize: 13 }).setOrigin(0.5));
    for (const [i, label] of this.labels.entries()) {
      const joint = joints[i];
      label.setVisible(joint !== undefined);
      if (!joint) continue;
      const { name, at, degrees, strained } = joint, colour = strained ? STRAINED_COLOUR : boneColour(name);
      this.pen.fillStyle(colour).fillCircle(at.x * PIXELS_PER_METRE, -at.y * PIXELS_PER_METRE, 4);
      label.setText(degrees.toFixed(0)).setColor(`#${colour.toString(16).padStart(6, '0')}`).setPosition((at.x + LABEL_OFFSET[name].x) * PIXELS_PER_METRE, -(at.y + LABEL_OFFSET[name].y) * PIXELS_PER_METRE);
    }
  }

  private drawEffects(): void {
    this.effects = this.effects.filter(({ event, born, lasts }) => this.sim.time - born < (['shatter', 'smash', 'wreck', 'chip', 'door'].includes(event.kind) ? lasts : event.kind === 'smoke' ? SMOKE_SECONDS : event.kind === 'explosion' ? EXPLOSION_SECONDS : event.kind === 'foam' ? FOAM_SECONDS : event.kind === 'shed' ? SHEDDING_SECONDS[event.what] : BLOOD_SECONDS));
    for (const { event, born, floor, floors, lasts } of this.effects) {
      const time = this.sim.time - born, age = time / EFFECT_SECONDS;
      for (const speck of bloodSpecks(event, time, floor)) this.capsule(speck, 0xd00000);
      for (const speck of dustSpecks(event, time, floor)) this.capsule(speck, 0xbbbbbb);
      for (const { puff, opacity } of smokeWisps(event, time)) this.capsule(puff, 0x999999, opacity);
      for (const { puff, opacity } of foamPuffs(event, time)) this.capsule(puff, 0xdfe6ea, opacity);
      this.paint(shedding(event, time, floor));
      this.paint(explosion(event, time));
      for (const { outline, opacity, colour } of shards(event, time, floors, lasts)) {
        this.pen.fillStyle(colour, opacity).lineStyle(1.5, colour === 0 ? 0xffffff : 0x000000, opacity);
        this.fill(outline);
        this.pen.strokePoints(outline.map(toPixels), true, true);
      }
      if (age >= 1) continue;
      this.pen.lineStyle(1.5, 0xd8a800);
      for (const spike of [...hitStar(event, age), ...muzzleFlash(event, age)]) this.polygon(spike, 0xffee00);
      this.pen.lineStyle(event.kind === 'shot' ? 1 : event.kind === 'clash' ? 2 : 4, event.kind === 'shot' ? 0x777777 : event.kind === 'clash' ? 0xe8a000 : 0x000000);
      for (const [from, to] of effectLines(event, age)) this.line(from, to);
    }
  }

  private letterbox(): void {
    const camera = this.cameras.main, { height } = this.view, wide = camera.width / camera.zoom / PIXELS_PER_METRE;
    const x = camera.midPoint.x / PIXELS_PER_METRE - wide, floor = -this.floorMargin(), bar = height * FILM.bar;
    this.pen.fillStyle(0x000000);
    for (const y of [floor, floor + height - bar]) this.fill([{ x, y: y - (y === floor ? 1 : 0) }, { x: x + 2 * wide, y: y - (y === floor ? 1 : 0) }, { x: x + 2 * wide, y: y + bar + (y === floor ? 0 : 1) }, { x, y: y + bar + (y === floor ? 0 : 1) }]);
  }

  private drawPrompt(): void {
    const { sim } = this, { left, right } = this.across(), { x, y } = sim.stickman.ragdoll.centre(), scale = this.view.height / VIEW_HEIGHT_METRES;
    this.prompt.setVisible(sim.departed && !this.show).setScale(scale);
    const half = this.prompt.displayWidth / PIXELS_PER_METRE / 2 + PROMPT.margin, up = PROMPT.above + PROMPT.bob * Math.sin(sim.time * PROMPT.pace);
    this.prompt.setPosition(Phaser.Math.Clamp(x, left + half, Math.max(left + half, right - half)) * PIXELS_PER_METRE, -(y + up * scale) * PIXELS_PER_METRE);
  }

  // a name for the last one, slammed onto a black band that opens and shuts
  private titleCard(): void {
    const age = this.show?.bossSeconds ?? -1, camera = this.cameras.main, { height } = this.view;
    this.title.setVisible(age >= 0 && age < TITLE.seconds);
    if (!this.title.visible) return;
    const open = Math.min(1, age / TITLE.opens, (TITLE.seconds - age) / TITLE.opens), slam = 1 + 1.5 * Math.max(0, 1 - age / TITLE.opens);
    const wide = camera.width / camera.zoom / PIXELS_PER_METRE, x = camera.midPoint.x / PIXELS_PER_METRE, y = -this.floorMargin() + height * TITLE.at, half = height * TITLE.band * open / 2;
    this.pen.fillStyle(0x000000).fillRect(...[x - wide, -y - half, 2 * wide, 2 * half].map(metres => metres * PIXELS_PER_METRE) as [number, number, number, number]);
    this.title.setPosition(x * PIXELS_PER_METRE, -y * PIXELS_PER_METRE).setScale(slam * height / VIEW_HEIGHT_METRES, slam * open * height / VIEW_HEIGHT_METRES);
  }

  // him in the middle with his rounds below, and everybody else on the side they are on
  private drawHud(): void {
    const camera = this.cameras.main, wide = camera.width / camera.zoom / PIXELS_PER_METRE, middle = camera.midPoint.x / PIXELS_PER_METRE;
    const scale = Math.min(this.view.height / VIEW_HEIGHT_METRES, wide / HUD_WIDTH), { width, height, own, margin, gap, row } = BAR;
    const top = this.view.y + this.view.height * (1 - (this.show ? FILM.bar : 0)) - this.floorMargin() - margin * scale;
    this.healthBar({ x: middle - width * scale / 2, top, width: width * scale, height: own * scale }, this.healthBars.own, 0x000000);
    for (const bar of this.healthBars.bars) {
      const sign = bar.side === 'left' ? -1 : 1, from = middle + sign * (width / 2 + gap) * scale;
      if (bar.open > 0) this.healthBar({ x: from, top: top - bar.row * row * scale, width: sign * width * bar.open * scale, height: height * scale }, { ...bar, goal: bar.health }, bar.colour);
    }
    const under = top - (own + 2 * ROUND.above) * scale;
    this.ammoCounter(middle, under, scale);
    const belt = under - (this.ammo.visible ? ROUND.height + ROUND.above : 0) * scale;
    this.grenadeCounter(middle, belt, scale);
    this.pillCounter(middle, belt - (this.sim.stickman.grenades > 0 ? ROUND.height + ROUND.above : 0) * scale, scale);
  }

  // in the corner, under the floor he stands on. or all of it, as far as it fits
  private drawMap(): void {
    if (!this.sim.level) return;
    const camera = this.cameras.main, half = camera.width / camera.zoom / PIXELS_PER_METRE / 2, middle = camera.midPoint.x / PIXELS_PER_METRE, low = this.view.y - this.floorMargin(), high = low + this.view.height, { seen, largeMap } = this;
    seen.look(this.framing());
    const panel = largeMap ? { left: middle - half * MAP.large, right: middle + half * MAP.large, low: low + this.view.height * (1 - MAP.large) / 2, high: high - this.view.height * (1 - MAP.large) / 2 } : { left: middle + half - MAP.margin - MAP.width, right: middle + half - MAP.margin, low: low + MAP.margin, high: low + MAP.margin + MAP.height };
    const bounds = seen.bounds!, wide = panel.right - panel.left, tall = panel.high - panel.low, fits = Math.max((bounds.right - bounds.left) / wide, (bounds.high - bounds.low) / tall) * 1.05;
    const scale = largeMap ? Phaser.Math.Clamp(fits, MAP.scale, MAP.smallest) : MAP.scale, him = this.sim.stickman.ragdoll.centre(), all = largeMap && fits <= scale;
    const centre = all ? { x: (bounds.left + bounds.right) / 2, y: (bounds.low + bounds.high) / 2 } : him, place = ({ x, y }: Point): Point => ({ x: (panel.left + panel.right) / 2 + (x - centre.x) / scale, y: (panel.low + panel.high) / 2 + (y - centre.y) / scale });
    const window = { left: centre.x - wide * scale / 2, right: centre.x + wide * scale / 2, low: centre.y - tall * scale / 2, high: centre.y + tall * scale / 2 };
    this.map = minimap(this.sim.level, this.sim.doors.map(({ x, y }) => ({ x, y, high: Door.height })), this.sim.props.filter(prop => prop.kind === 'pane').map(({ body, size }) => ({ x: body.getPosition().x, y: body.getPosition().y - size / 2, high: size })), seen, window);
    const frame = [{ x: panel.left, y: panel.low }, { x: panel.right, y: panel.low }, { x: panel.right, y: panel.high }, { x: panel.left, y: panel.high }];
    this.paint([{ points: frame, fill: MAP.unseen.colour, opacity: largeMap ? 0.96 : 0.88 }]);
    this.hatch(panel);
    for (const area of seen.areas(window)) {
      const from = place({ x: area.left, y: area.high }), to = place({ x: area.right, y: area.low });
      this.pen.fillStyle(0xffffff).fillRect(from.x * PIXELS_PER_METRE, -from.y * PIXELS_PER_METRE, (to.x - from.x) * PIXELS_PER_METRE, (from.y - to.y) * PIXELS_PER_METRE);
    }
    this.paint([{ points: frame, line: 0x000000, width: 2 }]);
    for (const { from, to, kind } of this.map) {
      const { colour, width } = MAP.lines[kind];
      this.pen.lineStyle(width, colour);
      this.line(place(from), place(to));
    }
    const { x, y } = place(him);
    this.pen.fillStyle(0xd03020).fillCircle(x * PIXELS_PER_METRE, -y * PIXELS_PER_METRE, MAP.him * PIXELS_PER_METRE);
  }

  private drawLaser(beam: { from: Point; to: Point } | null): void {
    if (!beam) return;
    const { from, to } = beam, flicker = 0.85 + 0.15 * Math.sin(this.sim.time * 70);
    for (const [width, colour, opacity] of [[5, 0xff2020, 0.2], [1.6, 0xff1010, 0.9]] as const) {
      this.pen.lineStyle(width, colour, opacity * flicker);
      this.line(from, to);
    }
    this.pen.fillStyle(0xff2020, 0.35).fillCircle(to.x * PIXELS_PER_METRE, -to.y * PIXELS_PER_METRE, 0.07 * PIXELS_PER_METRE);
    this.pen.fillStyle(0xff1010).fillCircle(to.x * PIXELS_PER_METRE, -to.y * PIXELS_PER_METRE, 0.03 * PIXELS_PER_METRE);
  }

  // slanting lines from edge to edge
  private hatch({ left, right, low, high }: Rect): void {
    const tall = high - low;
    this.pen.lineStyle(1, MAP.unseen.hatch);
    for (let x = left - tall + MAP.unseen.gap; x < right; x += MAP.unseen.gap) {
      const from = Math.max(left, x), to = Math.min(right, x + tall);
      this.line({ x: from, y: low + from - x }, { x: to, y: low + to - x });
    }
  }

  private drawDifficulty(): void {
    const { level, hardness } = this.sim, { left, low } = this.framing();
    this.difficulty.setVisible(level !== null).setText(`Difficulty ${difficultyOf(hardness)}`).setPosition((left + MAP.margin) * PIXELS_PER_METRE, -(low + MAP.margin) * PIXELS_PER_METRE);
  }

  // one mark for every round left, and how many that is
  private ammoCounter(middle: number, top: number, scale: number): void {
    const { holding } = this.sim.stickman;
    this.ammo.setVisible(isGun(holding?.kind));
    if (!this.ammo.visible) return;
    const { rounds } = holding!, { width, height, gap } = ROUND, step = (width + gap) * scale;
    this.ammo.setText(`${rounds}`).setScale(scale);
    const left = middle - (rounds * step + 0.06 * scale + this.ammo.displayWidth / PIXELS_PER_METRE) / 2;
    this.pen.lineStyle(1, 0x000000);
    for (let i = 0; i < rounds; i++) {
      const x = left + i * step, right = x + width * scale, bottom = top - height * scale, shoulder = top - height * scale / 3;
      this.polygon([{ x, y: bottom }, { x, y: shoulder }, { x: (x + right) / 2, y: top }, { x: right, y: shoulder }, { x: right, y: bottom }], 0x000000);
    }
    this.ammo.setPosition((left + rounds * step + 0.06 * scale) * PIXELS_PER_METRE, -(top - height * scale / 2) * PIXELS_PER_METRE);
  }

  private grenadeCounter(middle: number, top: number, scale: number): void {
    const { grenades } = this.sim.stickman, r = 0.05 * scale;
    for (let i = 0; i < grenades; i++) this.paint(new Brush({ x: middle + (i - (grenades - 1) / 2) * 3 * r, y: top - 2 * r }).round(0, 0, r, OLIVE, 0x000000, r * 1.25).box(-r * 0.35, r * 1.1, r * 0.35, r * 1.7, 0x8d989f, 0x000000, 1).paints);
  }

  private pillCounter(middle: number, top: number, scale: number): void {
    const { painkillers } = this.sim.stickman, tall = 0.3 * scale;
    for (let i = 0; i < painkillers; i++) this.paint(pillBottle({ x: middle + (i - (painkillers - 1) / 2) * tall * 0.75, y: top - tall }, tall));
  }

  // health in points
  private healthBar(place: Place, { health, was, goal }: Gauge, colour: number): void {
    const share = (points: number): number => Phaser.Math.Clamp(points / MAX_HEALTH, 0, 1);
    this.paint(healthBarArt(place, { health: share(health), was: share(was), goal: share(goal) }, colour, this.sim.time));
  }

  private capsule({ from, to, radius }: Capsule, colour: number, opacity = 1): void {
    const r = radius * PIXELS_PER_METRE;
    this.pen.fillStyle(colour, opacity);
    for (const p of [from, to]) this.pen.fillCircle(p.x * PIXELS_PER_METRE, -p.y * PIXELS_PER_METRE, r);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length === 0) return;
    const nx = -(to.y - from.y) / length * radius, ny = (to.x - from.x) / length * radius;
    this.fill([{ x: from.x + nx, y: from.y + ny }, { x: to.x + nx, y: to.y + ny }, { x: to.x - nx, y: to.y - ny }, { x: from.x - nx, y: from.y - ny }]);
  }

  private polygon(points: Point[], colour: number, opacity = 1): void {
    this.pen.fillStyle(colour, opacity);
    this.fill(points);
    if (opacity < 1) return;
    this.pen.strokePoints(points.map(toPixels), true, true);
  }

  private fill(points: Point[]): void {
    this.pen.fillPoints(points.map(toPixels), true);
  }

  private line(a: Point, b: Point): void {
    this.pen.lineBetween(a.x * PIXELS_PER_METRE, -a.y * PIXELS_PER_METRE, b.x * PIXELS_PER_METRE, -b.y * PIXELS_PER_METRE);
  }
}

// y is the floor he is on
interface View { x: number; y: number; height: number }
const opening = ({ level }: Simulation): View => ({ x: 0, y: 0, height: level ? JOURNEY.height : VIEW_HEIGHT_METRES });

const toPixels = ({ x, y }: Point): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x * PIXELS_PER_METRE, -y * PIXELS_PER_METRE);

const within = (value: number, middle: number, slack: number): number => Phaser.Math.Clamp(value, middle - slack, middle + slack);
