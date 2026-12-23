import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import { PageTitle } from '@/components/app/PageTitle';
import { ReplyForm } from '@/components/app/SupportForms';
import { fmt, getDict } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { dateTime } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import { canReply } from '@/lib/support';
import styles from '@/components/app/app.module.css';
import support from '@/components/app/support.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/help/[id]'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.help.title };
}

export default async function TicketPage({ params, searchParams }: PageProps<'/[lang]/app/help/[id]'>) {
  const { lang, id } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const h = d.app.help;
  const me = await getMe(locale);
  const ticket = await authed(
    locale,
    async (api) => {
      try {
        return data(await api.GET('/v1/support/tickets/{id}', { params: { path: { id } } }));
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
        throw err;
      }
    },
    `/app/help/${id}`,
  );
  if (!ticket) notFound();
  const sent = typeof sp.sent === 'string' && /^\d+$/.test(sp.sent) ? sp.sent : null;

  return (
    <>
      <PageTitle
        overline={h.categories[ticket.category]}
        title={ticket.subject}
        lead={`${fmt(h.threadTitle, { number: ticket.number })} · ${h.status[ticket.status]}`}
        actions={
          <Link href={localePath(locale, '/app/help')} className="btn btn-secondary btn-sm">
            {h.back}
          </Link>
        }
      />
      {sent ? (
        <div className="notice notice-success" role="status">
          <p>{fmt(h.sent, { number: sent })}</p>
        </div>
      ) : null}
      <section className={styles.panel} aria-label={fmt(h.threadTitle, { number: ticket.number })}>
        <ol className={support.thread}>
          {ticket.messages.map((m) => (
            <li key={m.id} className={support.message} data-author={m.author}>
              <span className={support.meta}>
                {m.author === 'staff' ? h.staff : h.you} · {dateTime(locale, m.at, me.timezone)}
              </span>
              <p>{m.body}</p>
            </li>
          ))}
        </ol>
        {ticket.status === 'resolved' ? (
          <div className="notice" role="note">
            <p>{h.resolved}</p>
          </div>
        ) : null}
        {canReply(ticket.status) ? (
          <ReplyForm
            locale={locale}
            ticketId={ticket.id}
            l={{ reply: h.reply, send: h.sendReply, pending: h.sending }}
          />
        ) : (
          <div className="notice" role="note">
            <p>{h.closed}</p>
          </div>
        )}
      </section>
    </>
  );
}
