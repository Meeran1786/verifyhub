import { notFound, redirect } from "next/navigation";
import { getCaseByToken } from "@/lib/repo";
import { requireCandidate } from "@/lib/auth";
import type { CheckType } from "@/lib/domain";
import { DetailsForm } from "./details-form";

export default async function DetailsPage({ params }: PageProps<"/c/[token]/details">) {
  const { token } = await params;
  const d = getCaseByToken(token);
  if (!d) notFound();
  await requireCandidate(d.candidate.id, `/c/${token}/details`);
  if (d.case.status === "awaiting_consent" || d.case.status === "declined") redirect(`/c/${token}`);
  if (d.case.status !== "collecting") redirect(`/c/${token}/done`);
  const checks = JSON.parse(d.case.checks) as CheckType[];
  return (
    <div className="mt-8">
      <p className="text-sm font-semibold text-teal">Step 2 of 2</p>
      <h1 className="mt-1 text-2xl font-bold">Add your details</h1>
      <p className="mt-2 text-sm text-muted">
        {d.org_name} will only see what is checked. If something doesn&apos;t match, you&apos;ll be asked to explain before anyone decides.
      </p>
      <DetailsForm token={token} checks={checks} />
    </div>
  );
}
