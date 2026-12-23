'use client';

import { useFormStatus } from 'react-dom';

/** Submit button that shows progress and can't be pressed twice. */
export function SubmitButton({
  children,
  pendingLabel,
  className = 'btn btn-primary',
  name,
  value,
}: {
  children: React.ReactNode;
  pendingLabel: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending} name={name} value={value}>
      {pending ? pendingLabel : children}
    </button>
  );
}
