"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ExternalLink, RefreshCw } from "lucide-react";

interface AssessmentBlock {
  status: string;
  score: number | null;
  rangeMax: number | null;
  coverage: number | null;
  factors: Array<{
    factor: string;
    weight: number;
    state: string;
    points: number;
    directness: string | null;
    detail: string;
    evidenceIds: string[];
  }>;
  reasonCodes: string[];
  evidenceIds: string[];
  missing: string[];
  ruleSetVersion: string;
  assessedAt: string;
}

export interface LeadDetailData {
  id: string;
  account: {
    id: string;
    displayName: string;
    domain: string | null;
    industry: string;
    subIndustry: string | null;
    hqCity: string | null;
    hqState: string | null;
    hqCountry: string | null;
  };
  qualificationStatus: string;
  overrideStatus: string | null;
  overrideReason: string | null;
  priority: string;
  provisional: boolean;
  facilities: Array<{
    id: string;
    name: string | null;
    city: string | null;
    state: string | null;
    country: string;
    activity: string | null;
    status: string;
    assets: Array<{ id: string; assetClass: string; evidenceId: string | null }>;
  }>;
  assessments: {
    companyFit?: AssessmentBlock;
    buyingIntent?: AssessmentBlock;
    dataConfidence?: AssessmentBlock;
    pdmSuitability?: AssessmentBlock;
  };
  evidence: Array<{
    id: string;
    field: string;
    value: unknown;
    sourceType: string;
    sourceUrl: string | null;
    pageTitle: string | null;
    excerpt: string | null;
    directness: string;
    confidence: string;
    reviewStatus: string;
    reviewReason: string | null;
    retrievedAt: string;
  }>;
}

const FIT_BADGE: Record<string, string> = {
  qualified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  needs_review: "bg-amber-50 text-amber-800 border-amber-200",
  not_fit: "bg-rose-50 text-rose-700 border-rose-200",
  incomplete: "bg-slate-100 text-slate-600 border-slate-200",
};

export function LeadDetailClient({
  initialDetail,
  csrfToken,
}: {
  initialDetail: LeadDetailData;
  csrfToken: string;
}) {
  const [detail, setDetail] = useState<LeadDetailData>(initialDetail);
  const [reassessing, setReassessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReassess() {
    setReassessing(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/leads/${detail.id}/reassess`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      const body = (await res.json().catch(() => null)) as {
        data?: LeadDetailData;
        error?: { message?: string };
      } | null;
      if (!res.ok || !body?.data) {
        setError(body?.error?.message ?? "Could not reassess lead.");
      } else {
        setDetail(body.data);
      }
    } catch {
      setError("Network error while reassessing.");
    } finally {
      setReassessing(false);
    }
  }

  const effectiveStatus = detail.overrideStatus ?? detail.qualificationStatus;
  const fit = detail.assessments.companyFit;
  const intent = detail.assessments.buyingIntent;
  const confidence = detail.assessments.dataConfidence;
  const suitability = detail.assessments.pdmSuitability;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/leads"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Leads</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">
              {detail.account.displayName}
            </h1>
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                FIT_BADGE[effectiveStatus] ?? FIT_BADGE.incomplete
              }`}
            >
              {effectiveStatus.replaceAll("_", " ")}
            </span>
            <span className="inline-flex rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-900">
              Priority {detail.priority}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            <span className="capitalize">{detail.account.industry}</span> ·{" "}
            {detail.account.subIndustry?.replaceAll("_", " ") ?? "sub-industry unknown"}{" "}
            · Domain: {detail.account.domain ?? "none"} · HQ:{" "}
            {[
              detail.account.hqCity,
              detail.account.hqState,
              detail.account.hqCountry,
            ]
              .filter(Boolean)
              .join(", ") || "Unknown"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleReassess}
          disabled={reassessing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${reassessing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{reassessing ? "Reassessing..." : "Reassess"}</span>
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900">
        Assessment is provisional (rule set {fit?.ruleSetVersion ?? "v0"}).
        Real predictive-maintenance compatibility needs a site survey. Decision-maker
        contacts and email verification arrive in Milestone 4.
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Company Fit</div>
          <div className="mt-1 text-lg font-semibold text-slate-900">
            {(fit?.status ?? effectiveStatus).replaceAll("_", " ")}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            Reasons: {fit?.reasonCodes.join(", ") || "—"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Buying Intent</div>
          <div className="mt-1 text-lg font-semibold text-slate-900">
            {(intent?.status ?? "unknown").replaceAll("_", " ")}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            Observed only with a dated, sourced signal.
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Data Confidence
          </div>
          <div className="mt-1 text-lg font-semibold text-slate-900">
            {confidence?.status ?? "unknown"}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            Reasons: {confidence?.reasonCodes.join(", ") || "—"}
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Plant Suitability Breakdown
            </h2>
            {detail.facilities[0] ? (
              <p className="text-xs text-slate-600">
                {detail.facilities[0].name} —{" "}
                {[
                  detail.facilities[0].city,
                  detail.facilities[0].state,
                  detail.facilities[0].country,
                ]
                  .filter(Boolean)
                  .join(", ")}
                {detail.facilities[0].activity
                  ? ` · ${detail.facilities[0].activity}`
                  : ""}
              </p>
            ) : (
              <p className="text-xs text-slate-600">
                No manufacturing facility location evidenced yet.
              </p>
            )}
          </div>
          {suitability ? (
            <div className="text-right">
              <div className="text-lg font-semibold tabular-nums text-slate-900">
                Score {suitability.score}{" "}
                <span className="text-xs font-normal text-slate-500">
                  (range {suitability.score}–{suitability.rangeMax})
                </span>
              </div>
              <div className="text-xs text-slate-600">
                Coverage {suitability.coverage}% · Band:{" "}
                <span className="font-medium">
                  {suitability.status.replaceAll("_", " ")}
                </span>
              </div>
            </div>
          ) : (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Not scored ({fit?.reasonCodes.join(", ") || effectiveStatus})
            </span>
          )}
        </div>

        {suitability && suitability.factors.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Factor</th>
                  <th className="px-3 py-2">State</th>
                  <th className="px-3 py-2">Points / Weight</th>
                  <th className="px-3 py-2">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suitability.factors.map((f) => (
                  <tr key={f.factor}>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {f.factor.replaceAll("_", " ")}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{f.state}</td>
                    <td className="px-3 py-2 tabular-nums text-slate-900">
                      {f.points} / {f.weight}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{f.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Verified Evidence ({detail.evidence.length})
        </h2>
        {detail.evidence.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-600">
            No verified claims extracted from web research.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Field / Value</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Verbatim Excerpt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.evidence.map((ev) => (
                  <tr key={ev.id} className="align-top">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">
                        {ev.field.replaceAll("_", " ")}
                      </div>
                      <div className="text-slate-600">{String(ev.value)}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-700">
                        {ev.sourceType.replaceAll("_", " ")}
                      </div>
                      <div className="text-slate-500">{ev.directness}</div>
                      {ev.sourceUrl ? (
                        <a
                          href={ev.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-blue-700 hover:underline"
                        >
                          <span>source</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 font-medium ${
                          ev.reviewStatus === "conflicting"
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {ev.reviewStatus}
                      </span>
                    </td>
                    <td className="max-w-md px-3 py-2.5 text-slate-700">
                      {ev.excerpt ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
