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
