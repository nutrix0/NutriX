import 'server-only';
import { ApiError, data, type Schemas } from '@nutrix/api';
import { cache } from 'react';
import { authed } from './auth/session';
import type { Locale } from './locale';

export type Me = Schemas['Me'];

/** The signed-in person, fetched once per request however many components ask. */
export const getMe = cache(async (locale: Locale): Promise<Me> =>
  authed(locale, async (api) => data(await api.GET('/v1/me'))),
);

/** Runs a call that may legitimately find nothing (no plan yet): 404 becomes null. */
export async function orNone<T>(call: () => Promise<T>): Promise<T | null> {
  try {
    return await call();
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.code === 'NO_ACTIVE_PLAN')) return null;
    throw err;
  }
}
