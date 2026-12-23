import Link from 'next/link';
import { data } from '@nutrix/api';
import { Icon } from '@/components/Icon';
import { Meter } from '@/components/app/Meter';
import { OnboardingNeeded } from '@/components/app/OnboardingNeeded';
import { WaterButtons } from '@/components/app/WaterButtons';
import { fmt, getDict, labels } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { date, greetingKey, hourIn, num } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.nav.today };
}

interface MacroProgress {
  consumed: number | null;
  target: number | null;
}

const days = (locale: Locale, n: number) => {
  const t = getDict(locale).app.today;
  return n === 1 ? t.day1 : fmt(t.days, { n: num(locale, n) });
};

export default async function TodayPage({ params }: PageProps<'/[lang]/app'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const me = await getMe(locale);
  if (!me.onboarding.completed) return <OnboardingNeeded locale={locale} me={me} />;
  const d = getDict(locale);
  const t = d.app.today;
  const macros = labels(locale).macros;
  const today = await authed(locale, async (api) => data(await api.GET('/v1/dashboard/today')));
  const p = (path: string) => localePath(locale, path);
  const greeting = d.app.greeting[greetingKey(hourIn(today.timezone))];
  const nutrition = today.nutrition;
  const progress = (nutrition?.progress ?? {}) as Partial<Record<'kcal' | 'proteinG', MacroProgress>>;
  const kcal = nutrition?.display.showCalorieNumbers ? progress.kcal : null;
  const protein = progress.proteinG;
  const water = today.water;
  const w = today.workout;

  return (
    <>
      <header className={styles.pageTitle}>
        <div className={styles.titleRow}>
          <div>
            <p className="overline">{date(locale, today.date, { weekday: 'long' })}</p>
            <h1>{me.displayName ? fmt(d.app.greetingName, { greeting, name: me.displayName }) : greeting}</h1>
          </div>
          <ul className={`${styles.pills} ${styles.list}`} aria-label={t.streaks}>
            <li className={styles.streak}>
              <Icon name="flame" size={18} /> {t.streakWorkout}: {days(locale, today.streaks.workout.current)}
            </li>
            <li className={styles.streak}>
              <Icon name="check" size={18} /> {t.streakLogging}: {days(locale, today.streaks.logging.current)}
            </li>
          </ul>
        </div>
        <hr className="rule" />
      </header>

      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.feature} ${styles.span8}`} aria-labelledby="workout-title">
          <p className={styles.featureOverline}>{t.workoutTitle}</p>
          {w?.scheduled ? (
            <>
              <h2 id="workout-title" className={styles.bigTitle}>
                {w.title}
              </h2>
              <p className={styles.workoutMeta}>
                <span>{fmt(t.minutes, { n: num(locale, w.estimatedMinutes) })}</span>
                <span>{fmt(t.exercises, { n: num(locale, w.exerciseCount) })}</span>
                {w.completed ? <span className="pill pill-success">{t.done}</span> : null}
                {w.inProgress ? <span className="pill pill-warning">{t.inProgress}</span> : null}
              </p>
              <p>{t.startInApp}</p>
            </>
          ) : w ? (
            <>
              <h2 id="workout-title" className={styles.bigTitle}>
                {t.rest}
              </h2>
              <p>{t.restBody}</p>
            </>
          ) : (
            <h2 id="workout-title" className={styles.bigTitle}>
              {t.noPlan}
            </h2>
          )}
          {w?.nextWorkout && !w.scheduled ? (
            <p>
              {fmt(t.next, {
                title: w.nextWorkout.title,
                date: date(locale, w.nextWorkout.date, { weekday: 'long', year: undefined }),
              })}
            </p>
          ) : null}
          <div className={styles.actions}>
            <Link href={p('/app/workouts')} className="btn btn-accent btn-sm">
              {t.viewPlan}
            </Link>
          </div>
        </section>

        <section className={`${styles.panel} ${styles.span4}`} aria-labelledby="water-title">
          <h2 id="water-title">{t.water}</h2>
          <p className={styles.stat}>
            {num(locale, water?.ml ?? 0)}
            <span className="muted"> ml</span>
          </p>
          {water?.targetMl ? (
            <Meter
              value={water.ml}
              max={water.targetMl}
              label={fmt(t.waterOf, { ml: num(locale, water.ml), target: num(locale, water.targetMl) })}
            />
          ) : null}
          <WaterButtons locale={locale} labels={{ add: t.addWater, pending: d.common.saving }} />
        </section>

        <section className={`${styles.panel} ${styles.span8}`} aria-labelledby="food-title">
          <div className={styles.panelHead}>
            <h2 id="food-title">{t.foodTitle}</h2>
            <Link href={p('/app/meals')}>{t.openMeals}</Link>
          </div>
          <div className={styles.stack}>
            {kcal ? (
              <Meter
                value={kcal.consumed ?? 0}
                max={kcal.target}
                label={macros.energy}
                detail={fmt(t.consumed, { consumed: num(locale, kcal.consumed), target: num(locale, kcal.target) })}
              />
            ) : nutrition ? (
              <Meter
                value={nutrition.plannedMealsLogged}
                max={nutrition.plannedMeals}
                label={d.app.nav.meals}
                detail={fmt(t.consumedHidden, {
                  logged: num(locale, nutrition.plannedMealsLogged),
                  planned: num(locale, nutrition.plannedMeals),
                })}
              />
            ) : (
              <p className="muted">{t.notLogged}</p>
            )}
            {protein ? (
              <Meter
                value={protein.consumed ?? 0}
                max={protein.target}
                label={macros.protein}
                detail={`${num(locale, protein.consumed)} / ${num(locale, protein.target)} g`}
              />
            ) : null}
          </div>
          <div className={styles.actions}>
            <Link href={p('/app/food')} className="btn btn-primary btn-sm">
              {t.logFood}
            </Link>
          </div>
        </section>

        <section className={`${styles.panel} ${styles.span4}`} aria-label={`${t.steps}, ${t.sleep}`}>
          <div className={styles.stack}>
            <div className={styles.statCard}>
              <Icon name="steps" />
              <p className={styles.statLabel}>{t.steps}</p>
              <p className={styles.stat}>{today.steps ? num(locale, today.steps.count) : '—'}</p>
              {!today.steps ? <p className={styles.statLabel}>{t.notLogged}</p> : null}
            </div>
            <div className={styles.statCard}>
              <Icon name="moon" />
              <p className={styles.statLabel}>{t.sleep}</p>
              <p className={styles.stat}>
                {today.sleep ? fmt(t.hours, { n: num(locale, today.sleep.hours, 1) }) : '—'}
              </p>
              {!today.sleep ? <p className={styles.statLabel}>{t.notLogged}</p> : null}
            </div>
            <Link href={p('/app/progress')} className="btn btn-secondary btn-sm">
              {t.logWeight}
            </Link>
          </div>
        </section>

        {today.weeklyReport?.headline ? (
          <section className={`${styles.panel} ${styles.span12}`} aria-labelledby="report-title">
            <div className={styles.panelHead}>
              <h2 id="report-title">{t.weeklyReport}</h2>
              <Link href={p(`/app/reports/${today.weeklyReport.weekStart}`)}>{t.viewReport}</Link>
            </div>
            <p>{today.weeklyReport.headline.message}</p>
          </section>
        ) : null}
      </div>
    </>
  );
}
