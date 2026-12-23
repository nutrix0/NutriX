'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from 'react';
import { stepUpAction } from '@/actions/session';
import { idle, type ActionResult } from '@/lib/action-result';

const ResultContext = createContext<ActionResult>(idle);

/** The last result of the surrounding AdminForm (for field errors and returned data). */
export const useFormResult = () => useContext(ResultContext);

/**
 * A form bound to a server action, for every audited write in the dashboard:
 *
 * - optional confirmation before it runs;
 * - when the API wants a fresh authenticator code (403 STEP_UP_REQUIRED), asks for it in a dialog
 *   and then retries the same submission, so the person doesn't fill the form twice;
 * - when the admin session has ended, goes to sign-in and back;
 * - on success refreshes the page data (or navigates to `redirect`).
 */
export function AdminForm({
  action,
  children,
  confirm,
  className,
  resetOnSuccess = false,
  ariaLabel,
  showSuccess = true,
}: {
  action: (form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  confirm?: string;
  className?: string;
  resetOnSuccess?: boolean;
  ariaLabel?: string;
  showSuccess?: boolean;
}) {
  const router = useRouter();
  const path = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<ActionResult>(idle);
  const [pending, start] = useTransition();
  const [retry, setRetry] = useState<FormData | null>(null);

  const run = (form: FormData) =>
    start(async () => {
      const r = await action(form);
      if (r.status === 'stepUp') {
        setRetry(form);
        setResult(idle);
        return;
      }
      if (r.status === 'signedOut') {
        router.push(`/session-ended?reason=${r.reason ?? 'signed_out'}&next=${encodeURIComponent(path)}`);
        return;
      }
      setResult(r);
      if (r.status === 'success') {
        if (resetOnSuccess) formRef.current?.reset();
        if (r.redirect) router.push(r.redirect);
        else router.refresh();
      }
    });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    if (confirm && !window.confirm(confirm)) return;
    run(new FormData(e.currentTarget));
  };

  return (
    <ResultContext.Provider value={result}>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        className={className}
        noValidate
        aria-label={ariaLabel}
        aria-busy={pending}
      >
        <FormMessage result={result} showSuccess={showSuccess} />
        <fieldset disabled={pending} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'contents' }}>
          {children}
        </fieldset>
      </form>
      {retry ? (
        <StepUpDialog
          onCancel={() => setRetry(null)}
          onVerified={() => {
            const form = retry;
            setRetry(null);
            run(form);
          }}
        />
      ) : null}
    </ResultContext.Provider>
  );
}

function FormMessage({ result, showSuccess }: { result: ActionResult; showSuccess: boolean }) {
  if (result.status === 'error') {
    return (
      <div className="notice danger" role="alert" style={{ marginBottom: 10 }}>
        {result.message ?? 'That didn’t work.'}
      </div>
    );
  }
  if (result.status === 'success' && showSuccess && result.message) {
    return (
      <div className="notice success" role="status" style={{ marginBottom: 10 }}>
        {result.message}
      </div>
    );
  }
  return null;
}

/** Error text for a field, from the surrounding form's last result. */
export function FieldError({ name }: { name: string }) {
  const r = useFormResult();
  const msg = r.fields?.[name];
  return msg ? (
    <p className="error-text" id={`${name}-error`}>
      {msg}
    </p>
  ) : null;
}

/** Shows children only after the form succeeded. */
export function OnSuccess({ children }: { children: ReactNode }) {
  return useFormResult().status === 'success' ? <>{children}</> : null;
}

/** Submit button that reflects the pending state. */
export function Submit({
  children,
  variant = 'btn',
  small,
}: {
  children: ReactNode;
  variant?: 'btn' | 'btn-secondary' | 'btn-danger' | 'btn-ghost';
  small?: boolean;
}) {
  return (
    <button type="submit" className={`${variant}${small ? ' btn-sm' : ''}`}>
      {children}
    </button>
  );
}

/** Asks for a fresh authenticator (or recovery) code, then lets the caller retry. */
export function StepUpDialog({ onVerified, onCancel }: { onVerified: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    start(async () => {
      const r = await stepUpAction(form);
      if (r.status === 'success') {
        ref.current?.close();
        onVerified();
      } else setError(r.message ?? 'That code didn’t work.');
    });
  };
  return (
    <dialog ref={ref} className="modal" aria-labelledby="stepup-title" onCancel={onCancel}>
      <form onSubmit={submit} className="stack-sm" noValidate>
        <h2 id="stepup-title">Confirm it’s you</h2>
        <p className="muted">
          This action needs a fresh code from your authenticator app. It stays confirmed for 5 minutes.
        </p>
        {error ? (
          <div className="notice danger" role="alert">
            {error}
          </div>
        ) : null}
        {useRecovery ? (
          <div className="field">
            <label htmlFor="stepup-recovery">Recovery code</label>
            <input id="stepup-recovery" name="recoveryCode" autoComplete="off" autoFocus required />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="stepup-code">6-digit code</label>
            <input
              id="stepup-code"
              name="code"
              className="code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              autoFocus
              required
            />
          </div>
        )}
        <div className="actions">
          <button type="submit" className="btn" disabled={pending}>
            {pending ? 'Checking…' : 'Confirm'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              ref.current?.close();
              onCancel();
            }}
          >
            Cancel
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => setUseRecovery((v) => !v)}>
            {useRecovery ? 'Use the app code' : 'Use a recovery code'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** The reason field every audited write needs. */
export function ReasonField({
  name = 'reason',
  label = 'Reason (for the audit log)',
  placeholder,
}: {
  id?: string;
  name?: string;
  label?: string;
  placeholder?: string;
}) {
  const r = useFormResult();
  const id = useId();
  const err = r.fields?.[name];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        required
        minLength={3}
        maxLength={500}
        placeholder={placeholder}
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? `${id}-error` : undefined}
      />
      {err ? (
        <p className="error-text" id={`${id}-error`}>
          {err}
        </p>
      ) : null}
    </div>
  );
}
