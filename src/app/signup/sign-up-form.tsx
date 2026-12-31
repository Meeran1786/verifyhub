"use client";

import { ActionForm } from "@/components/action-form";
import { signUpEmployer } from "@/app/employer-actions";
import { btn, input, label } from "@/components/ui";

export function SignUpForm() {
  return (
    <ActionForm action={signUpEmployer} submit="Create account" pendingText="Creating…" className="mt-6 space-y-4" buttonClass={`${btn.primary} w-full`}>
      <div>
        <label htmlFor="org" className={label}>Company name</label>
        <input id="org" name="org" required autoComplete="organization" className={input} />
      </div>
      <div>
        <label htmlFor="name" className={label}>Your name</label>
        <input id="name" name="name" required autoComplete="name" className={input} />
      </div>
      <div>
        <label htmlFor="email" className={label}>Work email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={input} />
      </div>
      <div>
        <label htmlFor="password" className={label}>Password (at least 10 characters)</label>
        <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className={input} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1 h-4 w-4 accent-teal" />
        <span>I agree to the terms, and to use candidate data only for the purpose each candidate consents to.</span>
      </label>
    </ActionForm>
  );
}
