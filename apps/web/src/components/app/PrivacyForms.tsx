'use client';

import { useActionState, useState } from 'react';
import { requestDeletion, sendDeletionCode, setConsent } from '@/actions/privacy';
import { idle } from '@/lib/form-state';
import { ActionForm, StateError, StateField } from '../forms/ActionForm';
import { ConfirmButton } from '../forms/ConfirmButton';
import { FormMessage } from '../forms/FormMessage';
import { SubmitButton } from '../forms/SubmitButton';
import styles from './app.module.css';

export function ConsentToggle({
  locale,
  purpose,
  granted,
  noticeVersion,
  confirmText,
  l,
}: {
  locale: string;
  purpose: string;
  granted: boolean;
  noticeVersion: string;
  confirmText: string;
  l: { grant: string; withdraw: string; pending: string; title: string };
}) {
  return (
    <ActionForm action={setConsent.bind(null, locale)} messageFirst={false} ariaLabel={l.title}>
      <input type="hidden" name="purpose" value={purpose} />
      <input type="hidden" name="noticeVersion" value={noticeVersion} />
      <input type="hidden" name="granted" value={granted ? 'false' : 'true'} />
      {granted ? (
        <ConfirmButton confirm={confirmText} pendingLabel={l.pending} className="btn btn-secondary btn-sm">
          {l.withdraw}
          <span className="visually-hidden">: {l.title}</span>
        </ConfirmButton>
      ) : (
        <SubmitButton className="btn btn-primary btn-sm" pendingLabel={l.pending}>
          {l.grant}
          <span className="visually-hidden">: {l.title}</span>
        </SubmitButton>
      )}
    </ActionForm>
  );
}

export interface DeletionLabels {
  password: string;
  code: string;
  sendCode: string;
  useCode: string;
  usePassword: string;
  confirm: string;
  submit: string;
  pending: string;
  finalConfirm: string;
}

/** Re-authenticates (password, or an emailed code for Google-only accounts) and schedules deletion. */
export function DeletionForm({ locale, hasPassword, l }: { locale: string; hasPassword: boolean; l: DeletionLabels }) {
  const [method, setMethod] = useState<'password' | 'code'>(hasPassword ? 'password' : 'code');
  const [codeState, codeAction] = useActionState(sendDeletionCode.bind(null, locale), idle);
  return (
    <div className={styles.stack}>
      {method === 'code' ? (
        <form action={codeAction}>
          <FormMessage state={codeState} />
          <SubmitButton className="btn btn-secondary btn-sm" pendingLabel={l.pending}>
            {l.sendCode}
          </SubmitButton>
        </form>
      ) : null}
      <ActionForm action={requestDeletion.bind(null, locale)}>
        <input type="hidden" name="method" value={method} />
        {method === 'password' ? (
          <StateField required id="password" label={l.password} type="password" autoComplete="current-password" />
        ) : (
          <StateField
            required
            id="code"
            label={l.code}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
          />
        )}
        <div className="check">
          <input id="confirm" name="confirm" type="checkbox" aria-describedby="confirm-error" />
          <label htmlFor="confirm">{l.confirm}</label>
        </div>
        <StateError id="confirm" />
        <div className={styles.actions}>
          <ConfirmButton confirm={l.finalConfirm} pendingLabel={l.pending} className="btn btn-danger">
            {l.submit}
          </ConfirmButton>
          {hasPassword ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setMethod(method === 'password' ? 'code' : 'password')}
            >
              {method === 'password' ? l.useCode : l.usePassword}
            </button>
          ) : null}
        </div>
      </ActionForm>
    </div>
  );
}
