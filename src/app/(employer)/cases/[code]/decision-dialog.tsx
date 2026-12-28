"use client";

import { keepFormOnSubmit } from "@/components/use-keep-form";
import { useActionState, useRef } from "react";
import { recordDecision } from "@/app/actions";
import { DECISION_LABEL, type Decision } from "@/lib/domain";
import { btn, input, label } from "@/components/ui";

export function DecisionDialog({ code, current }: { code: string; current: Decision | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(recordDecision.bind(null, code), undefined);
  return (
    <>
      <button type="button" className={btn.primary} onClick={() => ref.current?.showModal()}>
        {current ? "Change HR decision" : "Record HR decision"}
      </button>
      <dialog ref={ref} aria-labelledby="decision-title" className="m-auto w-full max-w-md rounded-xl p-0 backdrop:bg-navy/50">
        <form action={action} onSubmit={keepFormOnSubmit(action)} className="space-y-4 p-6">
          <h2 id="decision-title" className="text-lg font-bold">Record HR decision</h2>
          <p className="text-sm text-muted">This is your team&apos;s decision. It is added to the audit trail.</p>
          <fieldset className="space-y-2">
            <legend className="sr-only">Decision</legend>
            {(Object.keys(DECISION_LABEL) as Decision[]).map((k) => (
              <label key={k} className="flex min-h-11 items-center gap-3 rounded-lg border border-line px-3 text-sm">
                <input type="radio" name="decision" value={k} defaultChecked={current === k} required className="accent-teal" />
                {DECISION_LABEL[k]}
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="note" className={label}>Note (optional)</label>
            <textarea id="note" name="note" rows={3} className={`${input} py-2`} />
          </div>
          {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={btn.secondary} onClick={() => ref.current?.close()}>Cancel</button>
            <button type="submit" disabled={pending} className={btn.primary}>{pending ? "Saving…" : "Save decision"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
