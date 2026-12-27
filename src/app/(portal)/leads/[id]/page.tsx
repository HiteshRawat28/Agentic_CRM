import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  LeadDetailClient,
  type LeadDetailData,
} from "@/components/lead-detail-client";
import { getCurrentSession } from "@/lib/auth-session";
import { parseCampaignId } from "@/lib/campaigns-api";
import { getContactsService } from "@/lib/contacts-api";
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
  let contacts;
  try {
    [detail, contacts] = await Promise.all([
      getResearchService().getLeadDetail(leadId),
      getContactsService().listContactsForLead(leadId),
    ]);
  } catch (error) {
    if (error instanceof LeadError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
        <Link
          href={`/accounts/${detail.account.id}`}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
        >
          Account Timeline
        </Link>
        <Link
          href="/opportunities"
          className="rounded-lg bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800"
        >
          Create Deal
        </Link>
      </div>
      <LeadDetailClient
        initialDetail={{ ...detail, contacts } as unknown as LeadDetailData}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
