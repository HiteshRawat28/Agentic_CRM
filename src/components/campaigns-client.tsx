"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Play, Plus } from "lucide-react";
import type { CampaignSummary } from "@/server/modules/campaigns/service";

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  queued: "bg-sky-50 text-sky-700 border-sky-200",
  running: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed_with_errors: "bg-amber-50 text-amber-800 border-amber-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

const INDUSTRY_LABELS: Record<string, string> = {
  steel: "Steel",
  automobile: "Automobile",
  textile: "Textile",
};

export function CampaignsClient({
  initialCampaigns,
  csrfToken,
}: {
  initialCampaigns: CampaignSummary[];
  csrfToken: string;
}) {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>(initialCampaigns);
  const [name, setName] = useState("India Steel Mock Discovery");
  const [industry, setIndustry] = useState<"steel" | "automobile" | "textile">(
    "steel",
  );
  const [maxCompanies, setMaxCompanies] = useState(50);
  const [maxProviderCalls, setMaxProviderCalls] = useState(200);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateAndStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const createRes = await fetch("/api/v1/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          name: name.trim(),
          country: "IN",
          industry,
          sources: ["mock"],
          maxCompanies: Number(maxCompanies),
          maxProviderCalls: Number(maxProviderCalls),
        }),
      });

      const createBody = (await createRes.json().catch(() => null)) as {
        data?: CampaignSummary;
        error?: { message?: string };
      } | null;

      if (!createRes.ok || !createBody?.data) {
        setError(createBody?.error?.message ?? "Failed to create campaign.");
        setSubmitting(false);
        return;
      }

      const created = createBody.data;
      const startRes = await fetch(`/api/v1/campaigns/${created.id}/start`, {
        method: "POST",
        headers: {
          "X-CSRF-Token": csrfToken,
          "Idempotency-Key": `start-${created.id}`,
        },
      });

      const startBody = (await startRes.json().catch(() => null)) as {
        data?: CampaignSummary;
        error?: { message?: string };
      } | null;

      if (!startRes.ok || !startBody?.data) {
        setCampaigns((prev) => [created, ...prev]);
        setError(startBody?.error?.message ?? "Campaign created, but failed to start.");
        setSubmitting(false);
        return;
      }

      router.push(`/campaigns/${created.id}`);
      router.refresh();
    } catch {
      setError("Network error while creating campaign.");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              New mock discovery campaign
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Reads fictional Apollo-shaped fixtures for India (30 companies per
              industry across 2 pages) and enriches companies with a domain.
            </p>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            PROVIDER_MODE: mock
          </span>
        </div>

        <form
          onSubmit={handleCreateAndStart}
          className="grid gap-4 md:grid-cols-5"
        >
          <div className="md:col-span-2">
            <label
              htmlFor="campaign-name"
              className="block text-xs font-medium text-slate-700"
            >
              Campaign name
            </label>
            <input
              id="campaign-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="campaign-industry"
              className="block text-xs font-medium text-slate-700"
            >
              Industry
            </label>
            <select
              id="campaign-industry"
              value={industry}
              onChange={(e) => {
                const value = e.target.value as "steel" | "automobile" | "textile";
                setIndustry(value);
                if (name.startsWith("India ") && name.endsWith(" Mock Discovery")) {
                  setName(`India ${INDUSTRY_LABELS[value]} Mock Discovery`);
                }
              }}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="steel">Steel</option>
              <option value="automobile">Automobile</option>
              <option value="textile">Textile</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="max-companies"
              className="block text-xs font-medium text-slate-700"
            >
              Max companies
            </label>
            <input
              id="max-companies"
              type="number"
              min={1}
              max={200}
              value={maxCompanies}
              onChange={(e) => setMaxCompanies(Number(e.target.value))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="max-calls"
              className="block text-xs font-medium text-slate-700"
            >
              Max provider calls
            </label>
            <input
              id="max-calls"
              type="number"
              min={1}
              max={500}
              value={maxProviderCalls}
              onChange={(e) => setMaxProviderCalls(Number(e.target.value))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="flex items-center justify-between md:col-span-5">
            {error ? (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                Location &amp; sub-industry filters are applied after research
                (Milestone 3) because Apollo search does not filter by them.
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Plus className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{submitting ? "Starting..." : "Create & Run Campaign"}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Recent campaigns
        </h2>
        {campaigns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-600">
            No campaigns run yet. Create a mock discovery campaign above to get
            started.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Industry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Discovered</th>
                  <th className="px-4 py-3">New / Linked</th>
                  <th className="px-4 py-3">Possible dup.</th>
                  <th className="px-4 py-3">Calls</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((campaign) => (
                  <tr key={campaign.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {campaign.name}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-700">
                      {campaign.industry}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                          STATUS_BADGE[campaign.status] ?? STATUS_BADGE.draft
                        }`}
                      >
                        {campaign.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-900">
                      {campaign.results.discovered}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {campaign.results.newAccounts} new /{" "}
                      {campaign.results.linkedAccounts} linked
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {campaign.results.possibleDuplicates}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {campaign.providerCallsUsed}/{campaign.maxProviderCalls}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/campaigns/${campaign.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                      >
                        <span>View</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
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
