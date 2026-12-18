// Runs every regression suite: `npm run verify`
// Each scripts/verify-*.ts is bundled with esbuild (WebP/PNG imports as files) and executed with Node.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

const outRoot = mkdtempSync(join(tmpdir(), 'angara-verify-'));
const suites = readdirSync('scripts').filter((f) => /^verify-.*\.(ts|mjs)$/.test(f)).sort();
const failed = [];
for (const file of suites) {
  const name = file.replace(/\.(ts|mjs)$/, '');
  try {
    let entry = join('scripts', file);
    if (file.endsWith('.ts')) {
      const outdir = join(outRoot, name);
      // esbuild JS API: bin/esbuild is a native binary on Linux/macOS installs
      buildSync({
        entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', logLevel: 'error',
        loader: { '.webp': 'file', '.png': 'file' }, outExtension: { '.js': '.mjs' }, outdir,
      });
      entry = join(outdir, `${name}.mjs`);
    }
    const out = execFileSync(process.execPath, [entry], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    console.log(`PASS ${name}: ${out.trim().split('\n').pop()}`);
  } catch (err) {
    failed.push(name);
    console.error(`FAIL ${name}\n${err.stdout ?? ''}${err.stderr ?? err.message}`);
    if (process.env.GITHUB_ACTIONS) {
      const detail = `${err.stderr || err.message || ''}`.slice(0, 900).replace(/%/g, '%25').replace(/\r?\n/g, '%0A');
      console.log(`::error title=${name} failed::${detail}`);
    }
  }
}
rmSync(outRoot, { recursive: true, force: true });
console.log(`\n${suites.length - failed.length}/${suites.length} suites passed`);
if (failed.length) process.exit(1);
