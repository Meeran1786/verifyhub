import "server-only";
import { appUrl, type Email } from "./mailer";
import { OTP_TTL_MIN } from "./sign";

// Plain-text emails. Kept short and in plain words; every one says what to do next.

const sig = "\n\nVerifyHire\nConsent-based verification. You can see every result and withdraw at any time.";

export const emails = {
  consentRequest: (p: { to: string; name: string; org: string; role: string; token: string; checks: string[] }): Email => ({
    to: p.to,
    kind: "consent_request",
    subject: `${p.org} would like to verify your profile`,
    text:
      `Hi ${p.name.split(" ")[0]},\n\n${p.org} would like to verify your profile for the role ${p.role}.\n\n` +
      `They'd check: ${p.checks.join(", ")}.\nNothing is shared until you agree, and you can see every result.\n\n` +
      `Review the request: ${appUrl(`/c/${p.token}`)}` + sig,
  }),

  reminder: (p: { to: string; name: string; org: string; token: string; what: string }): Email => ({
    to: p.to,
    kind: "reminder",
    subject: `Reminder: ${p.org} is waiting on your verification`,
    text: `Hi ${p.name.split(" ")[0]},\n\n${p.what}\n\nOpen your verification: ${appUrl(`/c/${p.token}`)}` + sig,
  }),

  clarification: (p: { to: string; name: string; org: string; token: string }): Email => ({
    to: p.to,
    kind: "clarification",
    subject: `${p.org} asked you to explain one item`,
    text:
      `Hi ${p.name.split(" ")[0]},\n\nOne item in your verification for ${p.org} needs a short explanation from you before HR decides. ` +
      `This is common (for example a notice-period overlap) and isn't a finding against you.\n\n` +
      `Add your explanation: ${appUrl(`/c/${p.token}/done`)}` + sig,
  }),

  otp: (p: { to: string; name: string; code: string }): Email => ({
    to: p.to,
    kind: "otp",
    subject: `${p.code} is your VerifyHire code`,
    text: `Hi ${p.name.split(" ")[0]},\n\nYour code is ${p.code}. It works for ${OTP_TTL_MIN} minutes.\n\nIf you didn't ask for it, you can ignore this email.` + sig,
  }),

  candidateResponded: (p: { to: string; candidate: string; code: string }): Email => ({
    to: p.to,
    kind: "candidate_responded",
    subject: `${p.candidate} explained an item on ${p.code}`,
    text: `${p.candidate} added an explanation on case ${p.code}.\n\nReview it: ${appUrl(`/cases/${p.code}`)}` + sig,
  }),

  caseReady: (p: { to: string; candidate: string; code: string; review: boolean }): Email => ({
    to: p.to,
    kind: "case_update",
    subject: p.review ? `${p.code}: checks done, items to review` : `${p.code}: ready for your decision`,
    text: `Checks for ${p.candidate} on case ${p.code} are ${p.review ? "back with items to review" : "complete"}.\n\nOpen the case: ${appUrl(`/cases/${p.code}`)}` + sig,
  }),

  profileRequest: (p: { to: string; name: string; org: string; job: string | null; message: string | null; passportToken: string }): Email => ({
    to: p.to,
    kind: "profile_request",
    subject: `${p.org} would like to see your verified profile`,
    text:
      `Hi ${p.name.split(" ")[0]},\n\n${p.org} found your verified passport${p.job ? ` and thinks you could fit their ${p.job} role` : ""}.\n` +
      (p.message ? `\nTheir note: "${p.message}"\n` : "") +
      `\nIf you accept, they see your name, email and phone. If you decline, they see nothing more.\n\n` +
      `Answer the request: ${appUrl(`/p/${p.passportToken}`)}` + sig,
  }),

  requestAnswered: (p: { to: string; accepted: boolean; candidate: string | null; headline: string | null }): Email => ({
    to: p.to,
    kind: "request_answered",
    subject: p.accepted ? `${p.candidate} accepted your profile request` : "A candidate declined your profile request",
    text: p.accepted
      ? `${p.candidate} (${p.headline}) accepted your request. Their contact details are now on the Requests page.\n\n${appUrl("/requests")}` + sig
      : `The ${p.headline ?? "candidate"} you asked about declined. Your unlock credit has been returned.\n\n${appUrl("/requests")}` + sig,
  }),

  invite: (p: { to: string; name: string; org: string; by: string; token: string }): Email => ({
    to: p.to,
    kind: "invite",
    subject: `${p.by} invited you to ${p.org} on VerifyHire`,
    text: `Hi ${p.name.split(" ")[0]},\n\n${p.by} added you to ${p.org}'s VerifyHire team.\n\nSet your password (link works for 7 days): ${appUrl(`/invite/${p.token}`)}` + sig,
  }),

  welcomeEmployer: (p: { to: string; name: string; org: string; credits: number }): Email => ({
    to: p.to,
    kind: "welcome",
    subject: `Welcome to VerifyHire, ${p.org}`,
    text: `Hi ${p.name.split(" ")[0]},\n\nYour account is ready with ${p.credits} free verification credits.\n\nStart your first verification: ${appUrl("/cases/new")}` + sig,
  }),

  invoice: (p: { to: string; number: string; description: string; total: string; paid: boolean }): Email => ({
    to: p.to,
    kind: "invoice",
    subject: `${p.paid ? "Receipt" : "Invoice"} ${p.number}`,
    text: `${p.description}\nTotal ${p.total} (incl. 18% GST)${p.paid ? ", paid" : ", due in 15 days"}.\n\nView it: ${appUrl(`/billing/invoices/${p.number}`)}` + sig,
  }),

  selfWelcome: (p: { to: string; name: string; token: string }): Email => ({
    to: p.to,
    kind: "self_welcome",
    subject: "Build your verified passport",
    text: `Hi ${p.name.split(" ")[0]},\n\nThanks for joining VerifyHire. Verify once and reuse it with any employer.\n\nContinue: ${appUrl(`/c/${p.token}`)}` + sig,
  }),
};
