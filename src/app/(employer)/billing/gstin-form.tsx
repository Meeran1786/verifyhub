"use client";

import { ActionForm } from "@/components/action-form";
import { saveGstin } from "@/app/employer-actions";
import { btn, input, label } from "@/components/ui";

export function GstinForm({ gstin }: { gstin: string | null }) {
  return (
    <ActionForm action={saveGstin} submit="Save" className="mt-3 flex flex-wrap items-end gap-2" buttonClass={btn.secondary}>
      <div className="min-w-0 flex-1">
        <label htmlFor="gstin" className={label}>GSTIN</label>
        <input id="gstin" name="gstin" defaultValue={gstin ?? ""} maxLength={15} className={input} placeholder="e.g. 29ABCDE1234F1Z5" />
      </div>
    </ActionForm>
  );
}
