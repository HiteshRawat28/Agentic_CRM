import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { OpportunitiesClient } from "@/components/opportunities-client";
import { getDb } from "@/db";
import { accounts, leads } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth-session";
import { listOpportunities } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export default async function OpportunitiesPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const db = getDb();
  const [opportunities, leadRows] = await Promise.all([
    listOpportunities(db, { limit: 100 }),
    db
      .select({
        id: leads.id,
        accountId: leads.accountId,
        accountName: accounts.displayName,
        qualificationStatus: leads.qualificationStatus,
      })
      .from(leads)
      .innerJoin(accounts, eq(leads.accountId, accounts.id))
      .orderBy(accounts.displayName)
      .limit(100),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Deals</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create opportunities from leads and move deals only through allowed pipeline stages with a recorded reason.
        </p>
      </header>
      <OpportunitiesClient
        initialOpportunities={opportunities}
        leadOptions={leadRows}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
