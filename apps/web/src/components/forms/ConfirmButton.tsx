'use client';

import { useFormStatus } from 'react-dom';

/** Submit button that asks the browser to confirm first (for actions with consequences). */
export function ConfirmButton({
  children,
  confirm,
  pendingLabel,
  className = 'btn btn-secondary btn-sm',
  name,
  value,
}: {
  children: React.ReactNode;
  confirm: string;
  pendingLabel: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      name={name}
      value={value}
      onClick={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
