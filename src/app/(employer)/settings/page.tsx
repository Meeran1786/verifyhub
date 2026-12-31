import { requireUser } from "@/lib/auth";
import { orgMembers, pendingInvites } from "@/lib/team";
import { providerSummary } from "@/lib/providers";
import { demoInboxEnabled, gmailConfigured } from "@/lib/mailer";
import { PACKAGES, CHECK_LABEL, formatDay } from "@/lib/domain";
import { Card, Pill } from "@/components/ui";
import { InviteForm, MemberControls } from "./team-forms";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const user = await requireUser();
  const { denied } = await searchParams;
  const admin = user.role === "admin";
  const members = orgMembers(user.org_id);
  const invites = admin ? pendingInvites(user.org_id) : [];
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>
      {denied && <p role="alert" className="rounded-lg bg-amber-soft p-3 text-sm text-amber">Only an admin can do that. Ask an admin on your team.</p>}
      <Card>
        <h2 className="font-semibold">{user.org_name}</h2>
        <p className="mt-1 text-sm text-muted">You&apos;re signed in as {user.name} ({user.role}).</p>
      </Card>

      <Card>
        <h2 className="font-semibold">Team</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{m.name} · <span className="text-muted">{m.email}</span></span>
              {admin && m.id !== user.id ? <MemberControls id={m.id} role={m.role} /> : <Pill tone="pending">{m.role === "admin" ? "Admin" : "Recruiter"}</Pill>}
            </li>
          ))}
          {invites.map((i) => (
            <li key={`i${i.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{i.name} · <span className="text-muted">{i.email}</span></span>
              <Pill tone="in_progress">Invited {formatDay(i.created_at)}</Pill>
            </li>
          ))}
        </ul>
        {admin ? <InviteForm /> : <p className="mt-3 text-sm text-muted">Admins can invite people and buy credits. Recruiters run verifications and hiring.</p>}
      </Card>

      <Card>
        <h2 className="font-semibold">Email</h2>
        <p className="mt-1 text-sm">
          {gmailConfigured() ? (
            <>Sending through Gmail as <span className="font-semibold">{process.env.VH_GMAIL_USER}</span>.</>
          ) : (
            <>Not connected. Emails are kept in the message log{demoInboxEnabled() ? <> (see the <a href="/inbox">demo inbox</a>)</> : ""} instead of being sent. Set VH_GMAIL_USER and VH_GMAIL_APP_PASSWORD to send through Gmail.</>
          )}
        </p>
      </Card>

      <Card>
        <h2 className="font-semibold">Check providers</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {providerSummary().map((p) => (
            <li key={p.type} className="flex justify-between gap-2">
              <span>{CHECK_LABEL[p.type]}</span>
              <span className="flex items-center gap-2 text-muted">{p.name}<Pill tone={p.mode === "webhook" ? "verified" : "clarification"}>{p.mode === "webhook" ? "Live" : "Simulated"}</Pill></span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Simulated checks return results from the details and files the candidate gives. They are not real verifications.</p>
      </Card>

      <Card>
        <h2 className="font-semibold">Check packages</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {PACKAGES.map((p) => <li key={p.id}><span className="font-semibold">{p.name}</span> · {p.checks.map((c) => CHECK_LABEL[c]).join(", ")}</li>)}
        </ul>
      </Card>
    </div>
  );
}
