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

declare global {
  var __vhDb: DatabaseSync | undefined;
}

function open(): DatabaseSync {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(SCHEMA);
  const row = db.prepare("SELECT COUNT(*) AS n FROM orgs").get() as { n: number };
  if (row.n === 0) seed(db);
  return db;
}

export function db(): DatabaseSync {
  if (!globalThis.__vhDb) globalThis.__vhDb = open();
  return globalThis.__vhDb;
}

export function tx<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN");
  try {
    const out = fn();
    d.exec("COMMIT");
    return out;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
