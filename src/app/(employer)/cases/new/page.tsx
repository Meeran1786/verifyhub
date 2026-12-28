import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { NewCaseForm } from "./new-case-form";

export default async function NewCasePage() {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/cases">Verification cases</Link> / New verification
      </nav>
      <h1 className="text-2xl font-bold">Request a verification</h1>
      <p className="text-sm text-muted">
        The candidate gets a link to review exactly what you will check and why. Nothing starts until they agree.
        Each request uses one credit. You have {user.credits} left.
      </p>
      <Card>
        <NewCaseForm />
      </Card>
    </div>
  );
}
