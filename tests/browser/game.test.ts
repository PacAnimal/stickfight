import { expect, test as base, type Page } from '@playwright/test';
import type { Action } from '../../src/sim/stickman.ts';
import type { Point } from '../../src/sim/ragdoll.ts';
import { SOUNDS } from '../../src/render/sounds.ts';

interface State { x: number; action: Action; attack: string | null; running: boolean; holding: string | null; head: Point; screen: Point }

declare global {
  interface Window { __played: AudioBufferSourceNode[] }
}

class Game {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  // the clock only moves when told to, so nothing here depends on the machine
  async open(query = '?arena&manual'): Promise<void> {
    await this.page.goto(`/${query}`);
    await this.page.waitForFunction(() => window.__game !== undefined);
  }

  // without options it starts with the title
  async title(): Promise<void> {
    await this.page.goto('/');
    await this.page.waitForFunction(() => Boolean(window.__game?.demo));
  }

  async advance(seconds: number): Promise<State> {
    return this.page.evaluate(async duration => {
      const game = window.__game!;
      await game.advance(duration);
      const { stickman } = game.sim;
      const head = stickman.ragdoll.end('head', 'end');
      return {
        x: stickman.ragdoll.centre().x, action: stickman.action, attack: stickman.attack?.kind ?? null, running: stickman.running,
        holding: stickman.holding?.kind ?? null, head: { x: head.x, y: head.y }, screen: game.toScreen(head),
      };
    }, seconds);
  }

  async hold(keys: string[], seconds: number): Promise<State> {
    for (const key of keys) await this.page.keyboard.down(key);
    const state = await this.advance(seconds);
    for (const key of keys) await this.page.keyboard.up(key);
    await this.advance(0.01);
    return state;
  }

  heard(): Promise<string[]> {
    return this.page.evaluate(() => window.__game!.heard);
  }
}

const test = base.extend<{ game: Game }>({
  game: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', e => problems.push(e.message));
    page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
    page.on('response', r => { if (!r.ok() && r.status() !== 304) problems.push(`${r.status()} ${r.url()}`); });
    await use(new Game(page));
    expect(problems).toEqual([]);
  },
});

test('arrow keys walk, jump and duck', async ({ game }) => {
  await game.open();
  expect((await game.hold(['ArrowRight'], 1.5)).x).toBeGreaterThan(0.8);
  expect((await game.hold(['ArrowLeft'], 3)).x).toBeLessThan(0);
  await game.advance(1);
  expect((await game.hold(['ArrowUp'], 0.3)).action).toBe('air');
  await game.advance(1.5);
  expect((await game.hold(['ArrowDown'], 0.6)).action).toBe('duck');
  expect((await game.advance(1.5)).action).toBe('idle');
});

test('shift toggles running', async ({ game }) => {
  await game.open();
  expect((await game.hold(['Shift'], 0.1)).running).toBe(true);
  expect((await game.hold(['ArrowRight'], 1.5)).x).toBeGreaterThan(2.5);
  expect((await game.hold(['Shift'], 0.1)).running).toBe(false);
});

for (const [key, attack] of [['a', 'lightPunch'], ['s', 'heavyPunch'], ['d', 'lightKick'], ['f', 'heavyKick']] as const) {
  test(`${key} is the ${attack}`, async ({ game }) => {
    await game.open();
    expect((await game.hold([key], 0.12)).attack).toBe(attack);
    await game.advance(0.2);
    expect((await game.heard()).some(name => name.endsWith('Swing'))).toBe(true);
  });
}

test('crouch and space picks up and drops, space alone never attacks', async ({ game }) => {
  await game.open();
  expect((await game.hold(['Space'], 0.1)).attack).toBeNull();
  await game.hold(['ArrowRight'], 0.9);
  await game.page.keyboard.down('ArrowDown');
  await game.advance(0.5);
  await game.hold(['Space'], 0.05);
  expect((await game.advance(0.6)).holding).toBe('gun');
  await game.hold(['Space'], 0.05);
  expect((await game.advance(0.6)).holding).toBeNull();
});

test('a tap shorter than a frame still counts', async ({ game }) => {
  await game.open();
  await game.page.keyboard.press('a');
  expect((await game.advance(0.05)).attack).toBe('lightPunch');
});

test('keys let go of while the window is away do not stick', async ({ game }) => {
  await game.open();
  await game.page.keyboard.down('ArrowRight');
  await game.advance(1);
  await game.page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await game.advance(1);
  const { x } = await game.advance(0.5);
  expect((await game.advance(1)).x).toBeCloseTo(x, 1);
});

test('draws him where the simulation says he is, at any size', async ({ game }) => {
  await game.open();
  for (const viewport of [{ width: 1280, height: 720 }, { width: 500, height: 900 }, { width: 1900, height: 500 }]) {
    await game.page.setViewportSize(viewport);
    await expect.poll(() => game.page.evaluate(() => document.querySelector('canvas')!.getBoundingClientRect().width)).toBeCloseTo(viewport.width, 0);
    const { screen } = await game.advance(0.02);
    const shot = await game.page.screenshot({ clip: { x: Math.round(screen.x), y: Math.round(screen.y), width: 1, height: 1 } });
    const pixel = await game.page.evaluate(async data => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(1, 1).getContext('2d')!;
      context.drawImage(image, 0, 0);
      return [...context.getImageData(0, 0, 1, 1).data];
    }, shot.toString('base64'));
    expect(pixel).toEqual([0, 0, 0, 255]);
  }
});

test('the camera follows him when he walks, but not when he breathes', async ({ game }) => {
  await game.open();
  const origin = (): Promise<Point> => game.page.evaluate(() => window.__game!.toScreen({ x: 0, y: 0 }));
  const start = await origin();
  await game.page.keyboard.down('ArrowRight');
  await game.advance(1);
  await game.page.keyboard.up('ArrowRight');
  await game.advance(1);
  const still = await origin();
  expect(still.x).toBeLessThan(start.x - 20);
  for (let i = 0; i < 10; i++) {
    await game.advance(0.7);
    expect(await origin()).toEqual(still);
  }
});

test('loads every sound and plays them at varying pitch', async ({ game }) => {
  const loaded = new Set<string>();
  game.page.on('response', r => { if (r.url().endsWith('.wav')) loaded.add(r.url().split('/').at(-1)!.replace('.wav', '')); });
  await game.page.addInitScript(() => {
    window.__played = [];
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if ((this.buffer?.length ?? 0) > 1) window.__played.push(this);
      return start.apply(this, args);
    };
  });
  await game.open();
  expect(loaded).toEqual(new Set(SOUNDS));
  await game.page.mouse.click(100, 100);
  await game.page.keyboard.press('Shift');
  const punch = async (): Promise<number> => {
    await game.hold(['a'], 0.6);
    return game.page.evaluate(() => window.__played.length);
  };
  // the browser unlocks the sound in its own time
  await expect.poll(punch, { timeout: 25_000 }).toBeGreaterThan(0);
  for (let i = 0; i < 6; i++) await punch();
  expect(await punch()).toBeGreaterThan(5);
  const pitches = await game.page.evaluate(() => window.__played.map(node => node.playbackRate.value.toFixed(3)));
  expect(new Set(pitches).size).toBeGreaterThan(3);
});

test('shift+W shows the skeleton with the angle of every joint, and hides it again', async ({ game }) => {
  await game.open();
  const angles = (): Promise<string[]> => game.page.evaluate(() => window.__game!.angles);
  expect(await angles()).toEqual([]);
  await game.page.keyboard.press('Shift+W');
  await game.advance(0.1);
  const shown = await angles();
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.length % 12).toBe(0);
  expect(shown.every(text => /^-?\d+$/.test(text))).toBe(true);
  await game.page.keyboard.press('Shift+W');
  await game.advance(0.1);
  expect(await angles()).toEqual([]);
});

test('counts the rounds left while he holds a gun', async ({ game }) => {
  await game.open();
  const counter = (): Promise<string | null> => game.page.evaluate(() => window.__game!.ammo);
  expect(await counter()).toBeNull();
  const rounds = await game.page.evaluate(() => {
    const { items, stickman } = window.__game!.sim, gun = items.find(({ kind }) => kind === 'gun')!;
    stickman.take(gun);
    return gun.rounds;
  });
  await game.advance(0.3);
  expect(await counter()).toBe(`${rounds}`);
  await game.hold(['a'], 0.4);
  expect(await counter()).toBe(`${rounds - 1}`);
});

test('g pulls the pin, and letting go throws the grenade', async ({ game }) => {
  await game.open();
  await game.page.evaluate(() => { window.__game!.sim.stickman.grenades = 2; });
  await game.hold(['g'], 0.8);
  const thrown = await game.page.evaluate(() => {
    const { stickman, grenades } = window.__game!.sim;
    return { left: stickman.grenades, live: grenades.map(({ live }) => live) };
  });
  expect(thrown).toEqual({ left: 1, live: [true] });
  await game.advance(3);
  expect(await game.page.evaluate(() => window.__game!.sim.grenades.length)).toBe(0);
});

test('stays dead until any key is pressed, and says so', async ({ game }) => {
  const state = (): Promise<{ dead: boolean; prompt: string | null }> => game.page.evaluate(() => ({ dead: window.__game!.sim.stickman.dead, prompt: window.__game!.prompt }));
  await game.open();
  await game.advance(0.2);
  expect(await state()).toEqual({ dead: false, prompt: null });
  await game.page.evaluate(() => { const { sim } = window.__game!; sim.stickman.hurt({ damage: 500, launch: [0, 0], spin: 0, knockdown: true }, -1, sim); });
  await game.advance(8);
  expect(await state()).toEqual({ dead: true, prompt: 'Press any key to resurrect' });
  await game.page.keyboard.press('Enter');
  await game.advance(0.7);
  expect(await state()).toEqual({ dead: false, prompt: null });
});

test('the title waits for space, and no other key', async ({ game }) => {
  const { page } = game, started = (): Promise<boolean> => page.evaluate(() => window.__game!.demo === null);
  await game.title();
  await page.keyboard.press('Enter');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await started()).toBe(false);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__game!.demo === null);
});

test.describe('the version', () => {
  // how often the page was loaded, with the server saying there is that version
  async function loads({ page }: Game, newest?: string): Promise<() => number> {
    let count = 0;
    page.on('load', () => count++);
    if (newest) await page.route('**/version.txt?*', route => route.fulfill({ body: newest }));
    return () => count;
  }
  const asked = ({ page }: Game): Promise<unknown> => page.waitForResponse(/version\.txt/);

  test('is in the corner of the title, and nothing happens as long as it is the newest', async ({ game }) => {
    const count = await loads(game), answer = asked(game);
    await game.title();
    await answer;
    await game.page.waitForFunction(() => window.__game!.version);
    const shown = await game.page.evaluate(() => window.__game!.version);
    expect(shown).toMatch(/^\d{4}-\d\d-\d\d [0-9a-f]{7}$/);
    expect(await (await game.page.request.get('/version.txt')).text()).toBe(shown);
    expect(count()).toBe(1);
  });

  test('is loaded again once there is a newer one, but not over and over', async ({ game }) => {
    const count = await loads(game, 'newer'), again = game.page.waitForEvent('load').then(() => game.page.waitForEvent('load'));
    await game.page.goto('/');
    await again;
    // it still says so after that, and is asked again
    await asked(game);
    await game.page.waitForFunction(() => window.__game?.version);
    expect(count()).toBe(2);
  });

  test('never interrupts a game', async ({ game }) => {
    let answers: (() => void) | null = null;
    const count = await loads(game), asks = new Promise<void>(resolve => {
      void game.page.route('**/version.txt?*', async route => {
        const answered = new Promise<void>(answer => { answers = answer; });
        resolve();
        await answered;
        await route.fulfill({ body: 'newer' });
      });
    });
    await game.title();
    await asks;
    await game.page.keyboard.press('Space');
    await game.page.waitForFunction(() => window.__game!.demo === null && window.__game!.version === null);
    const answer = asked(game);
    answers!();
    await answer;
    await game.page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(count()).toBe(1);
  });
});

test('space counts from the moment there is a game', async ({ game: { page } }) => {
  await page.addInitScript(() => {
    let game: typeof window.__game;
    Object.defineProperty(window, '__game', {
      get: () => game,
      set: value => {
        game = value;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', keyCode: 32 }));
      },
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.demo === null, undefined, { timeout: 5000 });
});

test('runs by itself in real time', async ({ game }) => {
  await game.title();
  await game.page.keyboard.press('Space');
  await game.page.waitForFunction(() => window.__game!.demo === null);
  await game.page.keyboard.down('ArrowRight');
  await game.page.waitForFunction(() => window.__game!.sim.stickman.ragdoll.centre().x > 0.5);
});

test.describe('the game playing itself', () => {
  const playing = (game: Game): Promise<boolean> => game.page.evaluate(() => window.__game!.show !== null);

  test('is shift+Q on the title, and nowhere else', async ({ game }) => {
    await game.open();
    await game.page.keyboard.press('Shift+Q');
    await game.advance(0.5);
    expect(await playing(game)).toBe(false);
    await game.title();
    await game.page.keyboard.press('q');
    expect(await game.page.evaluate(() => window.__game!.demo)).not.toBeNull();
    await game.page.keyboard.press('Shift+Q');
    await game.page.waitForFunction(() => window.__game!.demo === null);
    expect(await playing(game)).toBe(true);
    const { x } = await game.advance(20);
    expect(x).toBeGreaterThan(5);
  });

  test('hands back a fresh game on escape', async ({ game }) => {
    await game.title();
    await game.page.keyboard.press('Shift+Q');
    await game.page.waitForFunction(() => window.__game!.demo === null);
    await game.advance(3);
    await game.page.keyboard.press('Escape');
    const { x } = await game.advance(0.1);
    expect(await playing(game)).toBe(false);
    expect(x).toBeCloseTo(0, 0);
  });
});

test('shows the health of the enemy on the side he is on', async ({ game }) => {
  await game.open();
  await game.advance(0.3);
  const bars = await game.page.evaluate(() => window.__game!.bars);
  // he comes from behind the door on the left
  expect(bars).toMatchObject([{ side: 'left', health: 100, open: 1 }]);
});

test('starts at the wall of a level, with an arrow to the right', async ({ game }) => {
  await game.open('?manual');
  await game.advance(0.5);
  const start = await game.page.evaluate(() => ({ level: window.__game!.sim.level !== null, arrow: window.__game!.arrow }));
  expect(start.level).toBe(true);
  expect(start.arrow).not.toBeNull();
  await game.page.keyboard.press('Shift');
  // nobody in the way
  await game.page.evaluate(() => { for (const { figure } of window.__game!.sim.crew) figure.health = 0; });
  expect((await game.hold(['ArrowLeft'], 2)).x).toBeGreaterThan(-2.5);
});

test('the map grows with what has been in the picture, and M makes it large', async ({ game }) => {
  await game.open('?manual');
  await game.advance(0.2);
  const map = () => game.page.evaluate(() => { const { lines, large } = window.__game!.map!; return { large, right: Math.max(...lines.flatMap(({ from, to }) => [from.x, to.x])) }; });
  const start = await map();
  expect(start.large).toBe(false);
  await game.page.keyboard.press('Shift');
  await game.hold(['ArrowRight'], 1.5);
  expect((await map()).right).toBeGreaterThan(start.right + 1);
  await game.page.keyboard.press('m');
  await game.advance(0.1);
  expect((await map()).large).toBe(true);
});

test('the corner says how hard it is', async ({ game }) => {
  await game.open('?manual');
  await game.advance(0.2);
  const says = () => game.page.evaluate(() => window.__game!.difficulty);
  expect(await says()).toBe('Difficulty 1');
  for (const [hardness, shown] of [[2.1 / 7, 3.1], [1, 8]] as const) {
    await game.page.evaluate(value => Object.defineProperty(window.__game!.sim, 'hardness', { value, configurable: true }), hardness);
    await game.advance(0.1);
    expect(await says()).toBe(`Difficulty ${shown}`);
  }
});

test('he only aims at somebody who is in the picture', async ({ game }) => {
  await game.open('?manual');
  await game.advance(0.2);
  // from the edge of the picture, a negative number is inside it
  const aims = (off: number, everything = false) => game.page.evaluate(({ off, everything }) => {
    const { sim } = window.__game!, { framed } = sim, { y } = sim.stickman.ragdoll.centre();
    sim.crew.length = 0;
    sim.sendIn({ x: framed!.right + off, y: y + 0.5, fights: false });
    if (everything) sim.framed = null;
    const seen = sim.inSights(sim.stickman, 1) !== null;
    sim.framed = framed;
    sim.crew.length = 0;
    return seen;
  }, { off, everything });
  expect(await aims(-3)).toBe(true);
  expect(await aims(0.6)).toBe(false);
  // it is only the picture that stops him
  expect(await aims(0.6, true)).toBe(true);
});

test('the arena has no map', async ({ game }) => {
  await game.open('?arena&manual');
  expect(await game.page.evaluate(() => window.__game!.map)).toBeNull();
});

test('space calls an elevator, steps in, and comes out on another floor', async ({ game }) => {
  const { page } = game, errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  // nobody turns up at the start of a level while he waits
  await game.open('?manual&seed=1');
  await page.evaluate(() => {
    const { sim } = window.__game!, { x } = sim.stickman.ragdoll.centre();
    sim.build({ platforms: [{ from: x - 5, to: x + 4, y: 9, thickness: 0.5 }], lifts: [{ x: x - 0.8, low: 0, high: 9, works: true, main: true }] });
  });
  await game.advance(0.5);
  await game.hold(['Space'], 0.05);
  const until = (what: 'open' | 'riding' | 'out'): Promise<void> => page.evaluate(async wanted => {
    const { sim, advance } = window.__game!;
    const now = (): boolean => wanted === 'open' ? sim.elevators[0]!.opensOn(0) : (sim.stickman.riding !== null) === (wanted === 'riding');
    for (let i = 0; i < 300 && !now(); i++) await advance(0.25);
    if (!now()) throw new Error(`never ${wanted}`);
  }, what);
  await until('open');
  await game.hold(['Space'], 0.05);
  await until('riding');
  await until('out');
  await game.advance(0.3);
  expect(await page.evaluate(() => window.__game!.sim.stickman.ragdoll.floor().height)).toBeCloseTo(9, 1);
  expect(await game.heard()).toEqual(expect.arrayContaining(['elevatorPress', 'elevatorDing', 'elevatorOpen', 'elevatorClose', 'elevatorMusic']));
  expect(errors).toEqual([]);
});

test('up from the bunker, nothing of the way there shows behind the wall round the base', async ({ game }) => {
  await game.open('?manual&seed=2&stage=bunker');
  const { left, wall } = await game.page.evaluate(async () => {
    const { sim, advance, toScreen } = window.__game!, level = sim.level!;
    // built all the way along, as it would be once he had come that way
    for (let i = 0; i < 400 && level.base === null; i++) sim['explore'](level['x']);
    sim.crew.length = 0;
    const { ragdoll } = sim.stickman, to = level.base! + 1.5;
    ragdoll['shift'](to - ragdoll.centre().x, level.bunker!.y + 1 - ragdoll.centre().y);
    await advance(2);
    return { left: toScreen({ x: level.base! - 1.2, y: level.bunker!.y }).x, wall: toScreen({ x: level.base!, y: level.bunker!.y }).x };
  });
  // the outside of the wall is off to the left, its inside at the edge or on it
  expect(left).toBeLessThan(0);
  expect(wall).toBeGreaterThanOrEqual(-1);
});

test('one scene of the title can be filmed', async ({ page, game }) => {
  await game.open('?scene=steel');
  const [demo, before, after] = await page.evaluate(() => [window.__game!.demo, window.__game!.film(0.05), window.__game!.film(1)]);
  expect(demo).toBe('steel');
  expect(before).toMatch(/^data:image\/png/);
  expect(after).not.toBe(before);
});
