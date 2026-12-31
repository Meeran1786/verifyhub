// Shared vocabulary for cases and checks. Safe to import from client components.

export const CHECK_TYPES = ["identity", "employment", "education", "documents", "address"] as const;
export type CheckType = (typeof CHECK_TYPES)[number];

export const CHECK_LABEL: Record<CheckType, string> = {
  identity: "Identity",
  employment: "Employment",
  education: "Education",
  documents: "Documents",
  address: "Address",
};

export const CHECK_CANDIDATE_TEXT: Record<CheckType, string> = {
  identity: "ID document and a selfie match",
  employment: "Your recent employers confirm dates and title",
  education: "Highest degree with your university",
  documents: "Payslips and relieving letters are read and compared",
  address: "Your current address is confirmed",
};

export type Package = { id: string; name: string; checks: CheckType[]; credits: number };

export const PACKAGES: Package[] = [
  { id: "standard-it", name: "Standard IT", checks: ["identity", "employment", "education", "documents"], credits: 1 },
  { id: "basic", name: "Basic", checks: ["identity", "employment"], credits: 1 },
  { id: "frontline", name: "Frontline", checks: ["identity", "address"], credits: 1 },
];

export type CheckStatus = "pending" | "in_progress" | "verified" | "clarification" | "unable";

export const CHECK_STATUS_LABEL: Record<CheckStatus, string> = {
  pending: "Waiting for consent",
  in_progress: "In progress",
  verified: "Verified",
  clarification: "Clarification needed",
  unable: "Could not verify",
};

export type CaseStatus =
  | "awaiting_consent"
  | "collecting"
  | "in_progress"
  | "needs_review"
  | "ready"
  | "declined"
  | "withdrawn"
  | "closed";

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  awaiting_consent: "Awaiting consent",
  collecting: "Candidate filling details",
  in_progress: "Checks running",
  needs_review: "Needs review",
  ready: "Ready for decision",
  declined: "Candidate declined",
  withdrawn: "Consent withdrawn",
  closed: "Decision recorded",
};

export type Decision = "proceed" | "hold" | "not_proceed";
export const DECISION_LABEL: Record<Decision, string> = {
  proceed: "Proceed with offer",
  hold: "On hold",
  not_proceed: "Not proceeding",
};

// "YYYY-MM" helpers
export function monthIndex(m: string): number {
  const [y, mo] = m.split("-").map(Number);
  return y * 12 + (mo - 1);
}

export function formatMonth(m: string | null): string {
  if (!m) return "now";
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatDay(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

// ---------- documents ----------

export const DOC_KINDS = ["id_document", "selfie", "payslip", "relieving_letter", "address_proof"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

export const DOC_LABEL: Record<DocKind, string> = {
  id_document: "ID document (Aadhaar, PAN, passport or driving licence)",
  selfie: "Selfie",
  payslip: "Latest payslip",
  relieving_letter: "Relieving letter from your last employer",
  address_proof: "Address proof (utility bill, rent agreement or bank statement)",
};

export const DOC_SHORT: Record<DocKind, string> = {
  id_document: "ID document",
  selfie: "Selfie",
  payslip: "Payslip",
  relieving_letter: "Relieving letter",
  address_proof: "Address proof",
};

/** Which uploads each check needs. Optional ones are shown but not required. */
export const DOCS_FOR_CHECK: Partial<Record<CheckType, { kind: DocKind; required: boolean }[]>> = {
  identity: [{ kind: "id_document", required: true }, { kind: "selfie", required: true }],
  documents: [{ kind: "payslip", required: true }, { kind: "relieving_letter", required: false }],
  address: [{ kind: "address_proof", required: true }],
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// ---------- billing ----------

export const GST_RATE = 0.18;

/** Credit packs. Prices are placeholders until pricing is final; change them here. */
export const CREDIT_PACKS = [
  { id: "starter", credits: 10, pricePaise: 10 * 499_00, label: "Starter" },
  { id: "team", credits: 50, pricePaise: 50 * 449_00, label: "Team" },
  { id: "scale", credits: 200, pricePaise: 200 * 399_00, label: "Scale" },
] as const;

/** Success fee on a hire made through the talent pool, as a share of first-year CTC. */
export const SUCCESS_FEE_RATE = 0.04;
export const UNLOCK_CREDITS = 1;
export const SIGNUP_FREE_CREDITS = 3;

export function gstFor(amountPaise: number): number {
  return Math.round(amountPaise * GST_RATE);
}

export function successFeePaise(annualCtcPaise: number, rate = SUCCESS_FEE_RATE): number {
  return Math.round(annualCtcPaise * rate);
}

export function formatInr(paise: number): string {
  const frac = Math.round(paise) % 100 !== 0 ? 2 : 0;
  return `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: frac, maximumFractionDigits: frac })}`;
}

// ---------- hiring ----------

export const STAGES = ["shortlisted", "requested", "unlocked", "interview", "offer", "hired", "rejected"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  shortlisted: "Shortlisted",
  requested: "Waiting for candidate",
  unlocked: "Contact unlocked",
  interview: "Interviewing",
  offer: "Offer made",
  hired: "Hired",
  rejected: "Not progressing",
};
/** Stages an employer can move a candidate to by hand once contact is unlocked. */
export const MOVABLE_STAGES: Stage[] = ["unlocked", "interview", "offer", "rejected"];

export type Role = "admin" | "recruiter";

// ---------- bulk onboarding ----------

export type BulkRow = { name: string; email: string; line: number };

/**
 * Reads pasted rows of "name, email" (comma or tab separated, one person per
 * line, an optional header row). Returns the people and the lines that
 * couldn't be read.
 */
export function parseBulkRows(text: string): { rows: BulkRow[]; errors: string[] } {
  const rows: BulkRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const parts = line.split(/[,\t;]/).map((p) => p.trim().replace(/^"|"$/g, ""));
    if (i === 0 && /name/i.test(parts[0] ?? "") && /mail/i.test(parts[1] ?? "")) return;
    const [name, email] = parts;
    if (!name || name.length < 2 || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`Line ${i + 1}: expected "name, email"`);
      return;
    }
    const key = email.toLowerCase();
    if (seen.has(key)) {
      errors.push(`Line ${i + 1}: ${email} is listed twice`);
      return;
    }
    seen.add(key);
    rows.push({ name, email, line: i + 1 });
  });
  return { rows, errors };
}

// ---------- uploads ----------

/** Works out a file's real type from its first bytes. Only these four are accepted. */
export function sniffMime(head: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  const b = head;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}
