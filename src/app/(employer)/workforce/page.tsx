import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listBatches } from "@/lib/workforce";
import { formatDay } from "@/lib/domain";
import { btn, Card } from "@/components/ui";

export default async function WorkforcePage() {
  const user = await requireUser();
  const batches = listBatches(user.org_id);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Frontline onboarding</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Verify many delivery partners, drivers or store staff at once. Each person gets an email with a phone-friendly link:
            confirm it&apos;s them, agree, add ID, selfie and address, done in a few minutes.
          </p>
        </div>
        <Link href="/workforce/new" className={`${btn.primary} no-underline hover:text-white`}>New batch</Link>
      </div>
      <Card className="p-0">
        {batches.length === 0 ? (
          <p className="p-5 text-sm text-muted">No batches yet. <Link href="/workforce/new">Start your first batch</Link>.</p>
        ) : (
          <ul>
            {batches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 text-sm last:border-0">
                <span>
                  <Link href={`/workforce/${b.id}`} className="font-semibold">{b.name}</Link>
                  <span className="text-muted"> · {b.role}{b.location ? ` · ${b.location}` : ""} · {b.package}</span>
                </span>
                <span className="flex items-center gap-4 text-muted">
                  <span>{b.total} people</span>
                  <span>{b.consented} agreed</span>
                  <span className="text-teal">{b.done} done</span>
                  {b.attention > 0 && <span className="text-amber">{b.attention} need attention</span>}
                  <span>{formatDay(b.created_at)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
