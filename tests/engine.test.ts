import { describe, expect, it } from "vitest";
import { detectOverlaps, simulatedProviders } from "../src/lib/engine";

const job = (employer: string, start_month: string, end_month: string | null) => ({ employer, title: "Engineer", start_month, end_month });

describe("detectOverlaps", () => {
  it("flags a 3-month overlap with the current job", () => {
    const jobs = [job("ABC", "2019-01", "2021-06"), job("XYZ", "2021-07", "2024-03"), job("Nimbus", "2023-12", null)];
    expect(detectOverlaps(jobs, "2026-12")).toEqual([{ a: 1, b: 2, months: 3 }]);
  });

  it("ignores back-to-back jobs and a one-month handover", () => {
    const jobs = [job("A", "2019-01", "2021-06"), job("B", "2021-06", "2023-01"), job("C", "2023-02", null)];
    expect(detectOverlaps(jobs, "2026-12")).toEqual([]);
  });

  it("finds every overlapping pair", () => {
    const jobs = [job("A", "2020-01", "2022-12"), job("B", "2021-01", "2022-06"), job("C", "2022-01", null)];
    expect(detectOverlaps(jobs, "2026-12").map((o) => [o.a, o.b])).toEqual([[0, 1], [0, 2], [1, 2]]);
  });
});

describe("simulated employment provider", () => {
  it("counts confirmed employers and asks for clarification on overlap", () => {
    const r = simulatedProviders.employment.run({
      employments: [
        { ...job("A", "2019-01", "2021-06"), overlapping: false },
        { ...job("B", "2021-07", "2024-03"), overlapping: false },
        { ...job("C", "2023-12", null), overlapping: true },
      ],
      educations: [], documents: [], address: null,
    });
    expect(r).toEqual({ status: "clarification", summary: "2 of 3 employers confirmed" });
  });

  it("can't verify with no employment declared", () => {
    expect(simulatedProviders.employment.run({ employments: [], educations: [], documents: [], address: null }).status).toBe("unable");
  });
});
