/**
 * `npm run e2e`: starts the stack, runs the Playwright suite, and always tears the stack down.
 * Extra arguments go to Playwright (e.g. `npm run e2e -- --grep admin`).
 * E2E_KEEP=1 leaves the stack running afterwards for debugging (`npm run e2e:down` stops it).
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { E2E_DIR, ROOT } from './stack.mjs';

const node = process.execPath;
const scripts = path.join(E2E_DIR, 'scripts');
let code = 1;
try {
  const up = spawnSync(node, [path.join(scripts, 'e2e-up.mjs')], { stdio: 'inherit' });
  if (up.status !== 0) throw new Error('the e2e stack did not start');
  const test = spawnSync(
    path.join(ROOT, 'node_modules', '.bin', 'playwright'),
    ['test', '-c', path.join(E2E_DIR, 'playwright.config.ts'), ...process.argv.slice(2)],
    { stdio: 'inherit', cwd: E2E_DIR },
  );
  code = test.status ?? 1;
} catch (err) {
  console.error(`[e2e] ${err.message}`);
} finally {
  if (!process.env.E2E_KEEP) spawnSync(node, [path.join(scripts, 'e2e-down.mjs')], { stdio: 'inherit' });
}
process.exit(code);
