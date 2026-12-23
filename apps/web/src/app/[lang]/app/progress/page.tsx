import Link from 'next/link';
import { data } from '@nutrix/api';
import { deleteBodyMetric, deleteSleep } from '@/actions/app';
import { Icon } from '@/components/Icon';
import { OnboardingNeeded } from '@/components/app/OnboardingNeeded';
import { PageTitle } from '@/components/app/PageTitle';
import { SleepForm, StepsForm, WeightForm } from '@/components/app/ProgressForms';
import { BarChart } from '@/components/charts/BarChart';
import { ChartTable } from '@/components/charts/ChartTable';
import { WeightChart } from '@/components/charts/WeightChart';
import { SubmitButton } from '@/components/forms/SubmitButton';
import { fmt, getDict, label } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { addDays, date, num, signed, todayIn } from '@/lib/format';
import { isLocale, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/progress'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.progress.title };
}

export default async function ProgressPage({ params, searchParams }: PageProps<'/[lang]/app/progress'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const me = await getMe(locale);
  if (!me.onboarding.completed) return <OnboardingNeeded locale={locale} me={me} />;
  const d = getDict(locale);
  const t = d.app.progress;
  const range = sp.range === 'month' ? 'month' : 'week';
  const today = todayIn(me.timezone);
  const [summary, badges, metrics, sleepLog] = await authed(
    locale,
    (api) =>
      Promise.all([
        api.GET('/v1/progress/summary', { params: { query: { range } } }).then(data),
        api.GET('/v1/progress/badges').then(data),
        api
          .GET('/v1/progress/body-metrics', { params: { query: { from: addDays(today, -60), to: today } } })
          .then(data),
        api.GET('/v1/progress/sleep', { params: { query: { from: addDays(today, -60), to: today } } }).then(data),
      ]),
    '/app/progress',
  );
  const short = (iso: string) => date(locale, iso, { year: undefined });
  const dayLabel = (iso: string) =>
    range === 'week'
      ? date(locale, iso, { weekday: 'short', day: undefined, month: undefined, year: undefined })
      : String(Number(iso.slice(8)));
  const kg = (v: number) => num(locale, v, 1);
  const w = summary.weight;
  const showKcal = summary.display.showCalorieNumbers;
  const intake = summary.intake;
  const intakeDays = (intake?.days ?? []).map((x) => ({
    localDate: x.localDate,
    value: showKcal ? x.kcal : x.proteinG,
  }));
  const sleepByDay = new Map(sleepLog.items.filter((s) => !s.deleted).map((s) => [s.localDate, s.hours]));
  const rangeDays = summary.steps.days.map((x) => x.localDate);
  const formLabels = { date: t.date, save: d.common.save, pending: d.common.saving };
  const recentWeights = metrics.items
    .filter((m) => !m.deleted && m.weightKg !== null)
    .slice(-8)
    .reverse();
  const recentSleep = sleepLog.items
    .filter((s) => !s.deleted)
    .slice(-8)
    .reverse();

  return (
    <>
      <PageTitle
        title={t.title}
        overline={fmt(t.range, { from: short(summary.from), to: short(summary.to) })}
        actions={
          <nav className={styles.segmented} aria-label={t.title}>
            <Link href="?range=week" aria-current={range === 'week' ? 'page' : undefined} scroll={false}>
              {t.week}
            </Link>
            <Link href="?range=month" aria-current={range === 'month' ? 'page' : undefined} scroll={false}>
              {t.month}
            </Link>
          </nav>
        }
      />
      <div className={styles.grid}>
        {summary.insights.length ? (
          <section className={`${styles.panel} ${styles.span12}`} aria-labelledby="insights">
            <h2 id="insights">{t.insights}</h2>
            <ul className={styles.insights}>
              {summary.insights.map((i) => (
                <li key={i.code} data-tone={i.tone}>
                  {i.message}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className={`${styles.panel} ${styles.span8}`} aria-labelledby="weight">
          <div className={styles.panelHead}>
            <h2 id="weight">{t.weightTitle}</h2>
            {w.emaKg !== null ? (
              <p className="num muted">
                {fmt(t.weightTrend, { kg: kg(w.emaKg) })}
                {w.rateKgPerWeek !== null
                  ? ` · ${fmt(t.weightRate, { rate: signed(locale, w.rateKgPerWeek, 2) })}`
                  : ''}
              </p>
            ) : null}
          </div>
          {w.points.length ? (
            <>
              <WeightChart
                points={w.points}
                label={t.chartWeight}
                formatKg={kg}
                formatDate={short}
                legend={{ weighIns: t.weighIns, trend: t.trend }}
              />
              {w.message ? <p>{w.message}</p> : null}
              <ChartTable
                summary={t.showTable}
                caption={t.chartWeight}
                headers={[t.date, `${t.weightTitle} (kg)`, `${t.trend} (kg)`]}
                rows={w.points.map((p) => [short(p.localDate), kg(p.weightKg), p.emaKg !== null ? kg(p.emaKg) : '—'])}
              />
            </>
          ) : (
            <p className={styles.empty}>{t.weightNone}</p>
          )}
          <h3>{t.logWeight}</h3>
          <WeightForm
            locale={locale}
            today={today}
            labels={formLabels}
            l={{ title: t.logWeight, weight: t.weightKg, waist: t.waist }}
          />
        </section>

        <section className={`${styles.panel} ${styles.span4}`} aria-labelledby="recent-weights">
          <h2 id="recent-weights">{t.history}</h2>
          {recentWeights.length ? (
            <ul className={styles.list}>
              {recentWeights.map((m) => (
                <li key={m.id}>
                  <div className={styles.listMain}>
                    <strong className="num">{kg(m.weightKg ?? 0)} kg</strong>
                    <span className="muted">
                      {short(m.localDate)}
                      {m.waistCm ? ` · ${num(locale, m.waistCm, 1)} cm` : ''}
                    </span>
                  </div>
                  <form action={deleteBodyMetric.bind(null, locale, m.id)}>
                    <SubmitButton className="btn btn-ghost btn-sm" pendingLabel={d.common.saving}>
                      {t.delete}
                      <span className="visually-hidden">: {short(m.localDate)}</span>
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t.weightNone}</p>
          )}
        </section>

        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="food">
          <div className={styles.panelHead}>
            <h2 id="food">{t.foodTitle}</h2>
            <p className="muted">
              {fmt(t.foodAdherence, {
                n: num(locale, intake?.daysInRange ?? 0),
                total: num(locale, summary.elapsedDays),
              })}
            </p>
          </div>
          {intake?.loggedDays ? (
            <>
              <BarChart
                days={intakeDays}
                target={showKcal ? intake.targets?.kcal : intake.targets?.proteinG}
                label={showKcal ? t.chartIntake : t.chartProtein}
                formatValue={(v) => num(locale, v)}
                formatDay={dayLabel}
                legend={{ value: t.eaten, target: t.target }}
              />
              <p className="muted">
                {[
                  showKcal && intake.avgKcal !== null ? fmt(t.avgKcal, { n: num(locale, intake.avgKcal) }) : null,
                  intake.avgProteinG !== null ? fmt(t.avgProtein, { n: num(locale, intake.avgProteinG) }) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <ChartTable
                summary={t.showTable}
                caption={showKcal ? t.chartIntake : t.chartProtein}
                headers={[t.day, showKcal ? 'kcal' : `${t.protein} (g)`]}
                rows={intakeDays.map((x) => [short(x.localDate), x.value === null ? '—' : num(locale, x.value)])}
              />
            </>
          ) : (
            <p className={styles.empty}>{t.noData}</p>
          )}
        </section>

        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="workouts">
          <div className={styles.panelHead}>
            <h2 id="workouts">{t.workoutsTitle}</h2>
          </div>
          <p className={styles.stat}>
            {num(locale, summary.workouts.adherence.done)}
            <span className="muted"> / {num(locale, summary.workouts.adherence.scheduled)}</span>
          </p>
          <p className={styles.statLabel}>
            {fmt(t.workoutsDone, {
              done: num(locale, summary.workouts.adherence.done),
              planned: num(locale, summary.workouts.adherence.scheduled),
            })}
          </p>
          {Object.keys(summary.workouts.setsPerMuscle).length ? (
            <ChartTable
              summary={t.volumeTitle}
              caption={t.volumeTitle}
              headers={[t.muscle, t.sets]}
              rows={Object.entries(summary.workouts.setsPerMuscle).map(([m, n]) => [
                label(locale, 'muscles', m),
                num(locale, n, 1),
              ])}
            />
          ) : (
            <p className="muted">{d.app.workouts.historyNone}</p>
          )}
        </section>

        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="sleep">
          <div className={styles.panelHead}>
            <h2 id="sleep">{t.sleepTitle}</h2>
            {summary.sleep.avgHours !== null ? (
              <p className="muted">{fmt(t.sleepAvg, { n: num(locale, summary.sleep.avgHours, 1) })}</p>
            ) : null}
          </div>
          {summary.sleep.nights ? (
            <>
              <BarChart
                days={rangeDays.map((x) => ({ localDate: x, value: sleepByDay.get(x) ?? null }))}
                target={8}
                label={t.chartSleep}
                formatValue={(v) => num(locale, v)}
                formatDay={dayLabel}
                legend={{ value: t.sleepHours, target: t.sleepGoal }}
              />
              <ChartTable
                summary={t.showTable}
                caption={t.chartSleep}
                headers={[t.day, t.sleepHours]}
                rows={rangeDays.map((x) => [short(x), sleepByDay.has(x) ? num(locale, sleepByDay.get(x)!, 1) : '—'])}
              />
            </>
          ) : (
            <p className={styles.empty}>{t.noData}</p>
          )}
          <h3>{t.logSleep}</h3>
          <SleepForm
            locale={locale}
            today={today}
            labels={formLabels}
            l={{ title: t.logSleep, hours: t.sleepHours, quality: t.sleepQuality }}
          />
          {recentSleep.length ? (
            <details className={styles.details}>
              <summary>{t.history}</summary>
              <ul className={styles.list}>
                {recentSleep.map((s) => (
                  <li key={s.id}>
                    <span className="num">
                      {short(s.localDate)} · {fmt(d.app.today.hours, { n: num(locale, s.hours, 1) })}
                    </span>
                    <form action={deleteSleep.bind(null, locale, s.id)}>
                      <SubmitButton className="btn btn-ghost btn-sm" pendingLabel={d.common.saving}>
                        {t.delete}
                        <span className="visually-hidden">: {short(s.localDate)}</span>
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="steps">
          <div className={styles.panelHead}>
            <h2 id="steps">{t.stepsTitle}</h2>
            {summary.steps.avgSteps !== null ? (
              <p className="muted">{fmt(t.stepsAvg, { n: num(locale, summary.steps.avgSteps) })}</p>
            ) : null}
          </div>
          {summary.steps.daysLogged ? (
            <>
              <BarChart
                days={summary.steps.days.map((x) => ({ localDate: x.localDate, value: x.count }))}
                label={t.chartSteps}
                formatValue={(v) => num(locale, v)}
                formatDay={dayLabel}
              />
              <ChartTable
                summary={t.showTable}
                caption={t.chartSteps}
                headers={[t.day, t.stepsCount]}
                rows={summary.steps.days.map((x) => [
                  short(x.localDate),
                  x.count === null ? '—' : num(locale, x.count),
                ])}
              />
            </>
          ) : (
            <p className={styles.empty}>{t.noData}</p>
          )}
          <h3>{t.logSteps}</h3>
          <StepsForm locale={locale} today={today} labels={formLabels} l={{ title: t.logSteps, count: t.stepsCount }} />
        </section>

        <section className={`${styles.panel} ${styles.span12}`} aria-labelledby="badges">
          <div className={styles.panelHead}>
            <h2 id="badges">{t.badges}</h2>
            <p className="muted">
              {fmt(t.badgesEarned, { n: num(locale, badges.earnedCount), total: num(locale, badges.total) })}
            </p>
          </div>
          <ul className={styles.badgeGrid}>
            {[...badges.items]
              .sort((a, b) => Number(b.earned) - Number(a.earned))
              .map((b) => (
                <li key={b.code} className={styles.badge} data-earned={b.earned}>
                  <span className={styles.badgeIcon} aria-hidden="true">
                    <Icon name={b.earned ? 'check' : 'target'} size={18} />
                  </span>
                  <strong>{b.title}</strong>
                  <span>
                    {b.earned && b.earnedAt
                      ? short(b.earnedAt.slice(0, 10))
                      : `${num(locale, Math.min(b.current, b.threshold))} / ${num(locale, b.threshold)}`}
                  </span>
                  <span className="visually-hidden">{b.description}</span>
                </li>
              ))}
          </ul>
        </section>
      </div>
    </>
  );
}
