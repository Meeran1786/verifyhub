"use client";

import { ActionForm } from "@/components/action-form";
import { createBatch } from "@/app/employer-actions";
import { CHECK_LABEL, PACKAGES } from "@/lib/domain";
import { input, label } from "@/components/ui";

export function BatchForm() {
  return (
    <ActionForm action={createBatch} submit="Send to everyone" pendingText="Sending…">
      <div>
        <label htmlFor="name" className={label}>Batch name</label>
        <input id="name" name="name" required className={input} placeholder="e.g. Delivery partners, January, Pune" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="role" className={label}>Role</label>
          <input id="role" name="role" required className={input} placeholder="e.g. Delivery partner" />
        </div>
        <div>
          <label htmlFor="location" className={label}>Location (optional)</label>
          <input id="location" name="location" className={input} />
        </div>
        <div>
          <label htmlFor="packageId" className={label}>Checks</label>
          <select id="packageId" name="packageId" defaultValue="frontline" className={input}>
            {PACKAGES.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.checks.map((c) => CHECK_LABEL[c]).join(", ")}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="retentionDays" className={label}>Keep results for</label>
          <select id="retentionDays" name="retentionDays" defaultValue="180" className={input}>
            <option value="90">90 days</option>
            <option value="180">180 days</option>
            <option value="365">1 year</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="rows" className={label}>People, one per line: name, email</label>
        <textarea id="rows" name="rows" rows={8} className={`${input} py-2 font-mono`} placeholder={"Ravi Kumar, ravi@example.com\nAnita Devi, anita@example.com"} />
      </div>
      <div>
        <label htmlFor="csv" className={label}>Or upload a CSV with the same two columns</label>
        <input id="csv" name="csv" type="file" accept=".csv,text/csv,text/plain" className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-line file:bg-white file:px-4 file:font-semibold" />
      </div>
    </ActionForm>
  );
}
