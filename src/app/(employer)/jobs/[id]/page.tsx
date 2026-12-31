import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getJob, pipeline } from "@/lib/market";
import { CHECK_LABEL, formatInr, STAGE_LABEL, STAGES, SUCCESS_FEE_RATE, type CheckType, type Stage } from "@/lib/domain";
import { setJobStatus } from "@/app/employer-actions";
import { btn, Card, Pill } from "@/components/ui";
import { StageControls } from "./stage-controls";

const TONE: Partial<Record<Stage, string>> = { hired: "verified", rejected: "unable", requested: "in_progress", offer: "clarification" };

export default async function JobPage({ params }: PageProps<"/jobs/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const job = getJob(user.org_id, Number(id));
  if (!job) notFound();
  const cards = pipeline(user.org_id, job.id);
  const firstSkill = job.skills.split(",")[0]?.trim() ?? "";
  const poolHref = `/pool?${new URLSearchParams({ job: String(job.id), q: firstSkill, exp: "any" })}`;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/jobs">Jobs and hiring</Link> / {job.title}</nav>
      <Card className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">{job.title}</h1>
          <p className="text-sm text-muted">{[job.location, `${job.min_years}–${job.max_years} yrs`, job.salary_band].filter(Boolean).join(" · ")}</p>
          <p className="mt-1 text-sm">{job.skills}</p>
          {job.description && <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-muted">{job.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {job.status === "open" && <Link href={poolHref} className={`${btn.primary} no-underline hover:text-white`}>Find people in the pool</Link>}
          <form action={setJobStatus.bind(null, job.id, job.status === "open" ? "closed" : "open")}>
            <button className={btn.secondary}>{job.status === "open" ? "Close job" : "Reopen job"}</button>
          </form>
        </div>
      </Card>

      {cards.length === 0 && (
        <Card className="text-sm text-muted">Nobody on this job yet. Shortlist or request profiles from the pool and they appear here.</Card>
      )}

      {STAGES.filter((s) => cards.some((c) => c.stage === s)).map((s) => (
        <section key={s} aria-labelledby={`stage-${s}`} className="space-y-2">
          <h2 id={`stage-${s}`} className="text-sm font-semibold text-muted">{STAGE_LABEL[s]} · {cards.filter((c) => c.stage === s).length}</h2>
          {cards.filter((c) => c.stage === s).map((c) => (
            <Card key={c.id} className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <Link href={`/talent/${c.candidate_id}`} className="font-semibold">{c.display}</Link>
                <p className="text-sm text-muted">{[c.headline, c.years_exp !== null ? `${c.years_exp} yrs` : null, c.city].filter(Boolean).join(" · ")}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {(JSON.parse(c.verified_checks) as CheckType[]).filter((k) => k !== "documents").map((k) => (
                    <li key={k} className="rounded-full bg-teal-soft px-2 py-0.5 text-xs font-semibold text-teal-dark">✓ {CHECK_LABEL[k]}</li>
                  ))}
                  <li><Pill tone={TONE[c.stage] ?? "pending"}>{STAGE_LABEL[c.stage]}</Pill></li>
                </ul>
                {c.email && <p className="mt-2 text-sm"><a href={`mailto:${c.email}`}>{c.email}</a></p>}
                {c.note && <p className="mt-1 text-sm text-muted">{c.note}</p>}
                {c.stage === "hired" && c.annual_ctc_paise && (
                  <p className="mt-1 text-sm text-muted">First-year CTC {formatInr(c.annual_ctc_paise)}</p>
                )}
              </div>
              {c.unlocked && c.stage !== "hired" && c.stage !== "rejected" && (
                <StageControls appId={c.id} stage={c.stage} feeRate={SUCCESS_FEE_RATE} />
              )}
              {!c.unlocked && c.stage === "shortlisted" && (
                <Link href={poolHref} className={`${btn.secondary} no-underline hover:text-ink`}>Request profile in the pool</Link>
              )}
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}
