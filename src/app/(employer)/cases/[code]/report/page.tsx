import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCaseForOrg } from "@/lib/repo";
import { CHECK_LABEL, CHECK_STATUS_LABEL, DECISION_LABEL, formatDay, formatMonth } from "@/lib/domain";
import { btn, Logo } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

export default async function ReportPage({ params }: PageProps<"/cases/[code]/report">) {
  const user = await requireUser();
  const { code } = await params;
  const d = getCaseForOrg(user.org_id, code);
  if (!d) notFound();
  const { case: c, candidate, checks, employments, educations, exceptions, audit } = d;
  return (
    <div className="mx-auto max-w-3xl space-y-6 bg-white p-8 print:p-0">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/cases/${c.code}`} className="text-sm">Back to case</Link>
        <PrintButton className={btn.primary} />
      </div>
      <header className="flex items-start justify-between border-b border-line pb-4">
        <div>
          <Logo />
          <h1 className="mt-3 text-2xl font-bold">Verification report · {c.code}</h1>
          <p className="text-sm text-muted">Prepared for {user.org_name} on {formatDay(new Date().toISOString())}</p>
        </div>
      </header>
      <section className="grid grid-cols-2 gap-2 text-sm">
        <div><span className="text-muted">Candidate</span><br />{candidate.name}</div>
        <div><span className="text-muted">Role</span><br />{c.role}</div>
        <div><span className="text-muted">Package</span><br />{c.package}</div>
        <div><span className="text-muted">Consent</span><br />{c.consent_at ? `Given ${formatDay(c.consent_at)}` : "Not given"}</div>
        <div><span className="text-muted">Purpose</span><br />{c.purpose}</div>
        <div><span className="text-muted">Retention</span><br />{c.retention_days} days</div>
      </section>
      <section>
        <h2 className="mb-2 font-semibold">Checks</h2>
        <table className="w-full text-left text-sm">
          <tbody>
            {checks.map((x) => (
              <tr key={x.id} className="border-b border-line">
                <th scope="row" className="py-2 font-medium">{CHECK_LABEL[x.type]}</th>
                <td className="py-2">{CHECK_STATUS_LABEL[x.status]}</td>
                <td className="py-2 text-muted">{x.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {employments.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Employment</h2>
          <ul className="space-y-1 text-sm">
            {employments.map((e) => (
              <li key={e.id}>
                {e.employer}, {e.title}: {formatMonth(e.start_month)} to {formatMonth(e.end_month)} ·{" "}
                {e.status === "verified" ? "Verified" : "Needs clarification"}
              </li>
            ))}
          </ul>
        </section>
      )}
      {educations.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Education</h2>
          <ul className="text-sm">
            {educations.map((e) => <li key={e.id}>{e.degree}, {e.institution}{e.year ? ` (${e.year})` : ""}</li>)}
          </ul>
        </section>
      )}
      {exceptions.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Exceptions</h2>
          {exceptions.map((e) => (
            <div key={e.id} className="mb-2 text-sm">
              <p>{e.description}</p>
              <p className="text-muted">Candidate response: {e.candidate_response ?? "none yet"}</p>
            </div>
          ))}
        </section>
      )}
      {c.decision && (
        <section className="text-sm">
          <h2 className="mb-2 font-semibold">HR decision</h2>
          <p>{DECISION_LABEL[c.decision]} · {formatDay(c.decided_at)}</p>
          {c.decision_note && <p className="text-muted">{c.decision_note}</p>}
        </section>
      )}
      <section>
        <h2 className="mb-2 font-semibold">Audit trail</h2>
        <ol className="space-y-1 text-sm">
          {audit.map((a) => <li key={a.id}>{formatDay(a.at)} · {a.text}</li>)}
        </ol>
      </section>
      <p className="border-t border-line pt-4 text-xs text-muted">
        Results come from checks the candidate consented to. AI organises the evidence and flags inconsistencies; the hiring decision is made by {user.org_name}.
        Checks in this release are simulated and must not be relied on for real hiring decisions.
      </p>
    </div>
  );
}
