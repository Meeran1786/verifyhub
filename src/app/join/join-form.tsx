"use client";

import { ActionForm } from "@/components/action-form";
import { joinAsCandidate } from "@/app/candidate-actions";
import { ProfileFields } from "@/components/profile-fields";
import { btn, input, label } from "@/components/ui";

export function JoinForm() {
  return (
    <ActionForm action={joinAsCandidate} submit="Create my passport" pendingText="Creating…" className="mt-6 space-y-4" buttonClass={`${btn.primary} w-full`}>
      <div>
        <label htmlFor="email" className={label}>Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={input} />
      </div>
      <ProfileFields />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1 h-4 w-4 accent-teal" />
        <span>I agree to the terms and privacy notice. My data is used only for the checks I consent to, and I can delete it at any time.</span>
      </label>
    </ActionForm>
  );
}
