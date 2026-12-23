import Link from 'next/link';
import { data } from '@nutrix/api';
import { PageTitle } from '@/components/app/PageTitle';
import { getDict, label } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { num } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { orNone } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/meals/shopping'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.meals.shopping };
}

const amount = (locale: Locale, grams: number) =>
  grams >= 1000 ? `${num(locale, grams / 1000, 1)} kg` : `${num(locale, Math.ceil(grams / 10) * 10)} g`;

export default async function ShoppingPage({ params }: PageProps<'/[lang]/app/meals/shopping'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.meals;
  const list = await authed(
    locale,
    (api) =>
      orNone(async () => {
        const plan = data(await api.GET('/v1/meal-plans/current'));
        return data(await api.GET('/v1/meal-plans/{id}/shopping-list', { params: { path: { id: plan.id } } }));
      }),
    '/app/meals/shopping',
  );
  return (
    <>
      <PageTitle
        title={t.shopping}
        lead={t.shoppingLead}
        actions={
          <Link href={localePath(locale, '/app/meals')} className="btn btn-secondary btn-sm">
            {t.title}
          </Link>
        }
      />
      {!list || list.groups.length === 0 ? (
        <p className={styles.empty}>{list ? t.shoppingNone : t.none}</p>
      ) : (
        <div className={styles.grid}>
          {list.groups.map((g) => (
            <section
              key={g.category}
              className={`${styles.panel} ${styles.span4}`}
              aria-labelledby={`cat-${g.category}`}
            >
              <h2 id={`cat-${g.category}`}>{label(locale, 'categories', g.category)}</h2>
              <ul className={styles.list}>
                {g.items.map((i) => (
                  <li key={i.foodId}>
                    <Link href={localePath(locale, `/foods/${i.slug}`)}>{i.name}</Link>
                    <span className="num muted">{amount(locale, i.grams)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
