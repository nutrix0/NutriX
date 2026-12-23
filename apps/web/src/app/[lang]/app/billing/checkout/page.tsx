import Link from 'next/link';
import { startCheckout, verifyCheckout } from '@/actions/billing';
import { Icon } from '@/components/Icon';
import { PageTitle } from '@/components/app/PageTitle';
import { Checkout } from '@/components/billing/Checkout';
import { fmt, getDict } from '@/i18n';
import { canSubscribe, isPlanId, rupees } from '@/lib/billing';
import { getEntitlement, getPlans } from '@/lib/billing-api';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import styles from '@/components/billing/billing.module.css';
import app from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/billing/checkout'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.billing.checkout.title };
}

export default async function CheckoutPage({ params, searchParams }: PageProps<'/[lang]/app/billing/checkout'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.billing;
  const c = t.checkout;
  const p = (path: string) => localePath(locale, path);
  const planParam = typeof sp.plan === 'string' ? sp.plan : '';
  const [plans, entitlement] = await Promise.all([getPlans(locale), getEntitlement(locale)]);
  const plan = isPlanId(planParam) ? plans?.plans.find((x) => x.id === planParam) : undefined;

  const stop = (text: string, href: string, cta: string) => (
    <>
      <PageTitle title={c.title} />
      <section className={`${app.panel} ${styles.checkoutCard}`}>
        <p>{text}</p>
        <p>
          <Link href={href} className="btn btn-secondary btn-sm">
            {cta}
          </Link>
        </p>
      </section>
    </>
  );

  if (!canSubscribe(entitlement)) return stop(c.alreadyPremium, p('/app/billing'), d.pricing.manageBilling);
  if (!plans?.webCheckout) return stop(t.unavailable, p('/pricing'), c.back);
  if (!plan) return stop(c.unknownPlan, p('/pricing'), c.back);

  const period = plan.period === 'yearly' ? c.year : c.month;
  return (
    <>
      <PageTitle title={c.title} lead={c.lead} />
      <section className={`${app.panel} ${styles.checkoutCard}`} aria-labelledby="checkout-plan">
        <div className={styles.summary}>
          <span id="checkout-plan" className={styles.summaryPlan}>
            {plan.name}
          </span>
          <span className={styles.summaryPrice}>
            {rupees(locale, plan.amountPaise)}
            <small>{plan.period === 'yearly' ? d.pricing.perYear : d.pricing.perMonth}</small>
          </span>
        </div>
        <p className="muted">
          {fmt(c.renewNote, { period })} {plans.taxNote}
        </p>
        <Checkout
          locale={locale}
          start={startCheckout.bind(null, locale, plan.id)}
          verify={verifyCheckout.bind(null, locale)}
          successHref={p('/app/billing/success')}
          description={plan.name}
          labels={{
            pay: c.pay,
            opening: c.opening,
            verifying: c.verifying,
            dismissed: c.dismissed,
            failed: c.failed,
            failedGeneric: c.failedGeneric,
            scriptFailed: c.scriptFailed,
            tryAgain: c.tryAgain,
            testMode: t.testMode,
          }}
        />
        <p className={styles.secure}>
          <Icon name="lock" size={18} /> {c.secure}
        </p>
        <p>
          <Link href={p('/pricing')}>{c.back}</Link>
        </p>
      </section>
    </>
  );
}
