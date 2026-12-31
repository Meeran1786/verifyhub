"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireUser, startSession } from "@/lib/auth";
import * as market from "@/lib/market";
import * as billing from "@/lib/billing";
import * as team from "@/lib/team";
import * as workforce from "@/lib/workforce";
import { InsufficientCredits, type CaseRow } from "@/lib/repo";
import { sendEmail, sendEmails } from "@/lib/mailer";
import { emails } from "@/lib/emails";
import { CHECK_LABEL, formatInr, MOVABLE_STAGES, PACKAGES, parseBulkRows, SIGNUP_FREE_CREDITS, type CheckType, type Stage } from "@/lib/domain";

export type FormState = { error?: string; ok?: string } | undefined;

const first = (e: z.ZodError) => e.issues[0]?.message ?? "Check the form";

// ---------- sign-up and team ----------

const SignUp = z.object({
  org: z.string().trim().min(2, "Enter your company name").max(120),
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().email("Enter a valid work email"),
  password: z.string().min(10, "Use at least 10 characters for the password").max(200),
});

export async function signUpEmployer(_: FormState, form: FormData): Promise<FormState> {
  const p = SignUp.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: first(p.error) };
  if (form.get("agree") !== "on") return { error: "Tick the box to agree to the terms." };
  let id: number;
  try {
    id = team.signUpEmployer(p.data);
  } catch (e) {
    if (e instanceof team.EmailTaken) return { error: "That email already has an account. Sign in instead." };
    throw e;
  }
  await sendEmail(emails.welcomeEmployer({ to: p.data.email, name: p.data.name, org: p.data.org, credits: SIGNUP_FREE_CREDITS }));
  await startSession(id);
  redirect("/?welcome=1");
}

const Invite = z.object({
  name: z.string().trim().min(2, "Enter their name").max(120),
  email: z.string().trim().email("Enter a valid email"),
  role: z.enum(["admin", "recruiter"]),
});

export async function inviteMember(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const p = Invite.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: first(p.error) };
  let t: string;
  try {
    t = team.inviteMember(user, p.data);
  } catch (e) {
    if (e instanceof team.EmailTaken) return { error: "That email already has a VerifyHire account." };
    throw e;
  }
  await sendEmail(emails.invite({ to: p.data.email, name: p.data.name, org: user.org_name, by: user.name, token: t }));
  revalidatePath("/settings");
  return { ok: `Invite sent to ${p.data.email}.` };
}

export async function acceptInvite(t: string, _: FormState, form: FormData): Promise<FormState> {
  const pw = String(form.get("password") ?? "");
  if (pw.length < 10) return { error: "Use at least 10 characters for the password." };
  let id: number;
  try {
    id = team.acceptInvite(t, pw);
  } catch (e) {
    if (e instanceof team.EmailTaken) return { error: "That email already has an account. Sign in instead." };
    return { error: (e as Error).message };
  }
  await startSession(id);
  redirect("/");
}

export async function changeRole(memberId: number, role: "admin" | "recruiter") {
  const user = await requireAdmin();
  team.setRole(user, memberId, role);
  revalidatePath("/settings");
}

export async function removeMember(memberId: number) {
  const user = await requireAdmin();
  team.removeMember(user, memberId);
  revalidatePath("/settings");
}

export async function saveGstin(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const v = String(form.get("gstin") ?? "").trim().toUpperCase();
  if (v && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v)) return { error: "That doesn't look like a 15-character GSTIN." };
  billing.setGstin(user, v || null);
  revalidatePath("/billing");
  return { ok: "Saved." };
}

// ---------- billing ----------

export async function buyCredits(packId: string) {
  const user = await requireAdmin();
  const number = billing.startCreditPurchase(user, packId);
  redirect(`/billing/checkout/${number}`);
}

export async function payInvoice(number: string) {
  const user = await requireAdmin();
  const inv = billing.confirmPayment(user, number);
  await sendEmail(emails.invoice({ to: user.email, number, description: inv.description, total: formatInr(inv.total_paise), paid: true }));
  revalidatePath("/", "layout");
  redirect(`/billing/invoices/${number}?paid=1`);
}

export async function cancelCheckout(number: string) {
  const user = await requireAdmin();
  billing.cancelPending(user, number);
  redirect("/billing");
}

// ---------- jobs and hiring ----------

const Job = z.object({
  title: z.string().trim().min(2, "Enter the job title").max(120),
  location: z.string().trim().min(2, "Enter the location").max(80),
  skills: z.string().trim().min(2, "Add the key skills").max(200),
  minYears: z.coerce.number().int().min(0).max(50),
  maxYears: z.coerce.number().int().min(0).max(60),
  salaryBand: z.string().trim().max(60).optional().transform((v) => v || null),
  description: z.string().trim().max(4000).optional().transform((v) => v || null),
});

export async function createJob(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const p = Job.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: first(p.error) };
  if (p.data.maxYears < p.data.minYears) return { error: "Maximum experience is below the minimum." };
  const id = market.createJob(user, p.data);
  redirect(`/jobs/${id}`);
}

export async function setJobStatus(jobId: number, status: "open" | "closed") {
  const user = await requireUser();
  market.setJobStatus(user, jobId, status);
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/jobs");
}

export async function shortlist(candidateId: number, jobId: number | null) {
  const user = await requireUser();
  market.shortlist(user, candidateId, jobId);
  revalidatePath("/pool");
  revalidatePath("/requests");
}

export async function requestProfile(candidateId: number, jobId: number | null, message: string): Promise<{ error?: string }> {
  const user = await requireUser();
  try {
    const r = market.requestProfile(user, candidateId, jobId, message.trim().slice(0, 500) || null);
    if (r) {
      await sendEmail(emails.profileRequest({
        to: r.candidateEmail, name: r.candidateName, org: user.org_name, job: r.job, message: message.trim() || null, passportToken: r.passportToken,
      }));
    }
  } catch (e) {
    if (e instanceof InsufficientCredits) return { error: "No credits left. Buy more under Billing." };
    throw e;
  }
  revalidatePath("/", "layout");
  return {};
}

export async function addToJob(candidateId: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const jobId = Number(form.get("jobId"));
  if (!jobId) return { error: "Pick a job." };
  market.addToJob(user, candidateId, jobId);
  revalidatePath(`/talent/${candidateId}`);
  return { ok: "Added to the job." };
}

const StageInput = z.object({ stage: z.enum(MOVABLE_STAGES as [Stage, ...Stage[]]), note: z.string().trim().max(500).optional() });

export async function moveStage(appId: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const p = StageInput.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Pick a stage." };
  try {
    const jobId = market.moveStage(user, appId, p.data.stage, p.data.note || null);
    revalidatePath(`/jobs/${jobId}`);
  } catch (e) {
    return { error: (e as Error).message };
  }
  return { ok: "Updated." };
}

export async function recordHire(appId: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const lakh = Number(String(form.get("ctc") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(lakh) || lakh <= 0 || lakh > 1000) return { error: "Enter the first-year CTC in lakh, e.g. 24.5" };
  let r;
  try {
    r = market.recordHire(user, appId, Math.round(lakh * 100_000 * 100));
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (r.invoice) {
    const inv = billing.getInvoice(user.org_id, r.invoice)!;
    await sendEmail(emails.invoice({ to: user.email, number: inv.number, description: inv.description, total: formatInr(inv.total_paise), paid: false }));
  }
  revalidatePath(`/jobs/${r.jobId}`);
  revalidatePath("/", "layout");
  return { ok: r.invoice ? `Hire recorded. Success-fee invoice ${r.invoice} raised.` : "Hire recorded." };
}

// ---------- frontline and gig onboarding ----------

const BatchInput = z.object({
  name: z.string().trim().min(2, "Name the batch, e.g. Delivery partners, January").max(120),
  role: z.string().trim().min(2, "Enter the role").max(120),
  location: z.string().trim().max(80).optional().transform((v) => v || null),
  packageId: z.enum(PACKAGES.map((p) => p.id) as [string, ...string[]]),
  retentionDays: z.coerce.number().int().min(30).max(365),
  rows: z.string().max(200_000),
});

export async function createBatch(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const p = BatchInput.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: first(p.error) };
  const file = form.get("csv");
  const text = file instanceof File && file.size > 0 ? await file.text() : p.data.rows;
  const { rows, errors } = parseBulkRows(text);
  if (errors.length) return { error: `Fix these lines first: ${errors.slice(0, 5).join("; ")}${errors.length > 5 ? "…" : ""}` };
  if (rows.length === 0) return { error: "Add at least one person as: name, email" };
  if (rows.length > 500) return { error: "Up to 500 people per batch." };
  let made: { batchId: number; cases: (CaseRow & { email: string; name: string })[] };
  try {
    made = workforce.createBatch(user, { ...p.data, rows });
  } catch (e) {
    if (e instanceof InsufficientCredits) return { error: `This batch needs ${rows.length} credits and you have ${user.credits}. Buy more under Billing.` };
    throw e;
  }
  await sendEmails(made.cases.map((c) => emails.consentRequest({
    to: c.email, name: c.name, org: user.org_name, role: c.role, token: c.consent_token,
    checks: (JSON.parse(c.checks) as CheckType[]).map((k) => CHECK_LABEL[k].toLowerCase()),
  })));
  revalidatePath("/", "layout");
  redirect(`/workforce/${made.batchId}?sent=${made.cases.length}`);
}

export async function remindBatch(batchId: number) {
  const user = await requireUser();
  const list = workforce.batchStragglers(user.org_id, batchId);
  await sendEmails(list.map((c) => emails.reminder({
    to: c.email, name: c.name, org: user.org_name, token: c.consent_token,
    what: c.status === "awaiting_consent"
      ? `${user.org_name} is waiting for you to accept the onboarding verification.`
      : `${user.org_name} is waiting for your details to finish onboarding.`,
  })));
  revalidatePath(`/workforce/${batchId}`);
  redirect(`/workforce/${batchId}?reminded=${list.length}`);
}
