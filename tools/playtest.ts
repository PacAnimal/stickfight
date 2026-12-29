// Plays a script headless and writes a filmstrip plus a summary.
//   npm run playtest -- "right 2, right+up 0.1, wait 1, interact" [--fps 12] [--name jump] [--no-props] [--enemy 1] [--skeletons]
import '../src/sim/maths.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { Playtester } from '../src/sim/playtester.ts';
import { STEP } from '../src/sim/simulation.ts';
import { Filmstrip } from './filmstrip.ts';
import { describe, JankWatch } from './jank.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { fps: { type: 'string', default: '12' }, name: { type: 'string', default: 'playtest' }, 'no-props': { type: 'boolean', default: false }, enemy: { type: 'string' }, skeletons: { type: 'boolean', default: false } },
});
const player = new Playtester({ props: !values['no-props'], ...(values.enemy && { enemy: { x: Number(values.enemy) } }) });
const strip = new Filmstrip({ skeletons: values.skeletons });
const watch = new JankWatch();
const every = Math.max(1, Math.round(1 / Number(values.fps) / STEP));
const step = player.sim.step.bind(player.sim);
player.sim.step = input => {
  step(input);
  watch.look(player.sim);
  const { action, attack } = player.sim.stickman;
  if (player.sim.steps % every === 0) strip.add(player.sim, `${player.sim.time.toFixed(2)} ${action}${attack ? ` ${attack.kind} ${attack.phase}` : ''}`);
};
const frames = player.play(positionals.join(' '));

const svg = strip.toSvg();
mkdirSync('playtest-output', { recursive: true });
const base = `playtest-output/${values.name}`;
writeFileSync(`${base}.svg`, svg);
writeFileSync(`${base}.json`, JSON.stringify(frames.filter((_, i) => i % every === 0)));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.locator('body > svg').screenshot({ path: `${base}.png` });
await browser.close();

const max = (f: (frame: (typeof frames)[number]) => number): string => Math.max(...frames.map(f)).toFixed(3);
console.log(`${base}.png  ${frames.length} steps, ended ${player.now.action} at x=${player.now.centre.x.toFixed(2)}`);
console.log(`actions: ${frames.map(f => f.action).filter((a, i, all) => a !== all[i - 1]).join(' > ')}`);
console.log(`foot height max ${max(f => f.lowestFoot)}  joint gap max ${max(f => f.jointGap)}  speed max ${max(f => Math.hypot(f.velocity.x, f.velocity.y))}`);
console.log(`looks broken: ${describe(watch.found).join(', ') || 'nothing'}`);
const heard = frames.flatMap(f => f.events.map(e => `${f.time.toFixed(2)} ${JSON.stringify(e, (_, v) => typeof v === 'number' ? Number(v.toFixed(2)) : v)}`));
console.log(`events:\n  ${heard.join('\n  ')}`);
