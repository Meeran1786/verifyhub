"use client";

import { ActionForm } from "@/components/action-form";
import { candidateSignIn } from "@/app/candidate-actions";
import { btn, input, label } from "@/components/ui";

export function SignInForm() {
  return (
    <ActionForm action={candidateSignIn} submit="Send me a code" pendingText="Sending…" className="mt-6 space-y-4" buttonClass={`${btn.primary} w-full`}>
      <div>
        <label htmlFor="email" className={label}>Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={input} />
      </div>
    </ActionForm>
  );
}
