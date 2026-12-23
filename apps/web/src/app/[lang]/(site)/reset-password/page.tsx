import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { ResetForm } from '@/components/forms/ResetForm';
import { getDict } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }: PageProps<'/[lang]/reset-password'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  return pageMeta(locale, '/reset-password', { title: getDict(locale).auth.resetTitle, noindex: true });
}

export default async function ResetPage({ params, searchParams }: PageProps<'/[lang]/reset-password'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const email = typeof sp.email === 'string' ? sp.email.slice(0, 254) : '';
  return (
    <AuthShell locale={locale} title={d.auth.resetTitle} lead={d.auth.resetLead}>
      <ResetForm
        locale={locale}
        email={email}
        loginHref={localePath(locale, '/login')}
        labels={{
          email: d.auth.email,
          code: d.auth.code,
          newPassword: d.auth.newPassword,
          passwordHelp: d.auth.passwordHelp,
          submit: d.auth.resetSubmit,
          pending: d.common.loading,
          toLogin: d.auth.toLogin,
        }}
      />
    </AuthShell>
  );
}
