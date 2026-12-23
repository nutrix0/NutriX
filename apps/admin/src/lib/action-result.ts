/** What a server action reports back to its form (shared by server and client code). */
export interface ActionResult {
  status: 'idle' | 'success' | 'error' | 'stepUp' | 'signedOut';
  message?: string;
  /** Field errors keyed by form field name (or a dotted data path for the content editor). */
  fields?: Record<string, string>;
  /** Navigate here after success. */
  redirect?: string;
  /** Extra data for the form to show (e.g. revealed details, recovery codes). */
  data?: unknown;
  /** Why the session ended, when status is signedOut. */
  reason?: string;
}

export const idle: ActionResult = { status: 'idle' };

export const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === 'string' ? v.trim() : '';
};

/** A non-empty reason is required for every audited write. */
export function reasonOf(form: FormData): string | ActionResult {
  const reason = str(form, 'reason');
  if (reason.length < 3)
    return { status: 'error', message: 'Give a reason (it goes in the audit log).', fields: { reason: 'Required' } };
  return reason;
}
