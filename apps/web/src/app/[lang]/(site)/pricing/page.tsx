import Link from 'next/link';
import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict } from '@/i18n';
import { rupees } from '@/lib/billing';
import { getPlans } from '@/lib/billing-api';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';
import styles from '../pages.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/pricing'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  return pageMeta(locale, '/pricing', {
    title: d.pricing.title,
    description: `${d.pricing.lead} ${d.pricing.metaDescription}`,
  });
}

export default async function Pricing({ params }: PageProps<'/[lang]/pricing'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const pr = d.pricing;
  const billing = await getPlans(locale);
  const monthly = billing?.plans.find((p) => p.id === 'premium_monthly');
  const yearly = billing?.plans.find((p) => p.id === 'premium_yearly');
  // Buy buttons only when web checkout is really switched on; otherwise the honest "soon" banner.
  const live = Boolean(billing?.webCheckout && monthly && yearly);
  const checkout = (plan: string) => `${localePath(locale, '/app/billing/checkout')}?plan=${plan}`;
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: pr.faq.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <PageHead title={pr.title} lead={pr.lead} />
      <div className="container page-body">
        {!live ? (
          <p className={`notice notice-success ${styles.banner}`} role="status">
            <Icon name="info" />
            <strong>{pr.banner}</strong>
          </p>
        ) : null}
        <div className={styles.plans}>
          <section className={`card ${styles.plan}`} aria-labelledby="plan-free">
            <h2 id="plan-free" className={styles.planName}>
              {pr.freeName}
            </h2>
            <p className={styles.price}>
              <span className="serif-num">{pr.freePrice}</span>
              <span className="muted">{pr.freeNote}</span>
            </p>
            <ul className={styles.checkList}>
              {pr.freeFeatures.map((f) => (
                <li key={f}>
                  <Icon name="check" size={20} />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Link href={localePath(locale, '/register')} className="btn btn-primary">
              {pr.ctaFree}
            </Link>
          </section>
          <section className={`card ${styles.plan} ${styles.planPremium}`} aria-labelledby="plan-premium">
            <div className={styles.planTop}>
              <h2 id="plan-premium" className={styles.planName}>
                {pr.premiumName}
              </h2>
              {!live ? <span className="pill pill-accent">{d.features.comingLater}</span> : null}
            </div>
            <p className={styles.price}>
              <span className="serif-num">{monthly ? rupees(locale, monthly.amountPaise) : pr.premiumMonthly}</span>
              <span className="muted">{pr.perMonth}</span>
            </p>
            <p className={styles.yearly}>
              {monthly && yearly ? fmt(pr.orYearly, { price: rupees(locale, yearly.amountPaise) }) : pr.premiumYearly}
              {' · '}
              <span className="muted">
                {yearly ? fmt(pr.savingPct, { pct: yearly.savingsPercent }) : pr.yearlySaving}
              </span>
            </p>
            {billing?.taxNote ? <p className="muted">{billing.taxNote}</p> : null}
            <ul className={styles.checkList}>
              {billing && live ? (
                <>
                  <li>
                    <Icon name="check" size={20} />
                    <span>{pr.premiumFeatures[0]}</span>
                  </li>
                  {/* From the API, so the list matches what Premium switches on. */}
                  {billing.benefits.map((b) => (
                    <li key={b.key} className={b.available ? undefined : styles.notYet}>
                      <Icon name="check" size={20} />
                      <span>
                        {b.text}
                        {b.available ? null : <span className="muted"> · {pr.whenLaunches}</span>}
                      </span>
                    </li>
                  ))}
                </>
              ) : (
                pr.premiumFeatures.map((f) => (
                  <li key={f}>
                    <Icon name="check" size={20} />
                    <span>{f}</span>
                  </li>
                ))
              )}
            </ul>
            {live ? (
              // Plain links: checkout needs a full page load for its payment-window policy.
              <div className={styles.planButtons}>
                <a href={checkout('premium_monthly')} className="btn btn-primary">
                  {pr.subscribeMonthly}
                </a>
                <a href={checkout('premium_yearly')} className="btn btn-secondary">
                  {pr.subscribeYearly}
                </a>
              </div>
            ) : null}
            <p className={styles.planNote}>{live ? pr.premiumNoteLive : pr.premiumNote}</p>
          </section>
        </div>
        <section className={styles.faq} aria-labelledby="faq-title">
          <h2 id="faq-title" className="section-title">
            {pr.faqTitle}
          </h2>
          <dl>
            {pr.faq.map((f) => (
              <div key={f.q}>
                <dt>{f.q}</dt>
                <dd>{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
