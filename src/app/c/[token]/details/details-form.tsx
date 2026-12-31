"use client";

import { keepFormOnSubmit } from "@/components/use-keep-form";
import { useActionState, useState } from "react";
import { submitDetails } from "@/app/actions";
import { DOC_LABEL, DOCS_FOR_CHECK, type CheckType } from "@/lib/domain";
import { btn, input, label } from "@/components/ui";

export function DetailsForm({ token, checks }: { token: string; checks: CheckType[] }) {
  const needsEmployment = checks.includes("employment");
  const needsEducation = checks.includes("education");
  const needsAddress = checks.includes("address");
  const uploads = checks.flatMap((k) => DOCS_FOR_CHECK[k] ?? []);
  const [state, action, pending] = useActionState(submitDetails.bind(null, token), undefined);
  const [rows, setRows] = useState(needsEmployment ? 2 : 0);
  return (
    <form action={action} onSubmit={keepFormOnSubmit(action)} className="mt-6 space-y-6">
      {needsEmployment && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold">Employment history, most recent first</legend>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-line p-4">
              <div>
                <label htmlFor={`emp_${i}_employer`} className={label}>Employer</label>
                <input id={`emp_${i}_employer`} name={`emp_${i}_employer`} required={i === 0} className={input} />
              </div>
              <div>
                <label htmlFor={`emp_${i}_title`} className={label}>Your title</label>
                <input id={`emp_${i}_title`} name={`emp_${i}_title`} required={i === 0} className={input} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`emp_${i}_start`} className={label}>From</label>
                  <input id={`emp_${i}_start`} name={`emp_${i}_start`} type="month" required={i === 0} className={input} />
                </div>
                <div>
                  <label htmlFor={`emp_${i}_end`} className={label}>To</label>
                  <input id={`emp_${i}_end`} name={`emp_${i}_end`} type="month" className={input} />
                </div>
              </div>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" name={`emp_${i}_current`} defaultChecked={i === 0} className="h-4 w-4 accent-teal" />
                I work here now
              </label>
            </div>
          ))}
          {rows < 10 && (
            <button type="button" className={btn.ghost} onClick={() => setRows((r) => r + 1)}>+ Add another employer</button>
          )}
        </fieldset>
      )}

      {needsEducation && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Highest qualification</legend>
          <div>
            <label htmlFor="edu_degree" className={label}>Degree</label>
            <input id="edu_degree" name="edu_degree" required placeholder="e.g. B.Tech" className={input} />
          </div>
          <div>
            <label htmlFor="edu_institution" className={label}>University or institute</label>
            <input id="edu_institution" name="edu_institution" required className={input} />
          </div>
          <div>
            <label htmlFor="edu_year" className={label}>Year completed</label>
            <input id="edu_year" name="edu_year" type="number" inputMode="numeric" min={1960} max={2100} className={input} />
          </div>
        </fieldset>
      )}

      {needsAddress && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Current address</legend>
          <div>
            <label htmlFor="addr_line" className={label}>House, street, area, city</label>
            <textarea id="addr_line" name="addr_line" required rows={2} autoComplete="street-address" className={`${input} py-2`} />
          </div>
          <div>
            <label htmlFor="addr_pin" className={label}>PIN code</label>
            <input id="addr_pin" name="addr_pin" required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} autoComplete="postal-code" className={input} />
          </div>
        </fieldset>
      )}

      {uploads.length > 0 && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold">Documents</legend>
          <p className="text-xs text-muted">JPG, PNG, WebP or PDF, up to 5 MB each. On a phone you can take a photo.</p>
          {uploads.map((u) => (
            <div key={u.kind}>
              <label htmlFor={`doc_${u.kind}`} className={label}>
                {DOC_LABEL[u.kind]}{u.required ? "" : " (optional)"}
              </label>
              <input
                id={`doc_${u.kind}`}
                name={`doc_${u.kind}`}
                type="file"
                required={u.required}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                capture={u.kind === "selfie" ? "user" : undefined}
                className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-line file:bg-white file:px-4 file:font-semibold file:text-ink hover:file:bg-canvas"
              />
            </div>
          ))}
        </fieldset>
      )}

      {!needsEmployment && !needsEducation && !needsAddress && uploads.length === 0 && (
        <p className="text-sm text-muted">No extra details are needed for these checks. Submit to start.</p>
      )}

      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Uploading and submitting…" : "Submit and start checks"}
      </button>
    </form>
  );
}
