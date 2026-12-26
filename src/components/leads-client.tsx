"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { LeadListItem } from "@/server/modules/research/service";

const FIT_BADGE: Record<string, string> = {
  qualified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  needs_review: "bg-amber-50 text-amber-800 border-amber-200",
  not_fit: "bg-rose-50 text-rose-700 border-rose-200",
  incomplete: "bg-slate-100 text-slate-600 border-slate-200",
};

export function LeadsClient({ initialLeads }: { initialLeads: LeadListItem[] }) {
  const [status, setStatus] = useState("");
  const [industry, setIndustry] = useState("");
  const [priority, setPriority] = useState("");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return initialLeads.filter((lead) => {
      if (status && lead.effectiveStatus !== status) return false;
      if (industry && lead.industry !== industry) return false;
      if (priority && lead.priority !== priority) return false;
      if (query) {
        const hay = `${lead.accountName} ${lead.domain ?? ""} ${lead.subIndustry ?? ""} ${lead.plantCity ?? ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [initialLeads, status, industry, priority, q]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <input
          type="search"
          aria-label="Search leads"
          placeholder="Search company, domain, city..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">All fit statuses</option>
          <option value="qualified">Qualified</option>
          <option value="needs_review">Needs review</option>
          <option value="incomplete">Incomplete</option>
          <option value="not_fit">Not fit</option>
        </select>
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
          aria-label="Filter by priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">All priorities</option>
          <option value="A">Priority A</option>
          <option value="B">Priority B</option>
          <option value="C">Priority C</option>
          <option value="D">Priority D</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-600">
          No assessed leads match the current filters. Run research on a
          campaign to qualify companies.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Company Fit</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Intent</th>
                <th className="px-4 py-3">Confidence</th>
                <th className="px-4 py-3">Plant / HQ</th>
                <th className="px-4 py-3">Suitability</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((lead) => (
                <tr key={lead.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {lead.accountName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {lead.subIndustry?.replaceAll("_", " ") ?? lead.industry} ·{" "}
                      {lead.reasonCodes.join(", ") || "—"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                        FIT_BADGE[lead.effectiveStatus] ?? FIT_BADGE.incomplete
                      }`}
                    >
                      {lead.effectiveStatus.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {lead.priority}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {lead.intentStatus.replaceAll("_", " ")}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {lead.confidenceStatus}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>
                      Plant:{" "}
                      {[lead.plantCity, lead.plantState].filter(Boolean).join(", ") ||
                        "Unknown"}
                    </div>
                    <div>
                      HQ:{" "}
                      {[lead.hqCity, lead.hqState].filter(Boolean).join(", ") ||
                        "Unknown"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-700">
                    {lead.suitabilityScore !== null
                      ? `${lead.suitabilityScore} (${lead.suitabilityCoverage}%)`
                      : "Not scored"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                    >
                      <span>Detail</span>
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
