import { changePassword, updatePreferences } from '@/actions/app';
import { ActionForm, StateError, StateField } from '../forms/ActionForm';
import { SubmitButton } from '../forms/SubmitButton';
import styles from './app.module.css';

export function PreferencesForm({
  locale,
  current,
  l,
}: {
  locale: string;
  current: { locale: string; units: string; timezone: string };
  l: {
    title: string;
    language: string;
    units: string;
    metric: string;
    imperial: string;
    timezone: string;
    timezoneHelp: string;
    save: string;
    pending: string;
  };
}) {
  return (
    <ActionForm action={updatePreferences.bind(null, locale)} ariaLabel={l.title}>
      <div className={styles.formRow}>
        <div className="field">
          <label htmlFor="locale">{l.language}</label>
          <select id="locale" name="locale" defaultValue={current.locale}>
            <option value="en">English</option>
            <option value="hi" lang="hi">
              हिन्दी
            </option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="units">{l.units}</label>
          <select id="units" name="units" defaultValue={current.units}>
            <option value="metric">{l.metric}</option>
            <option value="imperial">{l.imperial}</option>
          </select>
        </div>
      </div>
      <StateField
        id="timezone"
        label={l.timezone}
        help={l.timezoneHelp}
        defaultValue={current.timezone}
        autoComplete="off"
        spellCheck={false}
      />
      <StateError id="locale" />
      <SubmitButton pendingLabel={l.pending}>{l.save}</SubmitButton>
    </ActionForm>
  );
}

export function PasswordForm({
  locale,
  l,
}: {
  locale: string;
  l: { title: string; current: string; next: string; help: string; save: string; pending: string };
}) {
  return (
    <ActionForm action={changePassword.bind(null, locale)} ariaLabel={l.title}>
      <StateField id="currentPassword" label={l.current} type="password" autoComplete="current-password" required />
      <StateField id="newPassword" label={l.next} type="password" autoComplete="new-password" required help={l.help} />
      <SubmitButton pendingLabel={l.pending}>{l.save}</SubmitButton>
    </ActionForm>
  );
}
