/** Maps an app deep link (nutrix://section/...) to the matching dashboard page, if there is one. */
const SECTIONS: Record<string, string> = {
  progress: '/app/progress',
  reports: '/app/reports',
  report: '/app/reports',
  workout: '/app/workouts',
  workouts: '/app/workouts',
  diet: '/app/meals',
  meals: '/app/meals',
  food: '/app/food',
  nutrition: '/app/food',
  privacy: '/app/privacy',
  settings: '/app/settings',
  today: '/app',
};

export function webPathFor(link: string | null | undefined): string | null {
  if (!link) return null;
  const m = /^nutrix:\/\/([a-z-]+)(?:\/([^?#]*))?/i.exec(link);
  if (!m) return null;
  const section = m[1]!.toLowerCase();
  const rest = m[2] ?? '';
  if ((section === 'reports' || section === 'report') && /^\d{4}-\d{2}-\d{2}$/.test(rest))
    return `/app/reports/${rest}`;
  return SECTIONS[section] ?? null;
}
