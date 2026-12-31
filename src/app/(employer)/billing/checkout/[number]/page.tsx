import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getInvoice } from "@/lib/billing";
import { formatInr } from "@/lib/domain";
import { cancelCheckout, payInvoice } from "@/app/employer-actions";
import { btn, Card } from "@/components/ui";

// Test checkout. A real payment gateway (e.g. Razorpay) replaces this page;
// on its success callback the same payInvoice step runs.
export default async function CheckoutPage({ params }: PageProps<"/billing/checkout/[number]">) {
  const user = await requireAdmin();
  const { number } = await params;
  const inv = getInvoice(user.org_id, number);
  if (!inv) notFound();
  if (inv.status === "paid") redirect(`/billing/invoices/${number}`);
  return (
    <div className="mx-auto max-w-md space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/billing">Billing</Link> / Checkout</nav>
      <h1 className="text-2xl font-bold">Pay {formatInr(inv.total_paise)}</h1>
      <Card className="space-y-2 text-sm">
        <div className="flex justify-between"><span>{inv.description}</span><span>{formatInr(inv.amount_paise)}</span></div>
        <div className="flex justify-between text-muted"><span>GST 18%</span><span>{formatInr(inv.gst_paise)}</span></div>
        <div className="flex justify-between border-t border-line pt-2 font-semibold"><span>Total</span><span>{formatInr(inv.total_paise)}</span></div>
      </Card>
      <p className="rounded-lg bg-amber-soft p-3 text-sm text-amber">
        Test payment: no money moves. Online payment through a gateway is connected once an account is set up.
      </p>
      <form action={payInvoice.bind(null, number)}>
        <button className={`${btn.primary} w-full`}>{inv.kind === "credits" ? "Pay and add credits" : "Mark as paid"}</button>
      </form>
      {inv.kind === "credits" && (
        <form action={cancelCheckout.bind(null, number)}>
          <button className={`${btn.ghost} w-full`}>Cancel</button>
        </form>
      )}
    </div>
  );
}
