import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seed } from "./seed";

// One SQLite file for the first release. All SQL lives in src/lib/repo.ts,
// so moving to Postgres later only touches that file and this one.
const DB_PATH = process.env.VH_DB_PATH ?? path.join(process.cwd(), "data", "verifyhire.db");

const SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS orgs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  credits INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidates (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  headline TEXT,
  city TEXT,
  years_exp INTEGER,
  skills TEXT,
  notice_days INTEGER,
  availability TEXT,              -- active | open | not_looking
  pool_visible INTEGER NOT NULL DEFAULT 0,
  passport_token TEXT NOT NULL UNIQUE,
  verified_checks TEXT NOT NULL DEFAULT '[]', -- JSON array of check types on the passport
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  candidate_id INTEGER NOT NULL REFERENCES candidates(id),
  created_by INTEGER NOT NULL REFERENCES users(id),
  role TEXT NOT NULL,
  package TEXT NOT NULL,
  checks TEXT NOT NULL,           -- JSON array of check types requested
  purpose TEXT NOT NULL,
  retention_days INTEGER NOT NULL DEFAULT 90,
  consent_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,           -- awaiting_consent | collecting | in_progress | needs_review | ready | declined | withdrawn | closed
  consent_at TEXT,
  declined_at TEXT,
  decision TEXT,                  -- proceed | hold | not_proceed
  decision_note TEXT,
  decided_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checks (
  id INTEGER PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  type TEXT NOT NULL,             -- identity | employment | education | documents | address
  status TEXT NOT NULL,           -- pending | in_progress | verified | clarification | unable
  summary TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS employments (
  id INTEGER PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  employer TEXT NOT NULL,
  title TEXT NOT NULL,
  start_month TEXT NOT NULL,      -- YYYY-MM
  end_month TEXT,                 -- YYYY-MM, null = current
  status TEXT NOT NULL            -- pending | verified | clarification
);

CREATE TABLE IF NOT EXISTS educations (
  id INTEGER PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  degree TEXT NOT NULL,
  institution TEXT NOT NULL,
  year INTEGER,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exceptions (
  id INTEGER PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  check_type TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL,           -- open | awaiting_candidate | responded | resolved
  requested_at TEXT,
  reminder_at TEXT,
  candidate_response TEXT,
  responded_at TEXT
);

CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profile_views (
  id INTEGER PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidates(id),
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  level TEXT NOT NULL,            -- full | summary
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pool_requests (
  id INTEGER PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidates(id),
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,             -- shortlist | request
  status TEXT NOT NULL,           -- saved | pending | accepted | declined
  at TEXT NOT NULL,
  UNIQUE (candidate_id, org_id, kind)
);
`;

// Version 2: everything after the first release. Each step only adds
// tables or columns, so a first-release database upgrades in place.
const V2 = `
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  skills TEXT NOT NULL,
  min_years INTEGER NOT NULL DEFAULT 0,
  max_years INTEGER NOT NULL DEFAULT 60,
  salary_band TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open',   -- open | closed
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  location TEXT,
  package TEXT NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES candidates(id),
  stage TEXT NOT NULL,            -- shortlisted | requested | unlocked | interview | offer | hired | rejected
  note TEXT,
  annual_ctc_paise INTEGER,
  hired_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (job_id, candidate_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,           -- logged | sent | failed
  provider TEXT NOT NULL,
  error TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otps (
  id INTEGER PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidates(id),
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,             -- id_document | selfie | payslip | relieving_letter | address_proof
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  uploaded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  ref TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  kind TEXT NOT NULL,             -- credits | success_fee
  description TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  gst_paise INTEGER NOT NULL,
  total_paise INTEGER NOT NULL,
  status TEXT NOT NULL,           -- pending | paid | due
  payment_ref TEXT,
  credits INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL,
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS invites (
  id INTEGER PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  invited_by INTEGER NOT NULL REFERENCES users(id),
  accepted_at TEXT,
  created_at TEXT NOT NULL
);

ALTER TABLE orgs ADD COLUMN kind TEXT NOT NULL DEFAULT 'employer';
ALTER TABLE orgs ADD COLUMN gstin TEXT;
ALTER TABLE orgs ADD COLUMN created_at TEXT;
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE candidates ADD COLUMN source TEXT NOT NULL DEFAULT 'employer';
ALTER TABLE candidates ADD COLUMN created_at TEXT;
ALTER TABLE cases ADD COLUMN job_id INTEGER REFERENCES jobs(id);
ALTER TABLE cases ADD COLUMN batch_id INTEGER REFERENCES batches(id);
ALTER TABLE cases ADD COLUMN address_line TEXT;
ALTER TABLE cases ADD COLUMN address_pin TEXT;
ALTER TABLE cases ADD COLUMN withdrawn_at TEXT;
ALTER TABLE cases ADD COLUMN purged_at TEXT;
ALTER TABLE pool_requests ADD COLUMN job_id INTEGER REFERENCES jobs(id);
ALTER TABLE pool_requests ADD COLUMN message TEXT;
ALTER TABLE pool_requests ADD COLUMN responded_at TEXT
`;

declare global {
  var __vhDb: DatabaseSync | undefined;
}

function migrate(db: DatabaseSync) {
  const v = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  if (v >= 2) return;
  db.exec("BEGIN");
  try {
    // Statements are split on ";" followed by a newline; comments stay with their line.
    for (const stmt of V2.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) {
      try {
        db.exec(stmt);
      } catch (e) {
        // A column that already exists is fine (a half-applied earlier run).
        if (!String(e).includes("duplicate column")) throw e;
      }
    }
    db.exec("PRAGMA user_version = 2");
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** The organisation that owns candidate-initiated (self) verifications. */
function ensurePlatformOrg(db: DatabaseSync) {
  if (db.prepare("SELECT id FROM orgs WHERE kind = 'platform'").get()) return;
  const org = Number(db.prepare("INSERT INTO orgs (name, credits, kind) VALUES ('VerifyHire', 0, 'platform')").run().lastInsertRowid);
  db.prepare(
    "INSERT INTO users (org_id, name, email, password_hash, role) VALUES (?, 'VerifyHire', 'self-verification@verifyhire.invalid', '!', 'admin')",
  ).run(org);
}

function open(): DatabaseSync {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(SCHEMA);
  migrate(db);
  const row = db.prepare("SELECT COUNT(*) AS n FROM orgs").get() as { n: number };
  if (row.n === 0) seed(db);
  ensurePlatformOrg(db);
  return db;
}

export const DATA_DIR = path.dirname(DB_PATH);
export const UPLOAD_DIR = process.env.VH_UPLOAD_DIR ?? path.join(DATA_DIR, "uploads");

export function db(): DatabaseSync {
  if (!globalThis.__vhDb) globalThis.__vhDb = open();
  return globalThis.__vhDb;
}

let depth = 0;

/** Runs fn in a transaction. Nested calls become savepoints. */
export function tx<T>(fn: () => T): T {
  const d = db();
  const sp = `sp${depth}`;
  d.exec(depth === 0 ? "BEGIN" : `SAVEPOINT ${sp}`);
  depth++;
  try {
    const out = fn();
    depth--;
    d.exec(depth === 0 ? "COMMIT" : `RELEASE ${sp}`);
    return out;
  } catch (e) {
    depth--;
    d.exec(depth === 0 ? "ROLLBACK" : `ROLLBACK TO ${sp}; RELEASE ${sp}`);
    throw e;
  }
}
