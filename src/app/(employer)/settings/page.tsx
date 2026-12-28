import { requireUser } from "@/lib/auth";
import { orgUsers } from "@/lib/repo";
import { PACKAGES, CHECK_LABEL } from "@/lib/domain";
import { Card } from "@/components/ui";

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <h2 className="font-semibold">{user.org_name}</h2>
        <p className="mt-1 text-sm text-muted">{user.credits} verification credits left. Buying credits online comes in a later release.</p>
      </Card>
      <Card>
        <h2 className="font-semibold">Team</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {orgUsers(user.org_id).map((u) => <li key={u.id}>{u.name} · <span className="text-muted">{u.email}</span></li>)}
        </ul>
      </Card>
      <Card>
        <h2 className="font-semibold">Check packages</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {PACKAGES.map((p) => <li key={p.id}><span className="font-semibold">{p.name}</span> · {p.checks.map((c) => CHECK_LABEL[c]).join(", ")}</li>)}
        </ul>
      </Card>
    </div>
  );
}
