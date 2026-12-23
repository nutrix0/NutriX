import { readFileSync } from 'node:fs';
import path from 'node:path';

export interface StackState {
  pids: Record<string, number>;
  backendDir: string;
  backendEnv: Record<string, string>;
  urls: { api: string; web: string; admin: string; app: string; mailpit: string };
}

let cached: StackState | undefined;

/** The running e2e stack, as `npm run e2e:up` recorded it. */
export function stack(): StackState {
  cached ??= JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '..', '.stack', 'state.json'), 'utf8'),
  ) as StackState;
  return cached;
}

export const urls = () => stack().urls;
