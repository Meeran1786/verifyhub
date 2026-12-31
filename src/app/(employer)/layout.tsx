import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/actions";
import { Logo } from "@/components/ui";
import { NavLinks } from "@/components/nav-links";

export default async function EmployerLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <div className="flex min-h-screen flex-col bg-canvas md:flex-row">
      <aside className="flex shrink-0 print:hidden flex-col gap-6 bg-navy p-5 md:sticky md:top-0 md:h-screen md:w-60">
        <Logo light />
        <NavLinks />
        <div className="mt-auto space-y-3 border-t border-navy-2 pt-4 text-sm text-slate-300">
          <a href="/billing" className="block text-slate-300 no-underline hover:text-white">
            Credits left <span className="ml-1 font-semibold text-white">{user.credits}</span>
          </a>
          <div className="text-slate-400">
            {user.name} · {user.org_name}
          </div>
          <form action={signOut}>
            <button className="min-h-11 text-slate-300 underline hover:text-white">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
