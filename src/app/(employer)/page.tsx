import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listCases, orgStats } from "@/lib/repo";
import { CaseTable } from "@/components/case-table";
import { btn, Card } from "@/components/ui";
import { hiringStats } from "@/lib/market";

export default async function Overview({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const { welcome } = await searchParams;
  const h = hiringStats(user.org_id);
  const stats = orgStats(user.org_id);
  const cases = listCases(user.org_id).slice(0, 5);
  const tiles = [
    { label: "Waiting for candidate", value: stats.waiting },
    { label: "Checks running", value: stats.running },
    { label: "Ready for your review", value: stats.review },
    { label: "Closed", value: stats.closed },
  ];
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Good to see you, {user.name.split(" ")[0]}</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/workforce/new" className={`${btn.secondary} no-underline hover:text-ink`}>Onboard a batch</Link>
          <Link href="/cases/new" className={`${btn.primary} no-underline hover:text-white`}>New verification</Link>
        </div>
      </div>
      {welcome && (
        <div role="status" className="rounded-xl border border-teal bg-teal-soft p-4 text-sm">
          <p className="font-semibold">Your account is ready with {user.credits} free credits.</p>
          <p className="mt-1 text-muted">Start a verification, onboard a batch of frontline staff, or open a job and search the pre-verified pool.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label}>
            <div className="text-sm text-muted">{t.label}</div>
            <div className="mt-1 text-3xl font-bold">{t.value}</div>
          </Card>
        ))}
      </div>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold">Hiring</h2>
          <p className="text-sm text-muted">
            {h.open_jobs} open {h.open_jobs === 1 ? "job" : "jobs"} · {h.requests} profile requests · {h.accepted} accepted · {h.hires} hired
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/pool" className={`${btn.secondary} no-underline hover:text-ink`}>Search the pool</Link>
          <Link href="/jobs" className={`${btn.secondary} no-underline hover:text-ink`}>Jobs</Link>
        </div>
      </Card>
      <Card className="p-0">
        <div className="flex items-center justify-between px-5 pt-5 pb-2">
          <h2 className="font-semibold">Recent cases</h2>
          <Link href="/cases" className="text-sm font-semibold">See all</Link>
        </div>
        <CaseTable cases={cases} />
      </Card>
    </div>
  );
}
