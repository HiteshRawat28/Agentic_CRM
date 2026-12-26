import { notFound, redirect } from "next/navigation";
import { CampaignDetailClient } from "@/components/campaign-detail-client";
import { getCurrentSession } from "@/lib/auth-session";
import { getCampaignService, parseCampaignId } from "@/lib/campaigns-api";
import { CampaignError } from "@/server/modules/campaigns/service";

export const dynamic = "force-dynamic";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const campaignId = parseCampaignId(id);
  if (!campaignId) notFound();

  const service = getCampaignService();
  let campaign;
  let accounts;
  try {
    [campaign, accounts] = await Promise.all([
      service.getCampaign(campaignId),
      service.listCampaignAccounts(campaignId),
    ]);
  } catch (error) {
    if (error instanceof CampaignError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  return (
    <CampaignDetailClient
      initialCampaign={campaign}
      initialAccounts={accounts}
      csrfToken={session.csrfToken}
    />
  );
}
