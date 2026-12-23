'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition, type FormEvent } from 'react';
import {
  changePasswordAction,
  signInAction,
  startEnrolmentAction,
  verifyCodeAction,
  type SignInStep,
} from '@/actions/auth';
import type { ActionResult } from '@/lib/action-result';

type Step = 'credentials' | SignInStep | 'recovery';

/**
 * Staff sign-in, one step at a time: password → (new password) → (authenticator setup) → code →
 * (recovery codes, shown once). The challenge token lives in an httpOnly cookie between steps.
 */
export function SignInFlow({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('credentials');
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [enrolment, setEnrolment] = useState<{ svg: string; secret: string } | null>(null);
  const [codes, setCodes] = useState<{ list: string[]; next: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [useRecovery, setUseRecovery] = useState(false);

  const handle = (r: ActionResult, onOk: (data: Record<string, unknown>) => void) => {
    setFields(r.fields ?? {});
    if (r.status === 'success') {
      setError(null);
      onOk((r.data ?? {}) as Record<string, unknown>);
    } else {
      setError(r.message ?? 'That didn’t work.');
      if ((r.data as { restart?: boolean } | undefined)?.restart) setStep('credentials');
    }
  };

  const goTo = (data: Record<string, unknown>) => setStep(data.step as SignInStep);

  useEffect(() => {
    if (step !== 'enrol' || enrolment) return;
    let live = true;
    void startEnrolmentAction().then((r) => {
      if (!live) return;
      handle(r, (d) => setEnrolment(d as { svg: string; secret: string }));
    });
    return () => {
      live = false;
    };
  }, [step, enrolment]);

  const submit =
    (action: (f: FormData) => Promise<ActionResult>, onOk: (d: Record<string, unknown>) => void) =>
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      start(async () => handle(await action(form), onOk));
    };

  const afterVerify = (d: Record<string, unknown>) => {
    const list = d.recoveryCodes as string[] | null;
    if (list?.length) {
      setCodes({ list, next: d.next as string });
      setStep('recovery');
    } else {
      router.replace(d.next as string);
      router.refresh();
    }
  };

  const err = error ? (
    <div className="notice danger" role="alert">
      {error}
    </div>
  ) : null;
  const fieldErr = (name: string) => (fields[name] ? <p className="error-text">{fields[name]}</p> : null);

  // Each step's form has its own key: React would otherwise reuse the previous step's inputs,
  // carrying typed values (the email, the temporary password) into the next form.
  if (step === 'credentials') {
    return (
      <form
        key="credentials"
        className="auth-card"
        onSubmit={submit(signInAction, goTo)}
        noValidate
        aria-busy={pending}
      >
        <div>
          <span className="eyebrow">Staff sign-in</span>
          <h2 style={{ marginTop: 6 }}>Sign in to the dashboard</h2>
        </div>
        {err}
        <div className="field">
          <label htmlFor="email">Work email</label>
          <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? 'Checking…' : 'Continue'}
        </button>
        <p className="muted small">
          Next you’ll confirm with a code from your authenticator app. Every staff account needs one.
        </p>
      </form>
    );
  }

  if (step === 'password') {
    return (
      <form
        key="password"
        className="auth-card"
        onSubmit={submit(changePasswordAction, goTo)}
        noValidate
        aria-busy={pending}
      >
        <div>
          <span className="eyebrow">Step 1 of 3</span>
          <h2 style={{ marginTop: 6 }}>Choose your own password</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            You signed in with a temporary password. Pick a new one: at least 12 characters, not used anywhere else.
          </p>
        </div>
        {err}
        <div className="field">
          <label htmlFor="newPassword">New password</label>
          <input
            id="newPassword"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
            autoFocus
            aria-invalid={fields.newPassword ? true : undefined}
          />
          {fieldErr('newPassword')}
        </div>
        <div className="field">
          <label htmlFor="confirmPassword">Repeat it</label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            aria-invalid={fields.confirmPassword ? true : undefined}
          />
          {fieldErr('confirmPassword')}
        </div>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save and continue'}
        </button>
      </form>
    );
  }

  if (step === 'enrol') {
    return (
      <form
        key="enrol"
        className="auth-card"
        onSubmit={submit(verifyCodeAction, afterVerify)}
        noValidate
        aria-busy={pending}
      >
        <div>
          <span className="eyebrow">Set up two-step sign-in</span>
          <h2 style={{ marginTop: 6 }}>Scan this with your authenticator app</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            Google Authenticator, Microsoft Authenticator, 1Password or any TOTP app works. Then type the 6-digit code
            it shows.
          </p>
        </div>
        {err}
        {enrolment ? (
          <>
            <div
              className="qr"
              role="img"
              aria-label="QR code for your authenticator app"
              dangerouslySetInnerHTML={{ __html: enrolment.svg }}
            />
            <details>
              <summary className="small">Can’t scan? Enter this key instead</summary>
              <p className="mono" style={{ marginTop: 6, wordBreak: 'break-all' }}>
                {enrolment.secret}
              </p>
            </details>
          </>
        ) : (
          <p className="muted">Preparing your code…</p>
        )}
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label htmlFor="code">6-digit code</label>
          <input
            id="code"
            name="code"
            className="code-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            aria-invalid={fields.code ? true : undefined}
          />
          {fieldErr('code')}
        </div>
        <button className="btn" type="submit" disabled={pending || !enrolment}>
          {pending ? 'Checking…' : 'Confirm and sign in'}
        </button>
      </form>
    );
  }

  if (step === 'code') {
    return (
      <form
        key="code"
        className="auth-card"
        onSubmit={submit(verifyCodeAction, afterVerify)}
        noValidate
        aria-busy={pending}
      >
        <div>
          <span className="eyebrow">Two-step sign-in</span>
          <h2 style={{ marginTop: 6 }}>{useRecovery ? 'Use a recovery code' : 'Enter your code'}</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            {useRecovery
              ? 'Each recovery code works once. After signing in, make new ones under My account if you’re running low.'
              : 'Open your authenticator app and type the current 6-digit code for NutriX.'}
          </p>
        </div>
        {err}
        <input type="hidden" name="next" value={next} />
        {useRecovery ? (
          <div className="field">
            <label htmlFor="recoveryCode">Recovery code</label>
            <input id="recoveryCode" name="recoveryCode" autoComplete="off" required autoFocus className="mono" />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="code">6-digit code</label>
            <input
              id="code"
              name="code"
              className="code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              autoFocus
              aria-invalid={fields.code ? true : undefined}
            />
            {fieldErr('code')}
          </div>
        )}
        <button className="btn" type="submit" disabled={pending}>
          {pending ? 'Checking…' : 'Sign in'}
        </button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setUseRecovery((v) => !v)}>
          {useRecovery ? 'Use the authenticator app instead' : 'Lost your phone? Use a recovery code'}
        </button>
      </form>
    );
  }

  // Recovery codes, shown once.
  return (
    <div className="auth-card">
      <div>
        <span className="eyebrow">Save these now</span>
        <h2 style={{ marginTop: 6 }}>Your recovery codes</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          If you lose your phone, each of these signs you in once. Keep them in a password manager. They won’t be shown
          again.
        </p>
      </div>
      <div className="codes" aria-label="Recovery codes">
        {codes?.list.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <label className="check">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        I’ve saved these codes somewhere safe
      </label>
      <button
        className="btn"
        type="button"
        disabled={!saved}
        onClick={() => {
          router.replace(codes?.next ?? '/');
          router.refresh();
        }}
      >
        Continue to the dashboard
      </button>
    </div>
  );
}
