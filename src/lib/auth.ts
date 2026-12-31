import "server-only";
import { makeSessionValue, readSessionValue } from "./sign";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUser, type User } from "./repo";

const COOKIE = "vh_session";
const MAX_AGE_S = 60 * 60 * 12;

export async function startSession(userId: number) {
  (await cookies()).set(COOKIE, makeSessionValue("employer", userId, MAX_AGE_S), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_S,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const id = readSessionValue("employer", (await cookies()).get(COOKIE)?.value);
  if (id === null) return null;
  const u = getUser(id);
  return u && u.org_kind === "employer" ? u : null;
}

/** For employer pages and actions: the signed-in HR user, or a redirect to sign in. */
export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

/** Admin-only employer actions: buying credits and managing the team. */
export async function requireAdmin(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/settings?denied=1");
  return u;
}

// ---------- candidates: signed in by a one-time code sent to their email ----------

const CAND_COOKIE = "vh_candidate";
const CAND_MAX_AGE_S = 60 * 60 * 24 * 7;

export async function startCandidateSession(candidateId: number) {
  (await cookies()).set(CAND_COOKIE, makeSessionValue("candidate", candidateId, CAND_MAX_AGE_S), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CAND_MAX_AGE_S,
  });
}

export async function endCandidateSession() {
  (await cookies()).delete(CAND_COOKIE);
}

export async function currentCandidateId(): Promise<number | null> {
  return readSessionValue("candidate", (await cookies()).get(CAND_COOKIE)?.value);
}

/**
 * Candidate pages are reached by a private link, but the link alone is not
 * enough: the candidate must also enter a code sent to their email. Sends
 * them to /verify when this browser hasn't proved it yet.
 */
export async function requireCandidate(candidateId: number, here: string) {
  if ((await currentCandidateId()) !== candidateId) redirect(`/verify?next=${encodeURIComponent(here)}`);
}
