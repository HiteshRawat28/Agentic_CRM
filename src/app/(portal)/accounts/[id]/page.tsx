import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AccountTimelineClient } from "@/components/account-timeline-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { parseCampaignId } from "@/lib/campaigns-api";
import { getAccountTimeline } from "@/server/modules/core/service";
import { formatIstTime, formatPaiseInr } from "@/server/modules/policy/service";

export const dynamic = "force-dynamic";

export default async function AccountTimelinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const accountId = parseCampaignId(id);
  if (!accountId) notFound();

  const data = await getAccountTimeline(getDb(), accountId);
  if (!data.account) notFound();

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

      <header>
        <h1 className="text-2xl font-semibold text-slate-900">
          {data.account.displayName}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {data.account.industry} ·{" "}
          {[data.account.hqCity, data.account.hqState].filter(Boolean).join(", ") ||
            "Location unknown"}
          {data.account.domain ? ` · ${data.account.domain}` : ""}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AccountTimelineClient
            accountId={data.account.id}
            accountName={data.account.displayName}
            timeline={data.timeline}
            csrfToken={session.csrfToken}
          />
        </div>
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">
              Deals ({data.opportunities.length})
            </h2>
            {data.opportunities.length === 0 ? (
              <p className="text-xs text-slate-500">No deals yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.opportunities.map((o) => (
                  <li key={o.id} className="rounded-lg border border-slate-200 p-2.5">
                    <Link
                      href={`/opportunities/${o.id}`}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      {o.title}
                    </Link>
                    <div className="mt-0.5 text-slate-600">
                      {o.stageName} · {formatPaiseInr(o.amountPaise)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">
              Tasks ({data.tasks.length})
            </h2>
            {data.tasks.length === 0 ? (
              <p className="text-xs text-slate-500">No tasks scheduled.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.tasks.map((t) => (
                  <li key={t.id} className="rounded-lg border border-slate-200 p-2.5">
                    <div className="font-medium text-slate-900">{t.title}</div>
                    <div className="mt-0.5 text-slate-500">
                      {t.status} · Due {formatIstTime(new Date(t.dueAt))} IST
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
