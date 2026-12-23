import type { FormState } from '@/lib/form-state';

/** Error or success banner for a form, announced to screen readers. */
export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <p
      className={`notice ${state.status === 'error' ? 'notice-danger' : 'notice-success'}`}
      role={state.status === 'error' ? 'alert' : 'status'}
    >
      {state.message}
    </p>
  );
}
