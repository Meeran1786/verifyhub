"use client";

import { keepFormOnSubmit } from "@/components/use-keep-form";
import { useActionState } from "react";
import { respondToException } from "@/app/actions";
import { btn, input } from "./ui";

export function ExplainForm({ token, exceptionId, back }: { token: string; exceptionId: number; back: string }) {
  const [state, action, pending] = useActionState(respondToException.bind(null, token, exceptionId), undefined);
  return (
    <form action={action} onSubmit={keepFormOnSubmit(action)} className="mt-3 space-y-2">
      <input type="hidden" name="back" value={back} />
      <label htmlFor={`resp_${exceptionId}`} className="sr-only">Your explanation</label>
      <textarea
        id={`resp_${exceptionId}`}
        name="response"
        rows={3}
        required
        placeholder="For example: I joined on a notice-period buyout and my last working day at the earlier company was later."
        className={`${input} py-2`}
      />
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={btn.primary}>{pending ? "Sending…" : "Add explanation"}</button>
    </form>
  );
}
