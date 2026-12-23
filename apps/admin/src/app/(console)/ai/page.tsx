import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { data } from '@nutrix/api';
import { LineChart } from '@/components/charts/LineChart';
import { ConfigForm } from '@/components/config/ConfigForm';
import { Notice, PageHead } from '@/components/PageHead';
import { parseRange, RangePicker } from '@/components/RangePicker';
import { aiState, daysBetween } from '@/lib/analytics';
import { authed, getMe } from '@/lib/auth/session';
import { humanize, istDay, num, usd } from '@/lib/format';
import { can, homeFor } from '@/lib/permissions';
import type { JsonSchema } from '@/lib/schema-form';

export const metadata: Metadata = { title: 'AI' };

export default async function AiPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const me = await getMe();
  if (!can(me.permissions, 'ai:costs:read')) redirect(homeFor(me.permissions));
  const range = parseRange((await searchParams).range);
  const fromDay = istDay(range - 1);
  const toDay = istDay(0);
  const configWrite = can(me.permissions, 'config:write');
  const [usage, config] = await authed(
    (api) =>
      Promise.all([
        api
          .GET('/v1/admin/ai/usage', {
            params: { query: { from: `${fromDay}T00:00:00+05:30`, to: new Date().toISOString() } },
          })
          .then(data),
        configWrite ? api.GET('/v1/admin/config').then(data) : Promise.resolve(null),
      ]),
    '/ai',
  );
  const days = daysBetween(fromDay, toDay);
  const byDay = new Map(usage.byDay.map((d) => [d.day, d]));
  const cost = days.map((d) => byDay.get(d)?.costMicroUsd ?? 0);
  const calls = days.map((d) => byDay.get(d)?.calls ?? 0);
  const ok = days.map((d) => byDay.get(d)?.okCalls ?? 0);
  const st = aiState(usage.status);
  const aiKeys = (config?.items ?? []).filter((i) => i.group === 'ai');

  return (
    <>
      <PageHead
        eyebrow="AI"
        title="AI usage and limits"
        lede="Every model call is metered in micro-dollars from the price table below."
        actions={<RangePicker basePath="/ai" current={range} />}
      />
      {!st.on ? (
        <Notice
          tone="warning"
          title={
            st.why === 'no_key'
              ? 'AI is off: no API key.'
              : st.why === 'budget'
                ? 'AI is paused: today’s budget is used up.'
                : 'AI is off: the kill switch is on.'
          }
        >
          {st.why === 'no_key'
            ? ' The backend has no ANTHROPIC_API_KEY, so the coach, plan explanations and photo logging are unavailable and nothing is spent. Everything else works normally. Adding a key on the server turns it on.'
            : st.why === 'budget'
              ? ' It resumes at midnight UTC, or when the daily budget is raised.'
              : ' Turn ai.killSwitch off below to allow AI again.'}
        </Notice>
      ) : (
        <Notice tone="success" title="AI is on.">
          {' '}
          Quotas apply per person; the daily budget stops all calls when reached.
          {st.budgetUsd !== null
            ? ` Today: ${usd((st.spentTodayUsd ?? 0) * 1_000_000)} of ${usd(st.budgetUsd * 1_000_000)}.`
            : ''}
        </Notice>
      )}
      <section className="kpis" style={{ marginTop: 14 }} aria-label="Totals">
        <div className="kpi">
          <div className="label">Spend</div>
          <div className="value">{usd(usage.totals.costMicroUsd)}</div>
          <div className="sub">{range} days</div>
        </div>
        <div className="kpi">
          <div className="label">Calls</div>
          <div className="value">{num(usage.totals.calls)}</div>
          <div className="sub">{num(ok.reduce((a, b) => a + b, 0))} succeeded</div>
        </div>
        <div className="kpi">
          <div className="label">People</div>
          <div className="value">{num(usage.totals.users)}</div>
          <div className="sub">used AI at least once</div>
        </div>
        <div className="kpi">
          <div className="label">Per person</div>
          <div className="value">{usage.totals.users ? usd(usage.totals.costMicroUsd / usage.totals.users) : '—'}</div>
          <div className="sub">average spend</div>
        </div>
      </section>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <section className="card">
          <h2>Spend per day</h2>
          <LineChart
            title="AI spend per day"
            days={days}
            series={[{ label: 'Spend', values: usage.totals.calls ? cost : days.map(() => null) }]}
            format={(v) => usd(v)}
            minStep={10_000}
          />
        </section>
        <section className="card">
          <h2>Calls per day</h2>
          <LineChart
            title="AI calls per day"
            days={days}
            series={[
              { label: 'All calls', values: usage.totals.calls ? calls : days.map(() => null) },
              { label: 'Succeeded', values: usage.totals.calls ? ok : days.map(() => null) },
            ]}
            format={(v) => num(v)}
            minStep={1}
          />
        </section>
      </div>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <section className="card">
          <h2>By feature and model</h2>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Model</th>
                  <th className="num">Calls</th>
                  <th className="num">Input tokens</th>
                  <th className="num">Output tokens</th>
                  <th className="num">Cost</th>
                </tr>
              </thead>
              <tbody>
                {usage.byFeatureModel.map((r) => (
                  <tr key={`${r.feature}-${r.model}`}>
                    <td>{humanize(r.feature)}</td>
                    <td className="mono small">{r.model}</td>
                    <td className="num">{num(r.calls)}</td>
                    <td className="num">{num(r.inputTokens)}</td>
                    <td className="num">{num(r.outputTokens)}</td>
                    <td className="num">{usd(r.costMicroUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {usage.byFeatureModel.length === 0 ? <p className="empty">No AI calls in this range.</p> : null}
          </div>
        </section>
        <section className="card">
          <h2>Heaviest users</h2>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>User</th>
                  <th className="num">Calls</th>
                  <th className="num">Cost</th>
                </tr>
              </thead>
              <tbody>
                {usage.topUsers.map((u) => (
                  <tr key={u.user}>
                    <td>
                      <Link href={`/users/${u.user}`} className="mono small">
                        {u.user}
                      </Link>
                    </td>
                    <td className="num">{num(u.calls)}</td>
                    <td className="num">{usd(u.costMicroUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {usage.topUsers.length === 0 ? <p className="empty">Nobody used AI in this range.</p> : null}
          </div>
        </section>
      </div>
      <section style={{ marginTop: 20 }} className="stack">
        <h2>Limits and prices</h2>
        {configWrite ? (
          aiKeys.map((i) => (
            <section className="card" key={i.key}>
              <header>
                <h3 className="mono">{i.key}</h3>
                <Link href={`/settings/${encodeURIComponent(i.key)}`} className="small">
                  History →
                </Link>
              </header>
              <p className="muted small" style={{ marginBottom: 8 }}>
                {i.description}
              </p>
              <ConfigForm
                configKey={i.key}
                schema={i.schema as JsonSchema}
                value={i.value}
                version={i.version}
                label={humanize(i.key.replace(/^ai\./, ''))}
                compact
              />
            </section>
          ))
        ) : (
          <Notice>Changing AI limits needs the config permission (admin).</Notice>
        )}
      </section>
    </>
  );
}
