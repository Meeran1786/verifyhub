import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCandidate } from "@/lib/auth";
import { getPassport } from "@/lib/repo";
import { requestsForCandidate } from "@/lib/market";
import { CASE_STATUS_LABEL, CHECK_LABEL, formatDay, initials, type CheckType } from "@/lib/domain";
import { candidateSignOut, startNewSelfVerification } from "@/app/candidate-actions";
import { Avatar, btn, Pill } from "@/components/ui";
import { ExplainForm } from "@/components/explain-form";
import { VisibilityToggle } from "./visibility-toggle";
import { RequestButtons } from "./request-buttons";

export default async function PassportPage({ params, searchParams }: PageProps<"/p/[token]">) {
  const { token } = await params;
  const { saved } = await searchParams;
  const p = getPassport(token);
  if (!p) notFound();
  await requireCandidate(p.candidate.id, `/p/${token}`);
  const { candidate: c, openExceptions, views, cases } = p;
  const requests = requestsForCandidate(c.id);
  const pending = requests.filter((r) => r.status === "pending");
  const answered = requests.filter((r) => r.status !== "pending");
  const verified = (JSON.parse(c.verified_checks) as CheckType[]).filter((k) => k !== "documents");
  const validUntil = c.verified_at ? new Date(new Date(c.verified_at).getTime() + 365 * 864e5) : null;
  const inFlight = cases.find((k) => ["awaiting_consent", "collecting"].includes(k.status));

  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My verified passport</h1>
        <form action={candidateSignOut}><button className="min-h-11 text-sm text-muted underline">Sign out</button></form>
      </div>
      {saved && <p role="status" className="rounded-lg bg-teal-soft p-3 text-sm">Profile saved.</p>}

      <section className="rounded-2xl bg-navy p-5 text-white">
        <div className="flex items-center gap-4">
          <Avatar text={initials(c.name)} size={52} onDark />
          <div>
            <div className="text-lg font-bold">{c.name}</div>
            <div className="text-sm text-slate-300">{[c.headline, c.years_exp ? `${c.years_exp} yrs` : null, c.city].filter(Boolean).join(" · ")}</div>
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Verified checks">
          {verified.map((k) => (
            <li key={k} className="rounded-full bg-teal px-3 py-1 text-xs font-semibold">✓ {CHECK_LABEL[k]}</li>
          ))}
          {openExceptions.length > 0 && (
            <li className="rounded-full bg-amber-soft px-3 py-1 text-xs font-semibold text-amber">{openExceptions.length} to clarify</li>
          )}
        </ul>
        <p className="mt-4 text-xs text-slate-300">
          {c.verified_at && validUntil
            ? `Verified ${formatDay(c.verified_at)} ${new Date(c.verified_at).getFullYear()} · valid for 12 months`
            : "No checks completed yet"}
        </p>
      </section>

      {pending.map((r) => (
        <section key={r.id} className="rounded-xl border border-teal bg-teal-soft/50 p-4">
          <h2 className="font-semibold">{r.org_name} would like to see your profile</h2>
          <p className="mt-1 text-sm">
            {r.job_title ? `For their ${r.job_title} role${r.job_location ? ` in ${r.job_location}` : ""}. ` : ""}
            If you accept, they see your name, email and phone. If you decline, they see nothing more.
          </p>
          {r.message && <blockquote className="mt-2 rounded-lg bg-white p-3 text-sm">&ldquo;{r.message}&rdquo;</blockquote>}
          <RequestButtons token={token} requestId={r.id} />
        </section>
      ))}

      <section className="flex items-center justify-between gap-3 rounded-xl border border-line p-4">
        <div>
          <h2 id="vis-label" className="font-semibold">Visible to employers</h2>
          <p className="text-sm text-muted">Let verified companies find you. Your name and contact stay hidden until you accept a request.</p>
        </div>
        <VisibilityToggle token={token} visible={c.pool_visible === 1} />
      </section>

      <section className="rounded-xl border border-line p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">My profile</h2>
          <Link href={`/p/${token}/edit`} className="text-sm font-semibold">Edit</Link>
        </div>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Skills</dt><dd>{c.skills || "Not added"}</dd>
          <dt className="text-muted">Notice</dt><dd>{c.notice_days === null ? "Not added" : c.notice_days === 0 ? "Immediate" : `${c.notice_days} days`}</dd>
          <dt className="text-muted">Status</dt><dd>{c.availability === "active" ? "Actively looking" : c.availability === "not_looking" ? "Not looking" : "Open to offers"}</dd>
        </dl>
      </section>

      {openExceptions.map((e) => (
        <section key={e.id} className="rounded-xl border border-amber bg-amber-soft/40 p-4">
          <h2 className="font-semibold">Explain a date overlap</h2>
          <p className="mt-1 text-sm">{e.description.replace(" This is not a finding of misconduct.", "")} Add a note so HR sees your side.</p>
          <ExplainForm token={e.consent_token} exceptionId={e.id} back={`/p/${token}`} />
        </section>
      ))}

      <section className="rounded-xl border border-line p-4">
        <h2 className="font-semibold">My verifications</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {cases.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3">
              <Link href={`/c/${k.consent_token}`}>{k.org_name === "VerifyHire" ? "My own verification" : `${k.org_name} · ${k.role}`}</Link>
              <Pill tone={k.status === "closed" || k.status === "ready" ? "verified" : k.status === "needs_review" ? "clarification" : "pending"}>
                {CASE_STATUS_LABEL[k.status]}
              </Pill>
            </li>
          ))}
        </ul>
        {!inFlight && (
          <form action={startNewSelfVerification.bind(null, token)} className="mt-3">
            <button className={`${btn.secondary} w-full`}>{verified.length ? "Refresh my verification" : "Verify myself now"}</button>
          </form>
        )}
      </section>

      <section className="rounded-xl border border-line p-4">
        <h2 className="font-semibold">Who saw my profile</h2>
        {views.length === 0 && answered.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No one yet.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {views.map((v, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{v.org_name} · {v.level === "full" ? "full profile" : "summary only"}</span>
                <span className="text-muted">{formatDay(v.at)}</span>
              </li>
            ))}
            {answered.map((r) => (
              <li key={`r${r.id}`} className="flex justify-between gap-3">
                <span>{r.org_name} request · {r.status === "accepted" ? "you accepted" : "you declined"}</span>
                <span className="text-muted">{formatDay(r.responded_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
