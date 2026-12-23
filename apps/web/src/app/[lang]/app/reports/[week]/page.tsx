import Link from 'next/link';
import { notFound } from 'next/navigation';
import { data } from '@nutrix/api';
import { Icon } from '@/components/Icon';
import { PageTitle } from '@/components/app/PageTitle';
import { fmt, getDict } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { date, isLocalDate, num, signed } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { orNone } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/reports/[week]'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.today.weeklyReport };
}

export default async function ReportPage({ params }: PageProps<'/[lang]/app/reports/[week]'>) {
  const { lang, week } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  if (!isLocalDate(week)) notFound();
  const d = getDict(locale);
  const t = d.app.progress;
  const report = await authed(
    locale,
    (api) =>
      orNone(async () =>
        data(await api.GET('/v1/progress/weekly-reports/{weekStart}', { params: { path: { weekStart: week } } })),
      ),
    `/app/reports/${week}`,
  );
  if (!report) notFound();
  const s = report.summary;
  const p = (path: string) => localePath(locale, path);
  const stats = [
    s.weight.rateKgPerWeek !== null
      ? {
          label: t.weightTitle,
          value: `${signed(locale, s.weight.rateKgPerWeek, 2)} kg`,
          note: fmt(t.weightRate, { rate: signed(locale, s.weight.rateKgPerWeek, 2) }),
        }
      : null,
    {
      label: t.workoutsTitle,
      value: `${num(locale, s.workouts.adherence.done)} / ${num(locale, s.workouts.adherence.scheduled)}`,
      note: fmt(t.workoutsDone, {
        done: num(locale, s.workouts.adherence.done),
        planned: num(locale, s.workouts.adherence.scheduled),
      }),
    },
    s.sleep.avgHours !== null
      ? {
          label: t.sleepTitle,
          value: `${num(locale, s.sleep.avgHours, 1)} h`,
          note: fmt(t.sleepAvg, { n: num(locale, s.sleep.avgHours, 1) }),
        }
      : null,
    s.steps.avgSteps !== null
      ? {
          label: t.stepsTitle,
          value: num(locale, s.steps.avgSteps),
          note: fmt(t.stepsAvg, { n: num(locale, s.steps.avgSteps) }),
        }
      : null,
  ].filter((x): x is { label: string; value: string; note: string } => x !== null);
  return (
    <>
      <PageTitle
        title={fmt(d.app.reports.weekOf, { date: date(locale, report.weekStart) })}
        overline={d.app.today.weeklyReport}
        lead={report.headline?.message}
        actions={
          <div className={styles.actions}>
            <Link href={p('/app/reports')} className="btn btn-secondary btn-sm">
              {d.app.reports.back}
            </Link>
            <a
              href={`${p('/app/download/report-week')}?date=${report.weekStart}`}
              className="btn btn-primary btn-sm"
              download
            >
              <Icon name="download" size={18} /> PDF
            </a>
          </div>
        }
      />
      <div className={styles.grid}>
        {stats.map((x) => (
          <section key={x.label} className={`${styles.panel} ${styles.span6}`} aria-label={x.label}>
            <p className={styles.statLabel}>{x.label}</p>
            <p className={styles.stat}>{x.value}</p>
            <p className="muted">{x.note}</p>
          </section>
        ))}
        {s.insights.length ? (
          <section className={`${styles.panel} ${styles.span12}`} aria-labelledby="insights">
            <h2 id="insights">{t.insights}</h2>
            <ul className={styles.insights}>
              {s.insights.map((i) => (
                <li key={i.code} data-tone={i.tone}>
                  {i.message}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
