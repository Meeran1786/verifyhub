import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listCases } from "@/lib/repo";
import { CaseTable } from "@/components/case-table";
import { btn, Card } from "@/components/ui";

export default async function CasesPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Verification cases</h1>
        <Link href="/cases/new" className={`${btn.primary} no-underline hover:text-white`}>New verification</Link>
      </div>
      <Card className="p-0">
        <CaseTable cases={listCases(user.org_id)} />
      </Card>
    </div>
  );
}
