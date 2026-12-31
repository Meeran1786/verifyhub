import { notFound } from "next/navigation";
import { connection } from "next/server";
import { demoInboxEnabled, gmailConfigured, recentMessages } from "@/lib/mailer";
import { formatDay } from "@/lib/domain";
import { Logo, Pill } from "@/components/ui";

// Demo inbox: every email the app sent or would have sent. Off in
// production once Gmail is connected (or with VH_DEMO_INBOX=0).
export default async function InboxPage() {
  await connection(); // read the message log on every request
  if (!demoInboxEnabled()) notFound();
  const list = recentMessages(60);
  return (
    <main className="min-h-screen bg-canvas p-4 md:p-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <Logo />
        <h1 className="text-2xl font-bold">Demo inbox</h1>
        <p className="text-sm text-muted">
          {gmailConfigured()
            ? "Emails are being sent through Gmail. This page shows a copy of each one."
            : "Gmail isn't connected, so emails are not sent. Each one is shown here instead, with its links working."}
        </p>
        {list.length === 0 && <p className="text-sm text-muted">No emails yet.</p>}
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={m.id} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">{m.subject}</span>
                <span className="flex items-center gap-2 text-muted">
                  <Pill tone={m.status === "failed" ? "unable" : m.status === "sent" ? "verified" : "pending"}>{m.status === "logged" ? "not sent" : m.status}</Pill>
                  {formatDay(m.at)} {new Date(m.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}
                </span>
              </div>
              <div className="mt-1 text-xs text-muted">To {m.to_email}</div>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm">
                {m.body.split(/(https?:\/\/\S+)/g).map((part, i) =>
                  /^https?:\/\//.test(part) ? <a key={i} href={part.replace(/^https?:\/\/[^/]+/, "")}>{part}</a> : part,
                )}
              </pre>
              {m.error && <p className="mt-2 text-xs text-danger">{m.error}</p>}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
