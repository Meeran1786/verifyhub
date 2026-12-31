import "server-only";
import { tx } from "./db";
import { all, audit, exec, moveCredits, now, one } from "./sql";
import { token } from "./password";
import {
  CHECK_LABEL, PACKAGES,
  type CaseStatus, type CheckStatus, type CheckType, type Decision, type DocKind, type Role,
} from "./domain";
import { caseStatusFor, currentMonth, detectOverlaps, type EmploymentInput, type ProviderInput } from "./engine";
import { providerFor } from "./providers";
import type { Stored } from "./storage";

// ---------- types ----------

export type User = {
  id: number; org_id: number; name: string; email: string; role: Role;
  org_name: string; org_kind: "employer" | "platform"; credits: number;
};

export type CaseRow = {
  id: number; code: string; org_id: number; candidate_id: number; created_by: number;
  role: string; package: string; checks: string; purpose: string; retention_days: number;
  consent_token: string; status: CaseStatus; consent_at: string | null; declined_at: string | null;
  decision: Decision | null; decision_note: string | null; decided_at: string | null; created_at: string;
  job_id: number | null; batch_id: number | null; address_line: string | null; address_pin: string | null;
  withdrawn_at: string | null; purged_at: string | null;
};

export type Candidate = {
  id: number; name: string; email: string; phone: string | null; headline: string | null; city: string | null;
  years_exp: number | null; skills: string | null; notice_days: number | null; availability: string | null;
  pool_visible: number; passport_token: string; verified_checks: string; verified_at: string | null;
  source: string; created_at: string | null;
};
export type Doc = { id: number; case_id: number; kind: DocKind; filename: string; mime: string; size: number; sha256: string; storage_key: string; uploaded_at: string };

export type Check = { id: number; case_id: number; type: CheckType; status: CheckStatus; summary: string | null; updated_at: string };
export type Employment = { id: number; case_id: number; employer: string; title: string; start_month: string; end_month: string | null; status: string };
export type Education = { id: number; case_id: number; degree: string; institution: string; year: number | null; status: string };
export type CaseException = {
  id: number; case_id: number; check_type: CheckType; description: string;
  status: "open" | "awaiting_candidate" | "responded" | "resolved";
  requested_at: string | null; reminder_at: string | null; candidate_response: string | null; responded_at: string | null;
};
export type AuditEntry = { id: number; case_id: number; at: string; actor: string; text: string };

// ---------- users ----------

const USER_SQL = `SELECT u.id, u.org_id, u.name, u.email, u.role, o.name AS org_name, o.kind AS org_kind, o.credits
                  FROM users u JOIN orgs o ON o.id = u.org_id`;

export function getUser(id: number): User | undefined {
  return one<User>(`${USER_SQL} WHERE u.id = ? AND u.password_hash != '!'`, id);
}

export function getUserForLogin(email: string): (User & { password_hash: string }) | undefined {
  return one(`SELECT u.id, u.org_id, u.name, u.email, u.role, u.password_hash, o.name AS org_name, o.kind AS org_kind, o.credits
              FROM users u JOIN orgs o ON o.id = u.org_id WHERE lower(u.email) = lower(?) AND o.kind = 'employer'`, email);
}

// ---------- employer: cases ----------

export type CaseListItem = CaseRow & { candidate_name: string; open_exceptions: number; done: number; total: number };

export function listCases(orgId: number): CaseListItem[] {
  return all<CaseListItem>(
    `SELECT c.*, k.name AS candidate_name,
       (SELECT COUNT(*) FROM exceptions e WHERE e.case_id = c.id AND e.status != 'resolved') AS open_exceptions,
       (SELECT COUNT(*) FROM checks x WHERE x.case_id = c.id AND x.status IN ('verified','unable')) AS done,
       (SELECT COUNT(*) FROM checks x WHERE x.case_id = c.id) AS total
     FROM cases c JOIN candidates k ON k.id = c.candidate_id
     WHERE c.org_id = ? ORDER BY c.created_at DESC`,
    orgId,
  );
}

export type CaseDetail = {
  case: CaseRow; candidate: Candidate; checks: Check[]; employments: Employment[];
  educations: Education[]; exceptions: CaseException[]; audit: AuditEntry[]; requester: string; documents: Doc[];
};

function loadCase(c: CaseRow): CaseDetail {
  return {
    case: c,
    candidate: one<Candidate>("SELECT * FROM candidates WHERE id = ?", c.candidate_id)!,
    checks: all<Check>("SELECT * FROM checks WHERE case_id = ? ORDER BY id", c.id),
    employments: all<Employment>("SELECT * FROM employments WHERE case_id = ? ORDER BY start_month", c.id),
    educations: all<Education>("SELECT * FROM educations WHERE case_id = ? ORDER BY id", c.id),
    exceptions: all<CaseException>("SELECT * FROM exceptions WHERE case_id = ? ORDER BY id", c.id),
    audit: all<AuditEntry>("SELECT * FROM audit WHERE case_id = ? ORDER BY at DESC, id DESC", c.id),
    requester: one<{ name: string }>("SELECT name FROM users WHERE id = ?", c.created_by)?.name ?? "",
    documents: all<Doc>("SELECT * FROM documents WHERE case_id = ? ORDER BY id", c.id),
  };
}

/** Employer view: only cases in the signed-in user's organisation. */
export function getCaseForOrg(orgId: number, code: string): CaseDetail | undefined {
  const c = one<CaseRow>("SELECT * FROM cases WHERE code = ? AND org_id = ?", code, orgId);
  return c && loadCase(c);
}

export function orgStats(orgId: number) {
  const by = all<{ status: CaseStatus; n: number }>("SELECT status, COUNT(*) AS n FROM cases WHERE org_id = ? GROUP BY status", orgId);
  const get = (...s: CaseStatus[]) => by.filter((r) => s.includes(r.status)).reduce((a, r) => a + r.n, 0);
  return {
    total: by.reduce((a, r) => a + r.n, 0),
    waiting: get("awaiting_consent", "collecting"),
    running: get("in_progress"),
    review: get("needs_review", "ready"),
    closed: get("closed", "declined", "withdrawn"),
  };
}

export class InsufficientCredits extends Error {}

export function createCase(
  user: User,
  input: {
    name: string; email: string; phone: string | null; role: string; packageId: string; purpose: string; retentionDays: number;
    jobId?: number | null; batchId?: number | null; source?: "employer" | "self" | "bulk";
  },
): CaseRow {
  const pkg = PACKAGES.find((p) => p.id === input.packageId);
  if (!pkg) throw new Error("Unknown package");
  return tx(() => {
    const org = one<{ credits: number; kind: string }>("SELECT credits, kind FROM orgs WHERE id = ?", user.org_id)!;
    // Self-verifications sit with the platform org and don't use credits.
    const charge = org.kind === "platform" ? 0 : pkg.credits;
    if (org.credits < charge) throw new InsufficientCredits("Not enough credits");

    let cand = one<Candidate>("SELECT * FROM candidates WHERE lower(email) = lower(?)", input.email);
    if (!cand) {
      const id = Number(
        exec("INSERT INTO candidates (name, email, phone, passport_token, source, created_at) VALUES (?, ?, ?, ?, ?, ?)",
          input.name, input.email, input.phone, token(), input.source ?? "employer", now()).lastInsertRowid,
      );
      cand = one<Candidate>("SELECT * FROM candidates WHERE id = ?", id)!;
    }

    const max = one<{ n: number | null }>("SELECT MAX(CAST(substr(code, 4) AS INTEGER)) AS n FROM cases")!.n ?? 1000;
    const code = `VH-${max + 1}`;
    const at = now();
    const caseId = Number(
      exec(
        `INSERT INTO cases (code, org_id, candidate_id, created_by, role, package, checks, purpose, retention_days, consent_token, status, created_at, job_id, batch_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_consent', ?, ?, ?)`,
        code, user.org_id, cand.id, user.id, input.role, pkg.name, JSON.stringify(pkg.checks),
        input.purpose, input.retentionDays, token(), at, input.jobId ?? null, input.batchId ?? null,
      ).lastInsertRowid,
    );
    if (charge > 0) moveCredits(user.org_id, -charge, `Verification ${code} (${pkg.name})`, code);
    for (const t of pkg.checks) {
      exec("INSERT INTO checks (case_id, type, status, summary, updated_at) VALUES (?, ?, 'pending', '', ?)", caseId, t, at);
    }
    audit(caseId, user.name, `Request sent by ${user.name}`);
    return one<CaseRow>("SELECT * FROM cases WHERE id = ?", caseId)!;
  });
}

export function sendReminder(user: User, code: string, exceptionId: number) {
  const d = getCaseForOrg(user.org_id, code);
  const ex = d?.exceptions.find((e) => e.id === exceptionId);
  if (!d || !ex) throw new Error("Not found");
  tx(() => {
    exec("UPDATE exceptions SET reminder_at = ? WHERE id = ?", now(), ex.id);
    audit(d.case.id, user.name, `Reminder sent to candidate by ${user.name}`);
  });
}

export function requestClarification(user: User, code: string, exceptionId: number) {
  const d = getCaseForOrg(user.org_id, code);
  const ex = d?.exceptions.find((e) => e.id === exceptionId);
  if (!d || !ex) throw new Error("Not found");
  tx(() => {
    exec("UPDATE exceptions SET status = 'awaiting_candidate', requested_at = ? WHERE id = ?", now(), ex.id);
    audit(d.case.id, user.name, `Clarification requested by HR (${user.name})`);
  });
}

export function resolveException(user: User, code: string, exceptionId: number) {
  const d = getCaseForOrg(user.org_id, code);
  const ex = d?.exceptions.find((e) => e.id === exceptionId);
  if (!d || !ex) throw new Error("Not found");
  tx(() => {
    exec("UPDATE exceptions SET status = 'resolved' WHERE id = ?", ex.id);
    audit(d.case.id, user.name, `Exception marked reviewed by ${user.name}`);
    // Once HR has reviewed every exception, the case is ready for a decision.
    const open = one<{ n: number }>("SELECT COUNT(*) AS n FROM exceptions WHERE case_id = ? AND status != 'resolved'", d.case.id)!.n;
    if (open === 0 && d.case.status === "needs_review") exec("UPDATE cases SET status = 'ready' WHERE id = ?", d.case.id);
  });
}

export function recordDecision(user: User, code: string, decision: Decision, note: string) {
  const d = getCaseForOrg(user.org_id, code);
  if (!d) throw new Error("Not found");
  if (["awaiting_consent", "declined", "withdrawn"].includes(d.case.status)) throw new Error("No consent on this case");
  tx(() => {
    exec("UPDATE cases SET decision = ?, decision_note = ?, decided_at = ?, status = 'closed' WHERE id = ?",
      decision, note || null, now(), d.case.id);
    audit(d.case.id, user.name, `HR decision recorded by ${user.name}`);
  });
}

// ---------- candidate: consent and details (token links, no login) ----------

export function getCaseByToken(t: string): (CaseDetail & { org_name: string }) | undefined {
  const c = one<CaseRow>("SELECT * FROM cases WHERE consent_token = ?", t);
  if (!c) return undefined;
  const org = one<{ name: string }>("SELECT name FROM orgs WHERE id = ?", c.org_id)!;
  return { ...loadCase(c), org_name: org.name };
}

export function giveConsent(t: string) {
  const d = getCaseByToken(t);
  if (!d) throw new Error("Not found");
  if (d.case.status !== "awaiting_consent") return;
  const n = JSON.parse(d.case.checks).length;
  tx(() => {
    exec("UPDATE cases SET status = 'collecting', consent_at = ? WHERE id = ?", now(), d.case.id);
    audit(d.case.id, "Candidate", `Candidate gave consent for ${n} checks`);
  });
}

export function declineConsent(t: string) {
  const d = getCaseByToken(t);
  if (!d) throw new Error("Not found");
  if (d.case.status !== "awaiting_consent") return;
  tx(() => {
    exec("UPDATE cases SET status = 'declined', declined_at = ? WHERE id = ?", now(), d.case.id);
    audit(d.case.id, "Candidate", "Candidate chose not to share for now");
  });
}

export function withdrawConsent(t: string) {
  const d = getCaseByToken(t);
  if (!d) throw new Error("Not found");
  if (["declined", "withdrawn", "closed", "awaiting_consent"].includes(d.case.status)) return;
  tx(() => {
    exec("UPDATE cases SET status = 'withdrawn', withdrawn_at = ? WHERE id = ?", now(), d.case.id);
    exec("UPDATE checks SET status = 'unable', summary = 'Consent withdrawn', updated_at = ? WHERE case_id = ? AND status IN ('pending','in_progress')", now(), d.case.id);
    audit(d.case.id, "Candidate", "Candidate withdrew consent");
  });
}

/**
 * Candidate submits their declared history, uploads and address. Checks then
 * run through the providers (simulated unless a vendor is connected) and any
 * date overlaps become exceptions for the candidate to explain.
 * Returns what a webhook provider needs, so the caller can dispatch after commit.
 */
export function submitDetails(
  t: string,
  input: {
    employments: EmploymentInput[];
    education: { degree: string; institution: string; year: number | null } | null;
    address: { line: string; pin: string } | null;
    uploads: { kind: DocKind; file: Stored }[];
  },
): { code: string; requested: CheckType[]; providerInput: ProviderInput; documentIds: { id: number; kind: DocKind }[] } {
  const d = getCaseByToken(t);
  if (!d) throw new Error("Not found");
  if (d.case.status !== "collecting") throw new Error("Details already submitted");
  const requested = JSON.parse(d.case.checks) as CheckType[];
  const jobs = [...input.employments].sort((a, b) => a.start_month.localeCompare(b.start_month));
  const overlaps = requested.includes("employment") ? detectOverlaps(jobs, currentMonth()) : [];
  const flagged = new Set(overlaps.map((o) => o.b)); // the later-starting job of each pair

  const providerInput: ProviderInput = {
    employments: jobs.map((j, i) => ({ ...j, overlapping: flagged.has(i) })),
    educations: input.education ? [input.education] : [],
    documents: input.uploads.map((u) => u.kind),
    address: input.address,
  };

  tx(() => {
    const at = now();
    jobs.forEach((j, i) =>
      exec("INSERT INTO employments (case_id, employer, title, start_month, end_month, status) VALUES (?, ?, ?, ?, ?, ?)",
        d.case.id, j.employer, j.title, j.start_month, j.end_month, flagged.has(i) ? "clarification" : "verified"),
    );
    if (input.education) {
      exec("INSERT INTO educations (case_id, degree, institution, year, status) VALUES (?, ?, ?, ?, 'verified')",
        d.case.id, input.education.degree, input.education.institution, input.education.year);
    }
    if (input.address) {
      exec("UPDATE cases SET address_line = ?, address_pin = ? WHERE id = ?", input.address.line, input.address.pin, d.case.id);
    }
    for (const u of input.uploads) {
      exec("INSERT INTO documents (case_id, kind, filename, mime, size, sha256, storage_key, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        d.case.id, u.kind, u.file.filename, u.file.mime, u.file.size, u.file.sha256, u.file.key, at);
    }
    audit(d.case.id, "Candidate",
      `Candidate submitted their details${input.uploads.length ? ` and ${input.uploads.length} ${input.uploads.length === 1 ? "document" : "documents"}` : ""}`);

    for (const type of requested) {
      const p = providerFor(type);
      const r = p.run(providerInput);
      exec("UPDATE checks SET status = ?, summary = ?, updated_at = ? WHERE case_id = ? AND type = ?", r.status, r.summary, at, d.case.id, type);
      audit(d.case.id, "System", `${CHECK_LABEL[type]} check ${r.status === "in_progress" ? "sent to" : `returned "${r.status}" from`} ${p.name}`);
    }
    for (const o of overlaps) {
      const a = jobs[o.a], b = jobs[o.b];
      exec(
        "INSERT INTO exceptions (case_id, check_type, description, status, requested_at) VALUES (?, 'employment', ?, 'awaiting_candidate', ?)",
        d.case.id,
        `Dates at ${a.employer} and ${b.employer} overlap by ${o.months} months. This is not a finding of misconduct.`,
        at,
      );
      audit(d.case.id, "System", `Date overlap flagged: ${a.employer} and ${b.employer} (${o.months} months)`);
    }
    refreshCaseStatus(d.case.id);
    exec("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, 'full', ?)", d.candidate.id, d.case.org_id, at);
  });
  const documentIds = all<{ id: number; kind: DocKind }>("SELECT id, kind FROM documents WHERE case_id = ?", d.case.id);
  return { code: d.case.code, requested, providerInput, documentIds };
}

/**
 * Sets the case status from its checks and exceptions, and copies verified
 * checks onto the candidate's passport. Call inside a transaction.
 */
function refreshCaseStatus(caseId: number) {
  const c = one<CaseRow>("SELECT * FROM cases WHERE id = ?", caseId)!;
  if (!["collecting", "in_progress", "needs_review", "ready"].includes(c.status)) return;
  const statuses = all<{ status: string }>("SELECT status FROM checks WHERE case_id = ?", caseId).map((r) => r.status);
  const open = one<{ n: number }>("SELECT COUNT(*) AS n FROM exceptions WHERE case_id = ? AND status != 'resolved'", caseId)!.n;
  exec("UPDATE cases SET status = ? WHERE id = ?", caseStatusFor(statuses, open), caseId);

  const verified = all<{ type: string }>("SELECT type FROM checks WHERE case_id = ? AND status = 'verified'", caseId).map((r) => r.type);
  if (verified.length === 0) return;
  const cand = one<{ verified_checks: string }>("SELECT verified_checks FROM candidates WHERE id = ?", c.candidate_id)!;
  const prev = JSON.parse(cand.verified_checks) as string[];
  exec("UPDATE candidates SET verified_checks = ?, verified_at = ? WHERE id = ?",
    JSON.stringify([...new Set([...prev, ...verified])]), now(), c.candidate_id);
}

/** A real provider reporting a result for one check (see src/lib/providers.ts). */
export function applyProviderResult(code: string, type: CheckType, status: "verified" | "clarification" | "unable", summary: string): boolean {
  const c = one<CaseRow>("SELECT * FROM cases WHERE code = ?", code);
  if (!c) return false;
  const chk = one<Check>("SELECT * FROM checks WHERE case_id = ? AND type = ?", c.id, type);
  if (!chk || chk.status !== "in_progress") return false;
  tx(() => {
    exec("UPDATE checks SET status = ?, summary = ?, updated_at = ? WHERE id = ?", status, summary.slice(0, 200), now(), chk.id);
    audit(c.id, "System", `${CHECK_LABEL[type]} check returned "${status}" from external provider`);
    refreshCaseStatus(c.id);
  });
  return true;
}

export function respondToException(t: string, exceptionId: number, text: string) {
  const d = getCaseByToken(t);
  const ex = d?.exceptions.find((e) => e.id === exceptionId);
  if (!d || !ex) throw new Error("Not found");
  tx(() => {
    exec("UPDATE exceptions SET status = 'responded', candidate_response = ?, responded_at = ? WHERE id = ?", text, now(), ex.id);
    audit(d.case.id, "Candidate", "Candidate added an explanation");
  });
}

// ---------- candidate: passport ----------

export function getPassport(passportToken: string) {
  const candidate = one<Candidate>("SELECT * FROM candidates WHERE passport_token = ?", passportToken);
  if (!candidate) return undefined;
  const cases = all<CaseRow & { org_name: string }>(
    `SELECT c.*, o.name AS org_name FROM cases c JOIN orgs o ON o.id = c.org_id WHERE c.candidate_id = ? ORDER BY c.created_at DESC`,
    candidate.id,
  );
  const openExceptions = all<CaseException & { consent_token: string }>(
    `SELECT e.*, c.consent_token FROM exceptions e JOIN cases c ON c.id = e.case_id
     WHERE c.candidate_id = ? AND e.status = 'awaiting_candidate' ORDER BY e.id`,
    candidate.id,
  );
  const views = all<{ org_name: string; level: string; at: string }>(
    `SELECT o.name AS org_name, v.level, MAX(v.at) AS at FROM profile_views v JOIN orgs o ON o.id = v.org_id
     WHERE v.candidate_id = ? GROUP BY v.org_id, v.level ORDER BY at DESC LIMIT 10`,
    candidate.id,
  );
  return { candidate, cases, openExceptions, views };
}

export function setPoolVisible(passportToken: string, visible: boolean) {
  exec("UPDATE candidates SET pool_visible = ? WHERE passport_token = ?", visible ? 1 : 0, passportToken);
}

// ---------- employer: talent pool (Phase 2 preview) ----------

export type PoolFilters = { q: string; city: string; minYears: number; maxYears: number; checks: CheckType[]; availability: string; maxNotice: number | null };

export type PoolCard = {
  id: number; label: string; title: string; meta: string; badges: string[]; avail: string;
  shortlisted: boolean; requested: boolean; requestStatus: string | null;
};

export function searchPool(orgId: number, f: PoolFilters): PoolCard[] {
  const rows = all<Candidate>("SELECT * FROM candidates WHERE pool_visible = 1 AND verified_at IS NOT NULL AND headline IS NOT NULL ORDER BY verified_at DESC");
  const mine = all<{ candidate_id: number; kind: string; status: string }>("SELECT candidate_id, kind, status FROM pool_requests WHERE org_id = ?", orgId);
  const q = f.q.trim().toLowerCase();
  return rows
    .filter((c) => {
      const verified = JSON.parse(c.verified_checks) as string[];
      if (q && !`${c.headline} ${c.skills}`.toLowerCase().split(/[\s,]+/).some((w) => q.split(/[\s,]+/).some((t) => t && w.startsWith(t)))) return false;
      if (f.city && !(c.city ?? "").toLowerCase().includes(f.city.toLowerCase()) && !(c.skills ?? "").toLowerCase().includes(f.city.toLowerCase())) return false;
      if (c.years_exp !== null && (c.years_exp < f.minYears || c.years_exp > f.maxYears)) return false;
      if (f.checks.some((k) => !verified.includes(k))) return false;
      if (f.availability && f.availability !== "any" && c.availability !== f.availability) return false;
      if (f.maxNotice !== null && (c.notice_days ?? 999) > f.maxNotice) return false;
      return true;
    })
    .map((c) => ({
      id: c.id,
      label: `C${c.id}`,
      title: `${c.headline} · ${c.years_exp} yrs`,
      meta: `${c.skills} · ${c.city} · ${c.notice_days === 0 ? "Immediate" : `Notice ${c.notice_days} days`}`,
      badges: (JSON.parse(c.verified_checks) as CheckType[]).filter((k) => k !== "documents").map((k) => CHECK_LABEL[k]),
      avail: c.availability === "active" ? "Actively looking" : "Open to offers",
      shortlisted: mine.some((m) => m.candidate_id === c.id && m.kind === "shortlist"),
      requested: mine.some((m) => m.candidate_id === c.id && m.kind === "request"),
      requestStatus: mine.find((m) => m.candidate_id === c.id && m.kind === "request")?.status ?? null,
    }));
}

export function checkStats(orgId: number) {
  return all<{ type: CheckType; status: CheckStatus; n: number }>(
    `SELECT x.type, x.status, COUNT(*) AS n FROM checks x JOIN cases c ON c.id = x.case_id
     WHERE c.org_id = ? GROUP BY x.type, x.status`,
    orgId,
  );
}

export function orgUsers(orgId: number) {
  return all<{ id: number; name: string; email: string }>("SELECT id, name, email FROM users WHERE org_id = ? ORDER BY name", orgId);
}

export function logAudit(caseId: number, actor: string, text: string) {
  audit(caseId, actor, text);
}

/** Email of the HR user who opened the case (none for self-verifications). */
export function caseRequesterEmail(caseId: number): string | null {
  const r = one<{ email: string; kind: string }>(
    "SELECT u.email, o.kind FROM cases c JOIN users u ON u.id = c.created_by JOIN orgs o ON o.id = c.org_id WHERE c.id = ?", caseId,
  );
  return r && r.kind === "employer" ? r.email : null;
}

export function getDocument(id: number) {
  return one<Doc & { org_id: number; candidate_id: number }>(
    "SELECT d.*, c.org_id, c.candidate_id FROM documents d JOIN cases c ON c.id = d.case_id WHERE d.id = ?", id,
  );
}

export function getCaseForCode(code: string) {
  return one<CaseRow & { candidate_name: string }>(
    "SELECT c.*, k.name AS candidate_name FROM cases c JOIN candidates k ON k.id = c.candidate_id WHERE c.code = ?", code,
  );
}
