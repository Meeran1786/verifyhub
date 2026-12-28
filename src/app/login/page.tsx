import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-white p-8">
        <Logo />
        <h1 className="mt-6 text-xl font-bold">Sign in to your employer account</h1>
        <LoginForm demo={process.env.NODE_ENV !== "production"} />
      </div>
    </main>
  );
}
