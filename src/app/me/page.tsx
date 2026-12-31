import Link from "next/link";
import { redirect } from "next/navigation";
import { currentCandidateId } from "@/lib/auth";
import { candidateById } from "@/lib/candidates";
import { Logo } from "@/components/ui";
import { SignInForm } from "./sign-in-form";

// Candidate sign-in: an email, then a code. Lands on their passport.
export default async function MePage() {
  const id = await currentCandidateId();
  const c = id ? candidateById(id) : undefined;
  if (c) redirect(`/p/${c.passport_token}`);
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto min-h-screen max-w-md bg-white px-5 pb-10 pt-6 sm:my-6 sm:min-h-0 sm:rounded-2xl sm:border sm:border-line">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold">Open my verified passport</h1>
        <p className="mt-2 text-sm text-muted">Enter the email you used with VerifyHire. We&apos;ll send you a code, no password needed.</p>
        <SignInForm />
        <p className="mt-6 text-sm text-muted">
          New here? <Link href="/join">Create your verified passport</Link>
        </p>
        <p className="mt-2 text-sm text-muted">
          Hiring? <Link href="/login">Employer sign-in</Link>
        </p>
      </div>
    </div>
  );
}
