import Link from 'next/link';
import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { ConfirmDeletionForm } from '@/components/forms/DeletionRequestForms';
import { getDict } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }: PageProps<'/[lang]/delete-account/confirm'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  return pageMeta(locale, '/delete-account/confirm', { title: getDict(locale).deletion.confirmTitle, noindex: true });
}

/**
 * The emailed link lands here. Nothing happens until the person presses the button, so link scanners
 * and previews can't delete an account by opening the URL.
 */
export default async function ConfirmDeletionPage({
  params,
  searchParams,
}: PageProps<'/[lang]/delete-account/confirm'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.deletion;
  const token = typeof sp.token === 'string' && /^[A-Za-z0-9_-]{20,200}$/.test(sp.token) ? sp.token : null;
  return (
    <>
      <PageHead title={t.confirmTitle} lead={token ? t.confirmBody : undefined} />
      <div className="container page-body reading">
        {token ? (
          <ConfirmDeletionForm
            locale={locale}
            token={token}
            l={{ submit: t.confirmButton, pending: d.common.saving, confirmed: t.confirmed }}
          />
        ) : (
          <>
            <p className="notice notice-warning">{t.noToken}</p>
            <Link href={localePath(locale, '/delete-account')} className="btn btn-secondary">
              {t.requestAgain}
            </Link>
          </>
        )}
      </div>
    </>
  );
}
