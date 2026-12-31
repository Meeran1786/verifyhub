"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { requestCode, verifyCode } from "@/app/candidate-actions";
import { keepFormOnSubmit } from "@/components/use-keep-form";
import { btn, input, label } from "@/components/ui";

export function CodeForm({ next, email, alreadySent }: { next: string; email: string; alreadySent: boolean }) {
  const [sendState, send, sending] = useActionState(requestCode.bind(null, next, email), alreadySent ? { sent: "" } : undefined);
  const [state, check, checking] = useActionState(verifyCode.bind(null, next, email), undefined);
  const asked = useRef(false);
  // Send the first code as soon as the page opens, unless one was just sent.
  useEffect(() => {
    if (!alreadySent && !asked.current) {
      asked.current = true;
      startTransition(() => send());
    }
  }, [alreadySent, send]);

  return (
    <div className="mt-6 space-y-4">
      <form action={check} onSubmit={keepFormOnSubmit(check)} className="space-y-3">
        <div>
          <label htmlFor="code" className={label}>6-digit code</label>
          <input
            id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required
            className={`${input} text-center text-xl tracking-[0.5em]`}
          />
        </div>
        {(state?.error || sendState?.error) && <p role="alert" className="text-sm text-danger">{state?.error ?? sendState?.error}</p>}
        <button type="submit" disabled={checking} className={`${btn.primary} w-full`}>{checking ? "Checking…" : "Continue"}</button>
      </form>
      <form action={send}>
        <button type="submit" disabled={sending} className={`${btn.ghost} w-full`}>
          {sending ? "Sending…" : sendState?.sent !== undefined && !sendState.error ? "Send a new code" : "Send code"}
        </button>
      </form>
    </div>
  );
}
