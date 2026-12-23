/**
 * In-progress workout session: a pure reducer plus conversion to the sync payload.
 * Time and ids come in through actions/arguments so everything here is deterministic and testable.
 */
import type { SetType, SuggestionKind, SyncSession, SyncSet, TodayDay, TodayItem, TrackingType } from './types';

export interface ActiveSet {
  clientSetId: string;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  durationSec: number | null;
  distanceM: number | null;
  rpe: number | null;
  done: boolean;
  completedAt: string | null;
}

export interface ActiveExercise {
  key: string;
  exerciseId: string;
  itemId: string | null;
  name: string;
  slug: string | null;
  trackingType: TrackingType;
  repRange: [number, number] | null;
  durationSecRange: [number, number] | null;
  targetRpe: number | null;
  restSec: number;
  planNotes: string | null;
  notes: string;
  skipped: boolean;
  /** The server's progression suggestion at the time the session started (kept for display). */
  suggestion: StoredSuggestion | null;
  /** "3 × 10 @ 20 kg" style summary of last time, already computed for display. */
  lastSets: { weightKg: number | null; reps: number | null; durationSec: number | null }[];
  sets: ActiveSet[];
}

export interface RestTimer {
  /** Epoch ms when the rest ends (absolute, so it survives backgrounding and restarts). */
  endsAt: number;
  durationSec: number;
  exerciseKey: string;
}

export interface StoredSuggestion {
  kind: SuggestionKind;
  weightKg: number | null;
  durationSec: number | null;
  progressionName: string | null;
}

export interface ActiveSession {
  clientId: string;
  planId: string | null;
  dayIndex: number | null;
  title: string | null;
  localDate: string;
  startedAt: string;
  updatedAt: string;
  exercises: ActiveExercise[];
  currentIndex: number;
  rest: RestTimer | null;
  notes: string;
  perceivedEffort: number | null;
}

export interface NewExerciseInput {
  exerciseId: string;
  name: string;
  slug: string | null;
  trackingType: TrackingType;
}

export type SessionAction =
  | {
      type: 'update_set';
      key: string;
      index: number;
      patch: Partial<Omit<ActiveSet, 'clientSetId' | 'done' | 'completedAt'>>;
      at: string;
    }
  | { type: 'complete_set'; key: string; index: number; at: string; nowMs: number }
  | { type: 'uncomplete_set'; key: string; index: number; at: string }
  | { type: 'add_set'; key: string; clientSetId: string; at: string }
  | { type: 'remove_set'; key: string; index: number; at: string }
  | { type: 'skip_exercise'; key: string; skipped: boolean; at: string }
  | { type: 'replace_exercise'; key: string; exercise: NewExerciseInput; at: string }
  | { type: 'add_exercise'; exercise: NewExerciseInput; key: string; clientSetIds: string[]; at: string }
  | { type: 'remove_exercise'; key: string; at: string }
  | { type: 'go_to'; index: number }
  | { type: 'start_rest'; key: string; durationSec: number; nowMs: number }
  | { type: 'adjust_rest'; deltaSec: number }
  | { type: 'clear_rest' }
  | { type: 'set_exercise_notes'; key: string; notes: string; at: string }
  | { type: 'set_notes'; notes: string; at: string }
  | { type: 'set_effort'; value: number | null; at: string };

const DEFAULT_REST_SEC = 90;
const MAX_SETS = 50;

function lowerBound(range: readonly number[] | null | undefined): number | null {
  return range && typeof range[0] === 'number' ? range[0] : null;
}

function asRange(range: readonly number[] | null | undefined): [number, number] | null {
  return range && range.length === 2 ? [range[0] as number, range[1] as number] : null;
}

/** Initial values for the sets of a planned item: suggestion first, then last time, then the plan. */
export function prefillSets(item: TodayItem, newId: () => string): ActiveSet[] {
  const s = item.suggestion;
  const tracking = item.exercise?.trackingType ?? 'reps';
  const lastWorking = (item.lastPerformance?.sets ?? []).filter((x) => x.setType !== 'warmup');
  const count = Math.max(1, Math.min(MAX_SETS, s?.sets ?? item.sets));
  const out: ActiveSet[] = [];
  for (let i = 0; i < count; i++) {
    const last = lastWorking[Math.min(i, lastWorking.length - 1)];
    const usesWeight = tracking === 'weight_reps';
    const usesReps = tracking === 'weight_reps' || tracking === 'reps';
    const usesTime = tracking === 'time' || tracking === 'distance_time';
    out.push({
      clientSetId: newId(),
      setType: 'working',
      weightKg: usesWeight ? (s?.weightKg ?? last?.weightKg ?? null) : null,
      reps: usesReps ? (lowerBound(s?.reps) ?? last?.reps ?? lowerBound(item.repRange)) : null,
      durationSec: usesTime ? (s?.durationSec ?? last?.durationSec ?? lowerBound(item.durationSecRange)) : null,
      distanceM: tracking === 'distance_time' ? (last?.distanceM ?? null) : null,
      rpe: null,
      done: false,
      completedAt: null,
    });
  }
  return out;
}

export function blankSets(trackingType: TrackingType, ids: string[]): ActiveSet[] {
  return ids.map((clientSetId) => ({
    clientSetId,
    setType: 'working',
    weightKg: null,
    reps: trackingType === 'weight_reps' || trackingType === 'reps' ? 10 : null,
    durationSec: trackingType === 'time' ? 30 : trackingType === 'distance_time' ? 600 : null,
    distanceM: null,
    rpe: null,
    done: false,
    completedAt: null,
  }));
}

export interface StartInput {
  clientId: string;
  localDate: string;
  startedAt: string;
  planId: string | null;
  day: TodayDay | null;
  newId: () => string;
}

/** Starts a session from today's planned day (or an empty session when `day` is null). */
export function startSession({ clientId, localDate, startedAt, planId, day, newId }: StartInput): ActiveSession {
  const exercises: ActiveExercise[] = (day?.items ?? [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((item) => ({
      key: item.itemId,
      exerciseId: item.exerciseId,
      itemId: item.itemId,
      name: item.exercise?.name ?? '',
      slug: item.exercise?.slug ?? null,
      trackingType: item.exercise?.trackingType ?? 'reps',
      repRange: asRange(item.repRange),
      durationSecRange: asRange(item.durationSecRange),
      targetRpe: item.targetRpe,
      restSec: item.restSec || DEFAULT_REST_SEC,
      planNotes: item.notes,
      notes: '',
      skipped: false,
      suggestion: item.suggestion
        ? {
            kind: item.suggestion.kind,
            weightKg: item.suggestion.weightKg ?? null,
            durationSec: item.suggestion.durationSec ?? null,
            progressionName: item.suggestion.progressionExercise?.name ?? null,
          }
        : null,
      lastSets: (item.lastPerformance?.sets ?? [])
        .filter((x) => x.setType !== 'warmup')
        .map((x) => ({ weightKg: x.weightKg, reps: x.reps, durationSec: x.durationSec })),
      sets: prefillSets(item, newId),
    }));
  return {
    clientId,
    planId: day ? planId : null,
    dayIndex: day?.dayIndex ?? null,
    title: day?.title ?? null,
    localDate,
    startedAt,
    updatedAt: startedAt,
    exercises,
    currentIndex: 0,
    rest: null,
    notes: '',
    perceivedEffort: null,
  };
}

function mapExercise(
  state: ActiveSession,
  key: string,
  at: string,
  fn: (e: ActiveExercise) => ActiveExercise,
): ActiveSession {
  let changed = false;
  const exercises = state.exercises.map((e) => {
    if (e.key !== key) return e;
    changed = true;
    return fn(e);
  });
  return changed ? { ...state, exercises, updatedAt: at } : state;
}

function clampNumber(v: number | null | undefined, min: number, max: number, integer: boolean): number | null {
  if (v === null || v === undefined || Number.isNaN(v)) return null;
  const n = Math.min(max, Math.max(min, v));
  return integer ? Math.round(n) : Math.round(n * 100) / 100;
}

function sanitizePatch(patch: Partial<ActiveSet>): Partial<ActiveSet> {
  const out: Partial<ActiveSet> = { ...patch };
  if ('weightKg' in patch) out.weightKg = clampNumber(patch.weightKg, 0, 500, false);
  if ('reps' in patch) out.reps = clampNumber(patch.reps, 0, 500, true);
  if ('durationSec' in patch) out.durationSec = clampNumber(patch.durationSec, 0, 14_400, true);
  if ('distanceM' in patch) out.distanceM = clampNumber(patch.distanceM, 0, 100_000, false);
  if ('rpe' in patch) out.rpe = clampNumber(patch.rpe, 1, 10, false);
  return out;
}

export function sessionReducer(state: ActiveSession, action: SessionAction): ActiveSession {
  switch (action.type) {
    case 'update_set':
      return mapExercise(state, action.key, action.at, (e) => ({
        ...e,
        sets: e.sets.map((s, i) => (i === action.index ? { ...s, ...sanitizePatch(action.patch) } : s)),
      }));
    case 'complete_set': {
      const ex = state.exercises.find((e) => e.key === action.key);
      const set = ex?.sets[action.index];
      if (!ex || !set || !isLoggable(set, ex.trackingType)) return state;
      const next = mapExercise(state, action.key, action.at, (e) => ({
        ...e,
        skipped: false,
        sets: e.sets.map((s, i) => (i === action.index ? { ...s, done: true, completedAt: action.at } : s)),
      }));
      const updated = next.exercises.find((e) => e.key === action.key);
      const allDone = updated?.sets.every((s) => s.done) ?? false;
      const isLastExercise = state.exercises.indexOf(ex) === state.exercises.length - 1;
      // Rest after every set except the very last one of the workout.
      const rest =
        allDone && isLastExercise
          ? null
          : { endsAt: action.nowMs + ex.restSec * 1000, durationSec: ex.restSec, exerciseKey: ex.key };
      return { ...next, rest };
    }
    case 'uncomplete_set':
      return mapExercise(state, action.key, action.at, (e) => ({
        ...e,
        sets: e.sets.map((s, i) => (i === action.index ? { ...s, done: false, completedAt: null } : s)),
      }));
    case 'add_set':
      return mapExercise(state, action.key, action.at, (e) => {
        if (e.sets.length >= MAX_SETS) return e;
        const last = e.sets[e.sets.length - 1];
        const base: ActiveSet = last
          ? { ...last, clientSetId: action.clientSetId, done: false, completedAt: null, rpe: null }
          : (blankSets(e.trackingType, [action.clientSetId])[0] as ActiveSet);
        return { ...e, sets: [...e.sets, base] };
      });
    case 'remove_set':
      return mapExercise(state, action.key, action.at, (e) => ({
        ...e,
        sets: e.sets.filter((_, i) => i !== action.index),
      }));
    case 'skip_exercise':
      return mapExercise(state, action.key, action.at, (e) => ({ ...e, skipped: action.skipped }));
    case 'replace_exercise':
      return mapExercise(state, action.key, action.at, (e) => {
        const sameTracking = e.trackingType === action.exercise.trackingType;
        return {
          ...e,
          exerciseId: action.exercise.exerciseId,
          name: action.exercise.name,
          slug: action.exercise.slug,
          trackingType: action.exercise.trackingType,
          suggestion: null,
          lastSets: [],
          // Keep reps/time targets when tracking matches; loads never carry over to a different exercise.
          sets: e.sets.map((s) =>
            sameTracking
              ? { ...s, weightKg: null, done: false, completedAt: null }
              : (blankSets(action.exercise.trackingType, [s.clientSetId])[0] as ActiveSet),
          ),
        };
      });
    case 'add_exercise': {
      if (state.exercises.length >= 40) return state;
      const ex: ActiveExercise = {
        key: action.key,
        exerciseId: action.exercise.exerciseId,
        itemId: null,
        name: action.exercise.name,
        slug: action.exercise.slug,
        trackingType: action.exercise.trackingType,
        repRange: null,
        durationSecRange: null,
        targetRpe: null,
        restSec: DEFAULT_REST_SEC,
        planNotes: null,
        notes: '',
        skipped: false,
        suggestion: null,
        lastSets: [],
        sets: blankSets(action.exercise.trackingType, action.clientSetIds),
      };
      return {
        ...state,
        exercises: [...state.exercises, ex],
        currentIndex: state.exercises.length,
        updatedAt: action.at,
      };
    }
    case 'remove_exercise': {
      const exercises = state.exercises.filter((e) => e.key !== action.key);
      if (exercises.length === state.exercises.length) return state;
      return {
        ...state,
        exercises,
        currentIndex: Math.max(0, Math.min(state.currentIndex, exercises.length - 1)),
        rest: state.rest?.exerciseKey === action.key ? null : state.rest,
        updatedAt: action.at,
      };
    }
    case 'go_to':
      return { ...state, currentIndex: Math.max(0, Math.min(action.index, state.exercises.length - 1)) };
    case 'start_rest':
      return {
        ...state,
        rest: {
          endsAt: action.nowMs + action.durationSec * 1000,
          durationSec: action.durationSec,
          exerciseKey: action.key,
        },
      };
    case 'adjust_rest':
      if (!state.rest) return state;
      return {
        ...state,
        rest: {
          ...state.rest,
          endsAt: state.rest.endsAt + action.deltaSec * 1000,
          durationSec: Math.max(0, state.rest.durationSec + action.deltaSec),
        },
      };
    case 'clear_rest':
      return state.rest ? { ...state, rest: null } : state;
    case 'set_exercise_notes':
      return mapExercise(state, action.key, action.at, (e) => ({ ...e, notes: action.notes.slice(0, 300) }));
    case 'set_notes':
      return { ...state, notes: action.notes.slice(0, 1000), updatedAt: action.at };
    case 'set_effort':
      return { ...state, perceivedEffort: action.value, updatedAt: action.at };
  }
}

/** A set can be logged once it has what the server needs: reps or a duration (distance for cardio). */
export function isLoggable(set: ActiveSet, tracking: TrackingType): boolean {
  switch (tracking) {
    case 'weight_reps':
    case 'reps':
      return set.reps !== null && set.reps > 0;
    case 'time':
      return set.durationSec !== null && set.durationSec > 0;
    case 'distance_time':
      return (set.durationSec ?? 0) > 0 || (set.distanceM ?? 0) > 0;
  }
}

export interface SessionStats {
  doneSets: number;
  totalSets: number;
  volumeKg: number;
  exercisesDone: number;
}

export function sessionStats(s: ActiveSession): SessionStats {
  let doneSets = 0;
  let totalSets = 0;
  let volumeKg = 0;
  let exercisesDone = 0;
  for (const e of s.exercises) {
    if (e.skipped) continue;
    totalSets += e.sets.length;
    const done = e.sets.filter((x) => x.done);
    doneSets += done.length;
    if (done.length) exercisesDone += 1;
    for (const x of done) if (x.setType !== 'warmup') volumeKg += (x.weightKg ?? 0) * (x.reps ?? 0);
  }
  return { doneSets, totalSets, volumeKg: Math.round(volumeKg * 10) / 10, exercisesDone };
}

const MAX_SESSION_MS = 12 * 60 * 60 * 1000;

function toSyncSet(set: ActiveSet, tracking: TrackingType): SyncSet {
  const out: SyncSet = { clientSetId: set.clientSetId, setType: set.setType, completedAt: set.completedAt };
  if (tracking === 'weight_reps' && set.weightKg !== null && set.weightKg > 0) out.weightKg = set.weightKg;
  if ((tracking === 'weight_reps' || tracking === 'reps') && set.reps !== null) out.reps = set.reps;
  if ((tracking === 'time' || tracking === 'distance_time') && set.durationSec !== null)
    out.durationSec = set.durationSec;
  if (tracking === 'distance_time' && set.distanceM !== null && set.distanceM > 0) out.distanceM = set.distanceM;
  if (set.rpe !== null) out.rpe = set.rpe;
  return out;
}

/**
 * The payload for POST /v1/workout-sessions/sync. Only completed sets are sent; exercises without any are left
 * out. The server rejects sessions over 12 h, so a session left open longer ends at its last logged set.
 */
export function toSyncSession(s: ActiveSession, endedAt: string): SyncSession {
  const exercises = s.exercises
    .map((e) => ({ e, sets: e.sets.filter((x) => x.done && isLoggable(x, e.trackingType)) }))
    .filter(({ sets }) => sets.length > 0)
    .map(({ e, sets }) => {
      const ex: SyncSession['exercises'][number] = {
        exerciseId: e.exerciseId,
        sets: sets.map((x) => toSyncSet(x, e.trackingType)),
      };
      if (e.itemId) ex.itemId = e.itemId;
      if (e.notes.trim()) ex.notes = e.notes.trim();
      return ex;
    });
  const start = Date.parse(s.startedAt);
  let end = Date.parse(endedAt);
  if (end - start > MAX_SESSION_MS) {
    const lastSet = Math.max(
      start,
      ...s.exercises.flatMap((e) => e.sets.map((x) => (x.completedAt ? Date.parse(x.completedAt) : start))),
    );
    end = Math.min(lastSet, start + MAX_SESSION_MS);
  }
  const out: SyncSession = {
    clientId: s.clientId,
    localDate: s.localDate,
    startedAt: s.startedAt,
    endedAt: new Date(Math.max(end, start)).toISOString(),
    status: 'completed',
    exercises,
    clientUpdatedAt: endedAt,
  };
  if (s.planId) out.planId = s.planId;
  if (s.dayIndex !== null) out.dayIndex = s.dayIndex;
  if (s.perceivedEffort !== null) out.perceivedEffort = Math.round(s.perceivedEffort);
  if (s.notes.trim()) out.notes = s.notes.trim();
  return out;
}

/** "3 × 10 · 20 kg" style summary of a list of sets. */
export function summarizeSets(
  sets: { weightKg: number | null; reps: number | null; durationSec: number | null }[],
): string {
  if (!sets.length) return '';
  const parts = sets.map((x) => {
    if (x.reps !== null) return x.weightKg ? `${x.weightKg}×${x.reps}` : `${x.reps}`;
    if (x.durationSec !== null) return `${x.durationSec}s`;
    return '–';
  });
  return parts.join(', ');
}
