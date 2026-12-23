/** React Query keys for progress, reports and notifications. */
export const progressKeys = {
  all: ['progress'] as const,
  summary: (range: string, date: string) => ['progress', 'summary', range, date] as const,
  streaks: ['progress', 'streaks'] as const,
  badges: ['progress', 'badges'] as const,
  body: (from: string, to: string) => ['progress', 'body', from, to] as const,
  sleep: (from: string, to: string) => ['progress', 'sleep', from, to] as const,
  steps: (from: string, to: string) => ['progress', 'steps', from, to] as const,
  reports: ['progress', 'reports'] as const,
  report: (weekStart: string) => ['progress', 'reports', weekStart] as const,
  dashboard: ['dashboard', 'today'] as const,
  inbox: ['notifications', 'inbox'] as const,
  unread: ['notifications', 'unread'] as const,
  prefs: ['notifications', 'preferences'] as const,
};
