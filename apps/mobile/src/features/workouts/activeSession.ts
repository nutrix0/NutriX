/**
 * The in-progress session, shared by the player, swap and add-exercise screens. Every change is written to
 * storage immediately so a killed app resumes exactly where it was.
 */
import { useSyncExternalStore } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { localDate } from '@/lib/dates';
import { storage } from '@/lib/storage';
import { ulid } from '@/lib/ulid';
import { sessionReducer, startSession, toSyncSession, type ActiveSession, type SessionAction } from './session';
import { outbox } from './sync';
import type { TodayDay } from './types';

const keyFor = (userId: string) => `nutrix.workouts.active.${userId}`;

let owner: string | null = null;
let current: ActiveSession | null = null;
let loaded = false;
let writes: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function save() {
  if (!owner) return;
  const k = keyFor(owner);
  const value = current;
  writes = writes.then(() => (value ? storage.set(k, value) : storage.remove(k))).catch(() => undefined);
}

export const activeSession = {
  /** Loads the saved session for this user (call when the signed-in user is known). */
  async load(userId: string): Promise<ActiveSession | null> {
    if (owner === userId && loaded) return current;
    owner = userId;
    current = await storage.get<ActiveSession>(keyFor(userId));
    loaded = true;
    emit();
    return current;
  },
  get: () => current,
  isLoaded: () => loaded,
  start(userId: string, planId: string | null, day: TodayDay | null): ActiveSession {
    owner = userId;
    loaded = true;
    const now = new Date();
    current = startSession({
      clientId: ulid(),
      localDate: localDate(now),
      startedAt: now.toISOString(),
      planId,
      day,
      newId: () => ulid(),
    });
    save();
    emit();
    return current;
  },
  dispatch(action: SessionAction) {
    if (!current) return;
    const next = sessionReducer(current, action);
    if (next === current) return;
    current = next;
    save();
    emit();
  },
  /** Queues the session for upload and clears it. Returns the client id to look up the result. */
  async finish(userId: string, title: string | null): Promise<string | null> {
    if (!current) return null;
    const payload = toSyncSession(current, new Date().toISOString());
    const clientId = current.clientId;
    if (payload.exercises.length) await outbox.enqueue(userId, payload, title ?? current.title);
    current = null;
    save();
    emit();
    void outbox.flush(userId);
    return payload.exercises.length ? clientId : null;
  },
  discard() {
    current = null;
    save();
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

/** The signed-in user's in-progress session (never another account's, e.g. right after switching users). */
export function useActiveSession(): ActiveSession | null {
  const { state } = useAuth();
  const session = useSyncExternalStore(activeSession.subscribe, activeSession.get, activeSession.get);
  const userId = state.status === 'signedIn' ? state.user.id : null;
  return userId && owner === userId ? session : null;
}
