import { redirect } from "next/navigation";
import { ImportsClient } from "@/components/imports-client";
import { getCurrentSession } from "@/lib/auth-session";
import { getCampaignService } from "@/lib/campaigns-api";
import { getImportsService } from "@/lib/imports-api";

export const dynamic = "force-dynamic";

export default async function ImportsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const [campaigns, importsList] = await Promise.all([
    getCampaignService().listCampaigns(),
    getImportsService().listImports(),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">CSV Import</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload CSV prospect lists with validation, preview, duplicate
          handling, and formula-safe error reports.
        </p>
      </header>
      <ImportsClient
        campaigns={campaigns}
        initialImports={importsList.map((i) => ({
          ...i,
          errorReport: (i.errorReport ?? null) as {
            rejected?: Array<{
              rowNumber: number;
              reason: string;
              companyName: string;
            }>;
            outcomes?: Array<{
              rowNumber: number;
              companyName: string;
              outcome: "new" | "linked" | "possible_duplicate" | "rejected";
              reason?: string;
              accountId?: string;
              formulaEscaped?: boolean;
            }>;
            summary?: {
              new: number;
              linked: number;
              possibleDuplicate: number;
              rejected: number;
            };
          } | null,
          createdAt: i.createdAt.toISOString(),
        }))}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
