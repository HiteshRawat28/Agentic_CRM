import { redirect } from "next/navigation";
import { PolicySettingsClient } from "@/components/policy-settings-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { getPolicySettings } from "@/server/modules/policy/service";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const policy = await getPolicySettings(getDb());

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">
          Policy &amp; Guardrails
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          One policy service shared across voice, messaging, follow-ups, and quotes. Re-checked before every outbound action.
        </p>
      </header>
      <PolicySettingsClient initialPolicy={policy} csrfToken={session.csrfToken} />
    </div>
  );
}
