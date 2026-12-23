'use client';

import { useFormResult } from './AdminForm';

/** The unmasked details returned by a reveal, shown only in this browser tab and never stored. */
export function RevealResult() {
  const r = useFormResult();
  if (r.status !== 'success' || !r.data) return null;
  const d = r.data as { email: string; displayName: string | null; dob: string; phone: string | null };
  return (
    <dl className="facts" style={{ marginTop: 10 }} aria-live="polite">
      <dt>Email</dt>
      <dd className="mono">{d.email}</dd>
      <dt>Name</dt>
      <dd>{d.displayName ?? '—'}</dd>
      <dt>Date of birth</dt>
      <dd>{d.dob}</dd>
      {d.phone ? (
        <>
          <dt>Phone</dt>
          <dd>{d.phone}</dd>
        </>
      ) : null}
    </dl>
  );
}
