"use client";

import { keepFormOnSubmit } from "@/components/use-keep-form";
import { useActionState, useState } from "react";
import { createCase } from "@/app/actions";
import { CHECK_LABEL, PACKAGES } from "@/lib/domain";
import { btn, input, label } from "@/components/ui";

export function NewCaseForm({ jobs, prefill }: { jobs: { id: number; title: string }[]; prefill: { name: string; email: string; role: string } }) {
  const [state, action, pending] = useActionState(createCase, undefined);
  const [pkg, setPkg] = useState(PACKAGES[0].id);
  const chosen = PACKAGES.find((p) => p.id === pkg)!;
  return (
    <form action={action} onSubmit={keepFormOnSubmit(action)} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={label}>Candidate name</label>
          <input id="name" name="name" required defaultValue={prefill.name} className={input} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="email" className={label}>Candidate email</label>
          <input id="email" name="email" type="email" required defaultValue={prefill.email} className={input} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="phone" className={label}>Mobile (optional)</label>
          <input id="phone" name="phone" type="tel" className={input} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="role" className={label}>Role they applied for</label>
          <input id="role" name="role" required defaultValue={prefill.role} className={input} />
        </div>
      </div>

      <fieldset>
        <legend className={label}>Check package</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {PACKAGES.map((p) => (
            <label
              key={p.id}
              className={`cursor-pointer rounded-lg border p-3 text-sm ${pkg === p.id ? "border-teal bg-teal-soft" : "border-line"}`}
            >
              <input type="radio" name="packageId" value={p.id} checked={pkg === p.id} onChange={() => setPkg(p.id)} className="mr-2 accent-teal" />
              <span className="font-semibold">{p.name}</span>
              <span className="mt-1 block text-muted">{p.checks.map((c) => CHECK_LABEL[c]).join(", ")}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{chosen.checks.length} checks · {chosen.credits} credit</p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="purpose" className={label}>Purpose shown to candidate</label>
          <input id="purpose" name="purpose" required defaultValue="Pre-offer background check" className={input} />
        </div>
        <div>
          <label htmlFor="retentionDays" className={label}>Keep results for</label>
          <select id="retentionDays" name="retentionDays" defaultValue="90" className={input}>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="180">180 days</option>
            <option value="365">1 year</option>
          </select>
        </div>
      </div>

      {jobs.length > 0 && (
        <div>
          <label htmlFor="jobId" className={label}>Link to a job (optional)</label>
          <select id="jobId" name="jobId" defaultValue="" className={input}>
            <option value="">None</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
        </div>
      )}

      <p className="text-xs text-muted">We email the candidate a private link. They confirm it&apos;s them with a code, then review and agree.</p>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={btn.primary}>
        {pending ? "Sending…" : "Send consent request"}
      </button>
    </form>
  );
}
