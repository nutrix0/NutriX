import Link from 'next/link';
import { data } from '@nutrix/api';
import { markAllRead, markRead } from '@/actions/app';
import { PageTitle } from '@/components/app/PageTitle';
import { SubmitButton } from '@/components/forms/SubmitButton';
import { getDict } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { dateTime } from '@/lib/format';
import { webPathFor } from '@/lib/deep-links';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/inbox'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.inbox.title };
}

export default async function InboxPage({ params, searchParams }: PageProps<'/[lang]/app/inbox'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.inbox;
  const me = await getMe(locale);
  const cursor = typeof sp.cursor === 'string' ? sp.cursor : undefined;
  const inbox = await authed(
    locale,
    async (api) => data(await api.GET('/v1/notifications', { params: { query: { limit: 30, cursor } } })),
    '/app/inbox',
  );
  return (
    <>
      <PageTitle
        title={t.title}
        lead={t.settings}
        actions={
          inbox.unreadCount ? (
            <form action={markAllRead.bind(null, locale)}>
              <SubmitButton className="btn btn-secondary btn-sm" pendingLabel={d.common.saving}>
                {t.markAll}
              </SubmitButton>
            </form>
          ) : null
        }
      />
      <section className={styles.panel} aria-label={t.title}>
        {inbox.items.length === 0 ? (
          <p className={styles.empty}>{t.none}</p>
        ) : (
          <ul className={styles.list}>
            {inbox.items.map((n) => {
              const href = webPathFor(n.link);
              return (
                <li key={n.id}>
                  <div className={styles.listMain}>
                    <strong className={n.read ? undefined : styles.unread}>
                      {!n.read ? (
                        <>
                          <span className={styles.dot} aria-hidden="true" />
                          <span className="visually-hidden">{t.unread}: </span>
                        </>
                      ) : null}
                      {href ? <Link href={localePath(locale, href)}>{n.title}</Link> : n.title}
                    </strong>
                    <span>{n.body}</span>
                    <span className="muted"> · {dateTime(locale, n.createdAt, me.timezone)}</span>
                  </div>
                  {!n.read ? (
                    <form action={markRead.bind(null, locale, n.id)}>
                      <SubmitButton className="btn btn-ghost btn-sm" pendingLabel={d.common.saving}>
                        {t.markRead}
                        <span className="visually-hidden">: {n.title}</span>
                      </SubmitButton>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {inbox.nextCursor ? (
          <div className={styles.actions}>
            <Link href={`?cursor=${encodeURIComponent(inbox.nextCursor)}`} className="btn btn-secondary btn-sm">
              {d.common.next}
            </Link>
          </div>
        ) : null}
      </section>
    </>
  );
}
