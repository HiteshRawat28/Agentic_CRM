import { redirect } from "next/navigation";
import { PipelineClient } from "@/components/pipeline-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { getPipelineBoard } from "@/server/modules/pipeline/forecast";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const board = await getPipelineBoard(getDb());

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">
          Pipeline &amp; Forecast
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Columns and table views with allowed stage transitions, rule-based stalled flags, and weighted forecast labelled <strong>rule-based estimate</strong>.
        </p>
      </header>
      <PipelineClient
        stages={board.stages}
        deals={board.deals}
        forecast={board.forecast}
        stalledCount={board.stalledCount}
        missingNextActionCount={board.missingNextActionCount}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
