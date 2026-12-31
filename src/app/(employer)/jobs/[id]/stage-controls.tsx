"use client";

import { useRef } from "react";
import { moveStage, recordHire } from "@/app/employer-actions";
import { ActionForm } from "@/components/action-form";
import { MOVABLE_STAGES, STAGE_LABEL, type Stage } from "@/lib/domain";
import { btn, input, label } from "@/components/ui";

export function StageControls({ appId, stage, feeRate }: { appId: number; stage: Stage; feeRate: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <div className="flex flex-wrap items-end gap-2">
      <ActionForm action={moveStage.bind(null, appId)} submit="Move" className="flex flex-wrap items-end gap-2" buttonClass={btn.secondary}>
        <div>
          <label htmlFor={`stage-${appId}`} className="sr-only">Stage</label>
          <select id={`stage-${appId}`} name="stage" defaultValue={stage} className={input}>
            {MOVABLE_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
          </select>
        </div>
      </ActionForm>
      <button type="button" className={btn.primary} onClick={() => ref.current?.showModal()}>Record hire</button>
      <dialog ref={ref} aria-labelledby={`hire-${appId}`} className="m-auto w-full max-w-md rounded-xl p-0 backdrop:bg-navy/50">
        <div className="p-6">
          <h2 id={`hire-${appId}`} className="text-lg font-bold">Record a hire</h2>
          <p className="mt-1 text-sm text-muted">
            For people found in the talent pool, a success fee of {feeRate * 100}% of first-year CTC (plus GST) is invoiced, due in 15 days.
          </p>
          <ActionForm action={recordHire.bind(null, appId)} submit="Record hire" className="mt-4 space-y-3">
            <div>
              <label htmlFor={`ctc-${appId}`} className={label}>First-year CTC, in lakh (₹)</label>
              <input id={`ctc-${appId}`} name="ctc" inputMode="decimal" required placeholder="e.g. 32.5" className={input} />
            </div>
          </ActionForm>
          <button type="button" className={`${btn.ghost} mt-2`} onClick={() => ref.current?.close()}>Close</button>
        </div>
      </dialog>
    </div>
  );
}
