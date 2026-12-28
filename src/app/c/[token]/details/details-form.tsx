"use client";

import { keepFormOnSubmit } from "@/components/use-keep-form";
import { useActionState, useState } from "react";
import { submitDetails } from "@/app/actions";
import { btn, input, label } from "@/components/ui";

export function DetailsForm({ token, needsEmployment, needsEducation }: { token: string; needsEmployment: boolean; needsEducation: boolean }) {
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

      {!needsEmployment && !needsEducation && (
        <p className="text-sm text-muted">No extra details are needed for these checks. Submit to start.</p>
      )}

      <p className="rounded-lg bg-canvas p-3 text-xs text-muted">
        ID selfie and document upload come in the next release. In this version identity, document and address checks are simulated.
      </p>

      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Submitting…" : "Submit and start checks"}
      </button>
    </form>
  );
}
