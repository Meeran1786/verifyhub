"use client";

import { useTransition } from "react";
import { ActionForm } from "@/components/action-form";
import { changeRole, inviteMember, removeMember } from "@/app/employer-actions";
import { btn, input, label } from "@/components/ui";

export function InviteForm() {
  return (
    <ActionForm action={inviteMember} submit="Send invite" pendingText="Sending…" className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end" buttonClass={btn.secondary}>
      <div>
        <label htmlFor="inv-name" className={label}>Name</label>
        <input id="inv-name" name="name" required className={input} />
      </div>
      <div>
        <label htmlFor="inv-email" className={label}>Work email</label>
        <input id="inv-email" name="email" type="email" required className={input} />
      </div>
      <div>
        <label htmlFor="inv-role" className={label}>Role</label>
        <select id="inv-role" name="role" defaultValue="recruiter" className={input}>
          <option value="recruiter">Recruiter</option>
          <option value="admin">Admin</option>
        </select>
      </div>
    </ActionForm>
  );
}

export function MemberControls({ id, role }: { id: number; role: "admin" | "recruiter" }) {
  const [pending, start] = useTransition();
  return (
    <span className="flex items-center gap-2">
      <label htmlFor={`role-${id}`} className="sr-only">Role</label>
      <select id={`role-${id}`} defaultValue={role} disabled={pending} className={`${input} w-36`}
        onChange={(e) => start(() => changeRole(id, e.target.value as "admin" | "recruiter"))}>
        <option value="recruiter">Recruiter</option>
        <option value="admin">Admin</option>
      </select>
      <button type="button" disabled={pending} className="min-h-11 px-2 text-sm font-semibold text-danger"
        onClick={() => { if (window.confirm("Remove this person? They can no longer sign in.")) start(() => removeMember(id)); }}>
        Remove
      </button>
    </span>
  );
}
