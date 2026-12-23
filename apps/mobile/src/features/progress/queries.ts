import { data } from '@nutrix/api';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { queryClient } from '@/api/query';
import { progressKeys } from './keys';
import type { NotificationPreferences, NotificationPreferencesPatch, SummaryRange } from './types';

export function useProgressSummary(range: SummaryRange, date: string) {
  return useQuery({
    queryKey: progressKeys.summary(range, date),
    queryFn: async () => data(await api.GET('/v1/progress/summary', { params: { query: { range, date } } })),
    placeholderData: (prev) => prev,
  });
}

export function useStreaks() {
  return useQuery({
    queryKey: progressKeys.streaks,
    queryFn: async () => data(await api.GET('/v1/progress/streaks')),
  });
}

export function useBadges() {
  return useQuery({
    queryKey: progressKeys.badges,
    queryFn: async () => data(await api.GET('/v1/progress/badges')),
  });
}

export function useBodyMetrics(from: string, to: string) {
  return useQuery({
    queryKey: progressKeys.body(from, to),
    queryFn: async () => data(await api.GET('/v1/progress/body-metrics', { params: { query: { from, to } } })),
  });
}

export function useSleepLogs(from: string, to: string) {
  return useQuery({
    queryKey: progressKeys.sleep(from, to),
    queryFn: async () => data(await api.GET('/v1/progress/sleep', { params: { query: { from, to } } })),
  });
}

export function useStepDays(from: string, to: string) {
  return useQuery({
    queryKey: progressKeys.steps(from, to),
    queryFn: async () => data(await api.GET('/v1/progress/steps', { params: { query: { from, to } } })),
  });
}

export function useWeeklyReports() {
  return useQuery({
    queryKey: progressKeys.reports,
    queryFn: async () => data(await api.GET('/v1/progress/weekly-reports')),
  });
}

export function useWeeklyReport(weekStart: string) {
  return useQuery({
    queryKey: progressKeys.report(weekStart),
    queryFn: async () =>
      data(await api.GET('/v1/progress/weekly-reports/{weekStart}', { params: { path: { weekStart } } })),
  });
}

export function useDashboardToday() {
  return useQuery({
    queryKey: progressKeys.dashboard,
    queryFn: async () => data(await api.GET('/v1/dashboard/today')),
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: progressKeys.unread,
    queryFn: async () => data(await api.GET('/v1/notifications/unread-count')),
    refetchInterval: 5 * 60_000,
  });
}

export function useInbox() {
  return useInfiniteQuery({
    queryKey: progressKeys.inbox,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) =>
      data(
        await api.GET('/v1/notifications', {
          params: { query: { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
}

function refreshInbox() {
  void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  void queryClient.invalidateQueries({ queryKey: progressKeys.dashboard });
}

export function useMarkRead() {
  return useMutation({
    mutationFn: async (id: string) => data(await api.POST('/v1/notifications/{id}/read', { params: { path: { id } } })),
    onSettled: refreshInbox,
  });
}

export function useMarkAllRead() {
  return useMutation({
    mutationFn: async () => data(await api.POST('/v1/notifications/read-all')),
    onSettled: refreshInbox,
  });
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: progressKeys.prefs,
    queryFn: async () => data(await api.GET('/v1/notifications/preferences')),
  });
}

export function useUpdateNotificationPreferences() {
  return useMutation({
    mutationFn: async (patch: NotificationPreferencesPatch) =>
      data(await api.PATCH('/v1/notifications/preferences', { body: patch })),
    onSuccess: (prefs: NotificationPreferences) => queryClient.setQueryData(progressKeys.prefs, prefs),
  });
}
