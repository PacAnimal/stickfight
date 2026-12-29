// Plays every scene of the demo with many seeds and says which takes are worth showing.
//   node tools/audition.ts [scene name] [--takes 60] [--best 5]
import '../src/sim/maths.ts';
import { parseArgs } from 'node:util';
import { Demo, SCENES, type Scene } from '../src/sim/demo.ts';
import { describe, JankWatch } from './jank.ts';
import { LullWatch } from './lulls.ts';

export interface Take { seed: number; score: number; seconds: number; janks: string[]; lulls: string[]; died: boolean; counts: Record<string, number> }

// what makes a take worth watching
const WORTH: Record<string, number> = { kill: 6, plummet: 12, pane: 10, burst: 8, sever: 8, explosion: 10, slam: 8, gore: 2, thrown: 2, hit: 0.5, shot: 0.5, bulletTime: 6, clash: 1, wreck: 1, smash: 1 };

// something has to happen this often, as long as anybody is left
const QUIET_SECONDS = 1.7;
const LOUD = new Set(['hit', 'shot', 'explosion', 'slam', 'bulletTime', 'clash', 'swing', 'plummet', 'jump', 'sever', 'throw', 'gore']);
const BORING = ['hovers', 'stand about', 'takes a break', 'lies about'];

export function play(scene: Scene, seed: number): Take {
  const demo = new Demo(scene, seed), { sim } = demo, watch = new JankWatch(), calm = new LullWatch(), counts: Record<string, number> = {}, dead = new Set<object>();
  const count = (what: string): void => { counts[what] = (counts[what] ?? 0) + 1; };
  let died = false, heard = sim.time, quiet = 0;
  while (!demo.done) {
    demo.step();
    watch.look(sim);
    calm.look(sim);
    if (sim.events.some(({ kind }) => LOUD.has(kind))) heard = sim.time;
    quiet = Math.max(quiet, sim.crew.some(({ figure }) => !figure.dead) ? sim.time - heard : 0);
    died ||= sim.stickman.dead;
    for (const event of sim.events) count(event.kind === 'wreck' && event.what === 'pane' ? 'pane' : event.kind === 'hit' && event.thrown ? 'thrown' : event.kind);
    for (const { figure } of sim.crew) if (figure.dead && !dead.has(figure)) {
      dead.add(figure);
      count('kill');
    }
  }
  const score = Object.entries(counts).reduce((sum, [what, many]) => sum + (WORTH[what] ?? 0) * many, 0);
  return { seed, score: score / Math.max(5, sim.time), seconds: sim.time, janks: describe(watch.found), lulls: [...calm.found.filter(({ what }) => BORING.includes(what)).map(({ at, seconds, who, what }) => `${at.toFixed(2)}s ${who} ${what} for ${seconds.toFixed(2)} s`), ...(quiet > QUIET_SECONDS ? [`nothing happens for ${quiet.toFixed(2)} s`] : [])], died, counts };
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { takes: { type: 'string', default: '60' }, best: { type: 'string', default: '5' } } });
  for (const scene of SCENES.filter(({ name }) => !positionals[0] || name === positionals[0])) {
    const takes = Array.from({ length: Number(values.takes) }, (_, i) => play(scene, i + 1)), clean = takes.filter(({ janks, lulls, died }) => janks.length === 0 && lulls.length === 0 && !died).sort((a, b) => b.score - a.score);
    console.log(`${scene.name}: ${clean.length} of ${takes.length} clean`);
    for (const { seed, score, seconds, counts } of clean.slice(0, Number(values.best))) console.log(`  seed ${seed}  ${score.toFixed(1)}  ${seconds.toFixed(1)} s  ${Object.keys(WORTH).filter(what => counts[what]).map(what => `${what} ${counts[what]}`).join(', ')}`);
  }
}
