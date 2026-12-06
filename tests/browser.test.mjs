import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('375px example renders all periods and saves no profile', () => {
  const python = process.platform === 'win32' ? 'py' : 'python3';
  const script = fileURLToPath(new URL('./browser-smoke.py', import.meta.url));
  const run = spawnSync(python, ['-I', '-X', 'utf8', script], { encoding: 'utf8', timeout: 120_000 });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
