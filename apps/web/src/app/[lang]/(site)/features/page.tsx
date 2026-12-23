import Link from 'next/link';
import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';
import { PageHead } from '@/components/PageHead';
import { getDict } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';
import styles from '../pages.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/features'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  return pageMeta(locale, '/features', { title: d.features.title, description: d.features.lead });
}

export default async function Features({ params }: PageProps<'/[lang]/features'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const f = d.features;
  return (
    <>
      <PageHead title={f.title} lead={f.lead} />
      <div className="container page-body">
        <div className={styles.featureSections}>
          {f.sections.map((s) => (
            <section key={s.id} id={s.id} className={styles.featureSection} aria-labelledby={`${s.id}-title`}>
              <div>
                <span className="pill pill-primary">{f.available}</span>
                <h2 id={`${s.id}-title`} className="section-title">
                  {s.title}
                </h2>
              </div>
              <ul className={styles.checkList}>
                {s.points.map((pt) => (
                  <li key={pt}>
                    <Icon name="check" size={20} />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className={styles.later} aria-labelledby="later-title">
          <h2 id="later-title" className="section-title">
            {f.laterTitle}
          </h2>
          <div className="grid-2">
            {f.later.map((l) => (
              <div key={l.title} className="card">
                <span className="pill pill-accent">{f.comingLater}</span>
                <h3 className={styles.cardHeading}>{l.title}</h3>
                <p className="muted">{l.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={`notice ${styles.parityNotice}`} aria-labelledby="web-app-title">
          <Icon name="info" />
          <div>
            <h2 id="web-app-title" className={styles.noticeTitle}>
              {f.webAppTitle}
            </h2>
            <p>{f.webAppBody}</p>
          </div>
        </section>

        <p className={styles.ctaRow}>
          <Link className="btn btn-primary" href={localePath(locale, '/register')}>
            {d.common.createAccount}
          </Link>
          <Link className="btn btn-secondary" href={localePath(locale, '/pricing')}>
            {d.nav.pricing}
          </Link>
        </p>
      </div>
    </>
  );
}
