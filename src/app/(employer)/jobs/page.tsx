import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listJobs } from "@/lib/market";
import { formatDay } from "@/lib/domain";
import { btn, Card, Pill } from "@/components/ui";

export default async function JobsPage() {
  const user = await requireUser();
  const jobs = listJobs(user.org_id);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Jobs and hiring</h1>
          <p className="mt-1 text-sm text-muted">Open a job, source pre-verified people from the pool, and move them through to a hire.</p>
        </div>
        <Link href="/jobs/new" className={`${btn.primary} no-underline hover:text-white`}>New job</Link>
      </div>
      <Card className="p-0">
        {jobs.length === 0 ? (
          <p className="p-5 text-sm text-muted">No jobs yet. <Link href="/jobs/new">Open your first job</Link>.</p>
        ) : (
          <ul>
            {jobs.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 text-sm last:border-0">
                <span>
                  <Link href={`/jobs/${j.id}`} className="font-semibold">{j.title}</Link>
                  <span className="text-muted"> · {j.location} · {j.min_years}–{j.max_years} yrs</span>
                  <span className="block text-muted">{j.skills}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-muted">{j.total} in pipeline · {j.active} active · {j.hired} hired</span>
                  <Pill tone={j.status === "open" ? "verified" : "pending"}>{j.status === "open" ? "Open" : "Closed"}</Pill>
                  <span className="text-muted">{formatDay(j.created_at)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
