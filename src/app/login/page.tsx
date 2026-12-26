import { redirect } from "next/navigation";
import { FictionalBanner } from "@/components/fictional-banner";
import { getCurrentSession } from "@/lib/auth-session";
import { hasDatabaseUrl } from "@/lib/env";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (hasDatabaseUrl()) {
    try {
      const session = await getCurrentSession();
      if (session) {
        redirect("/dashboard");
      }
    } catch {
      // Allow rendering the login page even if DB is temporarily unreachable.
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <FictionalBanner />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              OSWAR Teck
            </div>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              Agentic CRM Demo
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Sign in with the demo credentials to access the Lead Intelligence
              portal.
            </p>
          </div>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
