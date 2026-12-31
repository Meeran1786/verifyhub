import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "./db";

/**
 * Outgoing email. The app sends through a Gmail account (SMTP with an app
 * password) when VH_GMAIL_USER and VH_GMAIL_APP_PASSWORD are set. Without
 * them, every email is only written to the message log, which the demo inbox
 * at /inbox shows. There is no SMS.
 */

export type Email = { to: string; subject: string; text: string; kind: string };

export function gmailConfigured(): boolean {
  return Boolean(process.env.VH_GMAIL_USER && process.env.VH_GMAIL_APP_PASSWORD);
}

/**
 * The demo inbox (/inbox) shows every email, sign-in codes included, to
 * anyone who opens it. It is on in development, and in production only
 * with VH_DEMO_INBOX=1, which is for a demo server and nothing else.
 */
export function demoInboxEnabled(): boolean {
  if (process.env.VH_DEMO_INBOX === "1") return true;
  if (process.env.VH_DEMO_INBOX === "0") return false;
  return process.env.NODE_ENV !== "production";
}

export function appUrl(path = ""): string {
  const base = (process.env.VH_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

let transport: Transporter | null = null;
function gmail() {
  if (!transport) {
    transport = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.VH_GMAIL_USER, pass: process.env.VH_GMAIL_APP_PASSWORD },
    });
  }
  return transport;
}

const log = (e: Email, status: string, provider: string, error: string | null) =>
  db()
    .prepare("INSERT INTO messages (to_email, subject, body, kind, status, provider, error, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(e.to, e.subject, e.text, e.kind, status, provider, error, new Date().toISOString());

/** Sends one email. Never throws: a failed send is logged and the action carries on. */
export async function sendEmail(e: Email): Promise<boolean> {
  if (!gmailConfigured()) {
    log(e, "logged", "log-only", null);
    return true;
  }
  const from = process.env.VH_MAIL_FROM ?? `VerifyHire <${process.env.VH_GMAIL_USER}>`;
  try {
    await gmail().sendMail({ from, to: e.to, subject: e.subject, text: e.text });
    log(e, "sent", "gmail", null);
    return true;
  } catch (err) {
    log(e, "failed", "gmail", String(err).slice(0, 500));
    return false;
  }
}

export function sendEmails(list: Email[]) {
  return Promise.all(list.map(sendEmail));
}

export function recentMessages(limit = 50) {
  return db()
    .prepare("SELECT * FROM messages ORDER BY id DESC LIMIT ?")
    .all(limit)
    .map((r) => ({ ...r })) as { id: number; to_email: string; subject: string; body: string; kind: string; status: string; provider: string; error: string | null; at: string }[];
}
