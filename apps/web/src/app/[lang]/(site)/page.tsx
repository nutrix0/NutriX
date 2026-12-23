import Link from 'next/link';
import type { Metadata } from 'next';
import { Icon, type IconName } from '@/components/Icon';
import { JsonLd } from '@/components/JsonLd';
import { fmt, getDict, labels } from '@/i18n';
import { env } from '@/lib/env';
import { num } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { publicApi, type FoodDetail } from '@/lib/public-api';
import { pageMeta } from '@/lib/seo';
import { libraryStats } from '@/lib/stats';
import styles from './home.module.css';

export const revalidate = 3600;

const FEATURE_ICONS: IconName[] = ['dumbbell', 'bowl', 'target', 'offline', 'chart', 'language'];
const SAFETY_ICONS: IconName[] = ['heart', 'shield', 'lock'];

export async function generateMetadata({ params }: PageProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  return pageMeta(isLocale(lang) ? lang : 'en', '/');
}

async function showcaseDish(locale: Locale): Promise<FoodDetail | null> {
  try {
    const res = await publicApi(locale).GET('/v1/public/recipes/{idOrSlug}', {
      params: { path: { idOrSlug: 'toor-dal-tadka' } },
    });
    return res.data ?? null;
  } catch {
    return null;
  }
}

export default async function Home({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const h = d.home;
  const p = (path: string) => localePath(locale, path);
  const [stats, dish] = await Promise.all([libraryStats(locale), showcaseDish(locale)]);
  const macroNames = labels(locale).macros;

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'NutriX',
          url: env.siteUrl,
          logo: `${env.siteUrl}/favicon.svg`,
        }}
      />
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={`container ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <p className={styles.heroOverline}>{h.overline}</p>
            <h1 id="hero-title">{h.title}</h1>
            <hr className={styles.heroRule} />
            <p className={styles.heroLead}>{h.lead}</p>
            <div className={styles.heroCtas}>
              <Link href={p('/register')} className="btn btn-accent">
                {h.ctaPrimary}
              </Link>
              <a href="#how" className={`btn ${styles.heroSecondary}`}>
                {h.ctaSecondary}
              </a>
            </div>
            <p className={styles.heroNote}>{h.earlyAccess}</p>
          </div>
          <aside className={styles.heroCard} aria-label={h.exampleLabel}>
            <p className={styles.cardOverline}>{h.exampleLabel}</p>
            <p className={styles.cardTitle}>{h.exampleWorkout}</p>
            <p className={styles.cardBody}>{h.exampleWorkoutDetail}</p>
            <div className={styles.cardRule} />
            <p className={styles.cardMeals}>{h.exampleMeals}</p>
            <dl className={styles.cardTargets}>
              <div>
                <dt>{h.exampleTargets}</dt>
                <dd>1,850 kcal</dd>
              </div>
              <div>
                <dt>{h.exampleProtein}</dt>
                <dd>95 g</dd>
              </div>
              <div>
                <dt>{h.exampleWater}</dt>
                <dd>2.5 L</dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      <section className={styles.stats} aria-label={d.meta.siteName}>
        <div className={`container ${styles.statsGrid}`}>
          {stats.exercises !== null ? (
            <div>
              <p className={styles.statNumber}>{num(locale, stats.exercises)}</p>
              <p className={styles.statLabel}>{h.statsExercises}</p>
            </div>
          ) : null}
          {stats.foods !== null ? (
            <div>
              <p className={styles.statNumber}>{num(locale, stats.foods)}</p>
              <p className={styles.statLabel}>{h.statsFoods}</p>
            </div>
          ) : null}
          <div>
            <p className={styles.statNumber}>{num(locale, 2)}</p>
            <p className={styles.statLabel}>{h.statsLanguages}</p>
          </div>
        </div>
      </section>

      <section id="how" className={styles.section} aria-labelledby="how-title">
        <div className="container">
          <p className="overline">{h.howOverline}</p>
          <h2 id="how-title">{h.howTitle}</h2>
          <hr className="rule" />
          <ol className={styles.steps}>
            {h.how.map((step, i) => (
              <li key={step.title}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3>{step.title}</h3>
                <p className="muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionAlt}`} aria-labelledby="features-title">
        <div className="container">
          <p className="overline">{h.featuresOverline}</p>
          <h2 id="features-title">{h.featuresTitle}</h2>
          <hr className="rule" />
          <ul className={styles.features}>
            {h.features.map((f, i) => (
              <li key={f.title} className={styles.feature}>
                <span className={styles.featureIcon}>
                  <Icon name={FEATURE_ICONS[i] ?? 'check'} />
                </span>
                <h3>{f.title}</h3>
                <p className="muted">{f.body}</p>
              </li>
            ))}
          </ul>
          <p className={styles.moreLink}>
            <Link href={p('/features')}>
              {d.nav.features} <Icon name="arrow" size={18} />
            </Link>
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="food-title">
        <div className={`container ${styles.foodGrid}`}>
          <div>
            <p className="overline">{h.foodOverline}</p>
            <h2 id="food-title">{h.foodTitle}</h2>
            <hr className="rule" />
            <p className={styles.bodyLarge}>{h.foodBody}</p>
            <ul className={styles.checks}>
              {h.foodPoints.map((pt) => (
                <li key={pt}>
                  <Icon name="check" size={20} />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
            <Link href={p('/foods')} className="btn btn-primary">
              {h.foodCta}
            </Link>
          </div>
          {dish ? (
            <figure className={styles.label}>
              <figcaption>
                <span className={styles.labelKicker}>{d.foods.dishOf}</span>
                <Link href={p(`/recipes/${dish.slug}`)} className={styles.labelTitle}>
                  {dish.name}
                </Link>
                <span className={styles.labelServing}>
                  {d.foods.serving}: {dish.serving.label}
                </span>
              </figcaption>
              <table className={styles.labelTable}>
                <tbody>
                  {(
                    [
                      ['energy', `${num(locale, dish.perServing.kcal)} kcal`],
                      ['protein', `${num(locale, dish.perServing.proteinG, 1)} g`],
                      ['carbs', `${num(locale, dish.perServing.carbsG, 1)} g`],
                      ['fat', `${num(locale, dish.perServing.fatG, 1)} g`],
                      ['fibre', `${num(locale, dish.perServing.fibreG, 1)} g`],
                      ['sodium', `${num(locale, dish.perServing.sodiumMg)} mg`],
                    ] as const
                  ).map(([key, value], i) => (
                    <tr key={key} className={i === 0 ? styles.labelEnergy : undefined}>
                      <th scope="row">{i === 0 ? macroNames.energy : macroNames[key]}</th>
                      <td className="num">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={styles.labelFoot}>{fmt(d.foods.uncertainty, { pct: dish.uncertaintyPct })}</p>
            </figure>
          ) : null}
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionAlt}`} aria-labelledby="safety-title">
        <div className="container">
          <p className="overline">{h.safetyOverline}</p>
          <h2 id="safety-title">{h.safetyTitle}</h2>
          <hr className="rule" />
          <ul className={styles.safety}>
            {h.safety.map((s, i) => (
              <li key={s.title}>
                <span className={styles.featureIcon}>
                  <Icon name={SAFETY_ICONS[i] ?? 'shield'} />
                </span>
                <h3>{s.title}</h3>
                <p className="muted">{s.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.ctaBand} aria-labelledby="cta-title">
        <div className={`container ${styles.ctaInner}`}>
          <div>
            <h2 id="cta-title">{h.ctaTitle}</h2>
            <p>{h.ctaBody}</p>
          </div>
          <Link href={p('/register')} className="btn btn-accent">
            {h.ctaPrimary}
          </Link>
        </div>
      </section>
    </>
  );
}
