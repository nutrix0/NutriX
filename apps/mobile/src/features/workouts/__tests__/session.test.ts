/// <reference types="jest" />
import {
  isLoggable,
  sessionReducer,
  sessionStats,
  startSession,
  summarizeSets,
  toSyncSession,
  type ActiveSession,
} from '../session';
import type { ExerciseSummary, TodayDay, TodayItem } from '../types';

const summary = (id: string, trackingType: 'weight_reps' | 'reps' | 'time' = 'weight_reps'): ExerciseSummary => ({
  id,
  slug: `ex-${id}`,
  name: `Exercise ${id}`,
  primaryMuscles: ['chest' as const],
  secondaryMuscles: [],
  movementPattern: 'push_h' as const,
  equipment: [],
  location: ['home' as const],
  difficulty: 2,
  impact: 'low' as const,
  mechanics: 'compound' as const,
  unilateral: false,
  trackingType,
  thumbnailUrl: null,
});

const item = (over: Partial<TodayItem> & { itemId: string }): TodayItem => ({
  exerciseId: 'a'.repeat(24),
  exercise: summary(over.itemId),
  order: 0,
  plannedSets: 3,
  sets: 3,
  repRange: [8, 12],
  durationSecRange: null,
  targetRpe: 8,
  restSec: 90,
  notes: null,
  lastPerformance: null,
  suggestion: null,
  ...over,
});

const day = (items: TodayItem[]): TodayDay => ({
  dayIndex: 1,
  title: 'Upper',
  focus: 'upper',
  focusMuscles: ['chest'],
  estimatedMinutes: 45,
  items,
});

function ids() {
  let n = 0;
  return () => `s${++n}`;
}

const T0 = '2026-12-23T09:00:00.000Z';
const at = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();

function started(items: TodayItem[]): ActiveSession {
  return startSession({
    clientId: '01JFZ3W8T6Q2V9X4K7M1N5P8RC',
    localDate: '2026-12-23',
    startedAt: T0,
    planId: 'p'.repeat(24),
    day: day(items),
    newId: ids(),
  });
}

describe('startSession', () => {
  it('prefills from the suggestion, then last time, then the plan', () => {
    const s = started([
      item({
        itemId: 'i1',
        order: 1,
        suggestion: {
          kind: 'increase_load',
          sets: 3,
          weightKg: 22.5,
          reps: [8, 12],
          progressionExercise: null,
          basedOn: [],
        },
      }),
      item({
        itemId: 'i0',
        order: 0,
        sets: 2,
        lastPerformance: {
          sessionId: 'x',
          date: '2026-12-20',
          sets: [
            {
              clientSetId: 'w',
              setType: 'warmup',
              weightKg: 10,
              reps: 10,
              durationSec: null,
              distanceM: null,
              rpe: null,
              completedAt: null,
            },
            {
              clientSetId: 'a',
              setType: 'working',
              weightKg: 20,
              reps: 11,
              durationSec: null,
              distanceM: null,
              rpe: 8,
              completedAt: null,
            },
          ],
        },
      }),
      item({
        itemId: 'i2',
        order: 2,
        exercise: summary('i2', 'time'),
        repRange: null,
        durationSecRange: [30, 45],
        sets: 2,
      }),
    ]);
    expect(s.exercises.map((e) => e.key)).toEqual(['i0', 'i1', 'i2']);
    expect(s.exercises[0]!.sets.map((x) => [x.weightKg, x.reps])).toEqual([
      [20, 11],
      [20, 11],
    ]);
    expect(s.exercises[0]!.lastSets).toEqual([{ weightKg: 20, reps: 11, durationSec: null }]);
    expect(s.exercises[1]!.sets).toHaveLength(3);
    expect(s.exercises[1]!.sets[0]).toMatchObject({ weightKg: 22.5, reps: 8 });
    expect(s.exercises[2]!.sets[0]).toMatchObject({ weightKg: null, reps: null, durationSec: 30 });
    expect(new Set(s.exercises.flatMap((e) => e.sets.map((x) => x.clientSetId))).size).toBe(7);
  });

  it('starts an empty session without a plan link', () => {
    const s = startSession({
      clientId: 'c',
      localDate: '2026-12-23',
      startedAt: T0,
      planId: 'p',
      day: null,
      newId: ids(),
    });
    expect(s).toMatchObject({ planId: null, dayIndex: null, exercises: [] });
  });
});

describe('sessionReducer', () => {
  it('completes a set and starts the rest timer from an absolute end time', () => {
    let s = started([item({ itemId: 'i0', restSec: 120 }), item({ itemId: 'i1' })]);
    s = sessionReducer(s, { type: 'complete_set', key: 'i0', index: 0, at: at(5), nowMs: 1_000_000 });
    expect(s.exercises[0]!.sets[0]).toMatchObject({ done: true, completedAt: at(5) });
    expect(s.rest).toEqual({ endsAt: 1_120_000, durationSec: 120, exerciseKey: 'i0' });
    expect(s.updatedAt).toBe(at(5));
    s = sessionReducer(s, { type: 'adjust_rest', deltaSec: 15 });
    expect(s.rest?.endsAt).toBe(1_135_000);
    s = sessionReducer(s, { type: 'clear_rest' });
    expect(s.rest).toBeNull();
  });

  it('refuses to complete a set with nothing to log', () => {
    let s = started([item({ itemId: 'i0', repRange: null })]);
    s = sessionReducer(s, { type: 'update_set', key: 'i0', index: 0, patch: { reps: null }, at: at(1) });
    const next = sessionReducer(s, { type: 'complete_set', key: 'i0', index: 0, at: at(2), nowMs: 0 });
    expect(next).toBe(s);
  });

  it('clamps values to what the server accepts', () => {
    let s = started([item({ itemId: 'i0' })]);
    s = sessionReducer(s, {
      type: 'update_set',
      key: 'i0',
      index: 0,
      patch: { weightKg: 900, reps: 7.6, rpe: 12 },
      at: at(1),
    });
    expect(s.exercises[0]!.sets[0]).toMatchObject({ weightKg: 500, reps: 8, rpe: 10 });
  });

  it('adds sets by copying the last one, removes sets, skips and swaps exercises', () => {
    let s = started([item({ itemId: 'i0', sets: 1 })]);
    s = sessionReducer(s, { type: 'update_set', key: 'i0', index: 0, patch: { weightKg: 30 }, at: at(1) });
    s = sessionReducer(s, { type: 'complete_set', key: 'i0', index: 0, at: at(2), nowMs: 0 });
    s = sessionReducer(s, { type: 'add_set', key: 'i0', clientSetId: 'new', at: at(3) });
    expect(s.exercises[0]!.sets[1]).toMatchObject({ clientSetId: 'new', weightKg: 30, done: false, completedAt: null });
    s = sessionReducer(s, { type: 'remove_set', key: 'i0', index: 1, at: at(4) });
    expect(s.exercises[0]!.sets).toHaveLength(1);
    s = sessionReducer(s, { type: 'skip_exercise', key: 'i0', skipped: true, at: at(5) });
    expect(s.exercises[0]!.skipped).toBe(true);
    s = sessionReducer(s, {
      type: 'replace_exercise',
      key: 'i0',
      exercise: { exerciseId: 'b'.repeat(24), name: 'Plank', slug: 'plank', trackingType: 'time' },
      at: at(6),
    });
    expect(s.exercises[0]).toMatchObject({ exerciseId: 'b'.repeat(24), trackingType: 'time', itemId: 'i0' });
    expect(s.exercises[0]!.sets[0]).toMatchObject({ weightKg: null, durationSec: 30, done: false });
  });

  it('adds and removes ad-hoc exercises and keeps the cursor in range', () => {
    let s = startSession({
      clientId: 'c',
      localDate: '2026-12-23',
      startedAt: T0,
      planId: null,
      day: null,
      newId: ids(),
    });
    s = sessionReducer(s, {
      type: 'add_exercise',
      key: 'k1',
      clientSetIds: ['a', 'b', 'c'],
      exercise: { exerciseId: 'c'.repeat(24), name: 'Push-up', slug: 'push-up', trackingType: 'reps' },
      at: at(1),
    });
    expect(s.exercises[0]!.sets).toHaveLength(3);
    expect(s.currentIndex).toBe(0);
    s = sessionReducer(s, { type: 'remove_exercise', key: 'k1', at: at(2) });
    expect(s.exercises).toEqual([]);
    expect(s.currentIndex).toBe(0);
  });
});

describe('toSyncSession', () => {
  it('sends only completed sets with the fields that match the tracking type', () => {
    let s = started([
      item({ itemId: 'i0', sets: 2 }),
      item({ itemId: 'i1', exercise: summary('i1', 'time'), durationSecRange: [30, 60] }),
    ]);
    s = sessionReducer(s, {
      type: 'update_set',
      key: 'i0',
      index: 0,
      patch: { weightKg: 20, reps: 10, rpe: 8 },
      at: at(1),
    });
    s = sessionReducer(s, { type: 'complete_set', key: 'i0', index: 0, at: at(2), nowMs: 0 });
    s = sessionReducer(s, { type: 'set_exercise_notes', key: 'i0', notes: '  felt easy ', at: at(3) });
    s = sessionReducer(s, { type: 'set_effort', value: 7, at: at(4) });
    const out = toSyncSession(s, at(40));
    expect(out).toEqual({
      clientId: s.clientId,
      planId: 'p'.repeat(24),
      dayIndex: 1,
      localDate: '2026-12-23',
      startedAt: T0,
      endedAt: at(40),
      status: 'completed',
      perceivedEffort: 7,
      clientUpdatedAt: at(40),
      exercises: [
        {
          exerciseId: 'a'.repeat(24),
          itemId: 'i0',
          notes: 'felt easy',
          sets: [{ clientSetId: 's1', setType: 'working', weightKg: 20, reps: 10, rpe: 8, completedAt: at(2) }],
        },
      ],
    });
  });

  it('ends a session left open for over 12 hours at its last logged set', () => {
    let s = started([item({ itemId: 'i0', sets: 1 })]);
    s = sessionReducer(s, { type: 'complete_set', key: 'i0', index: 0, at: at(30), nowMs: 0 });
    const out = toSyncSession(s, at(60 * 20));
    expect(out.endedAt).toBe(at(30));
    expect(out.clientUpdatedAt).toBe(at(60 * 20));
  });
});

describe('helpers', () => {
  it('stats and summaries', () => {
    let s = started([item({ itemId: 'i0', sets: 2 })]);
    s = sessionReducer(s, { type: 'update_set', key: 'i0', index: 0, patch: { weightKg: 20, reps: 10 }, at: at(1) });
    s = sessionReducer(s, { type: 'complete_set', key: 'i0', index: 0, at: at(2), nowMs: 0 });
    expect(sessionStats(s)).toEqual({ doneSets: 1, totalSets: 2, volumeKg: 200, exercisesDone: 1 });
    expect(
      summarizeSets([
        { weightKg: 20, reps: 10, durationSec: null },
        { weightKg: null, reps: null, durationSec: 30 },
      ]),
    ).toBe('20×10, 30s');
    expect(
      isLoggable(
        {
          clientSetId: 'x',
          setType: 'working',
          weightKg: null,
          reps: 0,
          durationSec: null,
          distanceM: null,
          rpe: null,
          done: false,
          completedAt: null,
        },
        'reps',
      ),
    ).toBe(false);
  });
});
