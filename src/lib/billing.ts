import "server-only";
import { tx } from "./db";
import { all, exec, moveCredits, now, one } from "./sql";
import { CREDIT_PACKS, gstFor } from "./domain";
import { token } from "./password";
import type { User } from "./repo";

/**
 * Credit purchases and invoices. Payment runs through a test checkout in
 * this release (VH_PAYMENTS unset or "test"). A real gateway such as
 * Razorpay replaces startPayment/confirmPayment; the invoice and credit
 * logic stays the same.
 */

export type Invoice = {
  id: number; number: string; org_id: number; kind: "credits" | "success_fee"; description: string;
  amount_paise: number; gst_paise: number; total_paise: number; status: "pending" | "paid" | "due";
  payment_ref: string | null; credits: number; at: string; paid_at: string | null;
};

export function nextInvoiceNumber(): string {
  const n = one<{ n: number }>("SELECT COUNT(*) AS n FROM invoices")!.n + 1;
  return `VH-INV-${String(n).padStart(5, "0")}`;
}

export function paymentsMode(): "test" {
  return "test";
}

/** Raises a pending invoice for a credit pack. Returns its number for checkout. */
export function startCreditPurchase(user: User, packId: string): string {
  const pack = CREDIT_PACKS.find((p) => p.id === packId);
  if (!pack) throw new Error("Unknown pack");
  return tx(() => {
    const number = nextInvoiceNumber();
    const gst = gstFor(pack.pricePaise);
    exec(
      `INSERT INTO invoices (number, org_id, kind, description, amount_paise, gst_paise, total_paise, status, credits, at, payment_ref)
       VALUES (?, ?, 'credits', ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      number, user.org_id, `${pack.label} pack: ${pack.credits} verification credits`, pack.pricePaise, gst,
      pack.pricePaise + gst, pack.credits, now(), `test_${token(9)}`,
    );
    return number;
  });
}

/** Marks an invoice paid. For a credit pack this adds the credits; for a fee it settles it. */
export function confirmPayment(user: User, number: string): Invoice {
  const inv = getInvoice(user.org_id, number);
  if (!inv) throw new Error("Not found");
  if (inv.status === "paid") return inv;
  tx(() => {
    exec("UPDATE invoices SET status = 'paid', paid_at = ? WHERE id = ?", now(), inv.id);
    if (inv.kind === "credits" && inv.credits > 0) moveCredits(user.org_id, inv.credits, `Bought ${inv.credits} credits`, inv.number);
  });
  return getInvoice(user.org_id, number)!;
}

export function cancelPending(user: User, number: string) {
  exec("DELETE FROM invoices WHERE number = ? AND org_id = ? AND status = 'pending'", number, user.org_id);
}

export function getInvoice(orgId: number, number: string): Invoice | undefined {
  return one<Invoice>("SELECT * FROM invoices WHERE number = ? AND org_id = ?", number, orgId);
}

export function listInvoices(orgId: number): Invoice[] {
  return all<Invoice>("SELECT * FROM invoices WHERE org_id = ? AND status != 'pending' ORDER BY id DESC", orgId);
}

export function ledger(orgId: number, limit = 30) {
  return all<{ id: number; delta: number; reason: string; ref: string | null; at: string }>(
    "SELECT id, delta, reason, ref, at FROM credit_ledger WHERE org_id = ? ORDER BY id DESC LIMIT ?", orgId, limit,
  );
}

export function orgBilling(orgId: number) {
  return one<{ name: string; gstin: string | null; credits: number }>("SELECT name, gstin, credits FROM orgs WHERE id = ?", orgId)!;
}

export function setGstin(user: User, gstin: string | null) {
  exec("UPDATE orgs SET gstin = ? WHERE id = ?", gstin, user.org_id);
}
