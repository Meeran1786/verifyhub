import "server-only";
import { db } from "./db";

type Arg = string | number | null;
export const now = () => new Date().toISOString();
// node:sqlite returns null-prototype rows; copy them into plain objects so
// they can be passed to client components.
export const all = <T>(sql: string, ...a: Arg[]) => db().prepare(sql).all(...a).map((r) => ({ ...r })) as T[];
export const one = <T>(sql: string, ...a: Arg[]) => {
  const r = db().prepare(sql).get(...a);
  return (r ? { ...r } : undefined) as T | undefined;
};
export const exec = (sql: string, ...a: Arg[]) => db().prepare(sql).run(...a);

export function audit(caseId: number, actor: string, text: string) {
  exec("INSERT INTO audit (case_id, at, actor, text) VALUES (?, ?, ?, ?)", caseId, now(), actor, text);
}

/** Moves credits and writes the ledger line. Call inside a transaction. */
export function moveCredits(orgId: number, delta: number, reason: string, ref: string | null = null) {
  exec("UPDATE orgs SET credits = credits + ? WHERE id = ?", delta, orgId);
  exec("INSERT INTO credit_ledger (org_id, delta, reason, ref, at) VALUES (?, ?, ?, ?, ?)", orgId, delta, reason, ref, now());
}
