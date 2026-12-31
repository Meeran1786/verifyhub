import { notFound } from "next/navigation";
import { candidateByEmail, candidateForPath } from "@/lib/candidates";
import { maskEmail } from "@/lib/sign";
import { demoInboxEnabled } from "@/lib/mailer";
import { Logo } from "@/components/ui";
import { CodeForm } from "./code-form";

const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// Second step for every candidate page: a 6-digit code sent to the
// candidate's email proves the link is being opened by them.
export default async function VerifyPage({ searchParams }: PageProps<"/verify">) {
  const sp = await searchParams;
  const next = str(sp.next) || "/me";
  const email = str(sp.email);
  const c = email ? candidateByEmail(email) : candidateForPath(next);
  if (!email && !c) notFound();
  const shown = email ? maskEmail(email) : maskEmail(c!.email);
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto min-h-screen max-w-md bg-white px-5 pb-10 pt-6 sm:my-6 sm:min-h-0 sm:rounded-2xl sm:border sm:border-line">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold">Confirm it&apos;s you</h1>
        <p className="mt-2 text-sm text-muted">
          {str(sp.known)
            ? "You already have a VerifyHire account, so we'll sign you in to it. "
            : ""}
          We {str(sp.sent) ? "sent" : "will send"} a 6-digit code to <span className="font-semibold text-ink">{shown}</span>
          {email ? " if it has an account" : ""}. This keeps your verification private even if someone else gets the link.
        </p>
        <CodeForm next={next} email={email} alreadySent={Boolean(str(sp.sent))} />
        {demoInboxEnabled() && (
          <p className="mt-6 rounded-lg bg-canvas p-3 text-xs text-muted">
            Email isn&apos;t connected to Gmail on this server, so codes appear in the <a href="/inbox" target="_blank">demo inbox</a>.
          </p>
        )}
      </div>
    </div>
  );
}
