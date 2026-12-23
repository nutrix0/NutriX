import { data, type Schemas } from '@nutrix/api';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { api } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';

export type AiStatus = Schemas['AiStatus'];
export type AiQuota = Schemas['AiQuota'];
export type AiFeature = AiQuota['feature'];

export const aiKeys = {
  status: ['ai', 'status'] as const,
  job: (id: string) => ['ai', 'job', id] as const,
};

/**
 * Whether to show AI features. Anything but a confirmed `enabled: true` hides them, including
 * loading and network errors: the user never sees a button that can't work.
 */
export function isAiEnabled(status: AiStatus | undefined, error: unknown): boolean {
  return !error && status?.enabled === true;
}

/** The tightest remaining allowance for a feature (null if the server sets none). */
export function quotaFor(status: AiStatus | undefined, feature: AiFeature): AiQuota | null {
  const list = (status?.quotas ?? []).filter((q) => q.feature === feature);
  if (list.length === 0) return null;
  return list.reduce((a, b) => (b.remaining < a.remaining ? b : a));
}

export function useAiStatus() {
  const { state } = useAuth();
  const signedIn = state.status === 'signedIn';
  const query = useQuery({
    queryKey: aiKeys.status,
    queryFn: async () => data(await api.GET('/v1/ai/status')),
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const { refetch } = query;
  useEffect(() => {
    if (!signedIn) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refetch();
    });
    return () => sub.remove();
  }, [signedIn, refetch]);
  return { ...query, enabled: isAiEnabled(query.data, query.error) };
}
