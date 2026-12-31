import { monthIndex, type CheckType, type DocKind } from "./domain";

export type EmploymentInput = {
  employer: string;
  title: string;
  start_month: string;
  end_month: string | null;
};

export type Overlap = { a: number; b: number; months: number };

// Two jobs that overlap by a month or less are normal (notice period,
// joining dates). Anything longer is raised for the candidate to explain.
// It is never treated as a finding of misconduct.
export const OVERLAP_TOLERANCE_MONTHS = 1;

export function detectOverlaps(jobs: EmploymentInput[], nowMonth: string): Overlap[] {
  const out: Overlap[] = [];
  const span = (j: EmploymentInput) => [monthIndex(j.start_month), monthIndex(j.end_month ?? nowMonth)] as const;
  for (let i = 0; i < jobs.length; i++) {
    for (let k = i + 1; k < jobs.length; k++) {
      const [s1, e1] = span(jobs[i]);
      const [s2, e2] = span(jobs[k]);
      const months = Math.min(e1, e2) - Math.max(s1, s2);
      if (months > OVERLAP_TOLERANCE_MONTHS) out.push({ a: i, b: k, months });
    }
  }
  return out;
}

export function currentMonth(d = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Verification providers. Each check type is answered by a provider. A
 * provider either answers straight away (the simulated ones) or returns
 * "in_progress" and reports back later through /api/providers/callback (a
 * real vendor). See src/lib/providers.ts for how one is chosen per check.
 */
export type ProviderResult = { status: "verified" | "clarification" | "unable" | "in_progress"; summary: string };

export interface Provider {
  name: string;
  run(input: ProviderInput): ProviderResult;
}

export type ProviderInput = {
  employments: (EmploymentInput & { overlapping: boolean })[];
  educations: { degree: string; institution: string }[];
  documents: DocKind[];
  address: { line: string; pin: string } | null;
};

const has = (input: ProviderInput, k: DocKind) => input.documents.includes(k);

export const simulatedProviders: Record<CheckType, Provider> = {
  identity: {
    name: "Simulated ID provider",
    run: (i) =>
      has(i, "id_document") && has(i, "selfie")
        ? { status: "verified", summary: "Face match + ID document" }
        : { status: "unable", summary: "ID document or selfie missing" },
  },
  employment: {
    name: "Simulated employer outreach",
    run: ({ employments }) => {
      const confirmed = employments.filter((e) => !e.overlapping).length;
      const anyOverlap = employments.some((e) => e.overlapping);
      if (employments.length === 0) return { status: "unable", summary: "No employment declared" };
      return {
        status: anyOverlap ? "clarification" : "verified",
        summary: `${confirmed} of ${employments.length} employers confirmed`,
      };
    },
  },
  education: {
    name: "Simulated university records",
    run: ({ educations }) =>
      educations.length === 0
        ? { status: "unable", summary: "No qualification declared" }
        : { status: "verified", summary: `${educations[0].degree}, university records` },
  },
  documents: {
    name: "Simulated document OCR",
    run: (i) => {
      if (!has(i, "payslip")) return { status: "unable", summary: "No payslip uploaded" };
      return { status: "verified", summary: has(i, "relieving_letter") ? "Payslip, relieving letter (OCR)" : "Payslip (OCR)" };
    },
  },
  address: {
    name: "Simulated address check",
    run: ({ address, documents }) => {
      if (!address || !/^[1-9]\d{5}$/.test(address.pin)) return { status: "unable", summary: "No valid address and PIN code" };
      if (!documents.includes("address_proof")) return { status: "clarification", summary: `PIN ${address.pin}, proof not uploaded` };
      return { status: "verified", summary: `Current address confirmed (PIN ${address.pin})` };
    },
  },
};

/** What a case's overall status should be, given its checks and open exceptions. */
export function caseStatusFor(checkStatuses: string[], openExceptions: number): "in_progress" | "needs_review" | "ready" {
  if (checkStatuses.some((s) => s === "in_progress" || s === "pending")) return "in_progress";
  if (openExceptions > 0 || checkStatuses.some((s) => s !== "verified")) return "needs_review";
  return "ready";
}
