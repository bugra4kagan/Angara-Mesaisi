// Runs every regression suite: `npm run verify`
// Each scripts/verify-*.ts is bundled with esbuild (WebP/PNG imports as files) and executed with Node.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const outRoot = mkdtempSync(join(tmpdir(), 'angara-verify-'));
const suites = readdirSync('scripts').filter((f) => /^verify-.*\.(ts|mjs)$/.test(f)).sort();
const failed = [];
for (const file of suites) {
  const name = file.replace(/\.(ts|mjs)$/, '');
  try {
    let entry = join('scripts', file);
    if (file.endsWith('.ts')) {
      const outdir = join(outRoot, name);
      execFileSync(process.execPath, [
        'node_modules/esbuild/bin/esbuild', entry, '--bundle', '--platform=node', '--format=esm',
        '--log-level=error', '--loader:.webp=file', '--loader:.png=file', '--out-extension:.js=.mjs', `--outdir=${outdir}`,
      ], { stdio: 'inherit' });
      entry = join(outdir, `${name}.mjs`);
    }
    const out = execFileSync(process.execPath, [entry], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    console.log(`PASS ${name}: ${out.trim().split('\n').pop()}`);
  } catch (err) {
    failed.push(name);
    console.error(`FAIL ${name}\n${err.stdout ?? ''}${err.stderr ?? err.message}`);
  }
}
rmSync(outRoot, { recursive: true, force: true });
console.log(`\n${suites.length - failed.length}/${suites.length} suites passed`);
if (failed.length) process.exit(1);
