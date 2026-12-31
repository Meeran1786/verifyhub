import "server-only";
import { tx } from "./db";
import { all, exec, moveCredits, now, one } from "./sql";
import { InsufficientCredits, type Candidate, type User } from "./repo";
import { gstFor, successFeePaise, SUCCESS_FEE_RATE, UNLOCK_CREDITS, type Stage } from "./domain";
import { nextInvoiceNumber } from "./billing";

/**
 * The hiring marketplace: jobs, profile requests that the candidate accepts
 * or declines, contact unlock, the hiring pipeline and the success fee.
 * A candidate's name and contact are only shown to an organisation whose
 * request they accepted, or that already ran a verification with them.
 */

export type Job = {
  id: number; org_id: number; title: string; location: string; skills: string; min_years: number; max_years: number;
  salary_band: string | null; description: string | null; status: "open" | "closed"; created_by: number; created_at: string;
};

export type JobInput = { title: string; location: string; skills: string; minYears: number; maxYears: number; salaryBand: string | null; description: string | null };

export function createJob(user: User, j: JobInput): number {
  return Number(
    exec(
      `INSERT INTO jobs (org_id, title, location, skills, min_years, max_years, salary_band, description, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      user.org_id, j.title, j.location, j.skills, j.minYears, j.maxYears, j.salaryBand, j.description, user.id, now(),
    ).lastInsertRowid,
  );
}

export function setJobStatus(user: User, jobId: number, status: "open" | "closed") {
  exec("UPDATE jobs SET status = ? WHERE id = ? AND org_id = ?", status, jobId, user.org_id);
}

export function listJobs(orgId: number) {
  return all<Job & { total: number; active: number; hired: number }>(
    `SELECT j.*,
       (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS total,
       (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.stage IN ('unlocked','interview','offer')) AS active,
       (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.stage = 'hired') AS hired
     FROM jobs j WHERE j.org_id = ? ORDER BY j.status, j.created_at DESC`,
    orgId,
  );
}

export function openJobs(orgId: number) {
  return all<{ id: number; title: string }>("SELECT id, title FROM jobs WHERE org_id = ? AND status = 'open' ORDER BY created_at DESC", orgId);
}

export function getJob(orgId: number, jobId: number): Job | undefined {
  return one<Job>("SELECT * FROM jobs WHERE id = ? AND org_id = ?", jobId, orgId);
}

/** True when this organisation may see the candidate's name and contact. */
export function isUnlocked(orgId: number, candidateId: number): boolean {
  return Boolean(
    one("SELECT 1 FROM pool_requests WHERE org_id = ? AND candidate_id = ? AND kind = 'request' AND status = 'accepted'", orgId, candidateId) ??
      one("SELECT 1 FROM cases WHERE org_id = ? AND candidate_id = ? AND consent_at IS NOT NULL", orgId, candidateId),
  );
}

export type PipelineCard = {
  id: number; candidate_id: number; stage: Stage; note: string | null; updated_at: string; annual_ctc_paise: number | null;
  unlocked: boolean; display: string; headline: string; years_exp: number | null; city: string | null;
  email: string | null; verified_checks: string;
};

export function pipeline(orgId: number, jobId: number): PipelineCard[] {
  const rows = all<Omit<PipelineCard, "unlocked" | "display" | "email"> & { name: string; email: string }>(
    `SELECT a.id, a.candidate_id, a.stage, a.note, a.updated_at, a.annual_ctc_paise,
            c.name, c.email, c.headline, c.years_exp, c.city, c.verified_checks
     FROM applications a JOIN jobs j ON j.id = a.job_id JOIN candidates c ON c.id = a.candidate_id
     WHERE a.job_id = ? AND j.org_id = ? ORDER BY a.updated_at DESC`,
    jobId, orgId,
  );
  return rows.map(({ name, email, ...r }) => {
    const unlocked = isUnlocked(orgId, r.candidate_id);
    return { ...r, unlocked, display: unlocked ? name : `Candidate C${r.candidate_id}`, email: unlocked ? email : null };
  });
}

function upsertApplication(jobId: number, candidateId: number, stage: Stage) {
  const at = now();
  exec(
    `INSERT INTO applications (job_id, candidate_id, stage, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (job_id, candidate_id) DO UPDATE SET stage = excluded.stage, updated_at = excluded.updated_at
     WHERE applications.stage IN ('shortlisted', 'requested')`,
    jobId, candidateId, stage, at, at,
  );
}

function poolCandidate(candidateId: number): Candidate {
  const c = one<Candidate>("SELECT * FROM candidates WHERE id = ? AND pool_visible = 1 AND verified_at IS NOT NULL", candidateId);
  if (!c) throw new Error("Not found");
  return c;
}

function checkJob(orgId: number, jobId: number | null) {
  if (jobId !== null && !getJob(orgId, jobId)) throw new Error("Job not found");
}

export function shortlist(user: User, candidateId: number, jobId: number | null) {
  poolCandidate(candidateId);
  checkJob(user.org_id, jobId);
  tx(() => {
    exec(
      `INSERT INTO pool_requests (candidate_id, org_id, user_id, kind, status, at, job_id) VALUES (?, ?, ?, 'shortlist', 'saved', ?, ?)
       ON CONFLICT (candidate_id, org_id, kind) DO NOTHING`,
      candidateId, user.org_id, user.id, now(), jobId,
    );
    if (jobId !== null) upsertApplication(jobId, candidateId, "shortlisted");
  });
}

/**
 * Asks the candidate to share their profile. One unlock credit is held now
 * and given back if the candidate declines. Returns who to email.
 */
export function requestProfile(user: User, candidateId: number, jobId: number | null, message: string | null) {
  const c = poolCandidate(candidateId);
  checkJob(user.org_id, jobId);
  const existing = one<{ id: number }>("SELECT id FROM pool_requests WHERE candidate_id = ? AND org_id = ? AND kind = 'request'", candidateId, user.org_id);
  if (existing) {
    if (jobId !== null) tx(() => upsertApplication(jobId, candidateId, isUnlocked(user.org_id, candidateId) ? "unlocked" : "requested"));
    return null;
  }
  return tx(() => {
    const org = one<{ credits: number }>("SELECT credits FROM orgs WHERE id = ?", user.org_id)!;
    if (org.credits < UNLOCK_CREDITS) throw new InsufficientCredits("Not enough credits");
    const id = Number(
      exec(
        "INSERT INTO pool_requests (candidate_id, org_id, user_id, kind, status, at, job_id, message) VALUES (?, ?, ?, 'request', 'pending', ?, ?, ?)",
        candidateId, user.org_id, user.id, now(), jobId, message,
      ).lastInsertRowid,
    );
    moveCredits(user.org_id, -UNLOCK_CREDITS, "Profile request (held until the candidate answers)", `REQ-${id}`);
    exec("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, 'summary', ?)", candidateId, user.org_id, now());
    if (jobId !== null) upsertApplication(jobId, candidateId, "requested");
    const job = jobId !== null ? getJob(user.org_id, jobId)!.title : null;
    return { candidateEmail: c.email, candidateName: c.name, passportToken: c.passport_token, job };
  });
}

export type CandidateRequest = {
  id: number; status: string; at: string; responded_at: string | null; message: string | null;
  org_name: string; job_title: string | null; job_location: string | null;
};

export function requestsForCandidate(candidateId: number): CandidateRequest[] {
  return all<CandidateRequest>(
    `SELECT r.id, r.status, r.at, r.responded_at, r.message, o.name AS org_name, j.title AS job_title, j.location AS job_location
     FROM pool_requests r JOIN orgs o ON o.id = r.org_id LEFT JOIN jobs j ON j.id = r.job_id
     WHERE r.candidate_id = ? AND r.kind = 'request' ORDER BY r.status = 'pending' DESC, r.at DESC`,
    candidateId,
  );
}

/** Candidate accepts or declines. Accepting unlocks contact; declining returns the held credit. */
export function answerRequest(candidateId: number, requestId: number, accept: boolean) {
  const r = one<{ id: number; org_id: number; user_id: number; status: string; job_id: number | null }>(
    "SELECT id, org_id, user_id, status, job_id FROM pool_requests WHERE id = ? AND candidate_id = ? AND kind = 'request'",
    requestId, candidateId,
  );
  if (!r || r.status !== "pending") return null;
  const cand = one<Candidate>("SELECT * FROM candidates WHERE id = ?", candidateId)!;
  tx(() => {
    exec("UPDATE pool_requests SET status = ?, responded_at = ? WHERE id = ?", accept ? "accepted" : "declined", now(), r.id);
    if (accept) {
      exec("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, 'full', ?)", candidateId, r.org_id, now());
      exec(
        `UPDATE applications SET stage = 'unlocked', updated_at = ? WHERE candidate_id = ? AND stage IN ('shortlisted','requested')
         AND job_id IN (SELECT id FROM jobs WHERE org_id = ?)`,
        now(), candidateId, r.org_id,
      );
    } else {
      moveCredits(r.org_id, UNLOCK_CREDITS, "Profile request declined, credit returned", `REQ-${r.id}`);
      exec(
        `UPDATE applications SET stage = 'rejected', note = 'Candidate declined the request', updated_at = ?
         WHERE candidate_id = ? AND stage IN ('shortlisted','requested') AND job_id IN (SELECT id FROM jobs WHERE org_id = ?)`,
        now(), candidateId, r.org_id,
      );
    }
  });
  const requester = one<{ name: string; email: string }>("SELECT name, email FROM users WHERE id = ?", r.user_id)!;
  return { requester, candidateName: accept ? cand.name : null, headline: cand.headline };
}

export type SentRequest = {
  id: number; kind: string; status: string; at: string; responded_at: string | null; candidate_id: number;
  headline: string; years_exp: number; city: string; user_name: string; job_title: string | null;
  name: string | null; email: string | null; phone: string | null;
};

export function listPoolRequests(orgId: number): SentRequest[] {
  const rows = all<SentRequest>(
    `SELECT r.id, r.kind, r.status, r.at, r.responded_at, r.candidate_id, c.headline, c.years_exp, c.city,
            u.name AS user_name, j.title AS job_title, c.name, c.email, c.phone
     FROM pool_requests r JOIN candidates c ON c.id = r.candidate_id JOIN users u ON u.id = r.user_id
     LEFT JOIN jobs j ON j.id = r.job_id
     WHERE r.org_id = ? ORDER BY r.at DESC`,
    orgId,
  );
  // A shortlist that later became a request shows once, as the request.
  const requested = new Set(rows.filter((r) => r.kind === "request").map((r) => r.candidate_id));
  return rows
    .filter((r) => r.kind === "request" || !requested.has(r.candidate_id))
    .map((r) => (isUnlocked(orgId, r.candidate_id) ? r : { ...r, name: null, email: null, phone: null }));
}

/** Full profile for an employer that has access. */
export function talentProfile(orgId: number, candidateId: number) {
  const c = one<Candidate>("SELECT * FROM candidates WHERE id = ?", candidateId);
  if (!c) return undefined;
  const unlocked = isUnlocked(orgId, candidateId);
  if (!unlocked && !(c.pool_visible && c.verified_at)) return undefined;
  const applications = all<{ id: number; job_id: number; title: string; stage: Stage; note: string | null; annual_ctc_paise: number | null }>(
    `SELECT a.id, a.job_id, j.title, a.stage, a.note, a.annual_ctc_paise FROM applications a JOIN jobs j ON j.id = a.job_id
     WHERE a.candidate_id = ? AND j.org_id = ? ORDER BY a.updated_at DESC`,
    candidateId, orgId,
  );
  const cases = all<{ code: string; status: string; role: string }>(
    "SELECT code, status, role FROM cases WHERE candidate_id = ? AND org_id = ? ORDER BY created_at DESC", candidateId, orgId,
  );
  return {
    unlocked,
    id: c.id,
    name: unlocked ? c.name : `Candidate C${c.id}`,
    email: unlocked ? c.email : null,
    phone: unlocked ? c.phone : null,
    headline: c.headline, city: c.city, years_exp: c.years_exp, skills: c.skills, notice_days: c.notice_days,
    availability: c.availability, verified_checks: c.verified_checks, verified_at: c.verified_at,
    applications, cases,
  };
}

/** Puts an unlocked candidate on a job's pipeline. */
export function addToJob(user: User, candidateId: number, jobId: number) {
  checkJob(user.org_id, jobId);
  if (!isUnlocked(user.org_id, candidateId)) throw new Error("Request the profile first");
  const at = now();
  exec(
    `INSERT INTO applications (job_id, candidate_id, stage, created_at, updated_at) VALUES (?, ?, 'unlocked', ?, ?)
     ON CONFLICT (job_id, candidate_id) DO NOTHING`,
    jobId, candidateId, at, at,
  );
}

function appForOrg(orgId: number, appId: number) {
  return one<{ id: number; job_id: number; candidate_id: number; stage: Stage; title: string }>(
    "SELECT a.id, a.job_id, a.candidate_id, a.stage, j.title FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.id = ? AND j.org_id = ?",
    appId, orgId,
  );
}

export function moveStage(user: User, appId: number, stage: Stage, note: string | null) {
  const a = appForOrg(user.org_id, appId);
  if (!a) throw new Error("Not found");
  if (a.stage === "hired") throw new Error("Already hired");
  if (!isUnlocked(user.org_id, a.candidate_id) && stage !== "rejected") throw new Error("Contact not unlocked yet");
  exec("UPDATE applications SET stage = ?, note = COALESCE(?, note), updated_at = ? WHERE id = ?", stage, note, now(), a.id);
  return a.job_id;
}

/**
 * Records a hire. If the candidate came from the talent pool (a profile
 * request was accepted), a success-fee invoice is raised on first-year CTC.
 */
export function recordHire(user: User, appId: number, annualCtcPaise: number) {
  const a = appForOrg(user.org_id, appId);
  if (!a) throw new Error("Not found");
  if (!isUnlocked(user.org_id, a.candidate_id)) throw new Error("Contact not unlocked yet");
  if (a.stage === "hired") return { jobId: a.job_id, invoice: null };
  const fromPool = one("SELECT 1 FROM pool_requests WHERE org_id = ? AND candidate_id = ? AND kind = 'request' AND status = 'accepted'", user.org_id, a.candidate_id);
  return tx(() => {
    exec("UPDATE applications SET stage = 'hired', annual_ctc_paise = ?, hired_at = ?, updated_at = ? WHERE id = ?", annualCtcPaise, now(), now(), a.id);
    if (!fromPool) return { jobId: a.job_id, invoice: null };
    const fee = successFeePaise(annualCtcPaise);
    const gst = gstFor(fee);
    const number = nextInvoiceNumber();
    exec(
      `INSERT INTO invoices (number, org_id, kind, description, amount_paise, gst_paise, total_paise, status, at)
       VALUES (?, ?, 'success_fee', ?, ?, ?, ?, 'due', ?)`,
      number, user.org_id, `Success fee: ${a.title}, C${a.candidate_id} (${SUCCESS_FEE_RATE * 100}% of first-year CTC)`,
      fee, gst, fee + gst, now(),
    );
    return { jobId: a.job_id, invoice: number };
  });
}

export function hiringStats(orgId: number) {
  return one<{ jobs: number; open_jobs: number; requests: number; accepted: number; hires: number }>(
    `SELECT (SELECT COUNT(*) FROM jobs WHERE org_id = ?) AS jobs,
            (SELECT COUNT(*) FROM jobs WHERE org_id = ? AND status = 'open') AS open_jobs,
            (SELECT COUNT(*) FROM pool_requests WHERE org_id = ? AND kind = 'request') AS requests,
            (SELECT COUNT(*) FROM pool_requests WHERE org_id = ? AND kind = 'request' AND status = 'accepted') AS accepted,
            (SELECT COUNT(*) FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.org_id = ? AND a.stage = 'hired') AS hires`,
    orgId, orgId, orgId, orgId, orgId,
  )!;
}
