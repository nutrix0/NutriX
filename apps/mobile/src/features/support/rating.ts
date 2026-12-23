import { storage } from '@/lib/storage';

/**
 * When to ask for a rating. Gentle and rare: only after a good moment (a finished workout or a new
 * badge) in the last 3 days, never more than once in 60 days, and never again for 60 days after the
 * person dismissed it or sent a rating. The ask itself is shown on Today, never during a workout.
 */
export const RATING_COOLDOWN_DAYS = 60;
export const GOOD_MOMENT_FRESH_DAYS = 3;
const DAY = 24 * 60 * 60_000;

export type GoodMoment = 'workout_completed' | 'badge_earned';

export interface RatingState {
  goodMomentAt?: string;
  goodMoment?: GoodMoment;
  /** Last time the card was shown (an ask counts even if ignored). */
  promptedAt?: string;
  dismissedAt?: string;
  ratedAt?: string;
}

const ms = (iso: string | undefined) => (iso ? Date.parse(iso) : Number.NaN);
const within = (iso: string | undefined, days: number, now: number) => {
  const t = ms(iso);
  return Number.isFinite(t) && now - t < days * DAY;
};

/** Whether the rating card may show now. Pure, for tests. */
export function shouldAskForRating(state: RatingState | null, now: Date = new Date()): boolean {
  if (!state) return false;
  const t = now.getTime();
  if (!within(state.goodMomentAt, GOOD_MOMENT_FRESH_DAYS, t)) return false;
  // Once shown, the card stays until it's answered or dismissed, but only on the day it was first shown.
  if (state.promptedAt && within(state.promptedAt, 1, t) && !state.dismissedAt && !state.ratedAt) return true;
  for (const at of [state.promptedAt, state.dismissedAt, state.ratedAt]) {
    if (within(at, RATING_COOLDOWN_DAYS, t)) return false;
  }
  return true;
}

const key = (userId: string) => `nutrix.rating.${userId}`;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function update(userId: string, patch: (s: RatingState) => RatingState) {
  const current = (await storage.get<RatingState>(key(userId))) ?? {};
  await storage.set(key(userId), patch(current));
  emit();
}

/** Per-account rating prompt memory, kept on this device only. */
export const ratingStore = {
  read: (userId: string) => storage.get<RatingState>(key(userId)),
  goodMoment: (userId: string, moment: GoodMoment, now = new Date()) =>
    update(userId, (s) => ({ ...s, goodMomentAt: now.toISOString(), goodMoment: moment })),
  prompted: (userId: string, now = new Date()) =>
    update(userId, (s) =>
      s.promptedAt && within(s.promptedAt, 1, now.getTime()) ? s : { ...s, promptedAt: now.toISOString() },
    ),
  dismissed: (userId: string, now = new Date()) => update(userId, (s) => ({ ...s, dismissedAt: now.toISOString() })),
  rated: (userId: string, now = new Date()) => update(userId, (s) => ({ ...s, ratedAt: now.toISOString() })),
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};
