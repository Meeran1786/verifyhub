import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getInvoice, orgBilling } from "@/lib/billing";
import { formatDay, formatInr } from "@/lib/domain";
import { btn } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

export default async function InvoicePage({ params, searchParams }: PageProps<"/billing/invoices/[number]">) {
  const user = await requireUser();
  const { number } = await params;
  const { paid } = await searchParams;
  const inv = getInvoice(user.org_id, number);
  if (!inv || inv.status === "pending") notFound();
  const org = orgBilling(user.org_id);
  const due = new Date(new Date(inv.at).getTime() + 15 * 864e5).toISOString();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted print:hidden"><Link href="/billing">Billing</Link> / {inv.number}</nav>
      {paid && <p role="status" className="rounded-lg bg-teal-soft p-3 text-sm print:hidden">Payment received. {inv.credits > 0 ? `${inv.credits} credits added.` : ""}</p>}
      <article className="rounded-xl border border-line bg-white p-8 text-sm">
        <div className="flex justify-between gap-4">
          <div>
            <div className="text-lg font-bold">VerifyHire</div>
            <div className="text-muted">Tax invoice</div>
          </div>
          <div className="text-right">
            <div className="font-semibold">{inv.number}</div>
            <div className="text-muted">Issued {formatDay(inv.at)} {new Date(inv.at).getFullYear()}</div>
            {inv.status === "due" && <div className="text-amber">Due {formatDay(due)} {new Date(due).getFullYear()}</div>}
          </div>
        </div>
        <div className="mt-6">
          <div className="text-muted">Billed to</div>
          <div className="font-semibold">{org.name}</div>
          {org.gstin && <div>GSTIN {org.gstin}</div>}
        </div>
        <table className="mt-6 w-full">
          <thead><tr className="border-b border-line text-left text-muted"><th className="py-2 font-medium">Description</th><th className="py-2 text-right font-medium">Amount</th></tr></thead>
          <tbody>
            <tr className="border-b border-line"><td className="py-2">{inv.description}</td><td className="py-2 text-right">{formatInr(inv.amount_paise)}</td></tr>
            <tr><td className="py-1 text-muted">GST 18%</td><td className="py-1 text-right">{formatInr(inv.gst_paise)}</td></tr>
            <tr className="font-semibold"><td className="py-2">Total</td><td className="py-2 text-right">{formatInr(inv.total_paise)}</td></tr>
          </tbody>
        </table>
        <p className="mt-6 text-muted">{inv.status === "paid" ? `Paid ${formatDay(inv.paid_at)} · ref ${inv.payment_ref ?? inv.number}` : "Unpaid"}</p>
      </article>
      <div className="flex gap-2 print:hidden">
        <PrintButton className={btn.secondary} />
        {inv.status === "due" && user.role === "admin" && <Link href={`/billing/checkout/${inv.number}`} className={`${btn.primary} no-underline hover:text-white`}>Pay now</Link>}
      </div>
    </div>
  );
}
