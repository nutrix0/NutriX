'use server';

import { ApiError, data, type NutrixClient } from '@nutrix/api';
import { refresh } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';
import { fmt, getDict } from '@/i18n';
import { apiFieldErrors, appErrorMessage } from '@/lib/api-errors';
import { sessionApi } from '@/lib/auth/session';
import { isLocalDate, todayIn } from '@/lib/format';
import { str, type FormState } from '@/lib/form-state';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { idempotencyKey, ulid } from '@/lib/ulid';
import { validateNewPassword } from '@/lib/validation';

const loc = (value: string): Locale => (isLocale(value) ? value : 'en');

/**
 * Runs a dashboard mutation: success refreshes the page; a lost session goes to sign-in; any other
 * failure becomes a message on the form.
 */
async function mutate(
  localeArg: string,
  work: (api: NutrixClient, d: ReturnType<typeof getDict>, locale: Locale) => Promise<string | FormState>,
): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  try {
    const api = await sessionApi(locale);
    const result = await work(api, d, locale);
    refresh();
    return typeof result === 'string' ? { status: 'success', message: result } : result;
  } catch (err) {
    unstable_rethrow(err);
    const wrongPassword = err instanceof ApiError && err.code === 'INVALID_CREDENTIALS';
    if (err instanceof ApiError && err.status === 401 && !wrongPassword)
      redirect(localePath(locale, '/app/session-ended'));
    const message = err instanceof RejectedEntry ? err.message : appErrorMessage(err, d);
    return { status: 'error', message, fields: wrongPassword ? {} : apiFieldErrors(err) };
  }
}

/** Same as mutate, for buttons without a message area. */
async function act(localeArg: string, work: (api: NutrixClient) => Promise<unknown>): Promise<void> {
  const result = await mutate(localeArg, async (api) => {
    await work(api);
    return '';
  });
  if (result.status === 'error') throw new Error(result.message);
}

async function userTimeZone(api: NutrixClient): Promise<string> {
  return data(await api.GET('/v1/me')).timezone || 'Asia/Kolkata';
}

const nowIso = () => new Date().toISOString();

/** A sync batch can succeed while one entry is rejected; surface that entry's reason. */
class RejectedEntry extends Error {}

function rejected(
  results: { status: string; errors?: { message: string }[] }[] | undefined,
  d: ReturnType<typeof getDict>,
) {
  const bad = results?.find((r) => r.status === 'rejected');
  if (bad) throw new RejectedEntry(bad.errors?.[0]?.message ?? d.app.errors.generic);
}

// --- Food and water -----------------------------------------------------------------------------

export async function addWater(localeArg: string, ml: number, _prev: FormState, _form: FormData): Promise<FormState> {
  return mutate(localeArg, async (api, d) => {
    const amount = Math.round(Math.min(Math.max(ml, 50), 2000));
    const tz = await userTimeZone(api);
    const res = data(
      await api.POST('/v1/nutrition/sync', {
        params: { header: { 'Idempotency-Key': idempotencyKey() } },
        body: {
          foodEntries: [],
          waterEntries: [
            { clientId: ulid(), localDate: todayIn(tz), ml: amount, loggedAt: nowIso(), clientUpdatedAt: nowIso() },
          ],
        },
      }),
    );
    rejected(res.waterResults, d);
    return fmt(d.app.food.waterAdded, { ml: amount });
  });
}

export async function logPlannedMeal(
  localeArg: string,
  planId: string,
  localDate: string,
  slot: string,
): Promise<void> {
  await act(localeArg, async (api) => {
    if (!isLocalDate(localDate)) throw new Error('bad date');
    await api.POST('/v1/nutrition/log-planned-meal', {
      body: { clientId: ulid(), planId, localDate, slot: slot as 'breakfast', loggedAt: nowIso() },
    });
  });
}

export async function deleteFoodEntry(localeArg: string, id: string): Promise<void> {
  await act(localeArg, (api) => api.DELETE('/v1/nutrition/entries/{id}', { params: { path: { id } } }));
}

export async function deleteWaterEntry(localeArg: string, id: string): Promise<void> {
  await act(localeArg, (api) => api.DELETE('/v1/nutrition/water/{id}', { params: { path: { id } } }));
}

// --- Meal plans ----------------------------------------------------------------------------------

export async function regenerateMealPlan(localeArg: string, _prev: FormState, _form: FormData): Promise<FormState> {
  return mutate(localeArg, async (api, d) => {
    await api.POST('/v1/meal-plans/regenerate');
    return d.app.meals.regenerated;
  });
}

// --- Progress ------------------------------------------------------------------------------------

const numberFrom = (form: FormData, key: string): number | null => {
  const raw = str(form, key).trim().replace(',', '.');
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
};

/** Field errors, echoing what was typed (never passwords) so the form keeps it. */
const fieldError = (fields: Record<string, string>, form?: FormData): FormState => {
  const values: Record<string, string> = {};
  for (const [k, v] of form?.entries() ?? []) if (typeof v === 'string' && !/password/i.test(k)) values[k] = v;
  return { status: 'error', fields, values };
};

function dateFrom(form: FormData, tz: string): string {
  const v = str(form, 'date');
  const today = todayIn(tz);
  return isLocalDate(v) && v <= today ? v : today;
}

export async function logWeight(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const weight = numberFrom(form, 'weightKg');
  const waist = numberFrom(form, 'waistCm');
  const fields: Record<string, string> = {};
  if (weight === null || Number.isNaN(weight) || weight < 30 || weight > 300)
    fields.weightKg = d.app.progress.weightRange;
  if (waist !== null && (Number.isNaN(waist) || waist < 40 || waist > 200)) fields.waistCm = d.app.progress.waistRange;
  if (Object.keys(fields).length) return fieldError(fields, form);
  return mutate(locale, async (api) => {
    const tz = await userTimeZone(api);
    const localDate = dateFrom(form, tz);
    const res = data(
      await api.POST('/v1/progress/sync', {
        params: { header: { 'Idempotency-Key': idempotencyKey() } },
        body: {
          bodyMetrics: [
            {
              clientId: ulid(),
              measuredAt: localDate === todayIn(tz) ? nowIso() : `${localDate}T08:00:00.000Z`,
              localDate,
              weightKg: Math.round((weight ?? 0) * 10) / 10,
              ...(waist !== null ? { waistCm: Math.round(waist * 10) / 10 } : {}),
              source: 'manual',
              clientUpdatedAt: nowIso(),
            },
          ],
          sleep: [],
          steps: [],
        },
      }),
    );
    rejected(res.bodyResults, d);
    return res.newBadges?.length ? `${d.app.progress.saved} ${d.app.progress.newBadge}` : d.app.progress.saved;
  });
}

export async function logSleep(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const hours = numberFrom(form, 'hours');
  const quality = numberFrom(form, 'quality');
  const fields: Record<string, string> = {};
  if (hours === null || Number.isNaN(hours) || hours < 0.5 || hours > 16) fields.hours = d.app.progress.sleepRange;
  if (quality !== null && (!Number.isInteger(quality) || quality < 1 || quality > 5))
    fields.quality = d.app.progress.qualityRange;
  if (Object.keys(fields).length) return fieldError(fields, form);
  return mutate(locale, async (api) => {
    const tz = await userTimeZone(api);
    const res = data(
      await api.POST('/v1/progress/sync', {
        params: { header: { 'Idempotency-Key': idempotencyKey() } },
        body: {
          bodyMetrics: [],
          sleep: [
            {
              clientId: ulid(),
              localDate: dateFrom(form, tz),
              hours: Math.round((hours ?? 0) * 4) / 4,
              ...(quality !== null ? { quality } : {}),
              source: 'manual',
              clientUpdatedAt: nowIso(),
            },
          ],
          steps: [],
        },
      }),
    );
    rejected(res.sleepResults, d);
    return d.app.progress.saved;
  });
}

export async function logSteps(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const count = numberFrom(form, 'count');
  if (count === null || !Number.isInteger(count) || count < 0 || count > 100000)
    return fieldError({ count: d.app.progress.stepsRange }, form);
  return mutate(locale, async (api) => {
    const tz = await userTimeZone(api);
    const res = data(
      await api.POST('/v1/progress/sync', {
        params: { header: { 'Idempotency-Key': idempotencyKey() } },
        body: {
          bodyMetrics: [],
          sleep: [],
          steps: [{ localDate: dateFrom(form, tz), count, source: 'manual', clientUpdatedAt: nowIso() }],
        },
      }),
    );
    rejected(res.stepResults, d);
    return d.app.progress.saved;
  });
}

export async function deleteBodyMetric(localeArg: string, id: string): Promise<void> {
  await act(localeArg, (api) => api.DELETE('/v1/progress/body-metrics/{id}', { params: { path: { id } } }));
}

export async function deleteSleep(localeArg: string, id: string): Promise<void> {
  await act(localeArg, (api) => api.DELETE('/v1/progress/sleep/{id}', { params: { path: { id } } }));
}

// --- Notifications -------------------------------------------------------------------------------

export async function markRead(localeArg: string, id: string): Promise<void> {
  await act(localeArg, (api) => api.POST('/v1/notifications/{id}/read', { params: { path: { id } } }));
}

export async function markAllRead(localeArg: string): Promise<void> {
  await act(localeArg, (api) => api.POST('/v1/notifications/read-all'));
}

// --- Settings ------------------------------------------------------------------------------------

export async function updatePreferences(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const current = loc(localeArg);
  const locale = str(form, 'locale');
  const units = str(form, 'units');
  const timezone = str(form, 'timezone').trim();
  let switched: Locale | null = null;
  const result = await mutate(current, async (api, d) => {
    const body: { locale?: 'en' | 'hi'; units?: 'metric' | 'imperial'; timezone?: string } = {};
    if (isLocale(locale)) body.locale = locale;
    if (units === 'metric' || units === 'imperial') body.units = units;
    if (timezone) {
      if (!isTimeZone(timezone)) return { status: 'error', fields: { timezone: d.app.settings.timezoneInvalid } };
      body.timezone = timezone;
    }
    const me = data(await api.PATCH('/v1/me', { body }));
    if (me.locale !== current) switched = me.locale;
    return getDict(me.locale).app.settings.saved;
  });
  // A new language moves the dashboard to that language's address.
  if (result.status === 'success' && switched) redirect(localePath(switched, '/app/settings'));
  return result;
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export async function changePassword(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const currentPassword = str(form, 'currentPassword');
  const newPassword = str(form, 'newPassword');
  const fields: Record<string, string> = {};
  if (!currentPassword) fields.currentPassword = d.auth.errors.passwordRequired;
  const bad = validateNewPassword(newPassword);
  if (bad) fields.newPassword = d.auth.errors[bad];
  if (Object.keys(fields).length) return fieldError(fields, form);
  return mutate(locale, async (api) => {
    await api.POST('/v1/auth/password/change', { body: { currentPassword, newPassword } });
    return d.app.settings.passwordChanged;
  });
}

export async function revokeSession(localeArg: string, sessionId: string): Promise<void> {
  await act(localeArg, (api) => api.DELETE('/v1/auth/sessions/{sessionId}', { params: { path: { sessionId } } }));
}
