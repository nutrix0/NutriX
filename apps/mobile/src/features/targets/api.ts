import { ApiError, data, type Schemas } from '@nutrix/api';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys } from '@/api/query';
import { currentLanguage } from '@/i18n';

export type CurrentTargets = Schemas['CurrentTargets'];
export type TargetsRecord = Schemas['Targets'];
export type TargetsResult = Schemas['TargetsResult'];
export type PreviewRequest = Schemas['TargetsPreviewRequest'];
export type TargetsPreview = Schemas['TargetsPreview'];

/** Current targets; null while onboarding isn't finished (409 ONBOARDING_INCOMPLETE). */
export function useCurrentTargets(enabled = true) {
  return useQuery({
    queryKey: [...keys.targets, currentLanguage()],
    enabled,
    queryFn: async (): Promise<CurrentTargets | null> => {
      try {
        return data(await api.GET('/v1/targets/current'));
      } catch (err) {
        if (err instanceof ApiError && err.code === 'ONBOARDING_INCOMPLETE') return null;
        throw err;
      }
    },
  });
}

export function useTargetsHistory() {
  return useInfiniteQuery({
    queryKey: [...keys.targetsHistory, currentLanguage()],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) =>
      data(
        await api.GET('/v1/targets/history', {
          params: { query: { limit: 10, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** "What if" targets for changed inputs. Nothing is saved. */
export function usePreviewTargets() {
  return useMutation({
    mutationFn: async (body: PreviewRequest) => data(await api.POST('/v1/targets/preview', { body })),
  });
}
