'use client';

import { verifyAuditChain } from '@/actions/audit';
import { AdminForm, Submit, useFormResult } from './AdminForm';

function Result() {
  const r = useFormResult();
  if (r.status !== 'success' || !r.data) return null;
  const v = r.data as { ok: boolean; entries: number; brokenAtSeq: number | null; headHash: string };
  return (
    <div className={`notice ${v.ok ? 'success' : 'danger'}`} role="status" style={{ marginTop: 8 }}>
      <strong>{v.ok ? 'Verified.' : 'Tampering detected.'}</strong> {r.message}
      <div className="mono small" style={{ marginTop: 4, wordBreak: 'break-all' }}>
        head {v.headHash}
      </div>
    </div>
  );
}

export function AuditVerify() {
  return (
    <AdminForm action={verifyAuditChain} showSuccess={false}>
      <Submit variant="btn-secondary">Verify the hash chain</Submit>
      <Result />
    </AdminForm>
  );
}
