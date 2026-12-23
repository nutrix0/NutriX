'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { resetPassword } from '@/actions/auth';
import { idle } from '@/lib/form-state';
import { Field } from './Field';
import { FormMessage } from './FormMessage';
import { SubmitButton } from './SubmitButton';

export function ResetForm({
  locale,
  email,
  loginHref,
  labels,
}: {
  locale: string;
  email: string;
  loginHref: string;
  labels: {
    email: string;
    code: string;
    newPassword: string;
    passwordHelp: string;
    submit: string;
    pending: string;
    toLogin: string;
  };
}) {
  const [state, action] = useActionState(resetPassword.bind(null, locale), idle);
  if (state.status === 'success') {
    return (
      <div>
        <FormMessage state={state} />
        <Link href={loginHref} className="btn btn-primary">
          {labels.toLogin}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} noValidate>
      <FormMessage state={state} />
      <Field
        id="email"
        label={labels.email}
        type="email"
        autoComplete="username"
        required
        defaultValue={state.values?.email ?? email}
        error={state.fields?.email}
      />
      <Field
        id="code"
        label={labels.code}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        required
        defaultValue={state.values?.code}
        error={state.fields?.code}
      />
      <Field
        id="newPassword"
        label={labels.newPassword}
        type="password"
        autoComplete="new-password"
        required
        help={labels.passwordHelp}
        error={state.fields?.newPassword}
      />
      <SubmitButton pendingLabel={labels.pending}>{labels.submit}</SubmitButton>
    </form>
  );
}
