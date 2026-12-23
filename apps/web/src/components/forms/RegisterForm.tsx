'use client';

import { useActionState, useSyncExternalStore } from 'react';
import { register } from '@/actions/auth';
import { idle } from '@/lib/form-state';
import { Field } from './Field';
import { FormMessage } from './FormMessage';
import { SubmitButton } from './SubmitButton';

export interface RegisterLabels {
  email: string;
  password: string;
  passwordHelp: string;
  dob: string;
  dobHelp: string;
  day: string;
  month: string;
  year: string;
  consent: string;
  submit: string;
  pending: string;
}

const noop = () => () => {};
/** The browser's time zone, so day boundaries and reminders match the person's clock. */
const useTimeZone = () =>
  useSyncExternalStore(
    noop,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => 'Asia/Kolkata',
  );

export function RegisterForm({
  locale,
  labels,
  termsVersion,
  privacyNoticeVersion,
  consentLinks,
}: {
  locale: string;
  labels: RegisterLabels;
  termsVersion: string;
  privacyNoticeVersion: string;
  consentLinks: React.ReactNode;
}) {
  const [state, action] = useActionState(register.bind(null, locale), idle);
  const timeZone = useTimeZone();
  const v = state.values ?? {};
  return (
    <form action={action} noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="termsVersion" value={termsVersion} />
      <input type="hidden" name="privacyNoticeVersion" value={privacyNoticeVersion} />
      <input type="hidden" name="timezone" value={timeZone} />
      <Field
        id="email"
        label={labels.email}
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={v.email}
        error={state.fields?.email}
      />
      <Field
        id="password"
        label={labels.password}
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        help={labels.passwordHelp}
        error={state.fields?.password}
      />
      <fieldset className="field dob-fieldset" aria-describedby="dob-help">
        <legend>{labels.dob}</legend>
        <div className="dob">
          <label>
            <span className="visually-hidden">{labels.day}</span>
            <input
              name="day"
              inputMode="numeric"
              autoComplete="bday-day"
              placeholder="DD"
              maxLength={2}
              defaultValue={v.day}
              aria-invalid={state.fields?.dob ? true : undefined}
              aria-label={labels.day}
            />
          </label>
          <label>
            <span className="visually-hidden">{labels.month}</span>
            <input
              name="month"
              inputMode="numeric"
              autoComplete="bday-month"
              placeholder="MM"
              maxLength={2}
              defaultValue={v.month}
              aria-invalid={state.fields?.dob ? true : undefined}
              aria-label={labels.month}
            />
          </label>
          <label>
            <span className="visually-hidden">{labels.year}</span>
            <input
              name="year"
              inputMode="numeric"
              autoComplete="bday-year"
              placeholder="YYYY"
              maxLength={4}
              defaultValue={v.year}
              aria-invalid={state.fields?.dob ? true : undefined}
              aria-label={labels.year}
            />
          </label>
        </div>
        <span id="dob-help" className="help">
          {labels.dobHelp}
        </span>
        {state.fields?.dob ? <span className="error">{state.fields.dob}</span> : null}
      </fieldset>
      <div className="check">
        <input
          id="consent"
          name="consent"
          type="checkbox"
          aria-invalid={state.fields?.consent ? true : undefined}
          aria-describedby={state.fields?.consent ? 'consent-error' : undefined}
        />
        <label htmlFor="consent">{labels.consent}</label>
      </div>
      {state.fields?.consent ? (
        <p id="consent-error" className="error-text">
          {state.fields.consent}
        </p>
      ) : null}
      {consentLinks}
      <SubmitButton pendingLabel={labels.pending}>{labels.submit}</SubmitButton>
    </form>
  );
}
