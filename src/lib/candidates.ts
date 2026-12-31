import "server-only";
import { tx } from "./db";
import { all, exec, now, one } from "./sql";
import { hashOtp, newOtp, OTP_MAX_ATTEMPTS, OTP_TTL_MIN, safeEqual } from "./sign";
import { createCase, type Candidate, type CaseRow, type User } from "./repo";
import { deleteUpload } from "./storage";

// ---------- one-time codes by email ----------

export class TooManyCodes extends Error {}

const SENDS_PER_HOUR = 5;

/** Makes a fresh 6-digit code for the candidate. Earlier unused codes stop working. */
export function issueOtp(candidateId: number): string {
  const recent = one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM otps WHERE candidate_id = ? AND created_at > ?",
    candidateId, new Date(Date.now() - 3600e3).toISOString(),
  )!.n;
  if (recent >= SENDS_PER_HOUR) throw new TooManyCodes();
  const code = newOtp();
  tx(() => {
    exec("UPDATE otps SET used_at = ? WHERE candidate_id = ? AND used_at IS NULL", now(), candidateId);
    exec("INSERT INTO otps (candidate_id, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?)",
      candidateId, hashOtp(candidateId, code), new Date(Date.now() + OTP_TTL_MIN * 60e3).toISOString(), now());
  });
  return code;
}

export type OtpResult = "ok" | "wrong" | "expired" | "locked";

export function checkOtp(candidateId: number, code: string): OtpResult {
  const row = one<{ id: number; code_hash: string; expires_at: string; attempts: number }>(
    "SELECT id, code_hash, expires_at, attempts FROM otps WHERE candidate_id = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1",
    candidateId,
  );
  if (!row) return "expired";
  if (row.attempts >= OTP_MAX_ATTEMPTS) return "locked";
  if (new Date(row.expires_at).getTime() < Date.now()) return "expired";
  if (!safeEqual(row.code_hash, hashOtp(candidateId, code.trim()))) {
    exec("UPDATE otps SET attempts = attempts + 1 WHERE id = ?", row.id);
    return row.attempts + 1 >= OTP_MAX_ATTEMPTS ? "locked" : "wrong";
  }
  exec("UPDATE otps SET used_at = ? WHERE id = ?", now(), row.id);
  return "ok";
}

/** Which candidate a private candidate page belongs to: /c/<consent token>… or /p/<passport token>… */
export function candidateForPath(path: string): Candidate | undefined {
  const m = /^\/(c|p)\/([\w-]+)(\/|$|\?)/.exec(path);
  if (!m) return undefined;
  if (m[1] === "p") return one<Candidate>("SELECT * FROM candidates WHERE passport_token = ?", m[2]);
  return one<Candidate>("SELECT k.* FROM candidates k JOIN cases c ON c.candidate_id = k.id WHERE c.consent_token = ?", m[2]);
}

export function candidateByEmail(email: string): Candidate | undefined {
  return one<Candidate>("SELECT * FROM candidates WHERE lower(email) = lower(?)", email);
}

export function candidateById(id: number): Candidate | undefined {
  return one<Candidate>("SELECT * FROM candidates WHERE id = ?", id);
}

// ---------- self sign-up and profile ----------

export type ProfileInput = {
  name: string; phone: string | null; headline: string; city: string; years: number; skills: string;
  noticeDays: number; availability: "active" | "open" | "not_looking";
};

export function updateProfile(candidateId: number, p: ProfileInput) {
  exec(
    `UPDATE candidates SET name = ?, phone = ?, headline = ?, city = ?, years_exp = ?, skills = ?, notice_days = ?, availability = ? WHERE id = ?`,
    p.name, p.phone, p.headline, p.city, p.years, p.skills, p.noticeDays, p.availability, candidateId,
  );
}

function platformUser(): User {
  return one<User>(
    `SELECT u.id, u.org_id, u.name, u.email, u.role, o.name AS org_name, o.kind AS org_kind, o.credits
     FROM users u JOIN orgs o ON o.id = u.org_id WHERE o.kind = 'platform' LIMIT 1`,
  )!;
}

/**
 * A candidate signs up without an employer. Creates their profile and a
 * self-verification (identity, employment, education, documents) that they
 * then consent to and fill in like any other. Returns null if the email is
 * already known, so the caller sends a sign-in code instead.
 */
export function selfSignUp(email: string, p: ProfileInput): { candidate: Candidate; case: CaseRow } | null {
  if (candidateByEmail(email)) return null;
  const c = createCase(platformUser(), {
    name: p.name, email, phone: p.phone, role: "Verified passport", packageId: "standard-it",
    purpose: "Build my verified passport", retentionDays: 365, source: "self",
  });
  const cand = one<Candidate>("SELECT * FROM candidates WHERE id = ?", c.candidate_id)!;
  updateProfile(cand.id, p);
  return { candidate: candidateById(cand.id)!, case: c };
}

/** Starts another self-verification for an existing candidate, e.g. after a job change. */
export function startSelfVerification(candidateId: number): CaseRow {
  const cand = candidateById(candidateId)!;
  const open = one<CaseRow>(
    `SELECT c.* FROM cases c JOIN orgs o ON o.id = c.org_id
     WHERE c.candidate_id = ? AND o.kind = 'platform' AND c.status IN ('awaiting_consent','collecting')`,
    candidateId,
  );
  if (open) return open;
  return createCase(platformUser(), {
    name: cand.name, email: cand.email, phone: cand.phone, role: "Verified passport", packageId: "standard-it",
    purpose: "Build my verified passport", retentionDays: 365, source: "self",
  });
}

// ---------- retention ----------

/**
 * Deletes personal evidence once a finished case is past its retention
 * period: uploaded files, declared history, address and explanations. The
 * case row, check results and audit trail stay so the employer keeps a
 * record that a check happened. Runs hourly (src/instrumentation.ts) and
 * from POST /api/cron/retention.
 */
export function purgeExpired(at = new Date()): number {
  const due = all<{ id: number; code: string }>(
    `SELECT id, code FROM cases WHERE purged_at IS NULL
       AND status IN ('closed', 'declined', 'withdrawn')
       AND datetime(COALESCE(decided_at, withdrawn_at, declined_at, created_at), '+' || retention_days || ' days') < datetime(?)`,
    at.toISOString(),
  );
  for (const c of due) {
    const files = all<{ storage_key: string }>("SELECT storage_key FROM documents WHERE case_id = ?", c.id);
    tx(() => {
      exec("DELETE FROM documents WHERE case_id = ?", c.id);
      exec("DELETE FROM employments WHERE case_id = ?", c.id);
      exec("DELETE FROM educations WHERE case_id = ?", c.id);
      exec("UPDATE exceptions SET candidate_response = NULL WHERE case_id = ?", c.id);
      exec("UPDATE cases SET address_line = NULL, address_pin = NULL, purged_at = ? WHERE id = ?", now(), c.id);
      exec("INSERT INTO audit (case_id, at, actor, text) VALUES (?, ?, 'System', ?)", c.id, now(),
        `Personal data deleted after the retention period (${files.length} ${files.length === 1 ? "file" : "files"})`);
    });
    files.forEach((f) => deleteUpload(f.storage_key));
  }
  return due.length;
}
