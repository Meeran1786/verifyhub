"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentCandidateId, endCandidateSession, startCandidateSession } from "@/lib/auth";
import * as cands from "@/lib/candidates";
import * as market from "@/lib/market";
import { getPassport } from "@/lib/repo";
import { sendEmail } from "@/lib/mailer";
import { emails } from "@/lib/emails";
import { maskEmail } from "@/lib/sign";
import type { Candidate } from "@/lib/repo";

export type CodeState = { error?: string; sent?: string } | undefined;

/** Only send people back to candidate pages on this site. */
function safeNext(next: string): string {
  return /^\/(c|p)\/[\w-]+(\/[\w/-]*)?$/.test(next) || next === "/me" ? next : "/me";
}

async function sendCode(c: Candidate): Promise<string | null> {
  try {
    const code = cands.issueOtp(c.id);
    await sendEmail(emails.otp({ to: c.email, name: c.name, code }));
    return null;
  } catch (e) {
    if (e instanceof cands.TooManyCodes) return "Too many codes asked for. Wait an hour and try again.";
    throw e;
  }
}

function who(next: string, email: string): Candidate | undefined {
  return email ? cands.candidateByEmail(email) : cands.candidateForPath(next);
}

/** Sends a sign-in code. With an email (from /me), says the same thing whether or not the account exists. */
export async function requestCode(next: string, email: string): Promise<CodeState> {
  const c = who(next, email);
  if (!c) return email ? { sent: maskEmail(email) } : { error: "This link is no longer valid." };
  const err = await sendCode(c);
  return err ? { error: err } : { sent: maskEmail(c.email) };
}

export async function verifyCode(next: string, email: string, _: CodeState, form: FormData): Promise<CodeState> {
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { error: "Enter the 6-digit code from the email.", sent: "" };
  const c = who(next, email);
  if (!c) return { error: "That code didn't work. Ask for a new one.", sent: "" };
  const r = cands.checkOtp(c.id, code);
  if (r === "wrong") return { error: "That code didn't work. Check the email and try again.", sent: "" };
  if (r === "expired") return { error: "That code has expired. Send a new one.", sent: "" };
  if (r === "locked") return { error: "Too many wrong tries. Send a new code.", sent: "" };
  await startCandidateSession(c.id);
  redirect(next === "/me" ? `/p/${c.passport_token}` : safeNext(next));
}

export async function candidateSignIn(_: CodeState, form: FormData): Promise<CodeState> {
  const email = z.string().trim().email().safeParse(form.get("email"));
  if (!email.success) return { error: "Enter a valid email." };
  const c = cands.candidateByEmail(email.data);
  if (c) {
    const err = await sendCode(c);
    if (err) return { error: err };
  }
  redirect(`/verify?next=/me&email=${encodeURIComponent(email.data)}&sent=1`);
}

export async function candidateSignOut() {
  await endCandidateSession();
  redirect("/me");
}

const Profile = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z.string().trim().max(20).optional().transform((v) => v || null),
  headline: z.string().trim().min(2, "Enter your current role, e.g. Backend Engineer").max(80),
  city: z.string().trim().min(2, "Enter your city").max(60),
  years: z.coerce.number().int().min(0).max(50),
  skills: z.string().trim().min(2, "Add a few skills").max(200),
  noticeDays: z.coerce.number().int().min(0).max(180),
  availability: z.enum(["active", "open", "not_looking"]),
});

export type FormState = { error?: string } | undefined;

export async function joinAsCandidate(_: FormState, form: FormData): Promise<FormState> {
  const email = z.string().trim().email("Enter a valid email").safeParse(form.get("email"));
  if (!email.success) return { error: email.error.issues[0].message };
  const p = Profile.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the form" };
  if (form.get("agree") !== "on") return { error: "Tick the box to agree to the terms and privacy notice." };
  const made = cands.selfSignUp(email.data, p.data);
  if (!made) {
    // Already known: sign them in instead of making a second account.
    const c = cands.candidateByEmail(email.data)!;
    await sendCode(c);
    redirect(`/verify?next=/me&email=${encodeURIComponent(email.data)}&sent=1&known=1`);
  }
  await sendEmail(emails.selfWelcome({ to: email.data, name: p.data.name, token: made.case.consent_token }));
  const err = await sendCode(made.candidate);
  redirect(`/verify?next=${encodeURIComponent(`/c/${made.case.consent_token}`)}${err ? "" : "&sent=1"}`);
}

/** The candidate behind a passport link, if this browser is signed in as them. */
async function passportOwner(passportToken: string) {
  const p = getPassport(passportToken);
  if (!p || (await currentCandidateId()) !== p.candidate.id) redirect(`/verify?next=${encodeURIComponent(`/p/${passportToken}`)}`);
  return p.candidate;
}

export async function saveProfile(passportToken: string, _: FormState, form: FormData): Promise<FormState> {
  const c = await passportOwner(passportToken);
  const p = Profile.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the form" };
  cands.updateProfile(c.id, p.data);
  revalidatePath(`/p/${passportToken}`);
  redirect(`/p/${passportToken}?saved=1`);
}

export async function answerProfileRequest(passportToken: string, requestId: number, accept: boolean) {
  const c = await passportOwner(passportToken);
  const r = market.answerRequest(c.id, requestId, accept);
  if (r) {
    await sendEmail(emails.requestAnswered({ to: r.requester.email, accepted: accept, candidate: r.candidateName, headline: r.headline }));
  }
  revalidatePath(`/p/${passportToken}`);
}

export async function startNewSelfVerification(passportToken: string) {
  const c = await passportOwner(passportToken);
  const k = cands.startSelfVerification(c.id);
  redirect(`/c/${k.consent_token}`);
}
