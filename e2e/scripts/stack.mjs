/**
 * Shared configuration for the end-to-end stack: ports, paths and the environment each process
 * gets. Everything listens on 127.0.0.1 in the 42xx range and talks only to the e2e containers.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const E2E_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(E2E_DIR, '..');
export const STACK_DIR = path.join(E2E_DIR, '.stack');
export const LOG_DIR = path.join(STACK_DIR, 'logs');
export const STATE_FILE = path.join(STACK_DIR, 'state.json');
export const COMPOSE = ['compose', '-p', 'nutrix-e2e', '-f', path.join(E2E_DIR, 'docker-compose.yml')];

export const PORTS = {
  api: 4200,
  web: 4201,
  admin: 4202,
  app: 4203,
  mongo: 4217,
  redis: 4279,
  smtp: 4225,
  mailpit: 4226,
};

export const URLS = {
  api: `http://localhost:${PORTS.api}`,
  web: `http://localhost:${PORTS.web}`,
  admin: `http://localhost:${PORTS.admin}`,
  app: `http://localhost:${PORTS.app}`,
  mailpit: `http://127.0.0.1:${PORTS.mailpit}`,
};

export const MONGODB_URI = `mongodb://127.0.0.1:${PORTS.mongo}/?replicaSet=rs0&directConnection=true`;
export const MONGODB_DB_NAME = 'nutrix_e2e';

/**
 * Refuses to run against anything but the e2e containers. The backend's own .env may point at a
 * shared database (Atlas); a stray value must never reach a test run.
 */
export function assertIsolated(env) {
  const uri = env.MONGODB_URI ?? '';
  if (!uri.startsWith(`mongodb://127.0.0.1:${PORTS.mongo}/`)) {
    throw new Error(`e2e: refusing to use MONGODB_URI=${uri.replace(/\/\/[^@]*@/, '//***@')}`);
  }
  if (!(env.REDIS_URL ?? '').startsWith(`redis://127.0.0.1:${PORTS.redis}`)) {
    throw new Error('e2e: refusing to use a Redis outside the e2e stack');
  }
}

/** The backend checkout to run (a snapshot of its last commit locally, the CI checkout in CI). */
export const backendSource = () => path.resolve(process.env.E2E_BACKEND_DIR ?? path.join(ROOT, '..', 'NutriX_Backend'));

export function readState() {
  if (!existsSync(STATE_FILE)) throw new Error('e2e stack is not running: run `npm run e2e:up` first');
  return JSON.parse(readFileSync(STATE_FILE, 'utf8'));
}

export function writeState(state) {
  mkdirSync(STACK_DIR, { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
}

/** Environment for the API, the worker and the backend scripts (migrations, imports, admin). */
export function backendEnv(secrets) {
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: 'development',
    APP_VERSION: 'e2e',
    HOST: '127.0.0.1',
    PORT: String(PORTS.api),
    // The tests send X-Forwarded-For per simulated person, so per-IP limits behave like real
    // traffic from many people instead of one machine.
    TRUST_PROXY: '1',
    CORS_ORIGINS: URLS.app,
    LOG_LEVEL: 'warn',
    LOG_PRETTY: 'false',
    MONGODB_URI,
    MONGODB_DB_NAME,
    REDIS_URL: `redis://127.0.0.1:${PORTS.redis}`,
    REDIS_KEY_PREFIX: 'nxe2e',
    RATE_LIMIT_GLOBAL_PER_MIN: '100000',
    AUTH_REGISTER_LIMIT_PER_HOUR: '10000',
    JWT_PRIVATE_KEY: secrets.jwtPrivateKey,
    JWT_KEY_ID: 'ke2e',
    DATA_ENCRYPTION_MASTER_KEY: secrets.masterKey,
    // The OWASP minimum; tests don't need anything stronger.
    PASSWORD_HASH_MEMORY_KIB: '19456',
    PASSWORD_HASH_TIME_COST: '2',
    SMTP_URL: `smtp://127.0.0.1:${PORTS.smtp}`,
    EMAIL_FROM: 'NutriX <no-reply@nutrix.test>',
    WEB_BASE_URL: URLS.web,
    ADMIN_BASE_URL: URLS.admin,
    WEB_REVALIDATE_URL: `${URLS.web}/api/revalidate`,
    WEB_REVALIDATE_SECRET: secrets.revalidateSecret,
    PUSH_ENABLED: 'false',
    ADS_ENABLED: 'false',
  };
  assertIsolated(env);
  return env;
}

export function webEnv(secrets) {
  return {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: 'production',
    NEXT_DIST_DIR: '.next-e2e',
    NEXT_TELEMETRY_DISABLED: '1',
    NUTRIX_API_URL: URLS.api,
    NEXT_PUBLIC_SITE_URL: URLS.web,
    NEXT_PUBLIC_APP_URL: URLS.app,
    WEB_REVALIDATE_SECRET: secrets.revalidateSecret,
  };
}

export function adminEnv() {
  return {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: 'production',
    NEXT_DIST_DIR: '.next-e2e',
    NEXT_TELEMETRY_DISABLED: '1',
    NUTRIX_API_URL: URLS.api,
    ADMIN_SITE_URL: URLS.admin,
  };
}
