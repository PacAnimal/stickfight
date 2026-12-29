import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';

// when the last commit was made, and which one it is
const [day, commit] = execFileSync('git', ['log', '-1', '--format=%cs %H'], { encoding: 'utf8' }).trim().split(' ') as [string, string];
const version = `${day} ${commit.slice(0, 7)}`;

export default defineConfig({
  // relative, as GitHub Pages serves it from /stickfight/
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  // what updates.ts compares with
  plugins: [{ name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.txt', source: version }); } }],
});
