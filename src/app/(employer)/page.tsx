import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listCases, orgStats } from "@/lib/repo";
import { CaseTable } from "@/components/case-table";
import { btn, Card } from "@/components/ui";

export default async function Overview() {
  const user = await requireUser();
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
        <Link href="/cases/new" className={`${btn.primary} no-underline hover:text-white`}>New verification</Link>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label}>
            <div className="text-sm text-muted">{t.label}</div>
            <div className="mt-1 text-3xl font-bold">{t.value}</div>
          </Card>
        ))}
      </div>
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
