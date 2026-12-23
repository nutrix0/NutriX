/**
 * Pure helpers for the log screens: number parsing, range checks, payload building and merging queued entries
 * with the server's lists (queued edits win; queued tombstones hide the row). No React.
 */
import type { QueuedProgress } from './outbox';
import type { BodyMetric, BodySyncEntry, SleepLog, SleepSyncEntry, StepDay, StepSyncEntry } from './types';
import { localDate } from '@/lib/dates';

export const BODY_FIELDS = [
  'weightKg',
  'waistCm',
  'chestCm',
  'armCm',
  'hipCm',
  'thighCm',
  'neckCm',
  'bodyFatPct',
] as const;
export type BodyField = (typeof BODY_FIELDS)[number];

/** Server limits (POST /v1/progress/sync). */
export const BODY_LIMITS: Record<BodyField, [number, number]> = {
  weightKg: [30, 300],
  waistCm: [40, 200],
  chestCm: [50, 200],
  armCm: [15, 70],
  hipCm: [50, 200],
  thighCm: [25, 120],
  neckCm: [20, 70],
  bodyFatPct: [3, 70],
};
export const STEPS_MAX = 100_000;
export const NOTE_MAX = 280;

/** "72,5" or " 72.5 " → 72.5; "" → null; junk → NaN. */
export function parseDecimal(text: string): number | null {
  const s = text.trim().replace(',', '.');
  if (!s) return null;
  if (!/^\d+(\.\d+)?$/.test(s)) return Number.NaN;
  return Number(s);
}

export type BodyForm = Record<BodyField, string> & { note: string };
export const EMPTY_BODY_FORM: BodyForm = {
  weightKg: '',
  waistCm: '',
  chestCm: '',
  armCm: '',
  hipCm: '',
  thighCm: '',
  neckCm: '',
  bodyFatPct: '',
  note: '',
};

export type BodyErrors = Partial<Record<BodyField | 'form', { key: 'range' | 'needOne'; min?: number; max?: number }>>;

/** Validates the form; returns errors, or the numeric values when valid. */
export function checkBodyForm(form: BodyForm): { errors: BodyErrors; values: Partial<Record<BodyField, number>> } {
  const errors: BodyErrors = {};
  const values: Partial<Record<BodyField, number>> = {};
  for (const f of BODY_FIELDS) {
    const v = parseDecimal(form[f]);
    if (v === null) continue;
    const [min, max] = BODY_LIMITS[f];
    if (Number.isNaN(v) || v < min || v > max) errors[f] = { key: 'range', min, max };
    else values[f] = Math.round(v * 10) / 10;
  }
  if (!Object.keys(errors).length && !Object.keys(values).length) errors.form = { key: 'needOne' };
  return { errors, values };
}

/**
 * When the weigh-in happened: now for today, otherwise 08:00 local time on that day (a morning weigh-in), so the
 * server derives the same local date.
 */
export function measuredAtFor(date: string, today: string, now: Date = new Date()): string {
  if (date === today) return now.toISOString();
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 8, 0, 0).toISOString();
}

export function bodyPayload(
  clientId: string,
  date: string,
  measuredAt: string,
  values: Partial<Record<BodyField, number>>,
  note: string,
  now: string,
): BodySyncEntry {
  const trimmed = note.trim().slice(0, NOTE_MAX);
  return {
    clientId,
    measuredAt,
    localDate: date,
    ...values,
    ...(trimmed ? { note: trimmed } : {}),
    source: 'manual',
    clientUpdatedAt: now,
  };
}

/** The sync payload equivalent of a server entry (to queue a tombstone or an edit). */
export function bodyPayloadFromServer(e: BodyMetric): BodySyncEntry {
  const values: Partial<Record<BodyField, number>> = {};
  for (const f of BODY_FIELDS) if (e[f] !== null) values[f] = e[f];
  return {
    clientId: e.clientId,
    measuredAt: e.measuredAt,
    localDate: e.localDate,
    ...values,
    ...(e.note ? { note: e.note } : {}),
    source: e.source,
    clientUpdatedAt: e.updatedAt,
  };
}

export function sleepPayloadFromServer(e: SleepLog): SleepSyncEntry {
  return {
    clientId: e.clientId,
    localDate: e.localDate,
    hours: e.hours,
    ...(e.quality !== null ? { quality: e.quality } : {}),
    source: e.source,
    clientUpdatedAt: e.updatedAt,
  };
}

export interface BodyRow {
  clientId: string;
  localDate: string;
  measuredAt: string;
  values: Partial<Record<BodyField, number>>;
  note: string | null;
  queued: 'pending' | 'failed' | null;
  server: BodyMetric | null;
}

/** Server list + queued entries → rows, newest first. */
export function mergeBody(server: readonly BodyMetric[], queued: readonly QueuedProgress[]): BodyRow[] {
  const rows = new Map<string, BodyRow>();
  for (const e of server) {
    if (e.deleted) continue;
    const values: Partial<Record<BodyField, number>> = {};
    for (const f of BODY_FIELDS) if (e[f] !== null) values[f] = e[f];
    rows.set(e.clientId, {
      clientId: e.clientId,
      localDate: e.localDate,
      measuredAt: e.measuredAt,
      values,
      note: e.note,
      queued: null,
      server: e,
    });
  }
  for (const q of queued) {
    if (q.kind !== 'body') continue;
    const p = q.payload;
    if (p.deleted) {
      rows.delete(p.clientId);
      continue;
    }
    const values: Partial<Record<BodyField, number>> = {};
    for (const f of BODY_FIELDS) if (typeof p[f] === 'number') values[f] = p[f];
    rows.set(p.clientId, {
      clientId: p.clientId,
      localDate: p.localDate ?? (p.measuredAt ? localDate(new Date(p.measuredAt)) : ''),
      measuredAt: p.measuredAt ?? '',
      values,
      note: p.note ?? null,
      queued: q.status,
      server: rows.get(p.clientId)?.server ?? null,
    });
  }
  return [...rows.values()].sort(
    (a, b) => b.localDate.localeCompare(a.localDate) || b.measuredAt.localeCompare(a.measuredAt),
  );
}

export interface SleepRow {
  clientId: string;
  localDate: string;
  hours: number;
  quality: number | null;
  queued: 'pending' | 'failed' | null;
  server: SleepLog | null;
}

export function mergeSleep(server: readonly SleepLog[], queued: readonly QueuedProgress[]): SleepRow[] {
  const rows = new Map<string, SleepRow>();
  for (const e of server) {
    if (e.deleted) continue;
    rows.set(e.clientId, { ...e, queued: null, server: e });
  }
  for (const q of queued) {
    if (q.kind !== 'sleep') continue;
    const p = q.payload;
    if (p.deleted) {
      rows.delete(p.clientId);
      continue;
    }
    rows.set(p.clientId, {
      clientId: p.clientId,
      localDate: p.localDate ?? '',
      hours: p.hours,
      quality: p.quality ?? null,
      queued: q.status,
      server: rows.get(p.clientId)?.server ?? null,
    });
  }
  return [...rows.values()].sort((a, b) => b.localDate.localeCompare(a.localDate));
}

export interface StepRow {
  localDate: string;
  count: number;
  source: 'manual' | 'health_connect';
  queued: 'pending' | 'failed' | null;
}

/** One row per day; a queued manual count replaces the server's manual one (Health Connect still wins on the server). */
export function mergeSteps(server: readonly StepDay[], queued: readonly QueuedProgress[]): StepRow[] {
  const rows = new Map<string, StepRow>();
  for (const d of server) rows.set(d.localDate, { ...d, queued: null });
  for (const q of queued) {
    if (q.kind !== 'steps') continue;
    const p: StepSyncEntry = q.payload;
    const existing = rows.get(p.localDate);
    if (existing?.source === 'health_connect') continue;
    if (p.deleted) rows.delete(p.localDate);
    else rows.set(p.localDate, { localDate: p.localDate, count: p.count, source: 'manual', queued: q.status });
  }
  return [...rows.values()].sort((a, b) => b.localDate.localeCompare(a.localDate));
}

/** "HH:MM" 24-hour. */
export const isTime = (s: string): boolean => /^([01]\d|2[0-3]):([0-5]\d)$/.test(s.trim());
