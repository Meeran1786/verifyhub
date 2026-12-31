"use client";

import { ActionForm } from "@/components/action-form";
import { acceptInvite } from "@/app/employer-actions";
import { btn, input, label } from "@/components/ui";

export function AcceptForm({ token }: { token: string }) {
  return (
    <ActionForm action={acceptInvite.bind(null, token)} submit="Join team" className="mt-6 space-y-4" buttonClass={`${btn.primary} w-full`}>
      <div>
        <label htmlFor="password" className={label}>Password (at least 10 characters)</label>
        <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className={input} />
      </div>
    </ActionForm>
  );
}
