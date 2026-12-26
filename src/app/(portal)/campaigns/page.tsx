import { redirect } from "next/navigation";
import { CampaignsClient } from "@/components/campaigns-client";
import { getCurrentSession } from "@/lib/auth-session";
import { getCampaignService } from "@/lib/campaigns-api";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const campaigns = await getCampaignService().listCampaigns();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Campaigns</h1>
        <p className="mt-1 text-sm text-slate-600">
          Run mock discovery for steel, automobile, or textile manufacturing in
          India. Companies are normalized and deduplicated before saving.
        </p>
      </header>
      <CampaignsClient
        initialCampaigns={campaigns}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
