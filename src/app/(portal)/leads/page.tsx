import { redirect } from "next/navigation";
import { LeadsClient } from "@/components/leads-client";
import { getCurrentSession } from "@/lib/auth-session";
import { getResearchService } from "@/lib/research-api";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const leads = await getResearchService().listLeads({});

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Leads</h1>
        <p className="mt-1 text-sm text-slate-600">
          Company fit stays a status (not a score). Buying intent, data
          confidence, and plant suitability are tracked separately.
        </p>
      </header>
      <LeadsClient initialLeads={leads} />
    </div>
  );
}
