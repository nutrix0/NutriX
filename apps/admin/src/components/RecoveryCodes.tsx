'use client';

import { regenerateRecoveryCodes } from '@/actions/session';
import { AdminForm, Submit, useFormResult } from './AdminForm';

function NewCodes() {
  const r = useFormResult();
  const codes = r.status === 'success' ? (r.data as string[] | undefined) : undefined;
  if (!codes?.length) return null;
  return (
    <div className="stack-sm" style={{ marginTop: 8 }}>
      <div className="codes" aria-label="New recovery codes">
        {codes.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <p className="help">Save them now. They won’t be shown again.</p>
    </div>
  );
}

export function RecoveryCodes() {
  return (
    <AdminForm action={regenerateRecoveryCodes} confirm="Make new recovery codes? The current ones stop working.">
      <Submit variant="btn-secondary">Make new recovery codes</Submit>
      <NewCodes />
    </AdminForm>
  );
}
