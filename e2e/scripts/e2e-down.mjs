/** Stops every process the e2e stack started and removes its containers (and their data). */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { COMPOSE, STATE_FILE } from './stack.mjs';

if (existsSync(STATE_FILE)) {
  const { pids } = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  for (const [name, pid] of Object.entries(pids ?? {})) {
    try {
      process.kill(-pid, 'SIGTERM'); // the whole process group (next start, tsx children…)
      console.log(`[e2e] stopped ${name} (${pid})`);
    } catch {
      // already gone
    }
  }
  await new Promise((r) => setTimeout(r, 1500));
  for (const pid of Object.values(pids ?? {})) {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // stopped cleanly
    }
  }
  rmSync(STATE_FILE);
}
const r = spawnSync('docker', [...COMPOSE, 'down', '-v', '--remove-orphans'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
