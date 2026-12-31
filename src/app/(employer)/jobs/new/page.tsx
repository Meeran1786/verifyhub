import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { JobForm } from "./job-form";

export default async function NewJobPage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/jobs">Jobs and hiring</Link> / New job</nav>
      <h1 className="text-2xl font-bold">Open a job</h1>
      <Card><JobForm /></Card>
    </div>
  );
}
