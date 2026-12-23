import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/forms/LoginForm';
import { getDict } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }: PageProps<'/[lang]/login'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  return pageMeta(locale, '/login', { title: getDict(locale).auth.loginTitle, noindex: true });
}

export default async function LoginPage({ params, searchParams }: PageProps<'/[lang]/login'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const next = typeof sp.next === 'string' ? sp.next : '';
  const p = (path: string) => localePath(locale, path);
  return (
    <AuthShell
      locale={locale}
      title={d.auth.loginTitle}
      lead={d.auth.loginLead}
      footer={
        <>
          <Link href={p('/forgot-password')}>{d.auth.forgot}</Link>
          <span>
            {d.auth.noAccount} <Link href={p('/register')}>{d.auth.createAccount}</Link>
          </span>
        </>
      }
    >
      {sp.ended === '1' ? <p className="notice notice-warning">{d.auth.sessionEnded}</p> : null}
      <LoginForm
        locale={locale}
        next={next}
        labels={{
          email: d.auth.email,
          password: d.auth.password,
          submit: d.auth.loginSubmit,
          pending: d.common.loading,
        }}
      />
    </AuthShell>
  );
}
