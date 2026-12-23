import Link from 'next/link';
import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { PublicDeletionForm } from '@/components/forms/DeletionRequestForms';
import { fmt, getDict } from '@/i18n';
import { date, isLocalDate } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';
import styles from '../pages.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/delete-account'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale).deletion;
  return pageMeta(locale, '/delete-account', { title: d.title, description: d.lead });
}

export default async function DeleteAccountPage({ params, searchParams }: PageProps<'/[lang]/delete-account'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.deletion;
  const scheduled = typeof sp.scheduled === 'string' ? sp.scheduled : null;
  const when = scheduled && isLocalDate(scheduled.slice(0, 10)) ? date(locale, scheduled.slice(0, 10)) : null;
  return (
    <>
      <PageHead
        title={scheduled !== null ? t.scheduledTitle : t.title}
        lead={scheduled !== null ? undefined : t.lead}
      />
      <div className="container page-body">
        {scheduled !== null ? (
          <div className="reading">
            <p className="notice notice-success" role="status">
              {when ? fmt(t.confirmed, { date: when }) : t.scheduledUnknown}
            </p>
            <Link href={localePath(locale, '/')} className="btn btn-secondary">
              {d.common.goHome}
            </Link>
          </div>
        ) : (
          <div className={styles.split}>
            <section aria-labelledby="how">
              <h2 id="how" className="section-title">
                {t.howTitle}
              </h2>
              <ol className="prose">
                {t.how.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="muted">
                {t.signedInHint} <Link href={localePath(locale, '/app/privacy')}>{t.toPrivacy}</Link>
              </p>
            </section>
            <section className="card" aria-label={t.submit}>
              <PublicDeletionForm locale={locale} l={{ email: t.email, submit: t.submit, pending: d.common.saving }} />
            </section>
          </div>
        )}
      </div>
    </>
  );
}
