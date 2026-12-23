import { fmt, getDict, label } from '@/i18n';
import type { Locale } from '@/lib/locale';
import type { FoodDetail } from '@/lib/public-api';
import styles from '@/app/[lang]/(site)/library.module.css';

/** Sidebar: diet, Jain, allergens, data source and quality grade. */
export function FoodFacts({ locale, food }: { locale: Locale; food: FoodDetail }) {
  const d = getDict(locale);
  const f = d.foods;
  return (
    <aside className={`card ${styles.facts}`} aria-label={food.name}>
      <dl>
        <div>
          <dt>{f.diet}</dt>
          <dd>{label(locale, 'diet', food.dietType)}</dd>
        </div>
        <div>
          <dt>{f.jain}</dt>
          <dd>{food.jainFriendly ? f.jain : f.notJain}</dd>
        </div>
        <div>
          <dt>{f.allergens}</dt>
          <dd>
            {food.allergens.length
              ? food.allergens.map((a) => label(locale, 'allergens', a)).join(', ')
              : f.noAllergens}
          </dd>
        </div>
        <div>
          <dt>{f.source}</dt>
          <dd>
            {food.quality.grade ? (
              <span className={styles.grade} aria-label={fmt(f.grade, { grade: food.quality.grade })}>
                {food.quality.grade}
              </span>
            ) : null}
            {label(locale, 'qualitySource', food.quality.source)}
          </dd>
        </div>
        {food.reference ? (
          <div>
            <dt>{f.reference}</dt>
            <dd className="muted">{food.reference}</dd>
          </div>
        ) : null}
      </dl>
      <p className={styles.factNote}>{f.gradeHelp}</p>
      <p className={styles.factNote}>{fmt(f.uncertainty, { pct: food.uncertaintyPct })}</p>
    </aside>
  );
}
