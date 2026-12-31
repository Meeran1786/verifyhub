import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ledger, listInvoices, orgBilling } from "@/lib/billing";
import { CREDIT_PACKS, formatDay, formatInr, gstFor, SUCCESS_FEE_RATE } from "@/lib/domain";
import { buyCredits } from "@/app/employer-actions";
import { btn, Card, Pill } from "@/components/ui";
import { GstinForm } from "./gstin-form";

export default async function BillingPage() {
  const user = await requireUser();
  const org = orgBilling(user.org_id);
  const invoices = listInvoices(user.org_id);
  const moves = ledger(user.org_id);
  const admin = user.role === "admin";
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Billing</h1>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm text-muted">Credits left</div>
          <div className="text-3xl font-bold">{org.credits}</div>
        </div>
        <p className="max-w-md text-sm text-muted">
          One credit runs one verification or holds one profile request (returned if the candidate declines).
          Hires from the talent pool carry a {SUCCESS_FEE_RATE * 100}% success fee on first-year CTC.
        </p>
      </Card>

      <section aria-labelledby="packs" className="space-y-3">
        <h2 id="packs" className="font-semibold">Buy credits</h2>
        {!admin && <p className="text-sm text-muted">Ask an admin on your team to buy credits.</p>}
        <div className="grid gap-4 md:grid-cols-3">
          {CREDIT_PACKS.map((p) => (
            <Card key={p.id} className="flex flex-col gap-2">
              <div className="font-semibold">{p.label}</div>
              <div className="text-2xl font-bold">{p.credits} credits</div>
              <div className="text-sm text-muted">{formatInr(p.pricePaise)} + {formatInr(gstFor(p.pricePaise))} GST · {formatInr(p.pricePaise / p.credits)} each</div>
              {admin && (
                <form action={buyCredits.bind(null, p.id)} className="mt-auto pt-2">
                  <button className={`${btn.primary} w-full`}>Buy {p.label}</button>
                </form>
              )}
            </Card>
          ))}
        </div>
        <p className="text-xs text-muted">Prices are placeholders until pricing is final.</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-0">
          <h2 className="px-5 pt-5 font-semibold">Invoices</h2>
          {invoices.length === 0 ? <p className="p-5 text-sm text-muted">No invoices yet.</p> : (
            <ul className="mt-2">
              {invoices.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
                  <span className="min-w-0"><Link href={`/billing/invoices/${i.number}`} className="font-semibold">{i.number}</Link><span className="block truncate text-muted">{i.description}</span></span>
                  <span className="flex shrink-0 items-center gap-2">{formatInr(i.total_paise)}<Pill tone={i.status === "paid" ? "verified" : "clarification"}>{i.status === "paid" ? "Paid" : "Due"}</Pill></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-0">
          <h2 className="px-5 pt-5 font-semibold">Credit history</h2>
          {moves.length === 0 ? <p className="p-5 text-sm text-muted">Nothing yet.</p> : (
            <ul className="mt-2">
              {moves.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 border-t border-line px-5 py-2.5 text-sm">
                  <span className="min-w-0 truncate">{m.reason}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className={`font-semibold ${m.delta > 0 ? "text-teal" : ""}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                    <span className="w-14 text-right text-muted">{formatDay(m.at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {admin && (
        <Card>
          <h2 className="font-semibold">Billing details</h2>
          <p className="mt-1 text-sm text-muted">Your GSTIN appears on invoices so you can claim input tax credit.</p>
          <GstinForm gstin={org.gstin} />
        </Card>
      )}
    </div>
  );
}
