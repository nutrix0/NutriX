import Link from 'next/link';
import { data } from '@nutrix/api';
import { PageTitle } from '@/components/app/PageTitle';
import { fmt, getDict, label } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { date, num } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/workouts/history'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.workouts.historyTitle };
}

const RECORD_UNITS: Record<string, string> = { kg: 'kg', reps: '×', sec: 's', m: 'm' };

export default async function HistoryPage({ params, searchParams }: PageProps<'/[lang]/app/workouts/history'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.workouts;
  const cursor = typeof sp.cursor === 'string' ? sp.cursor : undefined;
  const [sessions, records] = await authed(
    locale,
    (api) =>
      Promise.all([
        api.GET('/v1/workout-sessions', { params: { query: { limit: 20, cursor } } }).then(data),
        api.GET('/v1/personal-records').then(data),
      ]),
    '/app/workouts/history',
  );
  const p = (path: string) => localePath(locale, path);
  return (
    <>
      <PageTitle
        title={t.historyTitle}
        lead={t.historyLead}
        actions={
          <Link href={p('/app/workouts')} className="btn btn-secondary btn-sm">
            {t.viewPlan}
          </Link>
        }
      />
      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.span8}`} aria-labelledby="sessions">
          <h2 id="sessions">{t.historyTitle}</h2>
          {sessions.items.length === 0 ? (
            <p className={styles.empty}>{t.historyNone}</p>
          ) : (
            <ul className={styles.list}>
              {sessions.items.map((s) => (
                <li key={s.id}>
                  <div className={styles.listMain}>
                    <strong>{date(locale, s.localDate, { weekday: 'short' })}</strong>
                    <span className="muted">
                      {[
                        fmt(t.duration, { n: num(locale, s.totals.durationMin) }),
                        fmt(t.setsDone, { n: num(locale, s.totals.setCount) }),
                        s.totals.volumeKg ? fmt(t.volume, { n: num(locale, s.totals.volumeKg) }) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <span className={`pill ${s.status === 'completed' ? 'pill-success' : ''}`}>
                    {d.app.status[s.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {sessions.nextCursor ? (
            <div className={styles.actions}>
              <Link href={`?cursor=${encodeURIComponent(sessions.nextCursor)}`} className="btn btn-secondary btn-sm">
                {d.common.next}
              </Link>
            </div>
          ) : null}
        </section>
        <section className={`${styles.panel} ${styles.span4}`} aria-labelledby="records">
          <h2 id="records">{t.records}</h2>
          {records.items.length === 0 ? (
            <p className="muted">{t.noRecords}</p>
          ) : (
            <ul className={styles.list}>
              {records.items.slice(0, 12).map((r) => {
                const best = r.records[0];
                return (
                  <li key={r.exercise.id}>
                    <div className={styles.listMain}>
                      <strong>{r.exercise.name}</strong>
                      <span className="muted">{best ? label(locale, 'records', best.type) : ''}</span>
                    </div>
                    {best ? (
                      <span className="num">
                        {num(locale, best.value, best.unit === 'kg' ? 1 : 0)} {RECORD_UNITS[best.unit]}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
