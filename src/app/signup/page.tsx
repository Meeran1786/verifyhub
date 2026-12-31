import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { SIGNUP_FREE_CREDITS } from "@/lib/domain";
import { Logo } from "@/components/ui";
import { SignUpForm } from "./sign-up-form";

export default async function SignUpPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-line bg-white p-8">
        <Logo />
        <h1 className="mt-6 text-xl font-bold">Create an employer account</h1>
        <p className="mt-1 text-sm text-muted">Start with {SIGNUP_FREE_CREDITS} free verification credits. No card needed.</p>
        <SignUpForm />
        <p className="mt-4 text-sm text-muted">Already have an account? <Link href="/login">Sign in</Link></p>
      </div>
    </main>
  );
}
