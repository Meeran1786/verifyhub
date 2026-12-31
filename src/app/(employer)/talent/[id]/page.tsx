import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { openJobs, talentProfile } from "@/lib/market";
import { CASE_STATUS_LABEL, CHECK_LABEL, formatDay, STAGE_LABEL, type CaseStatus, type CheckType } from "@/lib/domain";
import { addToJob } from "@/app/employer-actions";
import { ActionForm } from "@/components/action-form";
import { btn, Card, input, label, Pill } from "@/components/ui";

export default async function TalentPage({ params }: PageProps<"/talent/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const t = talentProfile(user.org_id, Number(id));
  if (!t) notFound();
  const verified = (JSON.parse(t.verified_checks) as CheckType[]).filter((k) => k !== "documents");
  const jobs = openJobs(user.org_id).filter((j) => !t.applications.some((a) => a.job_id === j.id));
  const verifyHref = `/cases/new?${new URLSearchParams({ name: t.name, email: t.email ?? "", role: t.applications[0]?.title ?? t.headline ?? "" })}`;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/requests">Profile requests</Link> / {t.name}</nav>
      <Card>
        <h1 className="text-xl font-bold">{t.name}</h1>
        <p className="text-sm text-muted">{[t.headline, t.years_exp !== null ? `${t.years_exp} yrs` : null, t.city].filter(Boolean).join(" · ")}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Verified">
          {verified.map((k) => <li key={k} className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-semibold text-teal-dark">✓ {CHECK_LABEL[k]}</li>)}
        </ul>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="text-muted">Skills</dt><dd>{t.skills}</dd>
          <dt className="text-muted">Notice</dt><dd>{t.notice_days === 0 ? "Immediate" : `${t.notice_days ?? "?"} days`}</dd>
          <dt className="text-muted">Verified</dt><dd>{t.verified_at ? `${formatDay(t.verified_at)} ${new Date(t.verified_at).getFullYear()}` : "Not yet"}</dd>
          {t.unlocked ? (
            <>
              <dt className="text-muted">Email</dt><dd><a href={`mailto:${t.email}`}>{t.email}</a></dd>
              <dt className="text-muted">Phone</dt><dd>{t.phone ?? "Not shared"}</dd>
            </>
          ) : (
            <>
              <dt className="text-muted">Contact</dt><dd>Hidden until the candidate accepts your request. <Link href="/pool">Go to the pool</Link></dd>
            </>
          )}
        </dl>
      </Card>

      {t.unlocked && (
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <h2 className="font-semibold">Jobs</h2>
            {t.applications.length === 0 ? <p className="mt-2 text-sm text-muted">Not on any job yet.</p> : (
              <ul className="mt-2 space-y-2 text-sm">
                {t.applications.map((a) => (
                  <li key={a.id} className="flex justify-between gap-2"><Link href={`/jobs/${a.job_id}`}>{a.title}</Link><Pill tone="pending">{STAGE_LABEL[a.stage]}</Pill></li>
                ))}
              </ul>
            )}
            {jobs.length > 0 && (
              <ActionForm action={addToJob.bind(null, t.id)} submit="Add to job" className="mt-4 flex flex-wrap items-end gap-2" buttonClass={btn.secondary}>
                <div className="min-w-0 flex-1">
                  <label htmlFor="jobId" className={label}>Add to a job</label>
                  <select id="jobId" name="jobId" className={input}>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select>
                </div>
              </ActionForm>
            )}
          </Card>
          <Card>
            <h2 className="font-semibold">Verification with {user.org_name}</h2>
            {t.cases.length === 0 ? (
              <p className="mt-2 text-sm text-muted">The passport covers what&apos;s shown above. Run your own pre-offer check if your policy needs one.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {t.cases.map((c) => <li key={c.code} className="flex justify-between gap-2"><Link href={`/cases/${c.code}`}>{c.code} · {c.role}</Link><Pill tone="pending">{CASE_STATUS_LABEL[c.status as CaseStatus]}</Pill></li>)}
              </ul>
            )}
            <Link href={verifyHref} className={`${btn.secondary} mt-4 no-underline hover:text-ink`}>Start a verification</Link>
          </Card>
        </div>
      )}
    </div>
  );
}
