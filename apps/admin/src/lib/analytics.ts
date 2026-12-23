/** Helpers over the nightly roll-ups (`GET /v1/admin/analytics`). Pure, so they're tested. */
export interface DayRow {
  day: string;
  values: Record<string, number | null | undefined>;
}

/** Every day from `from` to `to` inclusive (YYYY-MM-DD). */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= end && out.length < 800; t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** One metric per day, `null` where the day isn't rolled up yet (drawn as a gap). */
export function seriesOf(rows: readonly DayRow[], metric: string, days: readonly string[]): (number | null)[] {
  const byDay = new Map(rows.map((r) => [r.day, r.values[metric]]));
  return days.map((d) => {
    const v = byDay.get(d);
    return typeof v === 'number' ? v : null;
  });
}

export const sumOf = (values: readonly (number | null)[]) => values.reduce<number>((s, v) => s + (v ?? 0), 0);

/** The most recent value that exists. */
export function latestOf(values: readonly (number | null)[]): number | null {
  for (let i = values.length - 1; i >= 0; i--)
    if (values[i] !== null && values[i] !== undefined) return values[i] as number;
  return null;
}

/** Mean of the existing values, or null. */
export function meanOf(values: readonly (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** Onboarding funnel for the range: registrations, then how many finished each step. */
export function funnel(
  rows: readonly DayRow[],
  metrics: readonly string[],
): { step: string; count: number; pct: number }[] {
  const total = rows.reduce((s, r) => s + (r.values.registrations ?? 0), 0);
  const steps = metrics.filter((m) => m.startsWith('funnel_'));
  const out = [{ step: 'registered', count: total, pct: total ? 100 : 0 }];
  for (const m of steps) {
    const count = rows.reduce((s, r) => s + (r.values[m] ?? 0), 0);
    out.push({ step: m.replace(/^funnel_/, ''), count, pct: total ? (100 * count) / total : 0 });
  }
  return out;
}

export interface AiState {
  on: boolean;
  why: 'no_key' | 'kill_switch' | 'budget' | null;
  budgetUsd: number | null;
  spentTodayUsd: number | null;
}

/**
 * The AI on/off state from `/admin/ai/usage` (`AdminAiStatus`: `{configured, killSwitch,
 * unavailableReason, dailyBudgetUsd, spentTodayUsd}`). The user-facing `{enabled, reason}` shape is
 * also accepted so the page stays correct against an older API.
 */
export function aiState(raw: unknown): AiState {
  const s = (raw ?? {}) as Record<string, unknown>;
  const reason = (s.unavailableReason ?? s.reason) as string | null | undefined;
  const noKey = s.configured === false || reason === 'not_configured';
  const kill = s.killSwitch === true || reason === 'kill_switch';
  const budget = reason === 'budget_exhausted';
  const why: AiState['why'] = noKey ? 'no_key' : kill ? 'kill_switch' : budget ? 'budget' : null;
  const on = why === null && s.enabled !== false;
  return {
    on,
    why: on ? null : (why ?? 'kill_switch'),
    budgetUsd: typeof s.dailyBudgetUsd === 'number' ? s.dailyBudgetUsd : null,
    spentTodayUsd: typeof s.spentTodayUsd === 'number' ? s.spentTodayUsd : null,
  };
}
