import Link from 'next/link';
import { data } from '@nutrix/api';
import { OnboardingNeeded } from '@/components/app/OnboardingNeeded';
import { PageTitle } from '@/components/app/PageTitle';
import { fmt, getDict, label, labels } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { num } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe, orNone } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/workouts'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.workouts.title };
}

const range = (locale: Locale, r: number[] | null | undefined, unit = '') =>
  r && r.length === 2
    ? r[0] === r[1]
      ? `${num(locale, r[0])}${unit}`
      : `${num(locale, r[0])}–${num(locale, r[1])}${unit}`
    : '';

export default async function WorkoutsPage({ params }: PageProps<'/[lang]/app/workouts'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const me = await getMe(locale);
  if (!me.onboarding.completed) return <OnboardingNeeded locale={locale} me={me} />;
  const d = getDict(locale);
  const t = d.app.workouts;
  const p = (path: string) => localePath(locale, path);
  const plan = await authed(
    locale,
    (api) => orNone(async () => data(await api.GET('/v1/workout-plans/active'))),
    '/app/workouts',
  );
  const weekdayFor = new Map<number, number[]>();
  for (const s of plan?.schedule ?? []) weekdayFor.set(s.dayIndex, [...(weekdayFor.get(s.dayIndex) ?? []), s.weekday]);

  return (
    <>
      <PageTitle
        title={plan?.name ?? t.title}
        overline={plan ? `${t.title} · ${fmt(t.daysPerWeek, { n: num(locale, plan.schedule.length) })}` : undefined}
        lead={t.lead}
        actions={
          <Link href={p('/app/workouts/history')} className="btn btn-secondary btn-sm">
            {t.viewHistory}
          </Link>
        }
      />
      {!plan ? (
        <p className={styles.empty}>{t.none}</p>
      ) : (
        <div className={styles.grid}>
          {plan.days.map((day) => (
            <section
              key={day.dayIndex}
              className={`${styles.panel} ${styles.span6}`}
              aria-labelledby={`day-${day.dayIndex}`}
            >
              <div className={styles.panelHead}>
                <div>
                  <p className="overline">
                    {(weekdayFor.get(day.dayIndex) ?? []).map((w) => labels(locale).weekdaysLong[w % 7]).join(' · ') ||
                      t.restDay}
                  </p>
                  <h2 id={`day-${day.dayIndex}`}>{day.title}</h2>
                </div>
                <span className="pill">{fmt(t.minutes, { n: num(locale, day.estimatedMinutes) })}</span>
              </div>
              <ol className={styles.list}>
                {day.items.map((item) =>
                  item.exercise ? (
                    <li key={item.itemId}>
                      <div className={styles.listMain}>
                        <strong>
                          <Link href={p(`/exercises/${item.exercise.slug}`)}>{item.exercise.name}</Link>
                        </strong>
                        <span className="muted">
                          {item.exercise.primaryMuscles.map((m) => label(locale, 'muscles', m)).join(', ')}
                        </span>
                      </div>
                      <span className="num">
                        {item.repRange
                          ? fmt(t.sets, { sets: num(locale, item.sets), reps: range(locale, item.repRange) })
                          : `${num(locale, item.sets)} × ${range(
                              locale,
                              item.durationSecRange?.map((s) => Math.round(s / 60)),
                              ' min',
                            )}`}
                        <br />
                        <span className="muted">{fmt(t.rest, { n: num(locale, item.restSec) })}</span>
                      </span>
                    </li>
                  ) : null,
                )}
              </ol>
            </section>
          ))}
          {plan.notes.length || plan.validation?.warnings.length ? (
            <section className={`${styles.panel} ${styles.span12}`} aria-labelledby="plan-notes">
              <h2 id="plan-notes">{t.issues}</h2>
              <ul className={styles.insights}>
                {plan.notes.map((n) => (
                  <li key={n.code}>{n.message}</li>
                ))}
                {plan.validation?.warnings.map((w, i) => (
                  <li key={`${w.code}-${i}`} data-tone="attention">
                    {w.message}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
