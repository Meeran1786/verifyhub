"use client";

import { keepFormOnSubmit } from "@/components/use-keep-form";
import { useActionState } from "react";
import { signIn } from "@/app/actions";
import { btn, input, label } from "@/components/ui";

export function LoginForm({ demo }: { demo: boolean }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <form action={action} onSubmit={keepFormOnSubmit(action)} className="mt-6 space-y-4">
      <div>
        <label htmlFor="email" className={label}>Work email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={input} defaultValue={demo ? "priya@acme.example" : ""} />
      </div>
      <div>
        <label htmlFor="password" className={label}>Password</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={input} />
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      {demo && <p className="text-xs text-muted">Demo account: priya@acme.example with the demo password from the README.</p>}
    </form>
  );
}
