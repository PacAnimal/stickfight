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
  async open(query = '?manual'): Promise<void> {
    await this.page.goto(`/${query}`);
    await this.page.waitForFunction(() => window.__game !== undefined);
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

for (const [key, attack] of [['a', 'punch'], ['s', 'kick'], ['d', 'uppercut'], ['f', 'flyingKick']] as const) {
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
  await game.hold(['ArrowRight'], 1.3);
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
  expect((await game.advance(0.05)).attack).toBe('punch');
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
  await expect.poll(async () => {
    await game.hold(['a'], 0.6);
    return game.page.evaluate(() => window.__played.length);
  }).toBeGreaterThan(5);
  const pitches = await game.page.evaluate(() => window.__played.map(node => node.playbackRate.value.toFixed(3)));
  expect(new Set(pitches).size).toBeGreaterThan(3);
});

test('runs by itself in real time', async ({ game }) => {
  await game.open('');
  await game.page.keyboard.down('ArrowRight');
  await game.page.waitForFunction(() => window.__game!.sim.stickman.ragdoll.centre().x > 0.5);
});
