import { formatMonth, monthIndex } from "@/lib/domain";
import type { Employment } from "@/lib/repo";
import { currentMonth } from "@/lib/engine";

/** Declared employment on a year axis, coloured by what employers confirmed. */
export function EmploymentTimeline({ jobs, overlapNote }: { jobs: Employment[]; overlapNote?: Map<number, string> }) {
  if (jobs.length === 0) return <p className="text-sm text-muted">The candidate hasn&apos;t added their employment history yet.</p>;
  const nowM = currentMonth();
  const startYear = Math.min(...jobs.map((j) => Number(j.start_month.slice(0, 4))));
  const endYear = Number(nowM.slice(0, 4));
  const from = startYear * 12;
  const to = (endYear + 1) * 12;
  const pct = (m: number) => ((m - from) / (to - from)) * 100;
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  return (
    <div>
      <div className="relative mb-2 h-5 text-xs text-muted" aria-hidden="true">
        {years.map((y) => (
          <span key={y} className="absolute" style={{ left: `${pct(y * 12)}%` }}>
            {y === endYear ? `${y}–now` : y}
          </span>
        ))}
      </div>
      <ul className="space-y-2">
        {jobs.map((j) => {
          const s = monthIndex(j.start_month);
          const e = monthIndex(j.end_month ?? nowM) + 1;
          const warn = j.status === "clarification";
          const note = overlapNote?.get(j.id);
          return (
            <li key={j.id} className="relative h-12">
              <div
                className={`absolute top-0 text-xs font-semibold whitespace-nowrap ${warn ? "text-amber" : "text-ink"}`}
                style={pct(s) > 45 ? { right: `${100 - pct(e)}%` } : { left: `${pct(s)}%` }}
                aria-hidden="true"
              >
                {j.employer}
                {j.end_month === null ? " (current)" : ""} · {warn ? note ?? "Needs clarification" : `${j.title} · Verified`}
              </div>
              <div
                className={`absolute bottom-1 h-5 rounded-md ${warn ? "border border-amber bg-amber-soft" : "bg-teal"}`}
                style={{ left: `${pct(s)}%`, width: `${Math.max(pct(e) - pct(s), 2)}%` }}
                title={`${j.employer} · ${j.title} · ${formatMonth(j.start_month)} to ${formatMonth(j.end_month)}`}
                aria-hidden="true"
              />
              <span className="sr-only">
                {j.employer}, {j.title}, {formatMonth(j.start_month)} to {formatMonth(j.end_month)}: {warn ? note ?? "needs clarification" : "verified"}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex gap-5 text-xs text-muted">
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-teal" aria-hidden="true" />Verified by employer</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm border border-amber bg-amber-soft" aria-hidden="true" />Needs clarification</span>
      </div>
    </div>
  );
}
