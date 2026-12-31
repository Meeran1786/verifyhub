import "server-only";
import { tx } from "./db";
import { all, exec, now, one } from "./sql";
import { PACKAGES, type BulkRow } from "./domain";
import { createCase, InsufficientCredits, type CaseRow, type User } from "./repo";

/**
 * Frontline and gig onboarding: one batch sends a verification request to
 * many workers at once (delivery partners, store staff, drivers). Each
 * worker gets the same consent, details and passport flow on their phone.
 */

export type Batch = { id: number; org_id: number; name: string; role: string; location: string | null; package: string; created_by: number; created_at: string };

export function createBatch(
  user: User,
  input: { name: string; role: string; location: string | null; packageId: string; retentionDays: number; rows: BulkRow[] },
): { batchId: number; cases: (CaseRow & { email: string; name: string })[] } {
  const pkg = PACKAGES.find((p) => p.id === input.packageId);
  if (!pkg) throw new Error("Unknown package");
  const credits = one<{ credits: number }>("SELECT credits FROM orgs WHERE id = ?", user.org_id)!.credits;
  if (credits < pkg.credits * input.rows.length) throw new InsufficientCredits("Not enough credits");
  return tx(() => {
    const batchId = Number(
      exec("INSERT INTO batches (org_id, name, role, location, package, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        user.org_id, input.name, input.role, input.location, pkg.name, user.id, now()).lastInsertRowid,
    );
    const cases = input.rows.map((r) => ({
      ...createCase(user, {
        name: r.name, email: r.email, phone: null, role: input.role, packageId: pkg.id,
        purpose: "Onboarding verification", retentionDays: input.retentionDays, batchId, source: "bulk",
      }),
      email: r.email, name: r.name,
    }));
    return { batchId, cases };
  });
}

export function listBatches(orgId: number) {
  return all<Batch & { total: number; consented: number; done: number; attention: number }>(
    `SELECT b.*,
       (SELECT COUNT(*) FROM cases c WHERE c.batch_id = b.id) AS total,
       (SELECT COUNT(*) FROM cases c WHERE c.batch_id = b.id AND c.consent_at IS NOT NULL) AS consented,
       (SELECT COUNT(*) FROM cases c WHERE c.batch_id = b.id AND c.status IN ('ready','closed')) AS done,
       (SELECT COUNT(*) FROM cases c WHERE c.batch_id = b.id AND c.status IN ('needs_review','declined','withdrawn')) AS attention
     FROM batches b WHERE b.org_id = ? ORDER BY b.created_at DESC`,
    orgId,
  );
}

export function getBatch(orgId: number, id: number) {
  const b = one<Batch>("SELECT * FROM batches WHERE id = ? AND org_id = ?", id, orgId);
  if (!b) return undefined;
  const cases = all<CaseRow & { candidate_name: string; candidate_email: string }>(
    `SELECT c.*, k.name AS candidate_name, k.email AS candidate_email FROM cases c JOIN candidates k ON k.id = c.candidate_id
     WHERE c.batch_id = ? ORDER BY k.name`,
    id,
  );
  return { batch: b, cases };
}

/** Cases in a batch still waiting on the worker, for a reminder email. */
export function batchStragglers(orgId: number, id: number) {
  return all<{ code: string; consent_token: string; name: string; email: string; status: string }>(
    `SELECT c.code, c.consent_token, k.name, k.email, c.status FROM cases c JOIN candidates k ON k.id = c.candidate_id
     JOIN batches b ON b.id = c.batch_id WHERE b.id = ? AND b.org_id = ? AND c.status IN ('awaiting_consent','collecting')`,
    id, orgId,
  );
}
