'use client';

import { useActionState } from 'react';
import { login } from '@/actions/auth';
import { idle } from '@/lib/form-state';
import { Field } from './Field';
import { FormMessage } from './FormMessage';
import { SubmitButton } from './SubmitButton';

export interface LoginLabels {
  email: string;
  password: string;
  submit: string;
  pending: string;
}

export function LoginForm({ locale, next, labels }: { locale: string; next: string; labels: LoginLabels }) {
  const [state, action] = useActionState(login.bind(null, locale, next), idle);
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
      <Field
        id="password"
        label={labels.password}
        type="password"
        autoComplete="current-password"
        required
        error={state.fields?.password}
      />
      <SubmitButton pendingLabel={labels.pending}>{labels.submit}</SubmitButton>
    </form>
  );
}
