import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { RegisterForm } from '@/components/forms/RegisterForm';
import { getDict } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { publicApi } from '@/lib/public-api';
import { pageMeta } from '@/lib/seo';
import styles from '@/components/auth/auth.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/register'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  return pageMeta(locale, '/register', { title: getDict(locale).auth.registerTitle, noindex: true });
}

/** The exact notice versions shown on this page are the ones recorded with the consent. */
async function noticeVersions(locale: Locale) {
  const api = publicApi(locale, 60);
  try {
    const [terms, privacy] = await Promise.all([
      api.GET('/v1/legal/{doc}', { params: { path: { doc: 'terms' } } }),
      api.GET('/v1/legal/{doc}', { params: { path: { doc: 'privacy-notice' } } }),
    ]);
    if (!terms.data || !privacy.data) return null;
    return {
      terms: terms.data.version,
      privacy: privacy.data.version,
      draft: terms.data.status === 'draft' || privacy.data.status === 'draft',
    };
  } catch {
    return null;
  }
}

export default async function RegisterPage({ params }: PageProps<'/[lang]/register'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const a = d.auth;
  const p = (path: string) => localePath(locale, path);
  const notices = await noticeVersions(locale);
  return (
    <AuthShell
      locale={locale}
      title={a.registerTitle}
      lead={a.registerLead}
      footer={
        <span>
          {a.haveAccount} <Link href={p('/login')}>{d.common.signIn}</Link>
        </span>
      }
    >
      <p className="muted">{d.common.adultsOnly}</p>
      {notices ? (
        <RegisterForm
          locale={locale}
          termsVersion={notices.terms}
          privacyNoticeVersion={notices.privacy}
          labels={{
            email: a.email,
            password: a.password,
            passwordHelp: a.passwordHelp,
            dob: a.dob,
            dobHelp: a.dobHelp,
            day: a.day,
            month: a.month,
            year: a.year,
            consent: a.consent,
            submit: a.registerSubmit,
            pending: d.common.loading,
          }}
          consentLinks={
            <div className={styles.links}>
              <Link href={p('/legal/terms')} target="_blank">
                {a.readTerms}
              </Link>
              <Link href={p('/legal/privacy-notice')} target="_blank">
                {a.readPrivacy}
              </Link>
              {notices.draft ? <span className="muted">{a.draftNotice}</span> : null}
            </div>
          }
        />
      ) : (
        <p className="notice notice-danger" role="alert">
          {a.noticesFailed}
        </p>
      )}
    </AuthShell>
  );
}
