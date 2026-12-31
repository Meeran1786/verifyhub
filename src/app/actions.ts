"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentCandidateId, endSession, requireUser, startSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import * as repo from "@/lib/repo";
import { CHECK_LABEL, DOC_SHORT, DOCS_FOR_CHECK, PACKAGES, type CheckType, type DocKind } from "@/lib/domain";
import { emails } from "@/lib/emails";
import { storeUpload, deleteUpload, UploadError, type Stored } from "@/lib/storage";
import { dispatchWebhooks } from "@/lib/providers";
import { getJob } from "@/lib/market";
import { appUrl, sendEmail } from "@/lib/mailer";

export type FormState = { error?: string } | undefined;

// ---------- sign in ----------

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const u = repo.getUserForLogin(email);
  if (!u || !verifyPassword(password, u.password_hash)) {
    return { error: "That email and password don't match." };
  }
  await startSession(u.id);
  redirect("/");
}

export async function signOut() {
  await endSession();
  redirect("/login");
}

// ---------- employer ----------

const NewCase = z.object({
  name: z.string().trim().min(2, "Enter the candidate's full name").max(120),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().max(20).optional().transform((v) => v || null),
  role: z.string().trim().min(2, "Enter the role").max(120),
  packageId: z.enum(PACKAGES.map((p) => p.id) as [string, ...string[]]),
  purpose: z.string().trim().min(3).max(200),
  retentionDays: z.coerce.number().int().min(30).max(365),
  jobId: z.coerce.number().int().positive().optional().catch(undefined),
});

/** Emails the candidate their consent link. */
async function sendConsentEmail(c: repo.CaseRow, name: string, email: string, org: string) {
  const checks = (JSON.parse(c.checks) as CheckType[]).map((k) => CHECK_LABEL[k].toLowerCase());
  await sendEmail(emails.consentRequest({ to: email, name, org, role: c.role, token: c.consent_token, checks }));
}

export async function createCase(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = NewCase.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  let code: string;
  try {
    const jobId = parsed.data.jobId && getJob(user.org_id, parsed.data.jobId) ? parsed.data.jobId : null;
    const c = repo.createCase(user, { ...parsed.data, jobId });
    code = c.code;
    await sendConsentEmail(c, parsed.data.name, parsed.data.email, user.org_name);
  } catch (e) {
    if (e instanceof repo.InsufficientCredits) return { error: "You have no verification credits left. Buy more under Billing." };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/cases/${code}?sent=1`);
}

export async function sendReminder(code: string, exceptionId: number) {
  const user = await requireUser();
  repo.sendReminder(user, code, exceptionId);
  const d = repo.getCaseForOrg(user.org_id, code)!;
  await sendEmail(emails.reminder({
    to: d.candidate.email, name: d.candidate.name, org: user.org_name, token: d.case.consent_token,
    what: `${user.org_name} is waiting for your explanation on one item in your verification.`,
  }));
  revalidatePath(`/cases/${code}`);
}

export async function requestClarification(code: string, exceptionId: number) {
  const user = await requireUser();
  repo.requestClarification(user, code, exceptionId);
  const d = repo.getCaseForOrg(user.org_id, code)!;
  await sendEmail(emails.clarification({ to: d.candidate.email, name: d.candidate.name, org: user.org_name, token: d.case.consent_token }));
  revalidatePath(`/cases/${code}`);
}

export async function resolveException(code: string, exceptionId: number) {
  const user = await requireUser();
  repo.resolveException(user, code, exceptionId);
  revalidatePath(`/cases/${code}`);
}

const DecisionInput = z.object({
  decision: z.enum(["proceed", "hold", "not_proceed"]),
  note: z.string().max(1000).default(""),
});

export async function recordDecision(code: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = DecisionInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Pick a decision" };
  repo.recordDecision(user, code, parsed.data.decision, parsed.data.note);
  revalidatePath(`/cases/${code}`);
  redirect(`/cases/${code}`);
}

/** Re-sends the consent email for a case still waiting on the candidate. */
export async function resendConsent(code: string) {
  const user = await requireUser();
  const d = repo.getCaseForOrg(user.org_id, code);
  if (!d || !["awaiting_consent", "collecting"].includes(d.case.status)) return;
  await sendEmail(emails.reminder({
    to: d.candidate.email, name: d.candidate.name, org: user.org_name, token: d.case.consent_token,
    what: d.case.status === "awaiting_consent"
      ? `${user.org_name} sent you a verification request for ${d.case.role} that is still waiting for your answer.`
      : `Your verification for ${user.org_name} is waiting for your details.`,
  }));
  repo.logAudit(d.case.id, user.name, `Reminder email sent to candidate by ${user.name}`);
  revalidatePath(`/cases/${code}`);
}

// ---------- candidate (token links, plus an email code) ----------

/** The case behind a candidate link, if this browser has proved it is that candidate. */
async function candidateCase(token: string) {
  const d = repo.getCaseByToken(token);
  if (!d) throw new Error("Not found");
  if ((await currentCandidateId()) !== d.candidate.id) redirect(`/verify?next=${encodeURIComponent(`/c/${token}`)}`);
  return d;
}

export async function giveConsent(token: string) {
  await candidateCase(token);
  repo.giveConsent(token);
  redirect(`/c/${token}/details`);
}

export async function declineConsent(token: string) {
  await candidateCase(token);
  repo.declineConsent(token);
  redirect(`/c/${token}`);
}

export async function withdrawConsent(token: string) {
  await candidateCase(token);
  repo.withdrawConsent(token);
  redirect(`/c/${token}`);
}

const Month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use the month picker");
const Details = z.object({
  employments: z
    .array(
      z.object({
        employer: z.string().trim().min(2, "Enter each employer's name").max(120),
        title: z.string().trim().min(2, "Enter your title at each employer").max(120),
        start_month: Month,
        end_month: Month.nullable(),
      }),
    )
    .max(10),
  education: z
    .object({
      degree: z.string().trim().min(2).max(120),
      institution: z.string().trim().min(2).max(160),
      year: z.coerce.number().int().min(1960).max(2100).nullable(),
    })
    .nullable(),
});

const Address = z.object({
  line: z.string().trim().min(8, "Enter your full current address").max(300),
  pin: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code"),
});

export async function submitDetails(token: string, _: FormState, form: FormData): Promise<FormState> {
  const d = await candidateCase(token);
  if (d.case.status !== "collecting") redirect(`/c/${token}/done`);
  const checks = JSON.parse(d.case.checks) as CheckType[];

  const employments: unknown[] = [];
  for (let i = 0; i < 10; i++) {
    const employer = form.get(`emp_${i}_employer`);
    if (employer === null) break;
    if (!String(employer).trim()) continue;
    const current = form.get(`emp_${i}_current`) === "on";
    employments.push({
      employer,
      title: form.get(`emp_${i}_title`),
      start_month: form.get(`emp_${i}_start`),
      end_month: current ? null : form.get(`emp_${i}_end`),
    });
  }
  const degree = String(form.get("edu_degree") ?? "").trim();
  const education = degree
    ? { degree, institution: form.get("edu_institution"), year: form.get("edu_year") || null }
    : null;

  const parsed = Details.safeParse({ employments, education });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  if (checks.includes("employment") && parsed.data.employments.length === 0) return { error: "Add at least one employer." };
  if (checks.includes("education") && !parsed.data.education) return { error: "Add your highest qualification." };
  for (const e of parsed.data.employments) {
    if (e.end_month && e.end_month < e.start_month) return { error: `The end date at ${e.employer} is before its start date.` };
  }

  let address: { line: string; pin: string } | null = null;
  if (checks.includes("address")) {
    const a = Address.safeParse({ line: form.get("addr_line"), pin: form.get("addr_pin") });
    if (!a.success) return { error: a.error.issues[0]?.message ?? "Check your address" };
    address = a.data;
  }

  // Uploads: check every required file is there before storing any.
  const wanted = checks.flatMap((k) => DOCS_FOR_CHECK[k] ?? []);
  const files: { kind: DocKind; file: File }[] = [];
  for (const w of wanted) {
    const f = form.get(`doc_${w.kind}`);
    if (f instanceof File && f.size > 0) files.push({ kind: w.kind, file: f });
    else if (w.required) return { error: `Add a file for: ${DOC_SHORT[w.kind]}.` };
  }
  const stored: { kind: DocKind; file: Stored }[] = [];
  try {
    for (const f of files) stored.push({ kind: f.kind, file: await storeUpload(f.file) });
  } catch (e) {
    stored.forEach((s) => deleteUpload(s.file.key));
    if (e instanceof UploadError) return { error: e.message };
    throw e;
  }

  let result;
  try {
    result = repo.submitDetails(token, { ...parsed.data, address, uploads: stored });
  } catch (e) {
    stored.forEach((s) => deleteUpload(s.file.key));
    throw e;
  }
  await dispatchWebhooks(result.code, result.requested, result.providerInput, result.documentIds, appUrl("/api/providers/callback"));
  const after = repo.getCaseByToken(token)!;
  const hr = repo.caseRequesterEmail(after.case.id);
  if (hr && after.case.status !== "in_progress") {
    await sendEmail(emails.caseReady({ to: hr, candidate: after.candidate.name, code: after.case.code, review: after.case.status === "needs_review" }));
  }
  redirect(`/c/${token}/done`);
}

export async function respondToException(token: string, exceptionId: number, _: FormState, form: FormData): Promise<FormState> {
  const text = String(form.get("response") ?? "").trim();
  if (text.length < 5) return { error: "Add a short explanation so HR sees your side." };
  if (text.length > 2000) return { error: "Keep it under 2000 characters." };
  const d = await candidateCase(token);
  repo.respondToException(token, exceptionId, text);
  const hr = repo.caseRequesterEmail(d.case.id);
  if (hr) await sendEmail(emails.candidateResponded({ to: hr, candidate: d.candidate.name, code: d.case.code }));
  const back = String(form.get("back") ?? "");
  redirect(back.startsWith("/p/") ? back : `/c/${token}/done`);
}

export async function setPoolVisible(passportToken: string, visible: boolean) {
  const p = repo.getPassport(passportToken);
  if (!p || (await currentCandidateId()) !== p.candidate.id) return;
  repo.setPoolVisible(passportToken, visible);
  revalidatePath(`/p/${passportToken}`);
}
