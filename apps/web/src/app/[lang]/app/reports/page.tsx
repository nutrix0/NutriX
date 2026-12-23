import Link from 'next/link';
import { data } from '@nutrix/api';
import { Icon } from '@/components/Icon';
import { PageTitle } from '@/components/app/PageTitle';
import { fmt, getDict } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { date } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/reports'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.reports.title };
}

export default async function ReportsPage({ params, searchParams }: PageProps<'/[lang]/app/reports'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.reports;
  const p = (path: string) => localePath(locale, path);
  const reports = await authed(
    locale,
    async (api) => data(await api.GET('/v1/progress/weekly-reports')),
    '/app/reports',
  );
  const downloads = [
    { kind: 'progress-csv', title: t.csv, help: t.csvHelp },
    { kind: 'report-week', title: t.pdfWeek, help: t.pdfHelp },
    { kind: 'report-month', title: t.pdfMonth, help: t.pdfHelp },
  ];
  return (
    <>
      <PageTitle title={t.title} lead={t.lead} />
      {sp.download ? (
        <p className="notice notice-danger" role="alert">
          {sp.download === 'busy' ? d.auth.errors.rateLimited : t.downloadFailed}
        </p>
      ) : null}
      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="weekly">
          <h2 id="weekly">{t.weekly}</h2>
          {reports.items.length === 0 ? (
            <p className={styles.empty}>{t.none}</p>
          ) : (
            <ul className={styles.list}>
              {reports.items.map((r) => (
                <li key={r.weekStart}>
                  <div className={styles.listMain}>
                    <Link href={p(`/app/reports/${r.weekStart}`)}>
                      <strong>{fmt(t.weekOf, { date: date(locale, r.weekStart) })}</strong>
                    </Link>
                    {r.headline ? <span className="muted">{r.headline.message}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="downloads">
          <h2 id="downloads">{t.exportsTitle}</h2>
          <ul className={styles.list}>
            {downloads.map((x) => (
              <li key={x.kind}>
                <div className={styles.listMain}>
                  <strong>{x.title}</strong>
                  <span className="muted">{x.help}</span>
                </div>
                <a href={p(`/app/download/${x.kind}`)} className="btn btn-secondary btn-sm" download>
                  <Icon name="download" size={18} /> {d.common.download}
                  <span className="visually-hidden">: {x.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
