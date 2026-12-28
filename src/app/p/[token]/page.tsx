import { notFound } from "next/navigation";
import { getPassport } from "@/lib/repo";
import { CHECK_LABEL, formatDay, initials, type CheckType } from "@/lib/domain";
import { Avatar } from "@/components/ui";
import { ExplainForm } from "@/components/explain-form";
import { VisibilityToggle } from "./visibility-toggle";

export default async function PassportPage({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  const p = getPassport(token);
  if (!p) notFound();
  const { candidate: c, openExceptions, views } = p;
  const verified = (JSON.parse(c.verified_checks) as CheckType[]).filter((k) => k !== "documents");
  const validUntil = c.verified_at ? new Date(new Date(c.verified_at).getTime() + 365 * 864e5) : null;

  return (
    <div className="mt-6 space-y-5">
      <h1 className="text-2xl font-bold">My verified passport</h1>

      <section className="rounded-2xl bg-navy p-5 text-white">
        <div className="flex items-center gap-4">
          <Avatar text={initials(c.name)} size={52} onDark />
          <div>
            <div className="text-lg font-bold">{c.name}</div>
            <div className="text-sm text-slate-300">{[c.headline, c.years_exp ? `${c.years_exp} yrs` : null].filter(Boolean).join(" · ")}</div>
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

      <section className="flex items-center justify-between gap-3 rounded-xl border border-line p-4">
        <div>
          <h2 id="vis-label" className="font-semibold">Visible to employers</h2>
          <p className="text-sm text-muted">Let verified companies find you. Your name and contact stay hidden until you accept a request.</p>
        </div>
        <VisibilityToggle token={token} visible={c.pool_visible === 1} />
      </section>

      <section className="rounded-xl border border-line p-4">
        <h2 className="font-semibold">Who saw my profile</h2>
        {views.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No one yet.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {views.map((v, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{v.org_name} · {v.level === "full" ? "full report" : "summary only"}</span>
                <span className="text-muted">{formatDay(v.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {openExceptions.map((e) => (
        <section key={e.id} className="rounded-xl border border-amber bg-amber-soft/40 p-4">
          <h2 className="font-semibold">Explain a date overlap</h2>
          <p className="mt-1 text-sm">{e.description.replace(" This is not a finding of misconduct.", "")} Add a note so HR sees your side.</p>
          <ExplainForm token={e.consent_token} exceptionId={e.id} back={`/p/${token}`} />
        </section>
      ))}
    </div>
  );
}
