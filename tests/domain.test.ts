import { describe, expect, it } from "vitest";
import { formatInr, gstFor, parseBulkRows, sniffMime, successFeePaise } from "../src/lib/domain";
import { caseStatusFor, simulatedProviders } from "../src/lib/engine";
import { hashOtp, makeSessionValue, maskEmail, readSessionValue } from "../src/lib/sign";

describe("parseBulkRows", () => {
  it("reads name, email lines and skips a header", () => {
    const r = parseBulkRows("Name, Email\nRavi Kumar, ravi@example.com\n\nAnita\tanita@example.com");
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => x.email)).toEqual(["ravi@example.com", "anita@example.com"]);
  });
  it("reports bad and repeated lines", () => {
    const r = parseBulkRows("Ravi, not-an-email\nA B, a@b.co\nA C, A@B.CO");
    expect(r.rows).toHaveLength(1);
    expect(r.errors).toHaveLength(2);
  });
});

describe("sniffMime", () => {
  it("knows images and PDFs by their first bytes, not their name", () => {
    expect(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffMime(new TextEncoder().encode("%PDF-1.4"))).toBe("application/pdf");
    expect(sniffMime(new TextEncoder().encode("<html>"))).toBeNull();
  });
});

describe("money", () => {
  it("works out GST and the success fee in paise", () => {
    expect(gstFor(4990_00)).toBe(898_20);
    expect(successFeePaise(40_00_000_00)).toBe(1_60_000_00);
    expect(formatInr(1_60_000_00)).toBe("₹1,60,000");
    expect(formatInr(898_20)).toBe("₹898.20");
  });
});

describe("sessions and codes", () => {
  it("accepts its own signed value and rejects tampering, other scopes and expiry", () => {
    const v = makeSessionValue("candidate", 7, 60, 1000);
    expect(readSessionValue("candidate", v, 1001)).toBe(7);
    expect(readSessionValue("employer", v, 1001)).toBeNull();
    expect(readSessionValue("candidate", v.replace(/^7\./, "8."), 1001)).toBeNull();
    expect(readSessionValue("candidate", v, 2000)).toBeNull();
  });
  it("hashes codes per candidate and masks emails", () => {
    expect(hashOtp(1, "123456")).not.toBe(hashOtp(2, "123456"));
    expect(maskEmail("kavya@example.com")).toBe("ka•••@example.com");
  });
});

describe("checks with uploads", () => {
  const base = { employments: [], educations: [], documents: [], address: null };
  it("needs both ID and selfie for identity", () => {
    expect(simulatedProviders.identity.run({ ...base, documents: ["id_document"] }).status).toBe("unable");
    expect(simulatedProviders.identity.run({ ...base, documents: ["id_document", "selfie"] }).status).toBe("verified");
  });
  it("checks the address PIN and proof", () => {
    expect(simulatedProviders.address.run({ ...base, address: { line: "x", pin: "0123" } }).status).toBe("unable");
    expect(simulatedProviders.address.run({ ...base, address: { line: "x", pin: "411014" } }).status).toBe("clarification");
    expect(simulatedProviders.address.run({ ...base, address: { line: "x", pin: "411014" }, documents: ["address_proof"] }).status).toBe("verified");
  });
  it("sets the case status from its checks", () => {
    expect(caseStatusFor(["verified", "in_progress"], 0)).toBe("in_progress");
    expect(caseStatusFor(["verified", "clarification"], 1)).toBe("needs_review");
    expect(caseStatusFor(["verified", "verified"], 0)).toBe("ready");
  });
});
