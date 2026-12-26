import { isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { CallsClient } from "@/components/calls-client";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function CallsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const accountRows = await getDb()
    .select({
      id: accounts.id,
      displayName: accounts.displayName,
      industry: accounts.industry,
    })
    .from(accounts)
    .where(isNull(accounts.mergedIntoId))
    .orderBy(accounts.displayName)
    .limit(100);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">
          Voice Call Demo
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Browser-to-Google Gemini Live (<code>gemini-3.8-live</code>) using
          single-use ephemeral tokens. Nothing runs locally and no audio is
          stored.
        </p>
      </header>
      <CallsClient
        accounts={accountRows}
        csrfToken={session.csrfToken}
        geminiConfigured={Boolean(process.env.GEMINI_API_KEY?.trim())}
      />
    </div>
  );
}
