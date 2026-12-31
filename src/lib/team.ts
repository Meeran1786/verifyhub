import "server-only";
import { tx } from "./db";
import { all, exec, moveCredits, now, one } from "./sql";
import { hashPassword, token } from "./password";
import { SIGNUP_FREE_CREDITS, type Role } from "./domain";
import type { User } from "./repo";

export class EmailTaken extends Error {}

const emailUsed = (email: string) => Boolean(one("SELECT 1 FROM users WHERE lower(email) = lower(?)", email));

/** A new employer: creates the organisation and its first admin, with a few free credits. */
export function signUpEmployer(input: { org: string; name: string; email: string; password: string }): number {
  if (emailUsed(input.email)) throw new EmailTaken();
  return tx(() => {
    const org = Number(exec("INSERT INTO orgs (name, credits, kind, created_at) VALUES (?, 0, 'employer', ?)", input.org, now()).lastInsertRowid);
    moveCredits(org, SIGNUP_FREE_CREDITS, "Welcome credits");
    return Number(
      exec("INSERT INTO users (org_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, 'admin')",
        org, input.name, input.email, hashPassword(input.password)).lastInsertRowid,
    );
  });
}

export function inviteMember(user: User, input: { name: string; email: string; role: Role }): string {
  if (emailUsed(input.email)) throw new EmailTaken();
  const t = token();
  exec("DELETE FROM invites WHERE org_id = ? AND lower(email) = lower(?) AND accepted_at IS NULL", user.org_id, input.email);
  exec("INSERT INTO invites (org_id, name, email, role, token, invited_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    user.org_id, input.name, input.email, input.role, t, user.id, now());
  return t;
}

export function getInvite(t: string) {
  return one<{ id: number; org_id: number; name: string; email: string; role: Role; accepted_at: string | null; created_at: string; org_name: string }>(
    "SELECT i.*, o.name AS org_name FROM invites i JOIN orgs o ON o.id = i.org_id WHERE i.token = ?", t,
  );
}

const INVITE_DAYS = 7;

export function acceptInvite(t: string, password: string): number {
  const inv = getInvite(t);
  if (!inv || inv.accepted_at) throw new Error("This invite has already been used.");
  if (Date.now() - new Date(inv.created_at).getTime() > INVITE_DAYS * 864e5) throw new Error("This invite has expired. Ask for a new one.");
  if (emailUsed(inv.email)) throw new EmailTaken();
  return tx(() => {
    exec("UPDATE invites SET accepted_at = ? WHERE id = ?", now(), inv.id);
    return Number(
      exec("INSERT INTO users (org_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)",
        inv.org_id, inv.name, inv.email, hashPassword(password), inv.role).lastInsertRowid,
    );
  });
}

export function pendingInvites(orgId: number) {
  return all<{ id: number; name: string; email: string; role: Role; created_at: string }>(
    "SELECT id, name, email, role, created_at FROM invites WHERE org_id = ? AND accepted_at IS NULL ORDER BY id DESC", orgId,
  );
}

export function orgMembers(orgId: number) {
  return all<{ id: number; name: string; email: string; role: Role }>("SELECT id, name, email, role FROM users WHERE org_id = ? AND password_hash != '!' ORDER BY name", orgId);
}

export function setRole(user: User, memberId: number, role: Role) {
  if (memberId === user.id) throw new Error("You can't change your own role.");
  exec("UPDATE users SET role = ? WHERE id = ? AND org_id = ?", role, memberId, user.org_id);
}

export function removeMember(user: User, memberId: number) {
  if (memberId === user.id) throw new Error("You can't remove yourself.");
  // Keep the row for the audit trail; lock the account instead.
  exec("UPDATE users SET password_hash = '!', email = email || '.removed-' || id WHERE id = ? AND org_id = ?", memberId, user.org_id);
}
