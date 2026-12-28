import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listPoolRequests } from "@/lib/repo";
import { formatDay } from "@/lib/domain";
import { Card, Pill } from "@/components/ui";

export default async function RequestsPage() {
  const user = await requireUser();
  const rows = listPoolRequests(user.org_id);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">Requests sent</h1>
      <p className="text-sm text-muted">Profiles you shortlisted or asked to see from the <Link href="/pool">talent pool</Link>.</p>
      <Card className="p-0">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-muted">Nothing yet.</p>
        ) : (
          <ul>
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 text-sm last:border-0">
                <span><span className="font-semibold">{r.headline} · {r.years_exp} yrs</span> <span className="text-muted">· {r.city}</span></span>
                <span className="flex items-center gap-3">
                  <Pill tone={r.kind === "request" ? "in_progress" : "pending"}>
                    {r.kind === "request" ? "Waiting for candidate" : "Shortlisted"}
                  </Pill>
                  <span className="text-muted">{formatDay(r.at)} · {r.user_name}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
