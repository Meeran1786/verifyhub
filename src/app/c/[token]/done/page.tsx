import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCaseByToken } from "@/lib/repo";
import { requireCandidate } from "@/lib/auth";
import { CHECK_LABEL, CHECK_STATUS_LABEL, DOC_SHORT } from "@/lib/domain";
import { withdrawConsent } from "@/app/actions";
import { btn, StatusIcon } from "@/components/ui";
import { ExplainForm } from "@/components/explain-form";

export default async function DonePage({ params }: PageProps<"/c/[token]/done">) {
  const { token } = await params;
  const d = getCaseByToken(token);
  if (!d) notFound();
  await requireCandidate(d.candidate.id, `/c/${token}/done`);
  const { case: c } = d;
  if (c.status === "awaiting_consent" || c.status === "declined") redirect(`/c/${token}`);
  if (c.status === "collecting") redirect(`/c/${token}/details`);
  const waiting = d.exceptions.filter((e) => e.status === "awaiting_candidate");
  const withdrawn = c.status === "withdrawn";

  return (
    <div className="mt-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{withdrawn ? "You withdrew consent" : "Your verification"}</h1>
        <p className="mt-2 text-sm text-muted">
          {withdrawn
            ? `Checks have stopped and ${d.org_name} has been told. Results already gathered are deleted after the retention period.`
            : `For ${d.org_name} · ${c.role}. You can see every result here, the same as HR does.`}
        </p>
      </div>

      <ul className="space-y-3">
        {d.checks.map((x) => (
          <li key={x.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
            <StatusIcon status={x.status} />
            <div className="text-sm">
              <div className="font-semibold">{CHECK_LABEL[x.type]}</div>
              <div className="text-muted">{CHECK_STATUS_LABEL[x.status]}{x.summary ? ` · ${x.summary}` : ""}</div>
            </div>
          </li>
        ))}
      </ul>

      {d.documents.length > 0 && (
        <section className="rounded-xl border border-line p-4">
          <h2 className="text-sm font-semibold">What you uploaded</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {d.documents.map((f) => (
              <li key={f.id}><a href={`/files/${f.id}`} target="_blank" rel="noreferrer">{DOC_SHORT[f.kind]}</a> <span className="text-muted">· {f.filename}</span></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Deleted {c.retention_days} days after the case closes.</p>
        </section>
      )}

      {waiting.map((e) => (
        <section key={e.id} className="rounded-xl border border-amber bg-amber-soft/40 p-4">
          <h2 className="font-semibold text-amber">Please explain</h2>
          <p className="mt-1 text-sm">{e.description.replace(" This is not a finding of misconduct.", "")} Add a note so HR sees your side.</p>
          <ExplainForm token={token} exceptionId={e.id} back={`/c/${token}/done`} />
        </section>
      ))}

      {d.exceptions.filter((e) => e.status === "responded").map((e) => (
        <p key={e.id} className="rounded-lg bg-teal-soft p-3 text-sm">Your explanation was sent to {d.org_name}.</p>
      ))}

      <div className="space-y-2">
        <Link href={`/p/${d.candidate.passport_token}`} className={`${btn.secondary} w-full no-underline hover:text-ink`}>
          Open my verified passport
        </Link>
        {!withdrawn && c.status !== "closed" && (
          <form action={withdrawConsent.bind(null, token)}>
            <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-sm font-semibold text-danger hover:bg-red-50">Withdraw consent</button>
          </form>
        )}
      </div>
    </div>
  );
}
