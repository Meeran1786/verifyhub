"use client";

import { useActionState, type ReactNode } from "react";
import { keepFormOnSubmit } from "./use-keep-form";
import { btn } from "./ui";

type State = { error?: string; ok?: string } | undefined;

/**
 * A form posting to a server action that returns { error } or { ok }.
 * Keeps what was typed when the server sends back an error.
 */
export function ActionForm({
  action, children, submit, pendingText = "Saving…", className = "space-y-4", buttonClass = btn.primary,
}: {
  action: (state: State, form: FormData) => Promise<State>;
  children: ReactNode;
  submit: string;
  pendingText?: string;
  className?: string;
  buttonClass?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  return (
    <form action={dispatch} onSubmit={keepFormOnSubmit(dispatch)} className={className}>
      {children}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm font-semibold text-teal">{state.ok}</p>}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? pendingText : submit}</button>
    </form>
  );
}
