"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { endSession, requireUser, startSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import * as repo from "@/lib/repo";
import { PACKAGES } from "@/lib/domain";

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
});

export async function createCase(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = NewCase.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  let code: string;
  try {
    code = repo.createCase(user, parsed.data).code;
  } catch (e) {
    if (e instanceof repo.InsufficientCredits) return { error: "You have no verification credits left." };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/cases/${code}?sent=1`);
}

export async function sendReminder(code: string, exceptionId: number) {
  const user = await requireUser();
  repo.sendReminder(user, code, exceptionId);
  revalidatePath(`/cases/${code}`);
}

export async function requestClarification(code: string, exceptionId: number) {
  const user = await requireUser();
  repo.requestClarification(user, code, exceptionId);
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

export async function poolAction(candidateId: number, kind: "shortlist" | "request") {
  const user = await requireUser();
  repo.addPoolRequest(user, candidateId, kind);
  revalidatePath("/pool");
  revalidatePath("/requests");
}

// ---------- candidate (token links) ----------

export async function giveConsent(token: string) {
  repo.giveConsent(token);
  redirect(`/c/${token}/details`);
}

export async function declineConsent(token: string) {
  repo.declineConsent(token);
  redirect(`/c/${token}`);
}

export async function withdrawConsent(token: string) {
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

export async function submitDetails(token: string, _: FormState, form: FormData): Promise<FormState> {
  const d = repo.getCaseByToken(token);
  if (!d) return { error: "This link is no longer valid." };
  const checks = JSON.parse(d.case.checks) as string[];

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

  repo.submitDetails(token, parsed.data);
  redirect(`/c/${token}/done`);
}

export async function respondToException(token: string, exceptionId: number, _: FormState, form: FormData): Promise<FormState> {
  const text = String(form.get("response") ?? "").trim();
  if (text.length < 5) return { error: "Add a short explanation so HR sees your side." };
  if (text.length > 2000) return { error: "Keep it under 2000 characters." };
  repo.respondToException(token, exceptionId, text);
  const back = String(form.get("back") ?? "");
  redirect(back.startsWith("/p/") ? back : `/c/${token}/done`);
}

export async function setPoolVisible(passportToken: string, visible: boolean) {
  repo.setPoolVisible(passportToken, visible);
  revalidatePath(`/p/${passportToken}`);
}
