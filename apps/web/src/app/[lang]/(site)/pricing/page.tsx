import Link from 'next/link';
import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { getDict } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';
import styles from '../pages.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/pricing'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  return pageMeta(locale, '/pricing', { title: d.pricing.title, description: `${d.pricing.lead} ${d.pricing.banner}` });
}

export default async function Pricing({ params }: PageProps<'/[lang]/pricing'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const pr = d.pricing;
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
        <p className={`notice notice-success ${styles.banner}`} role="status">
          <Icon name="info" />
          <strong>{pr.banner}</strong>
        </p>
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
              <span className="pill pill-accent">{d.features.comingLater}</span>
            </div>
            <p className={styles.price}>
              <span className="serif-num">{pr.premiumMonthly}</span>
              <span className="muted">{pr.perMonth}</span>
            </p>
            <p className={styles.yearly}>
              {pr.premiumYearly} · <span className="muted">{pr.yearlySaving}</span>
            </p>
            <ul className={styles.checkList}>
              {pr.premiumFeatures.map((f) => (
                <li key={f}>
                  <Icon name="check" size={20} />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <p className={styles.planNote}>{pr.premiumNote}</p>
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
