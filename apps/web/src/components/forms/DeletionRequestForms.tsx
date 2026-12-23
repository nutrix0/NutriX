'use client';

import { useActionState } from 'react';
import { confirmPublicDeletion, requestPublicDeletion } from '@/actions/privacy';
import { idle } from '@/lib/form-state';
import { Field } from './Field';
import { FormMessage } from './FormMessage';
import { SubmitButton } from './SubmitButton';

export function PublicDeletionForm({
  locale,
  l,
}: {
  locale: string;
  l: { email: string; submit: string; pending: string };
}) {
  const [state, action] = useActionState(requestPublicDeletion.bind(null, locale), idle);
  if (state.status === 'success') return <FormMessage state={state} />;
  return (
    <form action={action} noValidate>
      <FormMessage state={state} />
      <Field
        id="email"
        label={l.email}
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <SubmitButton pendingLabel={l.pending}>{l.submit}</SubmitButton>
    </form>
  );
}

export function ConfirmDeletionForm({
  locale,
  token,
  l,
}: {
  locale: string;
  token: string;
  l: { submit: string; pending: string; confirmed: string };
}) {
  const [state, action] = useActionState(confirmPublicDeletion.bind(null, locale), idle);
  if (state.status === 'success') {
    const when = state.values?.scheduledFor
      ? new Date(state.values.scheduledFor).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '';
    return (
      <p className="notice notice-success" role="status">
        {l.confirmed.replace('{date}', when)}
      </p>
    );
  }
  return (
    <form action={action}>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <SubmitButton className="btn btn-danger" pendingLabel={l.pending}>
        {l.submit}
      </SubmitButton>
    </form>
  );
}
