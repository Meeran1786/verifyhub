import { Logo } from "@/components/ui";

// Candidate pages: phone-first. Opened by a private link, then a code
// sent to the candidate's email (see requireCandidate in src/lib/auth.ts).
export default function CandidateLayout({ children }: LayoutProps<"/c">) {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto min-h-screen max-w-md bg-white px-5 pb-10 pt-6 sm:my-6 sm:min-h-0 sm:rounded-2xl sm:border sm:border-line">
        <Logo />
        {children}
      </div>
    </div>
  );
}
