import Link from 'next/link';
import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict, label, labels } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { publicApi, type ExerciseSummary } from '@/lib/public-api';
import { pageMeta } from '@/lib/seo';
import { libraryStats } from '@/lib/stats';
import styles from '../library.module.css';

const MUSCLES = [
  'chest',
  'front_delts',
  'side_delts',
  'rear_delts',
  'lats',
  'upper_back',
  'traps',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
  'hip_flexors',
  'cardio',
] as const;
const EQUIPMENT = [
  'none',
  'dumbbells',
  'barbell',
  'kettlebell',
  'resistance_bands',
  'pullup_bar',
  'bench',
  'yoga_mat',
  'skipping_rope',
  'treadmill',
  'stationary_bike',
  'cable',
  'machine',
  'smith_machine',
  'ez_bar',
  'dip_bars',
  'step_box',
  'rower',
  'medicine_ball',
] as const;
type Muscle = (typeof MUSCLES)[number];
type Equipment = (typeof EQUIPMENT)[number];

const pick = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : undefined;

export async function generateMetadata({ params, searchParams }: PageProps<'/[lang]/exercises'>): Promise<Metadata> {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const filtered = Boolean(sp.muscle || sp.equipment || sp.location || sp.cursor);
  return pageMeta(locale, '/exercises', {
    title: d.exercises.title,
    description: d.exercises.leadNoCount,
    noindex: filtered,
  });
}

export default async function Exercises({ params, searchParams }: PageProps<'/[lang]/exercises'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const e = d.exercises;
  const muscle = pick<Muscle>(MUSCLES, sp.muscle);
  const equipment = pick<Equipment>(EQUIPMENT, sp.equipment);
  const location = pick(['home', 'gym'] as const, sp.location);
  const cursor = typeof sp.cursor === 'string' && sp.cursor.length <= 40 ? sp.cursor : undefined;

  let items: ExerciseSummary[] = [];
  let total = 0;
  let nextCursor: string | null = null;
  let failed = false;
  try {
    const res = await publicApi(locale).GET('/v1/public/exercises', {
      params: { query: { limit: 60, muscle, equipment, location, cursor } },
    });
    items = res.data?.items ?? [];
    total = res.data?.total ?? 0;
    nextCursor = res.data?.nextCursor ?? null;
  } catch {
    failed = true;
  }
  const stats = await libraryStats(locale);
  const base = localePath(locale, '/exercises');
  const nextHref = nextCursor
    ? `${base}?${new URLSearchParams({ ...(muscle ? { muscle } : {}), ...(equipment ? { equipment } : {}), ...(location ? { location } : {}), cursor: nextCursor })}`
    : null;
  const l = labels(locale);

  return (
    <>
      <PageHead title={e.title} lead={stats.exercises ? fmt(e.lead, { count: stats.exercises }) : e.leadNoCount} />
      <div className="container page-body">
        <form method="get" action={base} className={styles.filters} role="search" aria-label={e.title}>
          <div className="field">
            <label htmlFor="muscle">{e.filterMuscle}</label>
            <select id="muscle" name="muscle" defaultValue={muscle ?? ''}>
              <option value="">{e.anyMuscle}</option>
              {MUSCLES.map((m) => (
                <option key={m} value={m}>
                  {l.muscles[m as keyof typeof l.muscles] ?? m}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="equipment">{e.filterEquipment}</label>
            <select id="equipment" name="equipment" defaultValue={equipment ?? ''}>
              <option value="">{e.anyEquipment}</option>
              {EQUIPMENT.map((q) => (
                <option key={q} value={q}>
                  {label(locale, 'equipment', q)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="location">{e.filterLocation}</label>
            <select id="location" name="location" defaultValue={location ?? ''}>
              <option value="">{e.anyLocation}</option>
              <option value="home">{label(locale, 'locations', 'home')}</option>
              <option value="gym">{label(locale, 'locations', 'gym')}</option>
            </select>
          </div>
          <div className={styles.filterActions}>
            <button type="submit" className="btn btn-primary">
              {e.apply}
            </button>
            {muscle || equipment || location ? (
              <Link href={base} className="btn btn-ghost">
                {d.common.clear}
              </Link>
            ) : null}
          </div>
        </form>

        {failed ? (
          <p className="notice notice-danger" role="alert">
            {d.common.unavailableBody}
          </p>
        ) : items.length === 0 ? (
          <p className="notice">{e.none}</p>
        ) : (
          <>
            <p className={styles.count} aria-live="polite">
              {fmt(e.results, { count: total })}
            </p>
            <ul className={styles.cards}>
              {items.map((x) => (
                <li key={x.id}>
                  <Link href={localePath(locale, `/exercises/${x.slug}`)} className={styles.cardLink}>
                    <span className={styles.cardTitle}>{x.name}</span>
                    <span className={styles.cardMeta}>
                      {x.primaryMuscles.map((m) => label(locale, 'muscles', m)).join(' · ')}
                    </span>
                    <span className={styles.cardTags}>
                      <span className="pill">
                        {x.equipment.length
                          ? x.equipment.map((q) => label(locale, 'equipment', q)).join(', ')
                          : e.bodyweight}
                      </span>
                      <span
                        className={styles.difficulty}
                        aria-label={fmt(e.difficulty, { n: x.difficulty })}
                        title={fmt(e.difficulty, { n: x.difficulty })}
                      >
                        {Array.from({ length: 5 }, (_, i) => (
                          <span key={i} className={i < x.difficulty ? styles.dotOn : styles.dot} aria-hidden="true" />
                        ))}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {nextHref ? (
              <p className={styles.more}>
                <Link href={nextHref} className="btn btn-secondary" rel="next">
                  {e.loadMore}
                </Link>
              </p>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
