import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { BatchForm } from "./batch-form";

export default async function NewBatchPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/workforce">Frontline onboarding</Link> / New batch</nav>
      <h1 className="text-2xl font-bold">Onboard a batch</h1>
      <p className="text-sm text-muted">Each person uses one credit. You have {user.credits} left{user.credits < 5 ? <>. <Link href="/billing">Buy credits</Link></> : "."}</p>
      <Card><BatchForm /></Card>
    </div>
  );
}
