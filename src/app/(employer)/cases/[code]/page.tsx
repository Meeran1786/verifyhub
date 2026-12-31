import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCaseForOrg } from "@/lib/repo";
import {
  CASE_STATUS_LABEL, CHECK_LABEL, CHECK_STATUS_LABEL, DECISION_LABEL, DOC_SHORT, formatDay, initials,
} from "@/lib/domain";
import { resendConsent } from "@/app/actions";
import { currentMonth, detectOverlaps } from "@/lib/engine";
import { Avatar, btn, Card, Pill, StatusIcon } from "@/components/ui";
import { EmploymentTimeline } from "@/components/timeline";
import { CopyLink } from "@/components/copy-link";
import { DecisionDialog } from "./decision-dialog";
import { ExceptionActions } from "./exception-actions";

export default async function CasePage({ params, searchParams }: PageProps<"/cases/[code]">) {
  const user = await requireUser();
  const { code } = await params;
  const { sent } = await searchParams;
  const d = getCaseForOrg(user.org_id, code);
  if (!d) notFound();
  const { case: c, candidate, checks, employments, exceptions, audit } = d;

  // A check waiting on clarification is not complete yet.
  const done = checks.filter((x) => ["verified", "unable"].includes(x.status)).length;
  const openExceptions = exceptions.filter((e) => e.status !== "resolved");
  const overlapNote = new Map<number, string>();
  for (const o of detectOverlaps(employments, currentMonth())) {
    overlapNote.set(employments[o.b].id, `Overlaps ${employments[o.a].employer.split(" ")[0]} by ${o.months} months`);
  }
  const canDecide = !["awaiting_consent", "declined", "withdrawn"].includes(c.status);
  const consentUrl = `/c/${c.consent_token}`;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href="/cases">Verification cases</Link> / Case #{c.code}
        </nav>
        <div className="flex flex-wrap gap-2">
          <Link href={`/cases/${c.code}/report`} className={`${btn.secondary} no-underline hover:text-ink`}>Download report</Link>
          {canDecide && <DecisionDialog code={c.code} current={c.decision} />}
        </div>
      </div>

      {sent && c.status === "awaiting_consent" && (
        <div role="status" className="rounded-xl border border-teal bg-teal-soft p-4 text-sm">
          <p className="font-semibold">Request emailed to {candidate.name} ({candidate.email}).</p>
          <p className="mt-1 text-muted">
            They confirm it&apos;s them with a code sent to the same email, then review and agree. You can also share the link yourself.
          </p>
          <div className="mt-3"><CopyLink path={consentUrl} /></div>
        </div>
      )}

      <Card className="flex flex-wrap items-center gap-5">
        <Avatar text={initials(candidate.name)} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">{candidate.name}</h1>
          <p className="text-sm text-muted">
            {[candidate.headline, `Applied for ${c.role}`, candidate.city].filter(Boolean).join(" · ")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {c.consent_at ? (
              <Pill tone="verified">Consent given {formatDay(c.consent_at)}</Pill>
            ) : (
              <Pill tone={c.status === "declined" ? "unable" : "pending"}>{CASE_STATUS_LABEL[c.status]}</Pill>
            )}
            <Pill tone="pending">Package: {c.package}</Pill>
            {c.decision && <Pill tone="verified">Decision: {DECISION_LABEL[c.decision]}</Pill>}
          </div>
        </div>
        <div className="w-full sm:w-44">
          <div className="text-sm text-muted">Checks complete</div>
          <div className="text-2xl font-bold">{done} of {checks.length}</div>
          <div className="mt-2 h-2 rounded-full bg-slate-100" aria-hidden="true">
            <div className="h-2 rounded-full bg-teal" style={{ width: `${(done / Math.max(checks.length, 1)) * 100}%` }} />
          </div>
        </div>
      </Card>

      {c.status === "awaiting_consent" && !sent && (
        <Card className="text-sm">
          <p>Waiting for {candidate.name.split(" ")[0]} to review and accept the request.</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <CopyLink path={consentUrl} />
            <form action={resendConsent.bind(null, c.code)}><button className={btn.ghost}>Email a reminder</button></form>
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {checks.map((x) => (
          <Card key={x.id} className="flex gap-3">
            <StatusIcon status={x.status} />
            <div>
              <h2 className="font-semibold">{CHECK_LABEL[x.type]}</h2>
              <p className={`text-sm font-semibold ${x.status === "clarification" ? "text-amber" : x.status === "verified" ? "text-teal" : "text-muted"}`}>
                {x.type === "documents" && x.status === "verified" ? "Consistent" : CHECK_STATUS_LABEL[x.status]}
              </p>
              {x.summary && <p className="mt-1 text-xs text-muted">{x.summary}</p>}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card id="evidence" className="scroll-mt-6 lg:col-span-2">
          <h2 className="font-semibold">Employment timeline</h2>
          <p className="mb-4 text-sm text-muted">Declared history compared with employer responses and documents.</p>
          <EmploymentTimeline jobs={employments} overlapNote={overlapNote} />
        </Card>

        <div className="space-y-5">
          {exceptions.map((e) => (
            e.status === "resolved" ? (
              <Card key={e.id}>
                <h2 className="font-semibold">Exception reviewed</h2>
                <p className="mt-2 text-sm text-muted">{e.description}</p>
                {e.candidate_response && (
                  <blockquote className="mt-2 rounded-lg bg-canvas p-3 text-sm">&ldquo;{e.candidate_response}&rdquo;</blockquote>
                )}
              </Card>
            ) : (
            <section key={e.id} className="rounded-xl border border-amber bg-amber-soft/40 p-5">
              <h2 className="font-semibold text-amber">
                {openExceptions.length === 1 ? "1 exception to review" : `${openExceptions.length} exceptions to review`}
              </h2>
              <p className="mt-2 text-sm">{e.description}</p>
              <p className="mt-3 text-sm">
                <span className="font-semibold">Candidate response </span>
                {e.status === "responded" ? (
                  <span className="text-muted">Received {formatDay(e.responded_at)}</span>
                ) : e.status === "awaiting_candidate" ? (
                  <span className="text-muted">
                    Waiting · requested {formatDay(e.requested_at)}
                    {e.reminder_at && ` · reminded ${formatDay(e.reminder_at)}`}
                  </span>
                ) : (
                  <span className="text-muted">Not requested yet</span>
                )}
              </p>
              {e.candidate_response && (
                <blockquote className="mt-2 rounded-lg bg-white p-3 text-sm">&ldquo;{e.candidate_response}&rdquo;</blockquote>
              )}
              <ExceptionActions code={c.code} exception={e} />
            </section>
            )
          ))}

          <Card>
            <h2 className="font-semibold">Audit trail</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {audit.map((a) => (
                <li key={a.id} className="flex gap-2">
                  <span className="w-14 shrink-0 text-muted">{formatDay(a.at)}</span>
                  <span>{a.text}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {(d.documents.length > 0 || c.address_line || c.purged_at) && (
        <Card>
          <h2 className="font-semibold">Documents and address</h2>
          {c.purged_at ? (
            <p className="mt-2 text-sm text-muted">Personal data was deleted on {formatDay(c.purged_at)} after the {c.retention_days}-day retention period. Results and the audit trail are kept.</p>
          ) : (
            <>
              {c.address_line && <p className="mt-2 text-sm"><span className="text-muted">Current address: </span>{c.address_line}, PIN {c.address_pin}</p>}
              <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                {d.documents.map((f) => (
                  <li key={f.id}>
                    <a href={`/files/${f.id}`} target="_blank" rel="noreferrer" className={`${btn.secondary} no-underline hover:text-ink`}>
                      {DOC_SHORT[f.kind]} <span className="font-normal text-muted">{Math.max(1, Math.round(f.size / 1024))} KB</span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">Files are deleted {c.retention_days} days after the case closes.</p>
            </>
          )}
        </Card>
      )}

      {c.decision_note && (
        <Card className="text-sm">
          <h2 className="font-semibold">Decision note</h2>
          <p className="mt-1">{c.decision_note}</p>
        </Card>
      )}

      <p className="text-center text-xs text-muted">
        AI organises the evidence and flags inconsistencies. The hiring decision is always made by your team.
      </p>
    </div>
  );
}
