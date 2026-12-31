import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";

export function secret(): string {
  const s = process.env.VH_SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("VH_SESSION_SECRET must be set in production");
  }
  return "dev-only-secret-change-me";
}

export function sign(payload: string, key = secret()): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** "<id>.<exp>.<sig>" cookies, shared by employer and candidate sessions. */
export function makeSessionValue(scope: string, id: number, maxAgeS: number, nowS = Date.now() / 1000): string {
  const payload = `${id}.${Math.floor(nowS) + maxAgeS}`;
  return `${payload}.${sign(`${scope}:${payload}`)}`;
}

export function readSessionValue(scope: string, raw: string | undefined, nowS = Date.now() / 1000): number | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  if (!safeEqual(sign(`${scope}:${id}.${exp}`), sig)) return null;
  if (Number(exp) < nowS) return null;
  const n = Number(id);
  return Number.isInteger(n) ? n : null;
}

// ---------- one-time codes ----------

export const OTP_TTL_MIN = 10;
export const OTP_MAX_ATTEMPTS = 5;

export function newOtp(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashOtp(candidateId: number, code: string): string {
  return createHash("sha256").update(`${secret()}:${candidateId}:${code}`).digest("hex");
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return email;
  const shown = user.length <= 2 ? user[0] ?? "" : user.slice(0, 2);
  return `${shown}${"•".repeat(Math.max(user.length - shown.length, 1))}@${domain}`;
}
