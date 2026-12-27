"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type {
  ForecastBucket,
  WeightedForecastResult,
} from "@/server/modules/pipeline/forecast";

interface StageRow {
  key: string;
  name: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
}

interface PipelineDealRow {
  id: string;
  title: string;
  accountId: string;
  accountName: string;
  stageKey: string;
  stageName: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
  amountPaise: number;
  weightedPaise: number;
  region: string | null;
  expectedCloseDate: string | null;
  ownerName: string | null;
  nextAction: string | null;
  isStalled: boolean;
  stalledReasons: string[];
  allowedNextKeys: string[];
}

function fmtInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function BucketTable({ title, rows }: { title: string; rows: ForecastBucket[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs text-xs">
      <h3 className="mb-2 font-semibold text-slate-900">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-slate-500">No open deals.</p>
      ) : (
        <table className="min-w-full text-left">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1">Bucket</th>
              <th className="py-1">Deals</th>
              <th className="py-1 text-right">Open</th>
              <th className="py-1 text-right">Weighted</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-slate-100">
                <td className="py-1.5 font-medium text-slate-800">{r.key}</td>
                <td className="py-1.5 text-slate-600">{r.count}</td>
                <td className="py-1.5 text-right">{fmtInr(r.totalPaise)}</td>
                <td className="py-1.5 text-right font-semibold text-blue-800">
                  {fmtInr(r.weightedPaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function PipelineClient({
  stages,
  deals,
  forecast,
  stalledCount,
  missingNextActionCount,
  csrfToken,
}: {
  stages: StageRow[];
  deals: PipelineDealRow[];
  forecast: WeightedForecastResult;
  stalledCount: number;
  missingNextActionCount: number;
  csrfToken: string;
}) {
  const router = useRouter();
  const [view, setView] = useState<"columns" | "table">("columns");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stageNameMap = new Map(stages.map((s) => [s.key, s.name]));

  async function quickMoveStage(dealId: string, toStageKey: string) {
    if (!toStageKey) return;
    setBusyId(dealId);
    setError(null);
    try {
      const res = await fetch(`/api/v1/opportunities/${dealId}/stage`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({
          toStageKey,
          reason: `Pipeline stage selector update to ${stageNameMap.get(toStageKey) ?? toStageKey}`,
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setError(json?.error?.message ?? "Transition rejected.");
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Open Pipeline</div>
          <div className="mt-1 text-xl font-semibold text-slate-900">
            {fmtInr(forecast.totalOpenPaise)}
          </div>
          <div className="text-[11px] text-slate-500">{forecast.openCount} open deals</div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 shadow-xs">
          <div className="text-xs font-medium text-blue-900">
            Weighted Forecast ({forecast.label})
          </div>
          <div className="mt-1 text-xl font-semibold text-blue-950">
            {fmtInr(forecast.totalWeightedPaise)}
          </div>
          <div className="text-[11px] text-blue-800">Sample stage probabilities</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-xs">
          <div className="text-xs font-medium text-emerald-900">Closed Won</div>
          <div className="mt-1 text-xl font-semibold text-emerald-950">
            {fmtInr(forecast.closedWonPaise)}
          </div>
          <div className="text-[11px] text-emerald-800">{forecast.wonCount} deals won</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-xs">
          <div className="text-xs font-medium text-amber-900">Stalled / Missing Next Action</div>
          <div className="mt-1 text-xl font-semibold text-amber-950">
            {stalledCount} / {missingNextActionCount}
          </div>
          <div className="text-[11px] text-amber-800">Rule-based (&gt;7d idle or overdue)</div>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Pipeline ({deals.length} deals) — sample stages, not approved by OSWAR Teck
          </h2>
          <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setView("columns")}
              className={`rounded-md px-3 py-1 font-medium ${view === "columns" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
            >
              Columns
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className={`rounded-md px-3 py-1 font-medium ${view === "table" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
            >
              Table
            </button>
          </div>
        </div>

        {view === "columns" ? (
          <div className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
            {stages.map((st) => {
              const colDeals = deals.filter((d) => d.stageKey === st.key);
              return (
                <div key={st.key} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                  <div className="mb-2 flex items-center justify-between font-semibold text-slate-900">
                    <span className="truncate">{st.name}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-600">
                      {st.probability}%
                    </span>
                  </div>
                  <div className="space-y-2">
                    {colDeals.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">Empty</div>
                    ) : (
                      colDeals.map((d) => (
                        <div key={d.id} className="rounded-lg border border-slate-200 bg-white p-2 shadow-2xs">
                          <Link href={`/opportunities/${d.id}`} className="font-medium text-blue-700 hover:underline">
                            {d.title}
                          </Link>
                          <div className="text-[11px] text-slate-500">{d.accountName}</div>
                          <div className="mt-1 font-semibold text-slate-900">{fmtInr(d.amountPaise)}</div>
                          {d.isStalled ? (
                            <div className="mt-1 inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Stalled
                            </div>
                          ) : null}
                          {d.allowedNextKeys.length > 0 ? (
                            <select
                              disabled={busyId === d.id}
                              defaultValue=""
                              onChange={(e) => {
                                void quickMoveStage(d.id, e.target.value);
                                e.target.value = "";
                              }}
                              className="mt-1.5 block w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-[10px]"
                            >
                              <option value="">Move to...</option>
                              {d.allowedNextKeys.map((k) => (
                                <option key={k} value={k}>
                                  {stageNameMap.get(k) ?? k}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">Deal</th>
                  <th className="px-3 py-2">Stage</th>
                  <th className="px-3 py-2">Value</th>
                  <th className="px-3 py-2">Weighted</th>
                  <th className="px-3 py-2">Next Action</th>
                  <th className="px-3 py-2">Health</th>
                  <th className="px-3 py-2">Move Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deals.map((d) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2">
                      <Link href={`/opportunities/${d.id}`} className="font-medium text-blue-700 hover:underline">
                        {d.title}
                      </Link>
                      <div className="text-[11px] text-slate-500">
                        {d.accountName} · {d.ownerName ?? "Unassigned"} · {d.region ?? "Unspecified"}
                      </div>
                    </td>
                    <td className="px-3 py-2">{d.stageName} ({d.probability}%)</td>
                    <td className="px-3 py-2 font-medium">{fmtInr(d.amountPaise)}</td>
                    <td className="px-3 py-2 text-blue-800">{fmtInr(d.weightedPaise)}</td>
                    <td className="px-3 py-2 text-slate-600">{d.nextAction ?? "MISSING"}</td>
                    <td className="px-3 py-2">
                      {d.isStalled ? (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                          Stalled ({d.stalledReasons.join(", ")})
                        </span>
                      ) : (
                        <span className="text-emerald-700">Healthy</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {d.allowedNextKeys.length > 0 ? (
                        <select
                          disabled={busyId === d.id}
                          defaultValue=""
                          onChange={(e) => {
                            void quickMoveStage(d.id, e.target.value);
                            e.target.value = "";
                          }}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                        >
                          <option value="">Move...</option>
                          {d.allowedNextKeys.map((k) => (
                            <option key={k} value={k}>
                              {stageNameMap.get(k) ?? k}
                            </option>
                          ))}
                        </select>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <BucketTable title={`By Owner (${forecast.label})`} rows={forecast.byOwner} />
        <BucketTable title={`By Region (${forecast.label})`} rows={forecast.byRegion} />
        <BucketTable title={`By Month (${forecast.label})`} rows={forecast.byMonth} />
      </div>
    </div>
  );
}
