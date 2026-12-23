import Link from 'next/link';
import { data } from '@nutrix/api';
import { deleteFoodEntry, deleteWaterEntry, logPlannedMeal } from '@/actions/app';
import { Meter } from '@/components/app/Meter';
import { OnboardingNeeded } from '@/components/app/OnboardingNeeded';
import { PageTitle } from '@/components/app/PageTitle';
import { WaterButtons } from '@/components/app/WaterButtons';
import { SubmitButton } from '@/components/forms/SubmitButton';
import { fmt, getDict, label } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { addDays, date, isLocalDate, kcalText, num, time, todayIn } from '@/lib/format';
import { itemHref } from '@/lib/links';
import { isLocale, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/food'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.food.title };
}

export default async function FoodLogPage({ params, searchParams }: PageProps<'/[lang]/app/food'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const me = await getMe(locale);
  if (!me.onboarding.completed) return <OnboardingNeeded locale={locale} me={me} />;
  const d = getDict(locale);
  const t = d.app.food;
  const today = todayIn(me.timezone);
  const day = typeof sp.date === 'string' && isLocalDate(sp.date) && sp.date <= today ? sp.date : today;
  const from = addDays(today, -13);
  const [log, history] = await authed(
    locale,
    (api) =>
      Promise.all([
        api.GET('/v1/nutrition/day', { params: { query: { date: day } } }).then(data),
        api.GET('/v1/nutrition/history', { params: { query: { from, to: today } } }).then(data),
      ]),
    '/app/food',
  );
  const show = log.display;
  const planned = log.planned;
  const kcal = show.showCalorieNumbers ? log.progress.kcal : null;
  const isToday = day === today;

  return (
    <>
      <PageTitle
        title={t.title}
        overline={date(locale, day, { weekday: 'long' })}
        lead={t.logInApp}
        actions={
          <div className={styles.segmented}>
            <Link href={`?date=${addDays(day, -1)}`} scroll={false}>
              ← {d.common.previous}
            </Link>
            {!isToday ? (
              <Link href={`?date=${addDays(day, 1)}`} scroll={false}>
                {d.common.next} →
              </Link>
            ) : null}
          </div>
        }
      />
      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.span8}`} aria-labelledby="log-title">
          <div className={styles.panelHead}>
            <h2 id="log-title">{date(locale, day, { weekday: 'long', year: undefined })}</h2>
            {kcal ? (
              <span className="num muted">
                {fmt(d.app.today.consumed, { consumed: num(locale, kcal.consumed), target: num(locale, kcal.target) })}
                {log.uncertaintyPct ? ` (${fmt(t.uncertainty, { pct: num(locale, log.uncertaintyPct) })})` : ''}
              </span>
            ) : null}
          </div>
          {kcal ? (
            <Meter value={kcal.consumed ?? 0} max={kcal.target} label={label(locale, 'macros', 'energy')} />
          ) : null}
          {log.meals.map((meal) => {
            const plan = planned?.meals.find((m) => m.slot === meal.slot);
            return (
              <div key={meal.slot} className={styles.meal}>
                <div className={styles.mealHead}>
                  <h3>{label(locale, 'slots', meal.slot)}</h3>
                  <span className="num muted">
                    {kcalText(locale, meal.totals.kcal, show) ??
                      `${num(locale, meal.totals.proteinG)} g ${label(locale, 'macros', 'protein')}`}
                  </span>
                </div>
                {meal.entries.length ? (
                  <ul className={styles.list}>
                    {meal.entries.map((e) => (
                      <li key={e.id}>
                        <div className={styles.listMain}>
                          {e.slug ? (
                            <Link href={itemHref(locale, { kind: e.kind, slug: e.slug })}>{e.name}</Link>
                          ) : (
                            <strong>{e.name}</strong>
                          )}
                          <span className="muted">
                            {' '}
                            · {e.quantity !== 1 ? `${num(locale, e.quantity, 1)} × ` : ''}
                            {e.servingLabel}
                          </span>
                        </div>
                        <span className={styles.footRow}>
                          <span className="num muted">
                            {kcalText(locale, e.nutrients.kcal, show) ?? `${num(locale, e.grams)} g`}
                          </span>
                          <form action={deleteFoodEntry.bind(null, locale, e.id)}>
                            <SubmitButton className="btn btn-ghost btn-sm" pendingLabel={d.common.saving}>
                              {t.delete}
                              <span className="visually-hidden">: {e.name}</span>
                            </SubmitButton>
                          </form>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : plan && planned ? (
                  <div className={styles.footRow}>
                    <span className="muted">
                      {plan.items.map((i) => i.name).join(', ')}
                      {kcalText(locale, plan.totals.kcal, show) ? ` · ${kcalText(locale, plan.totals.kcal, show)}` : ''}
                    </span>
                  </div>
                ) : (
                  <p className="muted">{t.none}</p>
                )}
                {plan && planned && !plan.logged && meal.entries.length === 0 ? (
                  <form
                    action={logPlannedMeal.bind(null, locale, planned.planId, day, meal.slot)}
                    className={styles.actions}
                  >
                    <SubmitButton className="btn btn-primary btn-sm" pendingLabel={d.common.saving}>
                      {t.logPlanned}
                      <span className="visually-hidden">: {label(locale, 'slots', meal.slot)}</span>
                    </SubmitButton>
                  </form>
                ) : null}
              </div>
            );
          })}
        </section>

        <div className={`${styles.span4} ${styles.stack}`}>
          <section className={styles.panel} aria-labelledby="water-title">
            <h2 id="water-title">{t.water}</h2>
            <p className={styles.stat}>
              {num(locale, log.water.ml)}
              <span className="muted"> ml</span>
            </p>
            {log.water.targetMl ? (
              <Meter
                value={log.water.ml}
                max={log.water.targetMl}
                label={fmt(d.app.today.waterOf, {
                  ml: num(locale, log.water.ml),
                  target: num(locale, log.water.targetMl),
                })}
              />
            ) : null}
            {isToday ? (
              <WaterButtons locale={locale} labels={{ add: d.app.today.addWater, pending: d.common.saving }} />
            ) : null}
            {log.water.entries.length ? (
              <ul className={styles.list}>
                {log.water.entries.map((w) => (
                  <li key={w.id}>
                    <span className="num">
                      {num(locale, w.ml)} ml <span className="muted">· {time(locale, w.loggedAt, me.timezone)}</span>
                    </span>
                    <form action={deleteWaterEntry.bind(null, locale, w.id)}>
                      <SubmitButton className="btn btn-ghost btn-sm" pendingLabel={d.common.saving}>
                        {t.delete}
                        <span className="visually-hidden">: {num(locale, w.ml)} ml</span>
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className={styles.panel} aria-labelledby="history-title">
            <h2 id="history-title">{t.history}</h2>
            <table className="table">
              <caption className="visually-hidden">{t.history}</caption>
              <thead>
                <tr>
                  <th scope="col">{d.app.progress.day}</th>
                  <th scope="col">
                    {history.display.showCalorieNumbers ? 'kcal' : label(locale, 'macros', 'protein')}
                  </th>
                  <th scope="col">{t.water}</th>
                </tr>
              </thead>
              <tbody>
                {[...history.days].reverse().map((h) => (
                  <tr key={h.localDate} aria-current={h.localDate === day ? 'date' : undefined}>
                    <th scope="row">
                      <Link href={`?date=${h.localDate}`}>
                        {date(locale, h.localDate, { weekday: 'short', year: undefined, month: undefined })}
                      </Link>
                    </th>
                    <td className="num">
                      {h.entries === 0
                        ? '—'
                        : history.display.showCalorieNumbers
                          ? num(locale, h.totals.kcal)
                          : `${num(locale, h.totals.proteinG)} g`}
                    </td>
                    <td className="num">{h.waterMl ? `${num(locale, h.waterMl / 1000, 1)} L` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </>
  );
}
