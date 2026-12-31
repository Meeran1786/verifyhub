import Link from "next/link";
import { Logo } from "@/components/ui";
import { JoinForm } from "./join-form";

// Candidates sign up on their own, verify once, and reuse it with any employer.
export default function JoinPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto min-h-screen max-w-md bg-white px-5 pb-10 pt-6 sm:my-6 sm:min-h-0 sm:rounded-2xl sm:border sm:border-line">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold">Get verified once, use it everywhere</h1>
        <p className="mt-2 text-sm text-muted">
          Build a verified passport for your ID, work history, education and documents. It&apos;s free for candidates.
          Employers only see you if you switch on &ldquo;Visible to employers&rdquo;, and only see your name when you accept their request.
        </p>
        <JoinForm />
        <p className="mt-6 text-sm text-muted">Already joined? <Link href="/me">Open my passport</Link></p>
      </div>
    </div>
  );
}
