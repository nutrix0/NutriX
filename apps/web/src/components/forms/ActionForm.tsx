'use client';

import { createContext, useActionState, useContext, type InputHTMLAttributes, type ReactNode } from 'react';
import { idle, type FormState } from '@/lib/form-state';
import { Field } from './Field';
import { FormMessage } from './FormMessage';

const StateContext = createContext<FormState>(idle);

/**
 * A form bound to a server action. Children rendered by the server can read the action's result
 * (messages, field errors, echoed values) through StateField and StateMessage.
 */
export function ActionForm({
  action,
  children,
  className,
  messageFirst = true,
  ariaLabel,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  messageFirst?: boolean;
  ariaLabel?: string;
}) {
  const [state, formAction] = useActionState(action, idle);
  return (
    <StateContext.Provider value={state}>
      <form action={formAction} className={className} noValidate aria-label={ariaLabel}>
        {messageFirst ? <FormMessage state={state} /> : null}
        {children}
        {!messageFirst ? <FormMessage state={state} /> : null}
      </form>
    </StateContext.Provider>
  );
}

export function StateField({
  id,
  label,
  help,
  defaultValue,
  ...input
}: { id: string; label: string; help?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const state = useContext(StateContext);
  const value = input.type === 'password' ? undefined : (state.values?.[id] ?? defaultValue);
  return (
    <Field
      key={`${id}-${state.status}`}
      id={id}
      label={label}
      help={help}
      error={state.fields?.[id]}
      defaultValue={value}
      {...input}
    />
  );
}

/** Error text for a field that isn't a plain input (checkbox, select). */
export function StateError({ id }: { id: string }) {
  const state = useContext(StateContext);
  const error = state.fields?.[id];
  return error ? (
    <p id={`${id}-error`} className="error-text">
      {error}
    </p>
  ) : null;
}

/** Renders only after the action succeeded (or only before, with `before`). */
export function OnSuccess({ children, before = false }: { children: ReactNode; before?: boolean }) {
  const state = useContext(StateContext);
  return (state.status === 'success') !== before ? <>{children}</> : null;
}
