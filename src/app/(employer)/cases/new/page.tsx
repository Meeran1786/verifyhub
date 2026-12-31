import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { NewCaseForm } from "./new-case-form";
import { openJobs } from "@/lib/market";

const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function NewCasePage({ searchParams }: PageProps<"/cases/new">) {
  const user = await requireUser();
  const sp = await searchParams;
  const jobs = openJobs(user.org_id);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/cases">Verification cases</Link> / New verification
      </nav>
      <h1 className="text-2xl font-bold">Request a verification</h1>
      <p className="text-sm text-muted">
        The candidate gets a link to review exactly what you will check and why. Nothing starts until they agree.
        Each request uses one credit. You have {user.credits} left{user.credits === 0 ? <>. <Link href="/billing">Buy credits</Link></> : "."}
      </p>
      <Card>
        <NewCaseForm jobs={jobs} prefill={{ name: str(sp.name), email: str(sp.email), role: str(sp.role) }} />
      </Card>
    </div>
  );
}
