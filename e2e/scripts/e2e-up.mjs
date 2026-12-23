/**
 * Starts the isolated end-to-end stack:
 *   containers (Mongo replica set, Redis, Mailpit) → backend snapshot → migrations and content →
 *   API and worker → website and admin (`next build` + `next start`) → the app's web build.
 *
 * Local runs use a snapshot of the backend's last commit (`git archive HEAD`), so uncommitted
 * backend work and its .env never leak in. Set E2E_BACKEND_DIR to use a checkout as-is (CI).
 * Set E2E_SKIP_BUILD=1 to reuse the previous web/admin/app builds.
 */
import { spawn, spawnSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  adminEnv,
  backendEnv,
  backendSource,
  COMPOSE,
  LOG_DIR,
  PORTS,
  ROOT,
  STACK_DIR,
  URLS,
  webEnv,
  writeState,
} from './stack.mjs';

const t0 = Date.now();
const step = (msg) => console.log(`[e2e ${((Date.now() - t0) / 1000).toFixed(0).padStart(3)}s] ${msg}`);

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (exit ${r.status})`);
}

/** Starts a long-running process in its own process group, logging to .stack/logs/<name>.log. */
const pids = {};
let backendDirForState = null;
let benvForState = null;
const save = () => writeState({ pids, backendDir: backendDirForState, backendEnv: benvForState, urls: URLS });

function start(name, cmd, args, opts) {
  const log = openSync(path.join(LOG_DIR, `${name}.log`), 'w');
  const child = spawn(cmd, args, { ...opts, detached: true, stdio: ['ignore', log, log] });
  child.unref();
  pids[name] = child.pid;
  save(); // recorded at once, so e2e-down can stop it even if a later step fails
  return child.pid;
}

async function waitFor(url, name, timeoutMs = 120_000) {
  const until = Date.now() + timeoutMs;
  for (;;) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status < 500) return;
    } catch {
      // not listening yet
    }
    if (Date.now() > until) throw new Error(`${name} did not come up at ${url}; see ${LOG_DIR}/${name}.log`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

/**
 * `next build` rewrites next-env.d.ts and tsconfig.json for its output folder; put them back so
 * an e2e run leaves the working tree as it was.
 */
function buildNext(app, env) {
  const cwd = path.join(ROOT, 'apps', app);
  // next-env.d.ts is generated and gitignored, so a fresh checkout (CI) doesn't have it: restore
  // what existed and leave newly generated files alone.
  const keep = ['next-env.d.ts', 'tsconfig.json']
    .map((f) => path.join(cwd, f))
    .filter((file) => existsSync(file))
    .map((file) => [file, readFileSync(file)]);
  try {
    run(path.join(ROOT, 'node_modules', '.bin', 'next'), ['build'], { cwd, env });
  } finally {
    for (const [file, content] of keep) writeFileSync(file, content);
  }
}

mkdirSync(LOG_DIR, { recursive: true });

// 1. Containers.
step('starting containers (nutrix-e2e: Mongo, Redis, Mailpit)');
run('docker', [...COMPOSE, 'up', '-d', '--wait']);

// 2. Backend code.
let backendDir = backendSource();
if (!process.env.E2E_BACKEND_DIR) {
  const snapshot = path.join(STACK_DIR, 'backend');
  step(`snapshotting the backend's last commit from ${backendDir}`);
  rmSync(snapshot, { recursive: true, force: true });
  mkdirSync(snapshot, { recursive: true });
  const archive = spawnSync('git', ['-C', backendDir, 'archive', '--format=tar', 'HEAD'], {
    maxBuffer: 1 << 30,
  });
  if (archive.status !== 0) throw new Error(`git archive failed: ${archive.stderr}`);
  const untar = spawnSync('tar', ['-x', '-C', snapshot], { input: archive.stdout });
  if (untar.status !== 0) throw new Error('could not unpack the backend snapshot');
  symlinkSync(path.join(backendDir, 'node_modules'), path.join(snapshot, 'node_modules'), 'dir');
  backendDir = snapshot;
}
if (existsSync(path.join(backendDir, '.env')) && !process.env.E2E_BACKEND_DIR) {
  throw new Error('the backend snapshot must not contain a .env file');
}

const secrets = {
  jwtPrivateKey: Buffer.from(
    generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  ).toString('base64'),
  masterKey: randomBytes(32).toString('base64'),
  revalidateSecret: randomBytes(32).toString('hex'),
};
const benv = backendEnv(secrets);
backendDirForState = backendDir;
benvForState = benv;
save();
const tsx = path.join(backendDir, 'node_modules', '.bin', 'tsx');
const backendRun = (args) => run(tsx, args, { cwd: backendDir, env: benv });

// 3. Schema and content.
step('migrations');
run(path.join(backendDir, 'node_modules', '.bin', 'migrate-mongo'), ['up', '-f', 'migrate-mongo-config.js'], {
  cwd: backendDir,
  env: benv,
});
step('content: exercises, foods and recipes, badges');
backendRun(['scripts/import-exercises.ts']);
backendRun(['scripts/import-nutrition.ts']);
backendRun(['scripts/import-achievements.ts']);

// 4. API and worker.
step('starting API and worker');
start('api', tsx, ['src/server.ts'], { cwd: backendDir, env: benv });
start('worker', tsx, ['src/worker.ts'], { cwd: backendDir, env: benv });
await waitFor(`${URLS.api}/readyz`, 'api');

// 5. Website, admin and the app's web build.
const next = path.join(ROOT, 'node_modules', '.bin', 'next');
const wenv = webEnv(secrets);
const aenv = adminEnv();
const appDist = path.join(STACK_DIR, 'app-web');
if (!process.env.E2E_SKIP_BUILD) {
  step('building the website');
  buildNext('web', wenv);
  step('building the admin dashboard');
  buildNext('admin', aenv);
  step("exporting the app's web build");
  rmSync(appDist, { recursive: true, force: true });
  run(path.join(ROOT, 'node_modules', '.bin', 'expo'), ['export', '-p', 'web', '--output-dir', appDist], {
    cwd: path.join(ROOT, 'apps', 'mobile'),
    env: { ...process.env, EXPO_PUBLIC_API_URL: URLS.api, CI: '1', EXPO_NO_TELEMETRY: '1' },
    stdio: ['ignore', openSync(path.join(LOG_DIR, 'app-export.log'), 'w'), 'inherit'],
  });
}
step('starting website, admin and app');
start('web', next, ['start', '-p', String(PORTS.web), '-H', 'localhost'], {
  cwd: path.join(ROOT, 'apps', 'web'),
  env: wenv,
});
start('admin', next, ['start', '-p', String(PORTS.admin), '-H', 'localhost'], {
  cwd: path.join(ROOT, 'apps', 'admin'),
  env: aenv,
});
start('app', process.execPath, [path.join(ROOT, 'e2e', 'scripts', 'static-server.mjs'), appDist, String(PORTS.app)], {
  env: { PATH: process.env.PATH },
});
await Promise.all([
  waitFor(`${URLS.web}/robots.txt`, 'web'),
  waitFor(`${URLS.admin}/login`, 'admin'),
  waitFor(`${URLS.app}/`, 'app'),
]);
step(`ready: web ${URLS.web} · admin ${URLS.admin} · app ${URLS.app} · api ${URLS.api} · mail ${URLS.mailpit}`);
