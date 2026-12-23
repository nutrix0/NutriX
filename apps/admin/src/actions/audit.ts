'use server';

import { adminAction } from '@/lib/action';
import type { ActionResult } from '@/lib/action-result';

/** Re-hashes the whole audit chain on the server and reports whether any entry was altered. */
export async function verifyAuditChain(): Promise<ActionResult> {
  return adminAction(async (api) => {
    const res = await api.GET('/v1/admin/audit/verify');
    const v = res.data!;
    return {
      data: v,
      message: v.ok
        ? `Chain intact: ${v.entries} entries checked. Head hash ${v.headHash.slice(0, 16)}…`
        : `Chain broken at entry #${v.brokenAtSeq}. Entries from there on can’t be trusted; investigate now.`,
    };
  });
}
