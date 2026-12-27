import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { OpportunityDetailClient } from "@/components/opportunity-detail-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { parseCampaignId } from "@/lib/campaigns-api";
import { getOpportunityDetail } from "@/server/modules/core/service";
import { formatIstTime, formatPaiseInr } from "@/server/modules/policy/service";

export const dynamic = "force-dynamic";

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const oppId = parseCampaignId(id);
  if (!oppId) notFound();

  const detail = await getOpportunityDetail(getDb(), oppId);
  if (!detail) notFound();

  const { opportunity, history, activities, allowedNextStages } = detail;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/opportunities"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Deals</span>
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {opportunity.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            <Link
              href={`/accounts/${opportunity.accountId}`}
              className="text-blue-700 hover:underline"
            >
              {opportunity.accountName}
            </Link>{" "}
            ({opportunity.accountIndustry})
            {opportunity.leadId ? (
              <>
                {" "}
                ·{" "}
                <Link
                  href={`/leads/${opportunity.leadId}`}
                  className="text-blue-700 hover:underline"
                >
                  Source Lead
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <div className="text-right">
          <div className="text-lg font-semibold text-slate-900">
            {formatPaiseInr(opportunity.amountPaise)}
          </div>
          <div className="mt-0.5 inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800">
            {opportunity.stageName} · {opportunity.probability}% (sample)
          </div>
        </div>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Move Stage (allowed transitions only)
        </h2>
        <OpportunityDetailClient
          key={opportunity.stageKey}
          opportunityId={opportunity.id}
          allowedNextStages={allowedNextStages.map((s) => ({
            key: s.key,
            name: s.name,
            probability: s.probability,
          }))}
          csrfToken={session.csrfToken}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Stage History
          </h2>
          <ul className="space-y-2 text-xs">
            {history.map((h) => (
              <li
                key={h.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div className="font-semibold text-slate-900">
                  {h.fromStageKey ?? "(new)"} → {h.toStageKey}
                </div>
                <p className="mt-1 text-slate-700">{h.reason}</p>
                <div className="mt-1 text-[11px] text-slate-500">
                  {formatIstTime(new Date(h.createdAt))} IST ·{" "}
                  {h.changedByName ?? h.changedByType}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Deal Activities
          </h2>
          <ul className="space-y-2 text-xs">
            {activities.map((a) => (
              <li
                key={a.id}
                className="rounded-lg border border-slate-200 bg-white p-3"
              >
                <div className="font-medium text-slate-900">{a.summary}</div>
                {a.body ? <p className="mt-1 text-slate-600">{a.body}</p> : null}
                <div className="mt-1 text-[11px] text-slate-500">
                  {formatIstTime(new Date(a.occurredAt))} IST · {a.type}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
