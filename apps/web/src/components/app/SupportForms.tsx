import { createTicket, replyToTicket, sendFeedback } from '@/actions/support';
import { ActionForm, StateError, StateField, StateSelect, StateTextarea } from '../forms/ActionForm';
import { SubmitButton } from '../forms/SubmitButton';
import { SUPPORT_LIMITS } from '@/lib/support';
import styles from './support.module.css';

export function NewTicketForm({
  locale,
  categories,
  l,
}: {
  locale: string;
  categories: readonly { value: string; label: string }[];
  l: {
    title: string;
    subject: string;
    subjectHelp: string;
    category: string;
    categoryChoose: string;
    message: string;
    messageHelp: string;
    send: string;
    pending: string;
  };
}) {
  return (
    <ActionForm action={createTicket.bind(null, locale)} ariaLabel={l.title}>
      <StateField
        id="subject"
        label={l.subject}
        help={l.subjectHelp}
        required
        minLength={SUPPORT_LIMITS.subjectMin}
        maxLength={SUPPORT_LIMITS.subjectMax}
        autoComplete="off"
      />
      <StateSelect id="category" label={l.category} options={categories} placeholder={l.categoryChoose} required />
      <StateTextarea
        id="message"
        label={l.message}
        help={l.messageHelp}
        required
        rows={6}
        maxLength={SUPPORT_LIMITS.messageMax}
      />
      <SubmitButton pendingLabel={l.pending}>{l.send}</SubmitButton>
    </ActionForm>
  );
}

export function ReplyForm({
  locale,
  ticketId,
  l,
}: {
  locale: string;
  ticketId: string;
  l: { reply: string; send: string; pending: string };
}) {
  return (
    <ActionForm action={replyToTicket.bind(null, locale, ticketId)} ariaLabel={l.reply}>
      <StateTextarea id="message" label={l.reply} required rows={4} maxLength={SUPPORT_LIMITS.messageMax} />
      <SubmitButton pendingLabel={l.pending}>{l.send}</SubmitButton>
    </ActionForm>
  );
}

export function FeedbackForm({
  locale,
  l,
}: {
  locale: string;
  l: { title: string; rating: string; star: (n: number) => string; message: string; send: string; pending: string };
}) {
  return (
    <ActionForm action={sendFeedback.bind(null, locale)} ariaLabel={l.title}>
      <fieldset className={styles.stars} aria-describedby="rating-error">
        <legend>{l.rating}</legend>
        <div className={styles.starRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={styles.star}>
              <input type="radio" name="rating" value={n} aria-label={l.star(n)} />
              <span aria-hidden="true">{'★'.repeat(n)}</span>
            </label>
          ))}
        </div>
        <StateError id="rating" />
      </fieldset>
      <StateTextarea id="message" label={l.message} rows={3} maxLength={SUPPORT_LIMITS.feedbackMax} />
      <SubmitButton pendingLabel={l.pending}>{l.send}</SubmitButton>
    </ActionForm>
  );
}
