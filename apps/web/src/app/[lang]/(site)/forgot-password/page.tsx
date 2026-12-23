import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotForm } from '@/components/forms/ForgotForm';
import { getDict } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }: PageProps<'/[lang]/forgot-password'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  return pageMeta(locale, '/forgot-password', { title: getDict(locale).auth.forgotTitle, noindex: true });
}

export default async function ForgotPage({ params }: PageProps<'/[lang]/forgot-password'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  return (
    <AuthShell
      locale={locale}
      title={d.auth.forgotTitle}
      lead={d.auth.forgotLead}
      footer={
        <>
          <Link href={localePath(locale, '/reset-password')}>{d.auth.haveCode}</Link>
          <Link href={localePath(locale, '/login')}>{d.auth.toLogin}</Link>
        </>
      }
    >
      <ForgotForm
        locale={locale}
        labels={{ email: d.auth.email, submit: d.auth.forgotSubmit, pending: d.common.loading }}
      />
    </AuthShell>
  );
}
