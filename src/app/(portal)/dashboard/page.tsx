import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, LayoutDashboard } from "lucide-react";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import {
  createDashboardService,
  type LeadIntelligenceCounts,
} from "@/server/modules/dashboard/service";
import { getUnifiedRevenueDashboard } from "@/server/modules/pipeline/forecast";
import { formatPaiseInr } from "@/server/modules/policy/service";

export const dynamic = "force-dynamic";

function StatCard({
  label,
  value,
  sub,
  href,
}: {
  label: string;
  value: number;
  sub?: string;
  href?: string;
}) {
  const content = (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
        {value}
      </div>
      {sub ? <div className="mt-1 text-xs text-slate-500">{sub}</div> : null}
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block">
        {content}
      </Link>
    );
  }
  return content;
}

function BreakdownRow({
  label,
  value,
  tone = "text-slate-900",
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className={`font-semibold tabular-nums ${tone}`}>{value}</span>
    </div>
  );
}

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  let counts: LeadIntelligenceCounts | null = null;
  let rev: Awaited<ReturnType<typeof getUnifiedRevenueDashboard>> | null = null;
  let loadError = false;
  try {
    const db = getDb();
    [counts, rev] = await Promise.all([
      createDashboardService({ db }).getCounts(),
      getUnifiedRevenueDashboard(db),
    ]);
  } catch {
    loadError = true;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lead discovery, plant suitability, contact verification, and review
          queue overview for India (steel, automobile, and textile
          manufacturing).
        </p>
      </header>

      {loadError || !counts ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <div className="font-semibold">Unable to load dashboard counts</div>
            <p className="mt-0.5 text-xs text-rose-800">
              The database could not be reached. Please refresh the page or
              check <code>/ready</code>.
            </p>
          </div>
        </div>
      ) : counts.totals.accounts === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <LayoutDashboard className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            No companies discovered yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Start a mock discovery campaign for steel, automobile, or textile
            manufacturing to populate companies, plants, leads, and contacts.
          </p>
          <Link
            href="/campaigns"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            <span>Go to Campaigns</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          {rev ? (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Full-Funnel Overview (Problems 1–6)
                </h2>
                <Link href="/pipeline" className="text-xs font-medium text-blue-700 hover:underline">
                  Open Pipeline &amp; Forecast
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
                <Link href="/leads" className="rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <div className="text-slate-500">Leads</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">{rev.leads}</div>
                </Link>
                <Link href="/calls" className="rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <div className="text-slate-500">Calls</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">{rev.calls}</div>
                </Link>
                <Link href="/inbox" className="rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <div className="text-slate-500">Customer Replies</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">{rev.replies}</div>
                  {rev.escalatedConversations > 0 ? (
                    <div className="text-[10px] text-rose-700">{rev.escalatedConversations} escalated</div>
                  ) : null}
                </Link>
                <Link href="/demos" className="rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <div className="text-slate-500">Demos (Mock)</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">{rev.demos.total}</div>
                  <div className="text-[10px] text-slate-500">{rev.demos.booked} booked · {rev.demos.missed} missed</div>
                </Link>
                <Link href="/orders" className="rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <div className="text-slate-500">Orders / POs</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">{rev.orders.salesOrders}</div>
                  <div className="text-[10px] text-slate-500">{rev.orders.buyerPos} buyer POs</div>
                </Link>
                <Link href="/pipeline" className="rounded-lg border border-blue-200 bg-blue-50 p-3 hover:bg-blue-100">
                  <div className="text-blue-900">Collected / Forecast</div>
                  <div className="mt-1 text-sm font-semibold text-blue-950">
                    {formatPaiseInr(rev.revenue.collectedPaise)}
                  </div>
                  <div className="text-[10px] text-blue-800">
                    Est: {formatPaiseInr(rev.forecast.totalWeightedPaise)} ({rev.forecast.label})
                  </div>
                </Link>
              </div>
            </section>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Discovered Companies"
              value={counts.totals.accounts}
              sub={`${counts.totals.facilities} plants evidenced`}
              href="/campaigns"
            />
            <StatCard
              label="Qualified Leads"
              value={counts.leadsByFitStatus.qualified}
              sub={`${counts.totals.leads} total assessed`}
              href="/leads"
            />
            <StatCard
              label="Ranked Plants (High Suitability)"
              value={counts.plantsByBand.high}
              sub={`${counts.plantsByBand.medium} medium · ${counts.plantsByBand.low} low`}
              href="/plants"
            />
            <StatCard
              label="Decision-Makers"
              value={counts.totals.contacts}
              sub={`${counts.contactsByEmailStatus.valid} valid emails · ${counts.contactsByEmailStatus.accept_all} accept-all`}
              href="/leads"
            />
            <StatCard
              label="Open Review Items"
              value={counts.reviewQueue.totalOpen}
              sub={`${counts.reviewQueue.conflictingEvidence} conflicts · ${counts.reviewQueue.openDuplicates} duplicates`}
              href="/review"
            />
            <StatCard
              label="Campaigns & Imports"
              value={counts.totals.campaigns}
              sub={`${counts.totals.imports} CSV imports · ${counts.totals.providerCalls} mock calls`}
              href="/imports"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Company Fit Status
                </h2>
                <Link
                  href="/leads"
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                <BreakdownRow
                  label="Qualified"
                  value={counts.leadsByFitStatus.qualified}
                  tone="text-emerald-700"
                />
                <BreakdownRow
                  label="Needs review"
                  value={counts.leadsByFitStatus.needs_review}
                  tone="text-amber-700"
                />
                <BreakdownRow
                  label="Incomplete"
                  value={counts.leadsByFitStatus.incomplete}
                  tone="text-slate-600"
                />
                <BreakdownRow
                  label="Not fit"
                  value={counts.leadsByFitStatus.not_fit}
                  tone="text-rose-700"
                />
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Plant Suitability Bands
                </h2>
                <Link
                  href="/plants"
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Ranked list
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                <BreakdownRow
                  label="High (70+)"
                  value={counts.plantsByBand.high}
                  tone="text-emerald-700"
                />
                <BreakdownRow
                  label="Medium (45–69)"
                  value={counts.plantsByBand.medium}
                  tone="text-amber-700"
                />
                <BreakdownRow
                  label="Low (<45)"
                  value={counts.plantsByBand.low}
                />
                <BreakdownRow
                  label="Insufficient data (<50% cov.)"
                  value={counts.plantsByBand.insufficient_data}
                  tone="text-slate-500"
                />
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-2 text-sm font-semibold text-slate-900">
                Email Verification (mock_hunter)
              </h2>
              <div className="divide-y divide-slate-100">
                <BreakdownRow
                  label="Valid"
                  value={counts.contactsByEmailStatus.valid}
                  tone="text-emerald-700"
                />
                <BreakdownRow
                  label="Accept-all (unconfirmed)"
                  value={counts.contactsByEmailStatus.accept_all}
                  tone="text-amber-700"
                />
                <BreakdownRow
                  label="Unknown (unverified)"
                  value={counts.contactsByEmailStatus.unknown}
                  tone="text-slate-600"
                />
                <BreakdownRow
                  label="Invalid"
                  value={counts.contactsByEmailStatus.invalid}
                  tone="text-rose-700"
                />
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-2 text-sm font-semibold text-slate-900">
                Companies by Industry
              </h2>
              <div className="divide-y divide-slate-100">
                <BreakdownRow
                  label="Steel"
                  value={counts.accountsByIndustry.steel}
                />
                <BreakdownRow
                  label="Automobile"
                  value={counts.accountsByIndustry.automobile}
                />
                <BreakdownRow
                  label="Textile"
                  value={counts.accountsByIndustry.textile}
                />
                <BreakdownRow
                  label="Other / unknown"
                  value={
                    counts.accountsByIndustry.other +
                    counts.accountsByIndustry.unknown
                  }
                  tone="text-slate-500"
                />
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Review Queue
                </h2>
                <Link
                  href="/review"
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Open queue
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                <BreakdownRow
                  label="Conflicting evidence"
                  value={counts.reviewQueue.conflictingEvidence}
                  tone="text-amber-700"
                />
                <BreakdownRow
                  label="Leads needing review"
                  value={counts.reviewQueue.leadsNeedsReview}
                  tone="text-amber-700"
                />
                <BreakdownRow
                  label="Open possible duplicates"
                  value={counts.reviewQueue.openDuplicates}
                />
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-2 text-sm font-semibold text-slate-900">
                Background Job Health
              </h2>
              <div className="divide-y divide-slate-100">
                <BreakdownRow
                  label="Succeeded"
                  value={counts.jobs.succeeded}
                  tone="text-emerald-700"
                />
                <BreakdownRow
                  label="Queued / running / retrying"
                  value={
                    counts.jobs.pending +
                    counts.jobs.queued +
                    counts.jobs.running +
                    counts.jobs.retrying
                  }
                  tone="text-blue-700"
                />
                <BreakdownRow
                  label="Failed"
                  value={counts.jobs.failed}
                  tone={
                    counts.jobs.failed > 0 ? "text-rose-700" : "text-slate-500"
                  }
                />
                <BreakdownRow
                  label="Cancelled"
                  value={counts.jobs.cancelled}
                  tone="text-slate-500"
                />
              </div>
            </section>
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900">
            All data shown is fictional fixture data (
            <code>PROVIDER_MODE=mock</code>). Suitability weights are a proposed
            starting point; real predictive-maintenance compatibility requires a
            site survey. No outreach is performed anywhere in this portal.
          </div>
        </>
      )}
    </div>
  );
}
