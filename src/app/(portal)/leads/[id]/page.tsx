import { notFound, redirect } from "next/navigation";
import {
  LeadDetailClient,
  type LeadDetailData,
} from "@/components/lead-detail-client";
import { getCurrentSession } from "@/lib/auth-session";
import { parseCampaignId } from "@/lib/campaigns-api";
import { getResearchService } from "@/lib/research-api";
import { LeadError } from "@/server/modules/research/service";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const leadId = parseCampaignId(id);
  if (!leadId) notFound();

  let detail;
  try {
    detail = await getResearchService().getLeadDetail(leadId);
  } catch (error) {
    if (error instanceof LeadError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  return (
    <LeadDetailClient
      initialDetail={detail as unknown as LeadDetailData}
      csrfToken={session.csrfToken}
    />
  );
}
