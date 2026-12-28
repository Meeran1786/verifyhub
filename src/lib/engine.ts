import { monthIndex, type CheckType } from "./domain";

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
 * Verification providers. Each check type is answered by a provider. The
 * first release ships simulated providers only; real ones (DigiLocker / ID
 * vendors, employer outreach, university records, OCR) implement the same
 * shape and are swapped in per check type.
 */
export type ProviderResult = { status: "verified" | "clarification" | "unable"; summary: string };

export interface Provider {
  name: string;
  run(input: ProviderInput): ProviderResult;
}

export type ProviderInput = {
  employments: (EmploymentInput & { overlapping: boolean })[];
  educations: { degree: string; institution: string }[];
};

export const simulatedProviders: Record<CheckType, Provider> = {
  identity: {
    name: "Simulated ID provider",
    run: () => ({ status: "verified", summary: "Face match + ID document" }),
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
    run: () => ({ status: "verified", summary: "Payslips, relieving letters (OCR)" }),
  },
  address: {
    name: "Simulated address check",
    run: () => ({ status: "verified", summary: "Current address confirmed" }),
  },
};
