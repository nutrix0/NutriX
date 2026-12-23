/** React Query keys for nutrition (all under 'nutrition' so one invalidation refreshes everything). */
export const nutritionKeys = {
  all: ['nutrition'] as const,
  days: ['nutrition', 'day'] as const,
  day: (date: string) => ['nutrition', 'day', date] as const,
  plan: ['nutrition', 'plan', 'current'] as const,
  planById: (id: string) => ['nutrition', 'plan', id] as const,
  search: (q: string, slot: string | null) => ['nutrition', 'search', q, slot] as const,
  recent: ['nutrition', 'recent'] as const,
  item: (idOrSlug: string) => ['nutrition', 'item', idOrSlug] as const,
  alternatives: (planId: string, date: string, slot: string, index: number) =>
    ['nutrition', 'alternatives', planId, date, slot, index] as const,
  shopping: (planId: string, from: string | null, to: string | null) =>
    ['nutrition', 'shopping', planId, from, to] as const,
  history: (from: string, to: string) => ['nutrition', 'history', from, to] as const,
};
