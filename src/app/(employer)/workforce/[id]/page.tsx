import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getBatch } from "@/lib/workforce";
import { CASE_STATUS_LABEL, formatDay } from "@/lib/domain";
import { remindBatch } from "@/app/employer-actions";
import { btn, Card, Pill } from "@/components/ui";

const TONE: Record<string, string> = {
  ready: "verified", closed: "verified", needs_review: "clarification", declined: "unable", withdrawn: "unable", in_progress: "in_progress",
};

export default async function BatchPage({ params, searchParams }: PageProps<"/workforce/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const b = getBatch(user.org_id, Number(id));
  if (!b) notFound();
  const waiting = b.cases.filter((c) => ["awaiting_consent", "collecting"].includes(c.status)).length;
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/workforce">Frontline onboarding</Link> / {b.batch.name}</nav>
      {sp.sent && <p role="status" className="rounded-xl border border-teal bg-teal-soft p-4 text-sm">Emailed {String(sp.sent)} people their verification link.</p>}
      {sp.reminded && <p role="status" className="rounded-xl border border-teal bg-teal-soft p-4 text-sm">Reminder emailed to {String(sp.reminded)} people.</p>}
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">{b.batch.name}</h1>
          <p className="text-sm text-muted">{b.batch.role}{b.batch.location ? ` · ${b.batch.location}` : ""} · {b.batch.package} · started {formatDay(b.batch.created_at)}</p>
        </div>
        {waiting > 0 && (
          <form action={remindBatch.bind(null, b.batch.id)}>
            <button className={btn.secondary}>Remind {waiting} waiting</button>
          </form>
        )}
      </Card>
      <Card className="p-0">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-muted"><th className="px-5 py-3 font-medium">Person</th><th className="px-5 py-3 font-medium">Case</th><th className="px-5 py-3 font-medium">Status</th></tr></thead>
          <tbody>
            {b.cases.map((c) => (
              <tr key={c.id} className="border-b border-line last:border-0">
                <td className="px-5 py-3"><span className="font-semibold">{c.candidate_name}</span><span className="block text-muted">{c.candidate_email}</span></td>
                <td className="px-5 py-3"><Link href={`/cases/${c.code}`}>{c.code}</Link></td>
                <td className="px-5 py-3"><Pill tone={TONE[c.status] ?? "pending"}>{CASE_STATUS_LABEL[c.status]}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
