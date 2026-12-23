import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { stack } from './stack';

/**
 * Runs a mongosh snippet against the e2e database (inside the e2e Mongo container; never any other).
 * Only for test set-up the UI can't do quickly, like ageing a session.
 */
export function mongoEval(js: string): string {
  const mongoDb = stack().backendEnv.MONGODB_DB_NAME ?? '';
  if (!/^nutrix_e2e/.test(mongoDb)) throw new Error(`refusing to touch database ${mongoDb}`);
  return execFileSync(
    'docker',
    [
      'compose',
      '-p',
      'nutrix-e2e',
      '-f',
      path.join(import.meta.dirname, '..', 'docker-compose.yml'),
      'exec',
      '-T',
      'mongo',
      'mongosh',
      '--quiet',
      mongoDb,
      '--eval',
      js,
    ],
    { encoding: 'utf8' },
  ).trim();
}

/** Makes every staff session's last authenticator check older than the 5-minute step-up window. */
export function expireStepUp() {
  mongoEval(
    `const t = new Date(Date.now() - 6 * 60 * 1000);
     db.admin_sessions.updateMany({}, { $set: { mfaAt: t, stepUpAt: t } });`,
  );
}
