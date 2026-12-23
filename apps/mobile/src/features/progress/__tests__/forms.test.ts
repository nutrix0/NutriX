import {
  bodyPayload,
  bodyPayloadFromServer,
  checkBodyForm,
  EMPTY_BODY_FORM,
  isTime,
  measuredAtFor,
  mergeBody,
  mergeSleep,
  mergeSteps,
  parseDecimal,
} from '../forms';
import type { QueuedProgress } from '../outbox';
import type { BodyMetric, SleepLog } from '../types';

const serverBody = (over: Partial<BodyMetric> = {}): BodyMetric => ({
  id: 'a'.repeat(24),
  clientId: '01JABCDEFGHJKMNPQRSTVWXYZ0',
  measuredAt: '2026-12-20T02:30:00.000Z',
  localDate: '2026-12-20',
  weightKg: 72.4,
  waistCm: null,
  chestCm: null,
  armCm: null,
  hipCm: null,
  thighCm: null,
  neckCm: null,
  bodyFatPct: null,
  note: null,
  source: 'manual',
  deleted: false,
  updatedAt: '2026-12-20T02:31:00.000Z',
  ...over,
});

const queued = (q: { kind: QueuedProgress['kind']; payload: object; status?: 'pending' | 'failed' }): QueuedProgress =>
  ({
    key: 'k',
    userId: 'u',
    status: 'pending',
    errors: [],
    queuedAt: '2026-12-21T00:00:00Z',
    serverKnown: false,
    ...q,
  }) as QueuedProgress;

describe('progress forms', () => {
  it('parses decimals with a comma or dot', () => {
    expect(parseDecimal(' 72,5 ')).toBe(72.5);
    expect(parseDecimal('72.5')).toBe(72.5);
    expect(parseDecimal('')).toBeNull();
    expect(Number.isNaN(parseDecimal('72kg'))).toBe(true);
    expect(Number.isNaN(parseDecimal('-3'))).toBe(true);
  });

  it('requires a weight or a measurement, and checks the server ranges', () => {
    expect(checkBodyForm(EMPTY_BODY_FORM).errors.form?.key).toBe('needOne');
    const low = checkBodyForm({ ...EMPTY_BODY_FORM, weightKg: '25' });
    expect(low.errors.weightKg).toEqual({ key: 'range', min: 30, max: 300 });
    const ok = checkBodyForm({ ...EMPTY_BODY_FORM, weightKg: '72.46', waistCm: '84' });
    expect(ok.errors).toEqual({});
    expect(ok.values).toEqual({ weightKg: 72.5, waistCm: 84 });
  });

  it('dates a past weigh-in at 08:00 local on that day', () => {
    const now = new Date(2026, 11, 23, 19, 0, 0);
    expect(measuredAtFor('2026-12-23', '2026-12-23', now)).toBe(now.toISOString());
    const past = new Date(measuredAtFor('2026-12-21', '2026-12-23', now));
    expect([past.getFullYear(), past.getMonth(), past.getDate(), past.getHours()]).toEqual([2026, 11, 21, 8]);
  });

  it('builds payloads without empty notes and trims long ones', () => {
    const p = bodyPayload('C', '2026-12-23', 'T', { weightKg: 70 }, '  ', 'NOW');
    expect(p).toEqual({
      clientId: 'C',
      measuredAt: 'T',
      localDate: '2026-12-23',
      weightKg: 70,
      source: 'manual',
      clientUpdatedAt: 'NOW',
    });
    expect(bodyPayload('C', 'd', 'T', {}, 'x'.repeat(400), 'NOW').note).toHaveLength(280);
  });

  it('turns a server entry back into a payload without nulls', () => {
    const p = bodyPayloadFromServer(serverBody({ waistCm: 80 }));
    expect(p.weightKg).toBe(72.4);
    expect(p.waistCm).toBe(80);
    expect('chestCm' in p).toBe(false);
  });

  it('merges queued edits and hides queued deletes', () => {
    const s = serverBody();
    const other = serverBody({
      clientId: '01JABCDEFGHJKMNPQRSTVWXYZ1',
      localDate: '2026-12-18',
      measuredAt: '2026-12-18T02:00:00.000Z',
    });
    const rows = mergeBody(
      [s, other],
      [
        queued({ kind: 'body', payload: { ...bodyPayloadFromServer(s), weightKg: 72.0 } }),
        queued({ kind: 'body', payload: { ...bodyPayloadFromServer(other), deleted: true } }),
        queued({
          kind: 'body',
          status: 'failed',
          payload: {
            clientId: 'NEW',
            measuredAt: '2026-12-22T03:00:00.000Z',
            localDate: '2026-12-22',
            weightKg: 71.8,
            clientUpdatedAt: 'x',
          },
        }),
      ],
    );
    expect(rows.map((r) => [r.clientId, r.values.weightKg, r.queued])).toEqual([
      ['NEW', 71.8, 'failed'],
      [s.clientId, 72.0, 'pending'],
    ]);
    expect(rows[1]!.server).toBe(s);
  });

  it('merges sleep the same way', () => {
    const s: SleepLog = {
      id: 'b'.repeat(24),
      clientId: 'S1',
      localDate: '2026-12-22',
      hours: 7,
      quality: 4,
      bedAt: null,
      wakeAt: null,
      source: 'manual',
      deleted: false,
      updatedAt: 'x',
    };
    expect(
      mergeSleep(
        [s],
        [
          queued({
            kind: 'sleep',
            payload: { clientId: 'S1', hours: 8, localDate: '2026-12-22', clientUpdatedAt: 'y' },
          }),
        ],
      )[0],
    ).toMatchObject({ hours: 8, quality: null, queued: 'pending' });
    expect(
      mergeSleep(
        [s],
        [queued({ kind: 'sleep', payload: { clientId: 'S1', hours: 7, deleted: true, clientUpdatedAt: 'y' } })],
      ),
    ).toEqual([]);
  });

  it('keeps Health Connect step counts over queued manual ones', () => {
    const rows = mergeSteps(
      [
        { localDate: '2026-12-22', count: 9000, source: 'health_connect' },
        { localDate: '2026-12-21', count: 4000, source: 'manual' },
      ],
      [
        queued({ kind: 'steps', payload: { localDate: '2026-12-22', count: 100, clientUpdatedAt: 'x' } }),
        queued({ kind: 'steps', payload: { localDate: '2026-12-21', count: 5000, clientUpdatedAt: 'x' } }),
        queued({ kind: 'steps', payload: { localDate: '2026-12-23', count: 1200, clientUpdatedAt: 'x' } }),
      ],
    );
    expect(rows.map((r) => [r.localDate, r.count, r.source])).toEqual([
      ['2026-12-23', 1200, 'manual'],
      ['2026-12-22', 9000, 'health_connect'],
      ['2026-12-21', 5000, 'manual'],
    ]);
  });

  it('checks 24-hour times', () => {
    expect(isTime('07:30')).toBe(true);
    expect(isTime('7:30')).toBe(false);
    expect(isTime('24:00')).toBe(false);
  });
});
