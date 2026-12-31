import { notFound, redirect } from "next/navigation";
import { getCaseByToken } from "@/lib/repo";
import { requireCandidate } from "@/lib/auth";
import { CHECK_CANDIDATE_TEXT, CHECK_LABEL, type CheckType } from "@/lib/domain";
import { giveConsent, declineConsent } from "@/app/actions";
import { btn } from "@/components/ui";

export default async function ConsentPage({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const d = getCaseByToken(token);
  if (!d) notFound();
  await requireCandidate(d.candidate.id, `/c/${token}`);
  const { case: c } = d;
  if (c.status === "collecting") redirect(`/c/${token}/details`);
  if (!["awaiting_consent", "declined"].includes(c.status)) redirect(`/c/${token}/done`);

  if (c.status === "declined") {
    return (
      <div className="mt-8 space-y-4">
        <h1 className="text-2xl font-bold">You chose not to share for now</h1>
        <p className="text-sm text-muted">
          Nothing was shared with {d.org_name}. They can see that you declined, but not why. If you change your mind, ask them to send a new request.
        </p>
      </div>
    );
  }

  const checks = JSON.parse(c.checks) as CheckType[];
  const self = d.org_name === "VerifyHire";
  return (
    <div className="mt-8">
      <h1 className="text-2xl font-bold leading-tight">
        {self ? "Build your verified passport" : `${d.org_name} wants to verify your profile`}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {self ? "You run these checks for yourself. Results go on your passport, which only you control." : `For the role ${c.role}. Nothing is shared until you agree.`}
      </p>

      <section className="mt-6 rounded-xl border border-line p-4">
        <h2 className="text-sm font-semibold">What they will check</h2>
        <ul className="mt-3 space-y-3">
          {checks.map((k) => (
            <li key={k} className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-soft" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#0F766E" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              <span className="text-sm">
                <span className="font-semibold">{k === "employment" ? "Employment history" : CHECK_LABEL[k]}</span>
                <span className="block text-muted">{CHECK_CANDIDATE_TEXT[k]}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <dl className="mt-5 space-y-2 text-sm">
        <div><dt className="inline font-semibold">Why: </dt><dd className="inline">{c.purpose.toLowerCase()}</dd></div>
        <div><dt className="inline font-semibold">Kept for: </dt><dd className="inline">{c.retention_days} days, then deleted</dd></div>
        <div><dt className="inline font-semibold">You can: </dt><dd className="inline">withdraw at any time, see every result, and explain any mismatch before HR decides</dd></div>
      </dl>

      {d.candidate.verified_at && (
        <p className="mt-5 rounded-lg bg-teal-soft p-3 text-sm">
          You already have a verified passport with us. <a href={`/p/${d.candidate.passport_token}`}>View your passport</a>
        </p>
      )}

      <div className="mt-6 space-y-2">
        <form action={giveConsent.bind(null, token)}>
          <button type="submit" className={`${btn.primary} w-full`}>I agree, start verification</button>
        </form>
        <form action={declineConsent.bind(null, token)}>
          <button type="submit" className={`${btn.secondary} w-full`}>Not now</button>
        </form>
      </div>
    </div>
  );
}
