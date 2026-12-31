import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listPoolRequests } from "@/lib/market";
import { formatDay } from "@/lib/domain";
import { Card, Pill } from "@/components/ui";

const STATUS: Record<string, [string, string]> = {
  pending: ["in_progress", "Waiting for candidate"],
  accepted: ["verified", "Accepted, contact unlocked"],
  declined: ["unable", "Declined, credit returned"],
  saved: ["pending", "Shortlisted"],
};

export default async function RequestsPage() {
  const user = await requireUser();
  const rows = listPoolRequests(user.org_id);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Profile requests</h1>
      <p className="text-sm text-muted">
        Profiles you shortlisted or asked to see from the <Link href="/pool">talent pool</Link>. Contact details appear here once the candidate accepts.
      </p>
      <Card className="p-0">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-muted">Nothing yet.</p>
        ) : (
          <ul>
            {rows.map((r) => {
              const [tone, text] = STATUS[r.status] ?? STATUS.saved;
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 text-sm last:border-0">
                  <span className="min-w-0">
                    <Link href={`/talent/${r.candidate_id}`} className="font-semibold">
                      {r.name ?? `Candidate C${r.candidate_id}`}
                    </Link>
                    <span className="text-muted"> · {r.headline} · {r.years_exp} yrs · {r.city}</span>
                    {r.job_title && <span className="text-muted"> · for {r.job_title}</span>}
                    {r.email && (
                      <span className="mt-1 block">
                        <a href={`mailto:${r.email}`}>{r.email}</a>{r.phone ? <span className="text-muted"> · {r.phone}</span> : null}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-3">
                    <Pill tone={tone}>{text}</Pill>
                    <span className="text-muted">{formatDay(r.at)} · {r.user_name}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
