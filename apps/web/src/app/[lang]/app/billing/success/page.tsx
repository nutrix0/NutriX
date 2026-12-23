import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { PageTitle } from '@/components/app/PageTitle';
import { PendingRefresh } from '@/components/billing/PendingRefresh';
import { fmt, getDict } from '@/i18n';
import { getEntitlement } from '@/lib/billing-api';
import { instantDate } from '@/lib/format';
import { getMe } from '@/lib/me';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import styles from '@/components/billing/billing.module.css';
import app from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/billing/success'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.billing.success.title };
}

/**
 * After checkout. Premium is shown only once the API says so (signature verified or Razorpay's
 * webhook received); until then the page waits and re-checks.
 */
export default async function SuccessPage({ params }: PageProps<'/[lang]/app/billing/success'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.billing;
  const s = t.success;
  const p = (path: string) => localePath(locale, path);
  const [e, me] = await Promise.all([getEntitlement(locale), getMe(locale)]);
  const premium = e.tier === 'premium';
  return (
    <>
      <PageTitle title={premium ? s.title : s.pendingTitle} />
      <section className={`${app.panel} ${styles.checkoutCard}`} aria-live="polite">
        {premium ? (
          <>
            <span className={styles.successMark} aria-hidden="true">
              <Icon name="check" size={30} />
            </span>
            <p>{s.body}</p>
            {e.currentPeriodEnd ? (
              <p className="muted">
                {fmt(e.cancelAtPeriodEnd ? t.endsOn : t.renewsOn, {
                  date: instantDate(locale, e.currentPeriodEnd, me.timezone),
                })}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p>{s.pendingBody}</p>
            <PendingRefresh stillPending={s.stillPending} />
          </>
        )}
        <div className={styles.planActions}>
          <Link href={p('/app/billing')} className="btn btn-primary btn-sm">
            {s.toBilling}
          </Link>
          <Link href={p('/app')} className="btn btn-secondary btn-sm">
            {s.toToday}
          </Link>
        </div>
      </section>
    </>
  );
}
