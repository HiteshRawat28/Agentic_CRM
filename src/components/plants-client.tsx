"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { RankedPlantItem } from "@/server/modules/research/service";

const BAND_BADGE: Record<string, string> = {
  high: "bg-emerald-50 text-emerald-700 border-emerald-200",
  medium: "bg-amber-50 text-amber-800 border-amber-200",
  low: "bg-slate-100 text-slate-700 border-slate-200",
  insufficient_data: "bg-slate-50 text-slate-600 border-slate-200",
};

const FIT_BADGE: Record<string, string> = {
  qualified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  needs_review: "bg-amber-50 text-amber-800 border-amber-200",
  not_fit: "bg-rose-50 text-rose-700 border-rose-200",
  incomplete: "bg-slate-100 text-slate-600 border-slate-200",
};

export function PlantsClient({
  initialPlants,
}: {
  initialPlants: RankedPlantItem[];
}) {
  const [industry, setIndustry] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [band, setBand] = useState("");
  const [minCoverage, setMinCoverage] = useState(0);

  const states = useMemo(
    () =>
      Array.from(
        new Set(initialPlants.map((p) => p.state).filter(Boolean) as string[]),
      ).sort(),
    [initialPlants],
  );

  const filtered = useMemo(
    () =>
      initialPlants.filter((plant) => {
        if (industry && plant.industry !== industry) return false;
        if (stateFilter && plant.state !== stateFilter) return false;
        if (band && plant.suitability.band !== band) return false;
        if (plant.suitability.coverage < minCoverage) return false;
        return true;
      }),
    [initialPlants, industry, stateFilter, band, minCoverage],
  );

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900">
        Suitability weights are a proposed starting point and not validated by
        sales results. Real predictive-maintenance compatibility requires a site
        survey. Companies that are <strong>not_fit</strong>,{" "}
        <strong>incomplete</strong>, or have unresolved evidence conflicts are
        excluded from scoring.
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <select
          aria-label="Filter by industry"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">All industries</option>
          <option value="steel">Steel</option>
          <option value="automobile">Automobile</option>
          <option value="textile">Textile</option>
        </select>

        <select
          aria-label="Filter by state"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">All states</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by band"
          value={band}
          onChange={(e) => setBand(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">All bands</option>
          <option value="high">High (70+)</option>
          <option value="medium">Medium (45–69)</option>
          <option value="low">Low (&lt;45)</option>
          <option value="insufficient_data">Insufficient data</option>
        </select>

        <select
          aria-label="Minimum evidence coverage"
          value={minCoverage}
          onChange={(e) => setMinCoverage(Number(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value={0}>Any coverage</option>
          <option value={50}>Coverage ≥ 50%</option>
          <option value={75}>Coverage ≥ 75%</option>
          <option value={90}>Coverage ≥ 90%</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-600">
          No scored plants match the current filters. Run research on a campaign
          to assess plants and generate suitability scores.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Company / Plant</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3">Company Fit</th>
                <th className="px-4 py-3">Suitability Score</th>
                <th className="px-4 py-3">Coverage</th>
                <th className="px-4 py-3">Band</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((plant, idx) => (
                <tr key={plant.facilityId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 tabular-nums text-slate-500">
                    #{idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {plant.accountName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {[plant.city, plant.state].filter(Boolean).join(", ") ||
                        "Unknown location"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="capitalize text-slate-900">
                      {plant.industry}
                    </div>
                    <div className="text-xs text-slate-500">
                      {plant.subIndustry?.replaceAll("_", " ") ?? "unknown"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                        FIT_BADGE[plant.qualificationStatus] ?? FIT_BADGE.incomplete
                      }`}
                    >
                      {plant.qualificationStatus.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {plant.suitability.score}
                    </span>
                    <span className="ml-1.5 text-xs text-slate-500">
                      (range {plant.suitability.score}–
                      {plant.suitability.rangeMax})
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">
                    {plant.suitability.coverage}%
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                        BAND_BADGE[plant.suitability.band] ?? BAND_BADGE.low
                      }`}
                    >
                      {plant.suitability.band.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/leads/${plant.leadId}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                    >
                      <span>Evidence</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
