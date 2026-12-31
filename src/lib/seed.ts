import type { DatabaseSync } from "node:sqlite";
import { hashPassword, token } from "./password";

// Sample data that matches the approved screens. Every name, company and
// date here is made up for the demo.
export function seed(db: DatabaseSync) {
  const demoPassword = process.env.VH_DEMO_PASSWORD ?? "demo1234";
  const run = (sql: string, ...args: (string | number | null)[]) =>
    Number(db.prepare(sql).run(...args).lastInsertRowid);

  db.exec("BEGIN");
  try {
    const acme = run("INSERT INTO orgs (name, credits) VALUES (?, ?)", "Acme Software", 48);
    const lumen = run("INSERT INTO orgs (name, credits) VALUES (?, ?)", "Lumen Fintech", 10);
    const priya = run(
      "INSERT INTO users (org_id, name, email, password_hash) VALUES (?, ?, ?, ?)",
      acme, "Priya S.", "priya@acme.example", hashPassword(demoPassword),
    );
    run(
      "INSERT INTO users (org_id, name, email, password_hash) VALUES (?, ?, ?, ?)",
      lumen, "Rahul M.", "rahul@lumen.example", hashPassword(demoPassword),
    );

    const cand = (
      name: string, email: string, headline: string, city: string, years: number,
      skills: string, notice: number, availability: string, visible: number, verifiedAt: string | null,
      verified: string[] = [],
    ) =>
      run(
        `INSERT INTO candidates (name, email, headline, city, years_exp, skills, notice_days, availability, pool_visible, passport_token, verified_at, verified_checks)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        name, email, headline, city, years, skills, notice, availability, visible, token(), verifiedAt, JSON.stringify(verified),
      );

    const arjun = cand("Arjun Kumar", "arjun@example.com", "Senior Engineer", "Bengaluru", 7, "Java, Spring Boot, AWS", 30, "open", 1, "2026-12-25T10:00:00Z", ["identity", "education", "documents"]);

    // Case VH-1042: consented, one exception waiting on the candidate.
    const c1 = run(
      `INSERT INTO cases (code, org_id, candidate_id, created_by, role, package, checks, purpose, retention_days, consent_token, status, consent_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      "VH-1042", acme, arjun, priya, "Backend Lead", "Standard IT",
      JSON.stringify(["identity", "employment", "education", "documents"]),
      "Pre-offer background check", 90, token(), "needs_review",
      "2026-12-24T09:30:00Z", "2026-12-23T11:00:00Z",
    );
    const check = (caseId: number, type: string, status: string, summary: string, at: string) =>
      run("INSERT INTO checks (case_id, type, status, summary, updated_at) VALUES (?, ?, ?, ?, ?)", caseId, type, status, summary, at);
    check(c1, "identity", "verified", "Face match + ID document", "2026-12-24T10:00:00Z");
    check(c1, "employment", "clarification", "2 of 3 employers confirmed", "2026-12-25T12:00:00Z");
    check(c1, "education", "verified", "B.Tech, university records", "2026-12-25T09:00:00Z");
    check(c1, "documents", "verified", "Payslips, relieving letters (OCR)", "2026-12-24T15:00:00Z");

    const job = (caseId: number, employer: string, title: string, s: string, e: string | null, status: string) =>
      run("INSERT INTO employments (case_id, employer, title, start_month, end_month, status) VALUES (?, ?, ?, ?, ?, ?)", caseId, employer, title, s, e, status);
    job(c1, "ABC Technologies", "Engineer", "2019-01", "2021-06", "verified");
    job(c1, "XYZ Engineering", "Senior Engineer", "2021-07", "2024-03", "verified");
    job(c1, "Nimbus Systems", "Senior Engineer", "2023-12", null, "clarification");
    run("INSERT INTO educations (case_id, degree, institution, year, status) VALUES (?, ?, ?, ?, ?)", c1, "B.Tech", "Visvesvaraya Technological University", 2018, "verified");

    run(
      "INSERT INTO exceptions (case_id, check_type, description, status, requested_at) VALUES (?, ?, ?, ?, ?)",
      c1, "employment",
      "Dates at XYZ Engineering and Nimbus Systems overlap by 3 months. This is not a finding of misconduct.",
      "awaiting_candidate", "2026-12-26T08:00:00Z",
    );

    const audit = (caseId: number, at: string, actor: string, text: string) =>
      run("INSERT INTO audit (case_id, at, actor, text) VALUES (?, ?, ?, ?)", caseId, at, actor, text);
    audit(c1, "2026-12-23T11:00:00Z", "Priya S.", "Request sent by Priya S.");
    audit(c1, "2026-12-24T09:30:00Z", "Candidate", "Candidate gave consent for 4 checks");
    audit(c1, "2026-12-25T12:00:00Z", "System", "XYZ Engineering confirmed dates");
    audit(c1, "2026-12-26T08:00:00Z", "Priya S.", "Clarification requested by HR (Priya S.)");

    run("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, ?, ?)", arjun, acme, "full", "2026-12-24T10:00:00Z");
    run("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, ?, ?)", arjun, lumen, "summary", "2026-12-18T10:00:00Z");

    // Case VH-1043: request sent, waiting for consent.
    const sneha = cand("Sneha Rao", "sneha@example.com", "QA Engineer", "Hyderabad", 4, "Selenium, Playwright, Java", 60, "not_looking", 0, null);
    const c2 = run(
      `INSERT INTO cases (code, org_id, candidate_id, created_by, role, package, checks, purpose, retention_days, consent_token, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      "VH-1043", acme, sneha, priya, "QA Lead", "Basic",
      JSON.stringify(["identity", "employment"]), "Pre-offer background check", 90, token(), "awaiting_consent",
      "2026-12-27T06:00:00Z",
    );
    check(c2, "identity", "pending", "", "2026-12-27T06:00:00Z");
    check(c2, "employment", "pending", "", "2026-12-27T06:00:00Z");
    audit(c2, "2026-12-27T06:00:00Z", "Priya S.", "Request sent by Priya S.");

    // Opted-in profiles for the talent pool (Phase 2 preview).
    const kavya = cand("Kavya Iyer", "kavya@example.com", "Backend Engineer", "Bengaluru", 7, "Java, Spring Boot, AWS", 15, "active", 1, "2026-11-30T10:00:00Z", ["identity", "employment", "education"]);
    const rohit = cand("Rohit Deshmukh", "rohit@example.com", "Senior Java Developer", "Pune", 6, "Java, Kafka, Microservices", 0, "active", 1, "2026-12-02T10:00:00Z", ["identity", "employment"]);
    const imran = cand("Imran Shaikh", "imran@example.com", "Tech Lead", "Bengaluru", 9, "Java, AWS, Team of 8", 30, "open", 1, "2026-12-05T10:00:00Z", ["identity", "employment", "education"]);
    cand("Neha Kulkarni", "neha@example.com", "Cloud Backend Engineer", "Pune", 5, "Spring Boot, AWS Lambda, Remote", 30, "open", 1, "2026-12-10T10:00:00Z", ["identity", "employment", "address"]);
    cand("Vikram Singh", "vikram@example.com", "Frontend Engineer", "Delhi NCR", 3, "React, TypeScript", 45, "active", 1, "2026-12-12T10:00:00Z", ["identity", "education"]);

    // Credits ledger, team, jobs and the hiring pipeline.
    run("INSERT INTO credit_ledger (org_id, delta, reason, ref, at) VALUES (?, ?, ?, ?, ?)", acme, 50, "Bought 50 credits", "VH-INV-00001", "2026-12-01T09:00:00Z");
    run("INSERT INTO credit_ledger (org_id, delta, reason, ref, at) VALUES (?, ?, ?, ?, ?)", acme, -1, "Verification VH-1042 (Standard IT)", "VH-1042", "2026-12-23T11:00:00Z");
    run("INSERT INTO credit_ledger (org_id, delta, reason, ref, at) VALUES (?, ?, ?, ?, ?)", acme, -1, "Verification VH-1043 (Basic)", "VH-1043", "2026-12-27T06:00:00Z");
    run("INSERT INTO credit_ledger (org_id, delta, reason, at) VALUES (?, ?, ?, ?)", lumen, 10, "Opening balance", "2026-12-01T09:00:00Z");
    run("INSERT INTO invoices (number, org_id, kind, description, amount_paise, gst_paise, total_paise, status, credits, at, paid_at, payment_ref) VALUES (?, ?, 'credits', ?, ?, ?, ?, 'paid', ?, ?, ?, ?)",
      "VH-INV-00001", acme, "Team pack: 50 verification credits", 2245000, 404100, 2649100, 50, "2026-12-01T09:00:00Z", "2026-12-01T09:00:00Z", "test_seed");
    run("INSERT INTO users (org_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, 'recruiter')", acme, "Dev R.", "dev@acme.example", hashPassword(demoPassword));

    const jobId = run(
      `INSERT INTO jobs (org_id, title, location, skills, min_years, max_years, salary_band, description, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      acme, "Backend Lead", "Bengaluru (hybrid)", "Java, Spring Boot, AWS", 6, 12, "₹35–45 LPA",
      "Lead a team of five building our payments platform.", priya, "2026-12-20T09:00:00Z",
    );
    const req = (candidate: number, status: string, at: string, responded: string | null) =>
      run("INSERT INTO pool_requests (candidate_id, org_id, user_id, kind, status, at, job_id, responded_at) VALUES (?, ?, ?, 'request', ?, ?, ?, ?)",
        candidate, acme, priya, status, at, jobId, responded);
    const app = (candidate: number, stage: string, at: string, note: string | null = null) =>
      run("INSERT INTO applications (job_id, candidate_id, stage, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", jobId, candidate, stage, note, at, at);
    req(imran, "accepted", "2026-12-21T10:00:00Z", "2026-12-21T15:00:00Z");
    app(imran, "interview", "2026-12-22T10:00:00Z", "Round 2 with the CTO on Friday");
    run("INSERT INTO profile_views (candidate_id, org_id, level, at) VALUES (?, ?, 'full', ?)", imran, acme, "2026-12-21T15:00:00Z");
    req(rohit, "pending", "2026-12-28T10:00:00Z", null);
    app(rohit, "requested", "2026-12-28T10:00:00Z");
    run("INSERT INTO pool_requests (candidate_id, org_id, user_id, kind, status, at, job_id) VALUES (?, ?, ?, 'shortlist', 'saved', ?, ?)", kavya, acme, priya, "2026-12-28T11:00:00Z", jobId);
    app(kavya, "shortlisted", "2026-12-28T11:00:00Z");
    run("INSERT INTO credit_ledger (org_id, delta, reason, ref, at) VALUES (?, ?, ?, ?, ?)", acme, -1, "Profile request (held until the candidate answers)", "REQ-1", "2026-12-21T10:00:00Z");
    run("INSERT INTO credit_ledger (org_id, delta, reason, ref, at) VALUES (?, ?, ?, ?, ?)", acme, -1, "Profile request (held until the candidate answers)", "REQ-2", "2026-12-28T10:00:00Z");

    // A frontline onboarding batch.
    const batch = run("INSERT INTO batches (org_id, name, role, location, package, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      acme, "Delivery partners, December", "Delivery partner", "Pune", "Frontline", priya, "2026-12-29T08:00:00Z");
    const worker = (name: string, email: string, code: string, status: string, consentAt: string | null, checks: [string, string][]) => {
      const w = cand(name, email, "Delivery Partner", "Pune", 2, "Two-wheeler, Hindi, Marathi", 0, "active", 0, status === "ready" ? "2026-12-30T10:00:00Z" : null,
        status === "ready" ? ["identity", "address"] : []);
      const c = run(
        `INSERT INTO cases (code, org_id, candidate_id, created_by, role, package, checks, purpose, retention_days, consent_token, status, consent_at, created_at, batch_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        code, acme, w, priya, "Delivery partner", "Frontline", JSON.stringify(["identity", "address"]), "Onboarding verification", 180,
        token(), status, consentAt, "2026-12-29T08:00:00Z", batch,
      );
      for (const [t, st] of checks) check(c, t, st, st === "verified" ? (t === "identity" ? "Face match + ID document" : "Current address confirmed (PIN 411014)") : "", "2026-12-30T10:00:00Z");
      audit(c, "2026-12-29T08:00:00Z", "Priya S.", "Request sent by Priya S.");
      run("INSERT INTO credit_ledger (org_id, delta, reason, ref, at) VALUES (?, ?, ?, ?, ?)", acme, -1, `Verification ${code} (Frontline)`, code, "2026-12-29T08:00:00Z");
    };
    worker("Ravi Patil", "ravi.patil@example.com", "VH-1044", "ready", "2026-12-29T09:10:00Z", [["identity", "verified"], ["address", "verified"]]);
    worker("Anita Jadhav", "anita.j@example.com", "VH-1045", "collecting", "2026-12-29T12:00:00Z", [["identity", "pending"], ["address", "pending"]]);
    worker("Suresh Gaikwad", "suresh.g@example.com", "VH-1046", "awaiting_consent", null, [["identity", "pending"], ["address", "pending"]]);
    db.prepare("UPDATE orgs SET credits = 43 WHERE id = ?").run(acme);

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
