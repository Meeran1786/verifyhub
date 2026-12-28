import { requireUser } from "@/lib/auth";
import { checkStats, orgStats } from "@/lib/repo";
import { CHECK_LABEL, CHECK_TYPES } from "@/lib/domain";
import { Card } from "@/components/ui";

export default async function ReportsPage() {
  const user = await requireUser();
  const s = orgStats(user.org_id);
  const rows = checkStats(user.org_id);
  const count = (t: string, st: string) => rows.find((r) => r.type === t && r.status === st)?.n ?? 0;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">Reports</h1>
      <Card>
        <p className="text-sm text-muted">Total verification requests</p>
        <p className="text-3xl font-bold">{s.total}</p>
      </Card>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <caption className="px-5 pt-5 text-left font-semibold">Checks by result</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-5 py-3">Check</th>
              <th scope="col" className="px-5 py-3">Verified</th>
              <th scope="col" className="px-5 py-3">Clarification</th>
              <th scope="col" className="px-5 py-3">Could not verify</th>
              <th scope="col" className="px-5 py-3">Waiting</th>
            </tr>
          </thead>
          <tbody>
            {CHECK_TYPES.map((t) => (
              <tr key={t} className="border-b border-line last:border-0">
                <th scope="row" className="px-5 py-3 font-medium">{CHECK_LABEL[t]}</th>
                <td className="px-5 py-3">{count(t, "verified")}</td>
                <td className="px-5 py-3">{count(t, "clarification")}</td>
                <td className="px-5 py-3">{count(t, "unable")}</td>
                <td className="px-5 py-3">{count(t, "pending") + count(t, "in_progress")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
