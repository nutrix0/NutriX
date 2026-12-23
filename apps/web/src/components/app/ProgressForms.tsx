import { logSleep, logSteps, logWeight } from '@/actions/app';
import { ActionForm, StateError, StateField } from '../forms/ActionForm';
import { SubmitButton } from '../forms/SubmitButton';
import styles from './app.module.css';

interface Common {
  locale: string;
  today: string;
  labels: { date: string; save: string; pending: string };
}

export function WeightForm({
  locale,
  today,
  labels,
  l,
}: Common & { l: { title: string; weight: string; waist: string } }) {
  return (
    <ActionForm action={logWeight.bind(null, locale)} ariaLabel={l.title}>
      <div className={styles.formRow}>
        <StateField id="weightKg" label={l.weight} inputMode="decimal" required autoComplete="off" />
        <StateField id="waistCm" label={l.waist} inputMode="decimal" autoComplete="off" />
        <StateField id="date" label={labels.date} type="date" max={today} defaultValue={today} />
        <SubmitButton pendingLabel={labels.pending}>{labels.save}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function SleepForm({
  locale,
  today,
  labels,
  l,
}: Common & { l: { title: string; hours: string; quality: string } }) {
  return (
    <ActionForm action={logSleep.bind(null, locale)} ariaLabel={l.title}>
      <div className={styles.formRow}>
        <StateField id="hours" label={l.hours} inputMode="decimal" required autoComplete="off" />
        <div className="field">
          <label htmlFor="quality">{l.quality}</label>
          <select id="quality" name="quality" defaultValue="" aria-describedby="quality-error">
            <option value="">—</option>
            {[1, 2, 3, 4, 5].map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
          <StateError id="quality" />
        </div>
        <StateField id="date" label={labels.date} type="date" max={today} defaultValue={today} />
        <SubmitButton pendingLabel={labels.pending}>{labels.save}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function StepsForm({ locale, today, labels, l }: Common & { l: { title: string; count: string } }) {
  return (
    <ActionForm action={logSteps.bind(null, locale)} ariaLabel={l.title}>
      <div className={styles.formRow}>
        <StateField id="count" label={l.count} inputMode="numeric" required autoComplete="off" />
        <StateField id="date" label={labels.date} type="date" max={today} defaultValue={today} />
        <SubmitButton pendingLabel={labels.pending}>{labels.save}</SubmitButton>
      </div>
    </ActionForm>
  );
}
