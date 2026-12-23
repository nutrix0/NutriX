import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { data } from '@nutrix/api';
import { LineChart } from '@/components/charts/LineChart';
import { Notice, PageHead } from '@/components/PageHead';
import { parseRange, RangePicker } from '@/components/RangePicker';
import { daysBetween, funnel, latestOf, meanOf, seriesOf, sumOf } from '@/lib/analytics';
import { authed, getMe } from '@/lib/auth/session';
import { humanize, istDay, num, pct, rupees, usd } from '@/lib/format';
import { can, homeFor } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Overview' };

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const me = await getMe();
  if (!can(me.permissions, 'analytics:read')) redirect(homeFor(me.permissions));
  const range = parseRange((await searchParams).range);
  const to = istDay(1); // yesterday: today isn't rolled up until 00:40 IST tomorrow
  const from = istDay(range);
  const res = await authed(
    (api) => api.GET('/v1/admin/analytics', { params: { query: { from, to } } }).then(data),
    '/',
  );
  const days = daysBetween(from, to);
  const rows = res.series as { day: string; values: Record<string, number> }[];
  const s = (m: string) => seriesOf(rows, m, days);
  const steps = funnel(rows, res.metrics);
  const dau = s('dau');
  const registrations = s('registrations');
  const conversions = s('conversions');
  const mrr = s('mrrPaise');
  const churn = s('churnRatePct');
  const aiSpend = s('aiSpendMicroUsd');

  return (
    <>
      <PageHead
        eyebrow="Overview"
        title="How NutriX is doing"
        lede={`Nightly roll-ups in India time, ${from} to ${to}. Today’s numbers appear after 00:40 IST tomorrow.`}
        actions={<RangePicker basePath="/" current={range} />}
      />
      {res.missingDays.length ? (
        <Notice tone="warning">
          {res.missingDays.length === days.length
            ? 'No days in this range have been rolled up yet. The worker computes each day at 00:40 IST; run '
            : `${res.missingDays.length} of ${days.length} days aren’t rolled up yet (gaps in the charts). Fill them with `}
          <code>npm run analytics:backfill -- --from {res.missingDays[0]}</code> in the backend.
        </Notice>
      ) : null}
      <section className="kpis" aria-label="Key numbers" style={{ marginTop: 14 }}>
        <Kpi label="Daily active" value={num(latestOf(dau))} sub={`avg ${num(meanOf(dau))} over the range`} />
        <Kpi label="Weekly active" value={num(latestOf(s('wau')))} sub="last 7 days" />
        <Kpi label="Monthly active" value={num(latestOf(s('mau')))} sub="last 30 days" />
        <Kpi label="Registrations" value={num(sumOf(registrations))} sub={`${range} days`} />
        <Kpi label="New paid" value={num(sumOf(conversions))} sub="first paid subscriptions" />
        <Kpi
          label="MRR"
          value={rupees(latestOf(mrr))}
          sub={`${num(latestOf(s('premiumSubscriptions')))} active subscriptions`}
        />
        <Kpi label="Churn" value={pct(meanOf(churn), 2)} sub="average daily rate" />
        <Kpi label="AI spend" value={usd(sumOf(aiSpend))} sub={`${num(sumOf(s('aiMessages')))} coach replies`} />
      </section>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <section className="card">
          <header>
            <h2>Active people</h2>
            <span className="muted small">signed in or used the app</span>
          </header>
          <LineChart
            title="Daily and weekly active people"
            days={days}
            series={[
              { label: 'Daily active', values: dau },
              { label: 'Weekly active', values: s('wau') },
            ]}
            format={(v) => num(v)}
            minStep={1}
          />
        </section>
        <section className="card">
          <header>
            <h2>Sign-ups and conversions</h2>
          </header>
          <LineChart
            title="Registrations and first paid subscriptions per day"
            days={days}
            series={[
              { label: 'Registrations', values: registrations },
              { label: 'New paid', values: conversions },
            ]}
            format={(v) => num(v)}
            minStep={1}
          />
        </section>
        <section className="card">
          <header>
            <h2>Monthly recurring revenue</h2>
            <span className="muted small">monthly plans + yearly ÷ 12, test purchases excluded</span>
          </header>
          <LineChart
            title="MRR per day"
            days={days}
            series={[{ label: 'MRR', values: mrr }]}
            format={(v) => rupees(v)}
            minStep={100}
          />
        </section>
        <section className="card">
          <header>
            <h2>Onboarding funnel</h2>
            <span className="muted small">of people who registered in the range</span>
          </header>
          {steps[0]?.count ? (
            <div className="funnel" role="list">
              {steps.map((f) => (
                <div className="row" role="listitem" key={f.step}>
                  <span>{humanize(f.step)}</span>
                  <span aria-hidden="true">
                    <span className="bar" style={{ display: 'block', width: `${Math.max(1, f.pct)}%` }} />
                  </span>
                  <span className="num">
                    {num(f.count)} · {pct(f.pct, 0)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">No registrations in this range.</p>
          )}
        </section>
        <section className="card">
          <header>
            <h2>AI spend</h2>
            <span className="muted small">all AI calls, US dollars</span>
          </header>
          <LineChart
            title="AI spend per day"
            days={days}
            series={[{ label: 'AI spend', values: aiSpend }]}
            format={(v) => usd(v)}
            minStep={10_000}
          />
        </section>
        <section className="card">
          <header>
            <h2>Logging</h2>
            <span className="muted small">food, water, workouts, weight, sleep, steps</span>
          </header>
          <LineChart
            title="Logs per active person per day"
            days={days}
            series={[{ label: 'Logs per active person', values: s('logsPerActiveUser') }]}
            format={(v) => num(v, 1)}
          />
        </section>
      </div>
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="kpi">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {sub ? <div className="sub">{sub}</div> : null}
    </div>
  );
}
