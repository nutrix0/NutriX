import Link from 'next/link';
import { data } from '@nutrix/api';
import { PageTitle } from '@/components/app/PageTitle';
import { FeedbackForm, NewTicketForm } from '@/components/app/SupportForms';
import { fmt, getDict } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { dateTime } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import { TICKET_CATEGORIES } from '@/lib/support';
import styles from '@/components/app/app.module.css';
import support from '@/components/app/support.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/help'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.help.title };
}

const pillClass = (status: string) =>
  status === 'pending_user' ? 'pill pill-accent' : status === 'open' ? 'pill pill-primary' : 'pill';

export default async function HelpPage({ params }: PageProps<'/[lang]/app/help'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const h = d.app.help;
  const me = await getMe(locale);
  const tickets = await authed(locale, async (api) => data(await api.GET('/v1/support/tickets')), '/app/help');
  const categories = TICKET_CATEGORIES.map((c) => ({ value: c, label: h.categories[c] }));

  return (
    <>
      <PageTitle title={h.title} lead={h.lead} />
      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="contact-title">
          <div className={styles.panelHead}>
            <h2 id="contact-title">{h.contactTitle}</h2>
          </div>
          <NewTicketForm
            locale={locale}
            categories={categories}
            l={{
              title: h.contactTitle,
              subject: h.subject,
              subjectHelp: h.subjectHelp,
              category: h.category,
              categoryChoose: h.categoryChoose,
              message: h.message,
              messageHelp: h.messageHelp,
              send: h.send,
              pending: h.sending,
            }}
          />
        </section>
        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="tickets-title">
          <div className={styles.panelHead}>
            <h2 id="tickets-title">{h.ticketsTitle}</h2>
          </div>
          {tickets.items.length === 0 ? (
            <p className={styles.empty}>{h.none}</p>
          ) : (
            <ul className={styles.list}>
              {tickets.items.map((t) => (
                <li key={t.id}>
                  <div className={support.ticketRow}>
                    <span className="muted">
                      {fmt(h.number, { number: t.number })} · {h.categories[t.category]}
                    </span>
                    <Link href={localePath(locale, `/app/help/${t.id}`)}>{t.subject}</Link>
                    <span className="muted">
                      {fmt(h.updated, { date: dateTime(locale, t.lastMessageAt, me.timezone) })} ·{' '}
                      {t.awaitingReply ? h.waiting : h.replied}
                    </span>
                  </div>
                  <span className={pillClass(t.status)}>{h.status[t.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={`${styles.panel} ${styles.span12}`} aria-labelledby="feedback-title">
          <div className={styles.panelHead}>
            <h2 id="feedback-title">{h.feedbackTitle}</h2>
            <p className="muted">{h.feedbackLead}</p>
          </div>
          <FeedbackForm
            locale={locale}
            l={{
              title: h.feedbackTitle,
              rating: h.rating,
              star: (n) => fmt(h.star, { n }),
              message: h.feedbackMessage,
              send: h.sendFeedback,
              pending: h.sending,
            }}
          />
        </section>
      </div>
    </>
  );
}
