import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// End-to-end flows against a throwaway SQLite file.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vh-test-"));
process.env.VH_DB_PATH = path.join(dir, "test.db");
process.env.VH_UPLOAD_DIR = path.join(dir, "uploads");

type Repo = typeof import("../src/lib/repo");
let repo: Repo;
let market: typeof import("../src/lib/market");
let cands: typeof import("../src/lib/candidates");
let billing: typeof import("../src/lib/billing");
let workforce: typeof import("../src/lib/workforce");
let sql: typeof import("../src/lib/sql");
let priya: import("../src/lib/repo").User;

beforeAll(async () => {
  repo = await import("../src/lib/repo");
  market = await import("../src/lib/market");
  cands = await import("../src/lib/candidates");
  billing = await import("../src/lib/billing");
  workforce = await import("../src/lib/workforce");
  sql = await import("../src/lib/sql");
  priya = repo.getUserForLogin("priya@acme.example")!;
});

const stored = (key: string) => {
  fs.mkdirSync(process.env.VH_UPLOAD_DIR!, { recursive: true });
  fs.writeFileSync(path.join(process.env.VH_UPLOAD_DIR!, key), "x");
  return { key, mime: "image/png", size: 1, sha256: "0", filename: `${key}.png` };
};

describe("verification flow", () => {
  it("charges a credit, runs checks on submit and deletes personal data after retention", () => {
    const before = repo.getUser(priya.id)!.credits;
    const c = repo.createCase(priya, {
      name: "Test Person", email: "test.person@example.com", phone: null, role: "QA",
      packageId: "frontline", purpose: "Onboarding", retentionDays: 30,
    });
    expect(repo.getUser(priya.id)!.credits).toBe(before - 1);
    repo.giveConsent(c.consent_token);
    repo.submitDetails(c.consent_token, {
      employments: [], education: null, address: { line: "12 MG Road, Pune", pin: "411001" },
      uploads: [{ kind: "id_document", file: stored("k1") }, { kind: "selfie", file: stored("k2") }, { kind: "address_proof", file: stored("k3") }],
    });
    let d = repo.getCaseByToken(c.consent_token)!;
    expect(d.case.status).toBe("ready");
    expect(d.checks.every((x) => x.status === "verified")).toBe(true);
    expect(d.documents).toHaveLength(3);

    repo.recordDecision(priya, c.code, "proceed", "");
    expect(cands.purgeExpired(new Date())).toBe(0);
    expect(cands.purgeExpired(new Date(Date.now() + 31 * 864e5))).toBe(1);
    d = repo.getCaseByToken(c.consent_token)!;
    expect(d.documents).toHaveLength(0);
    expect(d.case.address_line).toBeNull();
    expect(d.case.purged_at).not.toBeNull();
    expect(fs.existsSync(path.join(process.env.VH_UPLOAD_DIR!, "k1"))).toBe(false);
  });
});

describe("email codes", () => {
  it("accepts the right code once and locks after five wrong tries", () => {
    const c = cands.candidateByEmail("arjun@example.com")!;
    const code = cands.issueOtp(c.id);
    expect(cands.checkOtp(c.id, code === "000000" ? "111111" : "000000")).toBe("wrong");
    expect(cands.checkOtp(c.id, code)).toBe("ok");
    expect(cands.checkOtp(c.id, code)).toBe("expired");
    cands.issueOtp(c.id);
    for (let i = 0; i < 4; i++) cands.checkOtp(c.id, "abcdef");
    expect(cands.checkOtp(c.id, "abcdef")).toBe("locked");
  });
});

describe("marketplace", () => {
  it("holds a credit on request, returns it on decline, and hides contact until accepted", () => {
    const vikram = cands.candidateByEmail("vikram@example.com")!;
    const start = repo.getUser(priya.id)!.credits;
    market.requestProfile(priya, vikram.id, null, "hi");
    expect(repo.getUser(priya.id)!.credits).toBe(start - 1);
    expect(market.talentProfile(priya.org_id, vikram.id)!.email).toBeNull();
    const req = market.requestsForCandidate(vikram.id)[0];
    market.answerRequest(vikram.id, req.id, false);
    expect(repo.getUser(priya.id)!.credits).toBe(start);
    expect(market.talentProfile(priya.org_id, vikram.id)!.email).toBeNull();
  });

  it("unlocks on accept and raises a 4% success fee on hire", () => {
    const neha = cands.candidateByEmail("neha@example.com")!;
    const jobId = market.createJob(priya, { title: "SRE", location: "Pune", skills: "AWS", minYears: 3, maxYears: 8, salaryBand: null, description: null });
    market.requestProfile(priya, neha.id, jobId, null);
    const req = market.requestsForCandidate(neha.id)[0];
    market.answerRequest(neha.id, req.id, true);
    expect(market.talentProfile(priya.org_id, neha.id)!.email).toBe("neha@example.com");
    const app = market.pipeline(priya.org_id, jobId)[0];
    expect(app.stage).toBe("unlocked");
    const r = market.recordHire(priya, app.id, 30_00_000_00);
    const inv = billing.getInvoice(priya.org_id, r.invoice!)!;
    expect(inv.amount_paise).toBe(1_20_000_00);
    expect(inv.total_paise).toBe(1_41_600_00);
  });

  it("keeps another organisation out", () => {
    const rahul = repo.getUserForLogin("rahul@lumen.example")!;
    expect(repo.getCaseForOrg(rahul.org_id, "VH-1042")).toBeUndefined();
    const imran = cands.candidateByEmail("imran@example.com")!;
    expect(market.talentProfile(rahul.org_id, imran.id)!.email).toBeNull();
  });
});

describe("billing and bulk onboarding", () => {
  it("adds credits only when payment is confirmed", () => {
    const start = repo.getUser(priya.id)!.credits;
    const n = billing.startCreditPurchase(priya, "starter");
    expect(repo.getUser(priya.id)!.credits).toBe(start);
    billing.confirmPayment(priya, n);
    billing.confirmPayment(priya, n);
    expect(repo.getUser(priya.id)!.credits).toBe(start + 10);
  });

  it("refuses a batch bigger than the credit balance, all or nothing", () => {
    const lumen = repo.getUserForLogin("rahul@lumen.example")!;
    const rows = Array.from({ length: lumen.credits + 1 }, (_, i) => ({ name: `W ${i}`, email: `w${i}@example.com`, line: i + 1 }));
    expect(() => workforce.createBatch(lumen, { name: "B", role: "Driver", location: null, packageId: "frontline", retentionDays: 90, rows })).toThrow();
    expect(sql.one<{ n: number }>("SELECT COUNT(*) AS n FROM cases WHERE org_id = ?", lumen.org_id)!.n).toBe(0);
    const ok = workforce.createBatch(lumen, { name: "B", role: "Driver", location: null, packageId: "frontline", retentionDays: 90, rows: rows.slice(0, 2) });
    expect(ok.cases).toHaveLength(2);
    expect(repo.getUser(lumen.id)!.credits).toBe(lumen.credits - 2);
  });

  it("self sign-up makes a free platform case", () => {
    const made = cands.selfSignUp("new.person@example.com", {
      name: "New Person", phone: null, headline: "Analyst", city: "Delhi", years: 2, skills: "SQL", noticeDays: 30, availability: "open",
    })!;
    expect(made.case.status).toBe("awaiting_consent");
    expect(cands.selfSignUp("new.person@example.com", { name: "x", phone: null, headline: "x", city: "x", years: 1, skills: "x", noticeDays: 0, availability: "open" })).toBeNull();
  });
});
