/** Builds today's workout from a cached plan when the server can't be reached. Mirrors the backend's rules. */
import type { TodayWorkout, WorkoutPlan } from './types';

const dayNumber = (date: string) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
};

export const weekdayOf = (date: string): number => (((dayNumber(date) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday

export function planWeek(startLocalDate: string, date: string): number {
  return Math.max(1, Math.floor((dayNumber(date) - dayNumber(startLocalDate)) / 7) + 1);
}

/** Week 1 is a ramp-in at ~60 % of the sets (same rounding as the server). */
export function prescribedSets(sets: number, week: number): number {
  return week <= 1 ? Math.max(1, Math.ceil(sets * 0.6)) : sets;
}

export function todayFromPlan(plan: WorkoutPlan, date: string): TodayWorkout {
  const weekday = weekdayOf(date);
  const week = planWeek(plan.startLocalDate, date);
  const entry = plan.schedule.find((s) => s.weekday === weekday);
  const day = entry ? plan.days.find((d) => d.dayIndex === entry.dayIndex) : undefined;
  let nextWorkout: TodayWorkout['nextWorkout'] = null;
  for (let i = 1; i <= 7 && !nextWorkout; i++) {
    const wd = (weekday + i) % 7;
    const e = plan.schedule.find((s) => s.weekday === wd);
    const d = e ? plan.days.find((x) => x.dayIndex === e.dayIndex) : undefined;
    if (d) {
      const n = dayNumber(date) + i;
      nextWorkout = { date: new Date(n * 86_400_000).toISOString().slice(0, 10), dayIndex: d.dayIndex, title: d.title };
    }
  }
  return {
    date,
    weekday,
    planId: plan.id,
    planWeek: week,
    rampIn: week === 1,
    scheduled: !!day,
    day: day
      ? {
          dayIndex: day.dayIndex,
          title: day.title,
          focus: day.focus,
          focusMuscles: day.focusMuscles,
          estimatedMinutes: day.estimatedMinutes,
          items: day.items.map((it) => ({
            itemId: it.itemId,
            exerciseId: it.exerciseId,
            exercise: it.exercise,
            order: it.order,
            plannedSets: it.sets,
            sets: prescribedSets(it.sets, week),
            repRange: it.repRange,
            durationSecRange: it.durationSecRange,
            targetRpe: it.targetRpe,
            restSec: it.restSec,
            notes: it.notes,
            lastPerformance: null,
            suggestion: null,
          })),
        }
      : null,
    sessions: [],
    nextWorkout,
  };
}

/** A plan day in the shape the session player starts from (no suggestions: those need the server). */
export function dayFromPlan(
  plan: WorkoutPlan,
  dayIndex: number,
  date: string,
): NonNullable<TodayWorkout['day']> | null {
  const day = plan.days.find((d) => d.dayIndex === dayIndex);
  if (!day) return null;
  const week = planWeek(plan.startLocalDate, date);
  return {
    dayIndex: day.dayIndex,
    title: day.title,
    focus: day.focus,
    focusMuscles: day.focusMuscles,
    estimatedMinutes: day.estimatedMinutes,
    items: day.items.map((it) => ({
      itemId: it.itemId,
      exerciseId: it.exerciseId,
      exercise: it.exercise,
      order: it.order,
      plannedSets: it.sets,
      sets: prescribedSets(it.sets, week),
      repRange: it.repRange,
      durationSecRange: it.durationSecRange,
      targetRpe: it.targetRpe,
      restSec: it.restSec,
      notes: it.notes,
      lastPerformance: null,
      suggestion: null,
    })),
  };
}
