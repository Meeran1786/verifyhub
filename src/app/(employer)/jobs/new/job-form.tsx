"use client";

import { ActionForm } from "@/components/action-form";
import { createJob } from "@/app/employer-actions";
import { input, label } from "@/components/ui";

export function JobForm() {
  return (
    <ActionForm action={createJob} submit="Open job" pendingText="Saving…">
      <div>
        <label htmlFor="title" className={label}>Job title</label>
        <input id="title" name="title" required className={input} placeholder="e.g. Backend Lead" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="location" className={label}>Location</label>
          <input id="location" name="location" required className={input} placeholder="e.g. Bengaluru (hybrid)" />
        </div>
        <div>
          <label htmlFor="salaryBand" className={label}>Salary band (optional)</label>
          <input id="salaryBand" name="salaryBand" className={input} placeholder="e.g. ₹30–40 LPA" />
        </div>
      </div>
      <div>
        <label htmlFor="skills" className={label}>Key skills</label>
        <input id="skills" name="skills" required className={input} placeholder="e.g. Java, Spring Boot, AWS" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="minYears" className={label}>Min experience (yrs)</label>
          <input id="minYears" name="minYears" type="number" min={0} max={50} defaultValue={3} required className={input} />
        </div>
        <div>
          <label htmlFor="maxYears" className={label}>Max experience (yrs)</label>
          <input id="maxYears" name="maxYears" type="number" min={0} max={60} defaultValue={10} required className={input} />
        </div>
      </div>
      <div>
        <label htmlFor="description" className={label}>Description (optional)</label>
        <textarea id="description" name="description" rows={4} className={`${input} py-2`} />
      </div>
    </ActionForm>
  );
}
