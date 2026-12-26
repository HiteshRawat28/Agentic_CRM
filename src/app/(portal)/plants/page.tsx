import { redirect } from "next/navigation";
import { PlantsClient } from "@/components/plants-client";
import { getCurrentSession } from "@/lib/auth-session";
import { getResearchService } from "@/lib/research-api";

export const dynamic = "force-dynamic";

export default async function PlantsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const plants = await getResearchService().listRankedPlants({});

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Ranked Plants</h1>
        <p className="mt-1 text-sm text-slate-600">
          Facilities ranked by predictive-maintenance suitability score, then
          evidence coverage.
        </p>
      </header>
      <PlantsClient initialPlants={plants} />
    </div>
  );
}
