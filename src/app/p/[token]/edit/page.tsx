import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCandidate } from "@/lib/auth";
import { getPassport } from "@/lib/repo";
import { EditForm } from "./edit-form";

export default async function EditProfilePage({ params }: PageProps<"/p/[token]/edit">) {
  const { token } = await params;
  const p = getPassport(token);
  if (!p) notFound();
  await requireCandidate(p.candidate.id, `/p/${token}/edit`);
  return (
    <div className="mt-6 space-y-4">
      <nav className="text-sm text-muted"><Link href={`/p/${token}`}>My passport</Link> / Edit profile</nav>
      <h1 className="text-2xl font-bold">Edit my profile</h1>
      <p className="text-sm text-muted">Employers searching the pool see your role, experience, city, skills and notice period, never your name or contact until you accept.</p>
      <EditForm token={token} candidate={p.candidate} />
    </div>
  );
}
