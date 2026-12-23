/** What a server action reports back to its form. */
export interface FormState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fields?: Record<string, string>;
  /** Values to put back in the form after an error (never passwords). */
  values?: Record<string, string>;
}

export const idle: FormState = { status: 'idle' };

export const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === 'string' ? v : '';
};
