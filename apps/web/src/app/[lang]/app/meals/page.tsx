import Link from 'next/link';
import { data } from '@nutrix/api';
import { OnboardingNeeded } from '@/components/app/OnboardingNeeded';
import { PageTitle } from '@/components/app/PageTitle';
import { RegenerateForm } from '@/components/app/RegenerateForm';
import { fmt, getDict, label, labels } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { date, isLocalDate, kcalText, num, todayIn } from '@/lib/format';
import { itemHref } from '@/lib/links';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe, orNone } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/meals'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.meals.title };
}

export default async function MealsPage({ params, searchParams }: PageProps<'/[lang]/app/meals'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const me = await getMe(locale);
  if (!me.onboarding.completed) return <OnboardingNeeded locale={locale} me={me} />;
  const d = getDict(locale);
  const t = d.app.meals;
  const macros = labels(locale).macros;
  const p = (path: string) => localePath(locale, path);
  const plan = await authed(
    locale,
    (api) => orNone(async () => data(await api.GET('/v1/meal-plans/current'))),
    '/app/meals',
  );
  const regen = { button: plan ? t.regenerate : t.generate, confirm: t.regenerateHelp, pending: d.common.saving };

  if (!plan) {
    return (
      <>
        <PageTitle title={t.title} />
        <div className={styles.empty}>
          <p>{t.none}</p>
          <RegenerateForm locale={locale} labels={regen} />
        </div>
      </>
    );
  }

  const today = todayIn(me.timezone);
  const wanted = typeof sp.date === 'string' && isLocalDate(sp.date) ? sp.date : today;
  const day =
    plan.days.find((x) => x.localDate === wanted) ?? plan.days.find((x) => x.localDate === today) ?? plan.days[0];
  const show = plan.display;
  const dayKcal = day ? kcalText(locale, day.totals.kcal, show) : null;

  return (
    <>
      <PageTitle
        title={t.title}
        overline={fmt(t.week, { date: date(locale, plan.weekStart) })}
        lead={t.swapInApp}
        actions={
          <div className={styles.actions}>
            <Link href={p('/app/meals/shopping')} className="btn btn-secondary btn-sm">
              {t.shopping}
            </Link>
            <RegenerateForm locale={locale} labels={regen} />
          </div>
        }
      />
      {plan.stale ? <p className="notice notice-warning">{t.stale}</p> : null}
      <nav aria-label={t.title} className={styles.tabs}>
        {plan.days.map((x) => (
          <Link
            key={x.localDate}
            href={`?date=${x.localDate}`}
            className={styles.tab}
            aria-current={x.localDate === day?.localDate ? 'page' : undefined}
            scroll={false}
          >
            <span>{labels(locale).weekdays[x.weekday % 7]}</span>
            <strong>{Number(x.localDate.slice(8))}</strong>
          </Link>
        ))}
      </nav>
      {day ? (
        <div className={styles.grid}>
          <section className={`${styles.panel} ${styles.span8}`} aria-labelledby="day-title">
            <div className={styles.panelHead}>
              <h2 id="day-title">{date(locale, day.localDate, { weekday: 'long', year: undefined })}</h2>
              <span className="pill">{day.training ? t.trainingDay : d.app.workouts.restDay}</span>
            </div>
            {day.meals.map((meal) => (
              <div key={meal.slot} className={styles.meal}>
                <div className={styles.mealHead}>
                  <h3>{label(locale, 'slots', meal.slot)}</h3>
                  <span className="num muted">
                    {[
                      kcalText(locale, meal.totals.kcal, show),
                      fmt(t.protein, { n: num(locale, meal.totals.proteinG) }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <ul className={styles.items}>
                  {meal.items.map((item) => (
                    <li key={item.index}>
                      <span>
                        {item.slug ? (
                          <Link href={itemHref(locale, { kind: item.kind, slug: item.slug })}>{item.name}</Link>
                        ) : (
                          item.name
                        )}
                        <span className="muted">
                          {' '}
                          · {item.quantity !== 1 ? `${num(locale, item.quantity, 1)} × ` : ''}
                          {item.servingLabel}
                        </span>
                      </span>
                      <span className="num muted">
                        {kcalText(locale, item.nutrients.kcal, show) ?? `${num(locale, item.grams)} g`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
          <aside className={`${styles.panel} ${styles.span4}`} aria-labelledby="totals-title">
            <h2 id="totals-title">{t.dayTotal}</h2>
            <table className="table">
              <tbody>
                {dayKcal ? (
                  <tr>
                    <th scope="row">{macros.energy}</th>
                    <td className="num">{dayKcal}</td>
                  </tr>
                ) : null}
                {(['proteinG', 'carbsG', 'fatG', 'fibreG'] as const).map((k) => (
                  <tr key={k}>
                    <th scope="row">
                      {macros[k === 'proteinG' ? 'protein' : k === 'carbsG' ? 'carbs' : k === 'fatG' ? 'fat' : 'fibre']}
                    </th>
                    <td className="num">
                      {num(locale, day.totals[k])} g
                      {plan.targets?.[k] ? <span className="muted"> / {num(locale, plan.targets[k])}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {plan.notes.filter((n) => !n.localDate || n.localDate === day.localDate).length ? (
              <>
                <h3>{t.notes}</h3>
                <ul className={styles.insights}>
                  {plan.notes
                    .filter((n) => !n.localDate || n.localDate === day.localDate)
                    .map((n, i) => (
                      <li key={`${n.code}-${i}`} data-tone="attention">
                        {n.message}
                      </li>
                    ))}
                </ul>
              </>
            ) : null}
          </aside>
        </div>
      ) : null}
    </>
  );
}
