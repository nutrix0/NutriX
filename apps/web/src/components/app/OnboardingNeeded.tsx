import Link from 'next/link';
import { fmt, getDict } from '@/i18n';
import { env } from '@/lib/env';
import { localePath, type Locale } from '@/lib/locale';
import type { Me } from '@/lib/me';
import styles from './app.module.css';

const TOTAL_STEPS = 7;

/**
 * Shown on plan pages until setup is finished. Setup (including the optional health questions)
 * lives in the Android app, so the web points there instead of duplicating a long form.
 */
export function OnboardingNeeded({ locale, me }: { locale: Locale; me: Me }) {
  const d = getDict(locale).app;
  const done = Math.min(me.onboarding.completedSteps.length, TOTAL_STEPS);
  return (
    <section className={`${styles.panel} ${styles.feature}`} aria-labelledby="onboarding-title">
      <p className={styles.featureOverline}>{fmt(d.onboardingProgress, { done, total: TOTAL_STEPS })}</p>
      <h1 id="onboarding-title" className={styles.bigTitle}>
        {d.onboardingTitle}
      </h1>
      <p>{d.onboardingBody}</p>
      <div className={styles.bar} aria-hidden="true">
        <div className={styles.barFill} style={{ width: `${(done / TOTAL_STEPS) * 100}%` }} />
      </div>
      <div className={styles.actions}>
        <a href={env.appUrl} className="btn btn-accent">
          {d.onboardingCta}
        </a>
        <Link href={localePath(locale, '/app')} className="btn btn-secondary" prefetch={false}>
          {d.onboardingRefresh}
        </Link>
      </div>
    </section>
  );
}
