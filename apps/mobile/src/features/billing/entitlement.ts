/**
 * Who is premium. The server decides (Play, website or grant all count); the app caches the last answer per
 * account so premium users don't see ads or upsells while offline, and stops trusting the cache once the paid
 * period (plus a short leeway for a renewal the app hasn't heard about) is over.
 */
import { ApiError } from '@nutrix/api';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { queryClient } from '@/api/query';
import { storage } from '@/lib/storage';
import { fetchEntitlement } from './api';
import {
  FREE_ENTITLEMENT,
  entitlementFromMe,
  looksLikeEntitlement,
  type Entitlement,
  type MeEntitlement,
} from './types';

/** How long a cached premium answer is trusted past its end date while offline. */
export const OFFLINE_LEEWAY_MS = 3 * 24 * 60 * 60_000;
const NOT_PREMIUM = new Set<Entitlement['status']>(['on_hold', 'paused', 'expired']);

export const entitlementKey = (userId: string) => ['billing', 'entitlement', userId] as const;
const cacheKey = (userId: string) => `nutrix.entitlement.${userId}`;

interface Cached {
  entitlement: Entitlement;
  fetchedAt: string;
}

/** Premium now? `cached` answers (from storage) also expire once the period they cover is over. */
export function isPremium(ent: Entitlement, opts: { now?: Date; cached?: boolean } = {}): boolean {
  if (ent.tier !== 'premium' || NOT_PREMIUM.has(ent.status)) return false;
  if (!opts.cached) return true;
  const end = ent.graceUntil ?? ent.currentPeriodEnd;
  if (!end) return true; // grants without an end date
  return (opts.now ?? new Date()).getTime() <= Date.parse(end) + OFFLINE_LEEWAY_MS;
}

/**
 * No ads for premium users (a cached premium answer stops counting once its period is over), or when the server
 * marks a free account ad-free (e.g. a grant).
 */
export function isAdFree(ent: Entitlement, opts: { now?: Date; cached?: boolean } = {}): boolean {
  if (ent.tier === 'premium') return isPremium(ent, opts);
  return ent.features.adFree;
}

export async function loadCachedEntitlement(userId: string): Promise<Cached | null> {
  const raw = await storage.get<Cached>(cacheKey(userId));
  if (!raw || !looksLikeEntitlement(raw.entitlement)) return null;
  return raw;
}

export async function saveEntitlement(userId: string, entitlement: Entitlement): Promise<void> {
  await storage.set(cacheKey(userId), { entitlement, fetchedAt: new Date().toISOString() } satisfies Cached);
}

export interface EntitlementState {
  entitlement: Entitlement;
  /** True when the answer comes from the offline cache (server unreachable). */
  cached: boolean;
}

/**
 * Fetches the entitlement; offline, falls back to the cached one, then to the summary in the signed-in user
 * (GET /me), then to free.
 */
export async function resolveEntitlement(userId: string, me?: MeEntitlement): Promise<EntitlementState> {
  try {
    const entitlement = await fetchEntitlement();
    await saveEntitlement(userId, entitlement);
    return { entitlement, cached: false };
  } catch (err) {
    const offline = err instanceof ApiError && (err.status === 0 || err.status >= 500);
    if (!offline) throw err;
    const cached = await loadCachedEntitlement(userId);
    return { entitlement: cached?.entitlement ?? entitlementFromMe(me) ?? FREE_ENTITLEMENT, cached: true };
  }
}

/** Stores a fresh answer from the server (e.g. after a purchase was verified). */
export function setEntitlement(userId: string, entitlement: Entitlement) {
  queryClient.setQueryData<EntitlementState>(entitlementKey(userId), { entitlement, cached: false });
  void saveEntitlement(userId, entitlement);
}

export function useEntitlement() {
  const { state } = useAuth();
  const userId = state.status === 'signedIn' ? state.user.id : null;
  const me = state.status === 'signedIn' ? state.user.entitlement : undefined;
  const query = useQuery({
    queryKey: entitlementKey(userId ?? 'anonymous'),
    queryFn: () => resolveEntitlement(userId!, me),
    enabled: userId !== null,
    staleTime: 5 * 60_000,
  });
  const ent = query.data?.entitlement ?? FREE_ENTITLEMENT;
  const cached = query.data?.cached ?? false;
  return {
    ...query,
    userId,
    entitlement: ent,
    cached,
    /** Unknown until the first answer: treat as not premium, but don't show ads or upsells yet either. */
    known: query.data !== undefined,
    premium: isPremium(ent, { cached }),
    adFree: isAdFree(ent, { cached }),
  };
}
