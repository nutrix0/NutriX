import Link from 'next/link';
import { cancelSubscription } from '@/actions/billing';
import { Icon } from '@/components/Icon';
import { PageTitle } from '@/components/app/PageTitle';
import { ActionForm } from '@/components/forms/ActionForm';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { fmt, getDict } from '@/i18n';
import { PLAY_SUBSCRIPTIONS_URL, billingBanner, canCancelOnWeb, canSubscribe, rupees } from '@/lib/billing';
import { getEntitlement, listPayments } from '@/lib/billing-api';
import { instantDate } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import app from '@/components/app/app.module.css';
import styles from '@/components/billing/billing.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/billing'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.billing.title };
}

export default async function BillingPage({ params, searchParams }: PageProps<'/[lang]/app/billing'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.billing;
  const p = (path: string) => localePath(locale, path);
  const [e, payments, me] = await Promise.all([getEntitlement(locale), listPayments(locale), getMe(locale)]);
  const tz = me.timezone;
  const day = (iso: string) => instantDate(locale, iso, tz);
  const banner = billingBanner(e);
  const premium = e.tier === 'premium';
  const bannerText = (() => {
    if (!banner) return null;
    const b = t.banners;
    switch (banner.kind) {
      case 'grace':
        return banner.until ? fmt(b.grace, { date: day(banner.until) }) : b.graceNoDate;
      case 'cancel_scheduled':
        return banner.until ? fmt(b.cancel_scheduled, { date: day(banner.until) }) : b.cancelScheduledNoDate;
      default:
        return b[banner.kind];
    }
  })();
  const source =
    e.source === 'razorpay'
      ? t.sourceRazorpay
      : e.source === 'play'
        ? t.sourcePlay
        : e.source === 'grant'
          ? t.sourceGrant
          : null;

  return (
    <>
      <PageTitle title={t.title} lead={t.lead} />
      {sp.download ? (
        <p className="notice notice-danger" role="alert">
          {t.receiptFailed}
        </p>
      ) : null}
      {banner && bannerText ? (
        <p className={`notice notice-${banner.tone} ${app.banner}`} role="status">
          <Icon name="info" size={20} /> <span>{bannerText}</span>
        </p>
      ) : null}
      <div className={app.grid}>
        <section className={`${app.panel} ${app.span6}`} aria-labelledby="plan">
          <div className={app.panelHead}>
            <h2 id="plan">{t.planLabel}</h2>
            {premium ? <span className={styles.premiumBadge}>{t.premiumBadge}</span> : null}
          </div>
          <p className={app.bigTitle}>{premium ? t.premium : t.free}</p>
          {premium || e.status ? (
            <dl className={styles.facts}>
              {e.planId ? (
                <>
                  <dt>{t.planLabel}</dt>
                  <dd>{e.planId === 'premium_yearly' ? t.yearly : t.monthly}</dd>
                </>
              ) : null}
              {e.status ? (
                <>
                  <dt>{t.statusLabel}</dt>
                  <dd>{e.cancelAtPeriodEnd && e.status === 'active' ? t.statuses.cancelled : t.statuses[e.status]}</dd>
                </>
              ) : null}
              {source ? (
                <>
                  <dt>{t.sourceLabel}</dt>
                  <dd>{source}</dd>
                </>
              ) : null}
              {e.currentPeriodEnd && premium ? (
                <>
                  <dt>{e.cancelAtPeriodEnd || e.source === 'grant' ? t.endsLabel : t.renewsLabel}</dt>
                  <dd>{day(e.currentPeriodEnd)}</dd>
                </>
              ) : null}
            </dl>
          ) : (
            <p className="muted">{t.freeBody}</p>
          )}
          {canSubscribe(e) ? (
            <div className={styles.planActions}>
              <Link href={p('/pricing')} className="btn btn-primary btn-sm">
                {t.upgrade}
              </Link>
            </div>
          ) : null}
        </section>

        <section className={`${app.panel} ${app.span6}`} aria-labelledby="manage">
          {e.source === 'play' ? (
            <>
              <h2 id="manage">{t.playTitle}</h2>
              <p className="muted">{t.playBody}</p>
              <a href={PLAY_SUBSCRIPTIONS_URL} className="btn btn-secondary btn-sm" target="_blank" rel="noreferrer">
                {t.playLink} <Icon name="arrow" size={18} />
              </a>
            </>
          ) : e.source === 'grant' ? (
            <>
              <h2 id="manage">{t.sourceGrant}</h2>
              <p className="muted">{t.grantBody}</p>
            </>
          ) : canCancelOnWeb(e) ? (
            <>
              <h2 id="manage">{t.cancelTitle}</h2>
              <p className="muted">{t.cancelBody}</p>
              <ActionForm action={cancelSubscription.bind(null, locale)}>
                <ConfirmButton
                  confirm={t.cancelConfirm}
                  pendingLabel={d.common.saving}
                  className="btn btn-secondary btn-sm"
                >
                  {t.cancelButton}
                </ConfirmButton>
              </ActionForm>
            </>
          ) : premium && e.cancelAtPeriodEnd ? (
            <>
              <h2 id="manage">{t.cancelledTitle}</h2>
              <p className="muted">
                {e.currentPeriodEnd ? fmt(t.resubscribeAfter, { date: day(e.currentPeriodEnd) }) : t.cancelBody}
              </p>
            </>
          ) : (
            <>
              <h2 id="manage">{t.premiumTitle}</h2>
              <p className="muted">{t.freeBody}</p>
              <Link href={p('/pricing')} className="btn btn-secondary btn-sm">
                {t.upgrade}
              </Link>
            </>
          )}
        </section>

        <section className={`${app.panel} ${app.span12}`} aria-labelledby="payments">
          <h2 id="payments">{t.historyTitle}</h2>
          {payments.length === 0 ? (
            <p className={app.empty}>{t.historyEmpty}</p>
          ) : (
            <div className={styles.tableScroll}>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t.date}</th>
                    <th scope="col">{t.planLabel}</th>
                    <th scope="col" className="num">
                      {t.amount}
                    </th>
                    <th scope="col">{t.paymentStatus}</th>
                    <th scope="col">{t.receipt}</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((pay) => (
                    <tr key={pay.id}>
                      <td>{day(pay.paidAt)}</td>
                      <td>
                        {pay.planId === 'premium_yearly' ? t.yearly : t.monthly}
                        {pay.method ? <span className="muted"> · {pay.method}</span> : null}
                      </td>
                      <td className="num">
                        {rupees(locale, pay.amountPaise)}
                        {pay.refundedPaise > 0 ? (
                          <span className="muted">
                            {' '}
                            ({fmt(t.refundedAmount, { amount: rupees(locale, pay.refundedPaise) })})
                          </span>
                        ) : null}
                      </td>
                      <td>{t.paymentStatuses[pay.status]}</td>
                      <td>
                        {pay.receiptAvailable ? (
                          <a href={`${p('/app/download/receipt')}?id=${encodeURIComponent(pay.id)}`} download>
                            <Icon name="download" size={18} /> {t.receiptPdf}
                            <span className="visually-hidden">
                              {' '}
                              {t.receipt} {day(pay.paidAt)}
                            </span>
                          </a>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
