'use server';

import { adminAction } from '@/lib/action';
import { reasonOf, str, type ActionResult } from '@/lib/action-result';

const pages = (key: string) => [`/settings/${encodeURIComponent(key)}`, '/settings', '/ai'];

export async function saveConfig(key: string, expectedVersion: number, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  let value: unknown;
  try {
    value = JSON.parse(str(form, 'value'));
  } catch {
    return { status: 'error', message: 'The value isn’t valid.' };
  }
  return adminAction(
    (api) =>
      api
        .PUT('/v1/admin/config/{key}', { params: { path: { key } }, body: { value, expectedVersion, reason } })
        .then(() => {}),
    { revalidate: pages(key), message: 'Saved. Apps pick it up within about a minute.' },
  );
}

export async function rollbackConfig(key: string, version: number, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/config/{key}/rollback', { params: { path: { key } }, body: { version, reason } })
        .then(() => {}),
    { revalidate: pages(key), message: `Rolled back to version ${version}.` },
  );
}
