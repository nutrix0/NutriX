import type { Schemas } from '@nutrix/api';

/*
 * The generated schema types a nullable exercise reference as `ExerciseSummary & (Record<string, never> | null)`
 * (an artefact of how the backend emits `allOf` + null). The wire shape is `ExerciseSummary | null`; these
 * aliases restore it. Responses are converted once, where they leave the API layer (queries.ts).
 */
export type ExerciseSummary = Schemas['ExerciseSummary'];
type WithExercise<T> = Omit<T, 'exercise'> & { exercise: ExerciseSummary | null };

type RawToday = Schemas['TodayWorkout'];
type RawTodayDay = NonNullable<RawToday['day']>;
type RawTodayItem = RawTodayDay['items'][number];
type RawSuggestion = NonNullable<RawTodayItem['suggestion']>;
export type Suggestion = Omit<RawSuggestion, 'progressionExercise'> & { progressionExercise: ExerciseSummary | null };
export type TodayItem = Omit<WithExercise<RawTodayItem>, 'suggestion'> & { suggestion: Suggestion | null };
export type TodayDay = Omit<RawTodayDay, 'items'> & { items: TodayItem[] };
export type TodayWorkout = Omit<RawToday, 'day'> & { day: TodayDay | null };

type RawPlan = Schemas['WorkoutPlan'];
type RawPlanDay = RawPlan['days'][number];
export type PlanItem = WithExercise<RawPlanDay['items'][number]>;
export type PlanDay = Omit<RawPlanDay, 'items'> & { items: PlanItem[] };
export type WorkoutPlan = Omit<RawPlan, 'days'> & { days: PlanDay[] };

type RawSession = Schemas['WorkoutSession'];
export type SessionExercise = WithExercise<RawSession['exercises'][number]>;
export type WorkoutSession = Omit<RawSession, 'exercises'> & { exercises: SessionExercise[] };

export type PlanIssue = Schemas['PlanIssue'];
export type TrackingType = ExerciseSummary['trackingType'];
export type SyncRequest = Schemas['WorkoutSyncRequest'];
export type SyncSession = SyncRequest['sessions'][number];
export type SyncSet = SyncSession['exercises'][number]['sets'][number];
export type SyncResult = Schemas['WorkoutSyncResult'];
export type NewRecord = SyncResult['newRecords'][number];
export type SetType = SyncSet['setType'];
export type SuggestionKind = RawSuggestion['kind'];
export type Muscle = ExerciseSummary['primaryMuscles'][number];
export type DayFocus = RawTodayDay['focus'];
export type RecordType = NewRecord['type'];
export type UserExerciseDetail = Schemas['UserExerciseDetail'];
export type ExclusionReason = UserExerciseDetail['reasons'][number] & {
  tags?: string[];
  impact?: string;
  cap?: string;
  missing?: string[];
  difficulty?: number;
  max?: number;
};

/** Converts a generated response type to the corrected alias above (same runtime value). */
export const fromApi = <T>(value: unknown): T => value as T;
