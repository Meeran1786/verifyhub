import { notFound } from "next/navigation";
import { getInvite } from "@/lib/team";
import { Logo } from "@/components/ui";
import { AcceptForm } from "./accept-form";

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const inv = getInvite(token);
  if (!inv) notFound();
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-white p-8">
        <Logo />
        {inv.accepted_at ? (
          <p className="mt-6 text-sm">This invite has been used. <a href="/login">Sign in</a></p>
        ) : (
          <>
            <h1 className="mt-6 text-xl font-bold">Join {inv.org_name}</h1>
            <p className="mt-1 text-sm text-muted">Hi {inv.name.split(" ")[0]}, set a password for {inv.email}.</p>
            <AcceptForm token={token} />
          </>
        )}
      </div>
    </main>
  );
}
