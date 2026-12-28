import "server-only";
import { db, tx } from "./db";
import { token } from "./password";
import {
  CHECK_LABEL, PACKAGES, initials,
  type CaseStatus, type CheckStatus, type CheckType, type Decision,
} from "./domain";
import { currentMonth, detectOverlaps, simulatedProviders, type EmploymentInput } from "./engine";

// ---------- types ----------

export type User = { id: number; org_id: number; name: string; email: string; org_name: string; credits: number };

export type CaseRow = {
  id: number; code: string; org_id: number; candidate_id: number; created_by: number;
  role: string; package: string; checks: string; purpose: string; retention_days: number;
  consent_token: string; status: CaseStatus; consent_at: string | null; declined_at: string | null;
  decision: Decision | null; decision_note: string | null; decided_at: string | null; created_at: string;
};

export type Candidate = {
  id: number; name: string; email: string; phone: string | null; headline: string | null; city: string | null;
  years_exp: number | null; skills: string | null; notice_days: number | null; availability: string | null;
  pool_visible: number; passport_token: string; verified_checks: string; verified_at: string | null;
};

export type Check = { id: number; case_id: number; type: CheckType; status: CheckStatus; summary: string | null; updated_at: string };
export type Employment = { id: number; case_id: number; employer: string; title: string; start_month: string; end_month: string | null; status: string };
export type Education = { id: number; case_id: number; degree: string; institution: string; year: number | null; status: string };
export type CaseException = {
  id: number; case_id: number; check_type: CheckType; description: string;
  status: "open" | "awaiting_candidate" | "responded" | "resolved";
  requested_at: string | null; reminder_at: string | null; candidate_response: string | null; responded_at: string | null;
};
export type AuditEntry = { id: number; case_id: number; at: string; actor: string; text: string };

const now = () => new Date().toISOString();
// node:sqlite returns null-prototype rows; copy them into plain objects so
// they can be passed to client components.
const all = <T>(sql: string, ...a: (string | number | null)[]) =>
  db().prepare(sql).all(...a).map((r) => ({ ...r })) as T[];
const one = <T>(sql: string, ...a: (string | number | null)[]) => {
  const r = db().prepare(sql).get(...a);
  return (r ? { ...r } : undefined) as T | undefined;
};
const exec = (sql: string, ...a: (string | number | null)[]) => db().prepare(sql).run(...a);

function audit(caseId: number, actor: string, text: string) {
  exec("INSERT INTO audit (case_id, at, actor, text) VALUES (?, ?, ?, ?)", caseId, now(), actor, text);
}

// ---------- users ----------

const USER_SQL = `SELECT u.id, u.org_id, u.name, u.email, o.name AS org_name, o.credits
                  FROM users u JOIN orgs o ON o.id = u.org_id`;

export function getUser(id: number): User | undefined {
  return one<User>(`${USER_SQL} WHERE u.id = ?`, id);
}

export function getUserForLogin(email: string): (User & { password_hash: string }) | undefined {
  return one(`SELECT u.id, u.org_id, u.name, u.email, u.password_hash, o.name AS org_name, o.credits
              FROM users u JOIN orgs o ON o.id = u.org_id WHERE lower(u.email) = lower(?)`, email);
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
  educations: Education[]; exceptions: CaseException[]; audit: AuditEntry[]; requester: string;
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
  input: { name: string; email: string; phone: string | null; role: string; packageId: string; purpose: string; retentionDays: number },
): CaseRow {
  const pkg = PACKAGES.find((p) => p.id === input.packageId);
  if (!pkg) throw new Error("Unknown package");
  return tx(() => {
    const org = one<{ credits: number }>("SELECT credits FROM orgs WHERE id = ?", user.org_id)!;
    if (org.credits < pkg.credits) throw new InsufficientCredits("Not enough credits");
    exec("UPDATE orgs SET credits = credits - ? WHERE id = ?", pkg.credits, user.org_id);

    let cand = one<Candidate>("SELECT * FROM candidates WHERE lower(email) = lower(?)", input.email);
    if (!cand) {
      const id = Number(
        exec("INSERT INTO candidates (name, email, phone, passport_token) VALUES (?, ?, ?, ?)",
          input.name, input.email, input.phone, token()).lastInsertRowid,
      );
      cand = one<Candidate>("SELECT * FROM candidates WHERE id = ?", id)!;
    }

    const max = one<{ n: number | null }>("SELECT MAX(CAST(substr(code, 4) AS INTEGER)) AS n FROM cases")!.n ?? 1000;
    const code = `VH-${max + 1}`;
    const at = now();
    const caseId = Number(
      exec(
        `INSERT INTO cases (code, org_id, candidate_id, created_by, role, package, checks, purpose, retention_days, consent_token, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_consent', ?)`,
        code, user.org_id, cand.id, user.id, input.role, pkg.name, JSON.stringify(pkg.checks),
        input.purpose, input.retentionDays, token(), at,
      ).lastInsertRowid,
    );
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
    exec("UPDATE cases SET status = 'withdrawn' WHERE id = ?", d.case.id);
    exec("UPDATE checks SET status = 'unable', summary = 'Consent withdrawn', updated_at = ? WHERE case_id = ? AND status IN ('pending','in_progress')", now(), d.case.id);
    audit(d.case.id, "Candidate", "Candidate withdrew consent");
  });
}

/**
 * Candidate submits their declared history. Checks then run through the
 * providers (simulated in this release) and any date overlaps become
 * exceptions for the candidate to explain.
 */
export function submitDetails(
  t: string,
  input: { employments: EmploymentInput[]; education: { degree: string; institution: string; year: number | null } | null },
) {
  const d = getCaseByToken(t);
  if (!d) throw new Error("Not found");
  if (d.case.status !== "collecting") throw new Error("Details already submitted");
  const requested = JSON.parse(d.case.checks) as CheckType[];
  const jobs = [...input.employments].sort((a, b) => a.start_month.localeCompare(b.start_month));
  const overlaps = requested.includes("employment") ? detectOverlaps(jobs, currentMonth()) : [];
  const flagged = new Set(overlaps.map((o) => o.b)); // the later-starting job of each pair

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
    audit(d.case.id, "Candidate", "Candidate submitted employment and education details");

    const providerInput = {
      employments: jobs.map((j, i) => ({ ...j, overlapping: flagged.has(i) })),
      educations: input.education ? [input.education] : [],
    };
    for (const type of requested) {
      const p = simulatedProviders[type];
      const r = p.run(providerInput);
      exec("UPDATE checks SET status = ?, summary = ?, updated_at = ? WHERE case_id = ? AND type = ?", r.status, r.summary, at, d.case.id, type);
      audit(d.case.id, "System", `${CHECK_LABEL[type]} check returned "${r.status}" (${p.name})`);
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
    const anyIssue = overlaps.length > 0 ||
      (one<{ n: number }>("SELECT COUNT(*) AS n FROM checks WHERE case_id = ? AND status != 'verified'", d.case.id)!.n > 0);
    exec("UPDATE cases SET status = ? WHERE id = ?", anyIssue ? "needs_review" : "ready", d.case.id);

    // Update the candidate's reusable passport with what was verified.
    const verified = all<{ type: string }>("SELECT type FROM checks WHERE case_id = ? AND status = 'verified'", d.case.id).map((r) => r.type);
    const prev = JSON.parse(d.candidate.verified_checks) as string[];
    exec("UPDATE candidates SET verified_checks = ?, verified_at = ? WHERE id = ?",
      JSON.stringify([...new Set([...prev, ...verified])]), at, d.candidate.id);
    exec("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, 'full', ?)", d.candidate.id, d.case.org_id, at);
  });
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
  shortlisted: boolean; requested: boolean;
};

export function searchPool(orgId: number, f: PoolFilters): PoolCard[] {
  const rows = all<Candidate>("SELECT * FROM candidates WHERE pool_visible = 1 AND verified_at IS NOT NULL ORDER BY verified_at DESC");
  const mine = all<{ candidate_id: number; kind: string }>("SELECT candidate_id, kind FROM pool_requests WHERE org_id = ?", orgId);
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
    .map((c, i) => ({
      id: c.id,
      label: `C${i + 1}`,
      title: `${c.headline} · ${c.years_exp} yrs`,
      meta: `${c.skills} · ${c.city} · ${c.notice_days === 0 ? "Immediate" : `Notice ${c.notice_days} days`}`,
      badges: (JSON.parse(c.verified_checks) as CheckType[]).filter((k) => k !== "documents").map((k) => CHECK_LABEL[k]),
      avail: c.availability === "active" ? "Actively looking" : "Open to offers",
      shortlisted: mine.some((m) => m.candidate_id === c.id && m.kind === "shortlist"),
      requested: mine.some((m) => m.candidate_id === c.id && m.kind === "request"),
    }));
}

export function addPoolRequest(user: User, candidateId: number, kind: "shortlist" | "request") {
  const c = one<Candidate>("SELECT * FROM candidates WHERE id = ? AND pool_visible = 1", candidateId);
  if (!c) throw new Error("Not found");
  exec(
    `INSERT INTO pool_requests (candidate_id, org_id, user_id, kind, status, at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (candidate_id, org_id, kind) DO NOTHING`,
    candidateId, user.org_id, user.id, kind, kind === "shortlist" ? "saved" : "pending", now(),
  );
  if (kind === "request") {
    exec("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, 'summary', ?)", candidateId, user.org_id, now());
  }
}

export { initials };

export function listPoolRequests(orgId: number) {
  return all<{ id: number; kind: string; status: string; at: string; headline: string; years_exp: number; city: string; user_name: string }>(
    `SELECT r.id, r.kind, r.status, r.at, c.headline, c.years_exp, c.city, u.name AS user_name
     FROM pool_requests r JOIN candidates c ON c.id = r.candidate_id JOIN users u ON u.id = r.user_id
     WHERE r.org_id = ? ORDER BY r.at DESC`,
    orgId,
  );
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
