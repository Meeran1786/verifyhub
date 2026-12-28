import Link from "next/link";
import { CASE_STATUS_LABEL, formatDay, type CaseStatus } from "@/lib/domain";
import type { CaseListItem } from "@/lib/repo";
import { Pill } from "./ui";

const TONE: Record<CaseStatus, string> = {
  awaiting_consent: "pending",
  collecting: "pending",
  in_progress: "in_progress",
  needs_review: "clarification",
  ready: "verified",
  declined: "unable",
  withdrawn: "unable",
  closed: "verified",
};

export function CaseTable({ cases }: { cases: CaseListItem[] }) {
  if (cases.length === 0) {
    return <p className="p-5 text-sm text-muted">No verification requests yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
          <tr>
            <th scope="col" className="px-5 py-3 font-semibold">Case</th>
            <th scope="col" className="px-5 py-3 font-semibold">Candidate</th>
            <th scope="col" className="px-5 py-3 font-semibold">Role</th>
            <th scope="col" className="px-5 py-3 font-semibold">Checks</th>
            <th scope="col" className="px-5 py-3 font-semibold">Status</th>
            <th scope="col" className="px-5 py-3 font-semibold">Sent</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => (
            <tr key={c.id} className="border-b border-line last:border-0 hover:bg-canvas">
              <td className="px-5 py-3 font-semibold">
                <Link href={`/cases/${c.code}`}>{c.code}</Link>
              </td>
              <td className="px-5 py-3">{c.candidate_name}</td>
              <td className="px-5 py-3 text-muted">{c.role}</td>
              <td className="px-5 py-3 text-muted">
                {c.done} of {c.total}
                {c.open_exceptions > 0 && <span className="ml-2 font-semibold text-amber">{c.open_exceptions} to review</span>}
              </td>
              <td className="px-5 py-3">
                <Pill tone={TONE[c.status]}>{CASE_STATUS_LABEL[c.status]}</Pill>
              </td>
              <td className="px-5 py-3 text-muted">{formatDay(c.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
