"use client";

import { ActionForm } from "@/components/action-form";
import { saveProfile } from "@/app/candidate-actions";
import { ProfileFields } from "@/components/profile-fields";
import { btn } from "@/components/ui";
import type { Candidate } from "@/lib/repo";

export function EditForm({ token, candidate }: { token: string; candidate: Candidate }) {
  return (
    <ActionForm action={saveProfile.bind(null, token)} submit="Save profile" buttonClass={`${btn.primary} w-full`}>
      <ProfileFields p={candidate} />
    </ActionForm>
  );
}
