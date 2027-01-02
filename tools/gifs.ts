// Films the pictures in README.md, a frame at a time, so they play smoothly however slow the machine is.
// npm run gifs [-- name ...]   writes gifs/<name>.gif, needs ffmpeg
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser } from '@playwright/test';
import { preview } from 'vite';

interface Clip {
  name: string;
  // the address it is filmed at
  query: string;
  // the longest it gets, a scene may be over sooner
  seconds: number;
  from?: number;
  width: number;
}

const scene = (name: string): Clip => ({ name: name.replaceAll(' ', '-'), query: `scene=${name}`, seconds: 8, width: 480 });
const CLIPS: Clip[] = [
  { name: 'title', query: 'title=full auto', seconds: 6, width: 800 },
  { name: 'level', query: 'show=3', from: 12, seconds: 14, width: 800 },
  ...['one against six', 'boomstick ballet', 'blade on the roof', 'home run', 'grenade', 'fire safety', 'off the roof', 'bullet time'].map(scene),
];
const FPS = 20;
const PORT = 8093;
// drawn larger than it is shown, for smooth edges
const VIEWPORT = { width: 1280, height: 720 };
const FLAT_COLOURS = 'split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';

async function film(browser: Browser, { name, query, seconds, from = 0, width }: Clip): Promise<void> {
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.goto(`http://localhost:${PORT}/?${query}`);
  await page.waitForFunction(() => window.__game !== undefined);
  const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-vf', `scale=${width}:-1:flags=lanczos,${FLAT_COLOURS}`, `gifs/${name}.gif`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const written = new Promise<void>((resolve, reject) => ffmpeg.on('error', reject).on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg: ${code}`))));
  const demo = await page.evaluate(() => window.__game!.demo);
  let frames = 0;
  for (let i = 0; i < (from + seconds) * FPS; i++) {
    const [picture, now] = await page.evaluate(step => [window.__game!.film(step), window.__game!.demo] as const, 1 / FPS);
    if (now !== demo) break;
    if (i < from * FPS) continue;
    ffmpeg.stdin.write(Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64'));
    frames++;
  }
  ffmpeg.stdin.end();
  await written;
  await page.close();
  console.log(`gifs/${name}.gif`, `${(frames / FPS).toFixed(1)} s`);
}

const wanted = process.argv.slice(2), unknown = wanted.filter(name => !CLIPS.some(clip => clip.name === name));
if (unknown.length > 0) throw new Error(`No such clip: ${unknown.join(', ')}. There is ${CLIPS.map(({ name }) => name).join(', ')}`);
if (spawnSync('ffmpeg', ['-version']).error) throw new Error('ffmpeg is not installed');
mkdirSync('gifs', { recursive: true });
const server = await preview({ preview: { port: PORT, strictPort: true } }), browser = await chromium.launch();
try {
  const left = CLIPS.filter(({ name }) => wanted.length === 0 || wanted.includes(name));
  // a few at a time
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let clip = left.shift(); clip; clip = left.shift()) await film(browser, clip);
  }));
} finally {
  await browser.close();
  await server.close();
}
