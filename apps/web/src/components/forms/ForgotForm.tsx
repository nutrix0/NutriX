'use client';

import { useActionState } from 'react';
import { forgotPassword } from '@/actions/auth';
import { idle } from '@/lib/form-state';
import { Field } from './Field';
import { FormMessage } from './FormMessage';
import { SubmitButton } from './SubmitButton';

export function ForgotForm({
  locale,
  labels,
}: {
  locale: string;
  labels: { email: string; submit: string; pending: string };
}) {
  const [state, action] = useActionState(forgotPassword.bind(null, locale), idle);
  return (
    <form action={action} noValidate>
      <FormMessage state={state} />
      <Field
        id="email"
        label={labels.email}
        type="email"
        autoComplete="username"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <SubmitButton pendingLabel={labels.pending}>{labels.submit}</SubmitButton>
    </form>
  );
}
