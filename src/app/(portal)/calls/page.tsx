import { isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { CallsClient } from "@/components/calls-client";
import { TwilioProbeCard } from "@/components/twilio-probe-card";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth-session";
import { listCalls, listOptOuts } from "@/server/modules/calls/service";
import { getVoiceAgentSettings } from "@/server/modules/calls/settings";
import { parseDemoCallAllowlist } from "@/server/modules/calls/twilio";

export const dynamic = "force-dynamic";

export default async function CallsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const db = getDb();
  const [accountRows, initialCalls, initialOptOuts, settings] =
    await Promise.all([
      db
        .select({
          id: accounts.id,
          displayName: accounts.displayName,
          industry: accounts.industry,
        })
        .from(accounts)
        .where(isNull(accounts.mergedIntoId))
        .orderBy(accounts.displayName)
        .limit(100),
      listCalls(db, 50),
      listOptOuts(db, 50),
      getVoiceAgentSettings(db),
    ]);

  const twilioConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_PHONE_NUMBER?.trim(),
  );
  const allowlistNumbers = Array.from(
    parseDemoCallAllowlist(process.env.DEMO_CALL_ALLOWLIST),
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">
          Voice Agent Demo
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Browser-to-Google Gemini Live (<code>gemini-3.8-live</code>) using
          single-use ephemeral tokens and the shared editable{" "}
          <strong>Asha</strong> prompt. Nothing runs locally and no audio is
          stored.
        </p>
      </header>
      <CallsClient
        accounts={accountRows}
        initialCalls={initialCalls}
        initialOptOuts={initialOptOuts}
        csrfToken={session.csrfToken}
        geminiConfigured={Boolean(process.env.GEMINI_API_KEY?.trim())}
        isDefaultPrompt={settings.isDefault}
      />
      <TwilioProbeCard
        csrfToken={session.csrfToken}
        twilioConfigured={twilioConfigured}
        allowlistNumbers={allowlistNumbers}
      />
    </div>
  );
}
