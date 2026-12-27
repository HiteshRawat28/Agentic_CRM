import { redirect } from "next/navigation";
import { CallSettingsClient } from "@/components/call-settings-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { getVoiceAgentSettings } from "@/server/modules/calls/settings";

export const dynamic = "force-dynamic";

export default async function CallSettingsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const settings = await getVoiceAgentSettings(getDb());

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">
          Voice Agent Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Edit the single system prompt shared by both browser (Gemini Live) and
          phone voice agents. Changes are audited.
        </p>
      </header>
      <CallSettingsClient
        initialPrompt={settings.systemPrompt}
        defaultPrompt={settings.defaultSystemPrompt}
        initialUpdatedAt={settings.updatedAt}
        initialIsDefault={settings.isDefault}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
