'use client';

import Link from 'next/link';
import { useState, useTransition, type FormEvent } from 'react';
import { acceptInviteAction } from '@/actions/auth';
import type { ActionResult } from '@/lib/action-result';

/** Sets a password for an invited staff member; then they sign in and set up their authenticator. */
export function InviteForm({ token }: { token: string }) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const done = result?.status === 'success' ? (result.data as { email: string; role: string }) : null;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    start(async () => setResult(await acceptInviteAction(form)));
  };

  if (done) {
    return (
      <div className="auth-card">
        <span className="eyebrow">Invitation accepted</span>
        <h2>You’re in, as {done.role.replace('_', ' ')}</h2>
        <p className="muted">
          Sign in with {done.email} and your new password. You’ll then set up your authenticator app.
        </p>
        <Link className="btn" href="/login">
          Sign in
        </Link>
      </div>
    );
  }
  const f = result?.fields ?? {};
  return (
    <form className="auth-card" onSubmit={submit} noValidate aria-busy={pending}>
      <div>
        <span className="eyebrow">Staff invitation</span>
        <h2 style={{ marginTop: 6 }}>Set your password</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          If you already have a NutriX account with this email, this becomes its password too.
        </p>
      </div>
      {result?.status === 'error' ? (
        <div className="notice danger" role="alert">
          {result.message}
        </div>
      ) : null}
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
          aria-invalid={f.password ? true : undefined}
        />
        <span className="help">At least 12 characters.</span>
        {f.password ? <p className="error-text">{f.password}</p> : null}
      </div>
      <div className="field">
        <label htmlFor="confirmPassword">Repeat it</label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={f.confirmPassword ? true : undefined}
        />
        {f.confirmPassword ? <p className="error-text">{f.confirmPassword}</p> : null}
      </div>
      <div className="field">
        <label htmlFor="dob">Date of birth (only if you don’t have a NutriX account yet)</label>
        <input id="dob" name="dob" type="date" />
        {f.dob ? <p className="error-text">{f.dob}</p> : null}
      </div>
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Accept invitation'}
      </button>
    </form>
  );
}
