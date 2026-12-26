"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Play, Square } from "lucide-react";
import type { CampaignSummary } from "@/server/modules/campaigns/service";

export interface CampaignAccountItem {
  accountId: string;
  displayName: string;
  normalizedName: string;
  domain: string | null;
  industry: string;
  hqCity: string | null;
  hqState: string | null;
  hqCountry: string | null;
  matchState: string;
  provider: string;
  retrievedAt: string | null;
}

const MATCH_BADGE: Record<string, string> = {
  new: "bg-emerald-50 text-emerald-700 border-emerald-200",
  linked: "bg-blue-50 text-blue-700 border-blue-200",
  possible_duplicate: "bg-amber-50 text-amber-800 border-amber-200",
};

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  queued: "bg-sky-50 text-sky-700 border-sky-200",
  running: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed_with_errors: "bg-amber-50 text-amber-800 border-amber-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

function openJobCount(summary: CampaignSummary): number {
  return (
    summary.jobs.pending +
    summary.jobs.queued +
    summary.jobs.running +
    summary.jobs.retrying
  );
}

export function CampaignDetailClient({
  initialCampaign,
  initialAccounts,
  csrfToken,
}: {
  initialCampaign: CampaignSummary;
  initialAccounts: CampaignAccountItem[];
  csrfToken: string;
}) {
  const [campaign, setCampaign] = useState<CampaignSummary>(initialCampaign);
  const [accounts, setAccounts] = useState<CampaignAccountItem[]>(initialAccounts);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loopActiveRef = useRef(false);

  const refreshAccounts = useCallback(async () => {
    const res = await fetch(`/api/v1/campaigns/${campaign.id}/accounts`, {
      cache: "no-store",
    });
    if (res.ok) {
      const body = (await res.json()) as { data?: CampaignAccountItem[] };
      if (body.data) setAccounts(body.data);
    }
  }, [campaign.id]);

  const runProcessingLoop = useCallback(async () => {
    if (loopActiveRef.current) return;
    loopActiveRef.current = true;
    setProcessing(true);
    setError(null);

    try {
      while (loopActiveRef.current) {
        const res = await fetch(`/api/v1/campaigns/${campaign.id}/process`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({ batchSize: 5 }),
        });

        const body = (await res.json().catch(() => null)) as {
          data?: {
            campaign: CampaignSummary;
            processed: number;
            remaining: number;
          };
          error?: { message?: string };
        } | null;

        if (!res.ok || !body?.data) {
          setError(body?.error?.message ?? "Error while processing jobs.");
          break;
        }

        setCampaign(body.data.campaign);
        await refreshAccounts();

        if (
          body.data.remaining === 0 ||
          body.data.campaign.status === "cancelled" ||
          body.data.campaign.status === "completed" ||
          body.data.campaign.status === "completed_with_errors" ||
          body.data.campaign.status === "failed"
        ) {
          break;
        }

        if (body.data.processed === 0) {
          // Wait briefly if jobs are retrying with backoff or locked by another caller.
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }
    } catch {
      setError("Network error while processing campaign.");
    } finally {
      loopActiveRef.current = false;
      setProcessing(false);
    }
  }, [campaign.id, csrfToken, refreshAccounts]);

  useEffect(() => {
    if (
      (initialCampaign.status === "queued" ||
        initialCampaign.status === "running") &&
      openJobCount(initialCampaign) > 0
    ) {
      const timer = setTimeout(() => {
        void runProcessingLoop();
      }, 0);
      return () => {
        clearTimeout(timer);
        loopActiveRef.current = false;
      };
    }
    return () => {
      loopActiveRef.current = false;
    };
  }, [initialCampaign, runProcessingLoop]);

  async function handleStart() {
    setError(null);
    const res = await fetch(`/api/v1/campaigns/${campaign.id}/start`, {
      method: "POST",
      headers: {
        "X-CSRF-Token": csrfToken,
        "Idempotency-Key": `start-${campaign.id}`,
      },
    });
    const body = (await res.json().catch(() => null)) as {
      data?: CampaignSummary;
      error?: { message?: string };
    } | null;

    if (!res.ok || !body?.data) {
      setError(body?.error?.message ?? "Failed to start campaign.");
      return;
    }

    setCampaign(body.data);
    void runProcessingLoop();
  }

  async function handleCancel() {
    loopActiveRef.current = false;
    setError(null);
    const res = await fetch(`/api/v1/campaigns/${campaign.id}/cancel`, {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    const body = (await res.json().catch(() => null)) as {
      data?: CampaignSummary;
      error?: { message?: string };
    } | null;

    if (!res.ok || !body?.data) {
      setError(body?.error?.message ?? "Failed to cancel campaign.");
      return;
    }
    setCampaign(body.data);
  }

  async function handleQueueResearch() {
    setError(null);
    const res = await fetch(`/api/v1/campaigns/${campaign.id}/research`, {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    const body = (await res.json().catch(() => null)) as {
      data?: CampaignSummary;
      error?: { message?: string };
    } | null;

    if (!res.ok || !body?.data) {
      setError(body?.error?.message ?? "Failed to queue research jobs.");
      return;
    }

    setCampaign(body.data);
    void runProcessingLoop();
  }

  async function handleQueueContacts() {
    setError(null);
    const res = await fetch(`/api/v1/campaigns/${campaign.id}/contacts`, {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    const body = (await res.json().catch(() => null)) as {
      data?: CampaignSummary;
      error?: { message?: string };
    } | null;

    if (!res.ok || !body?.data) {
      setError(body?.error?.message ?? "Failed to queue contact jobs.");
      return;
    }

    setCampaign(body.data);
    void runProcessingLoop();
  }

  const remaining = openJobCount(campaign);
  const canStart = campaign.status === "draft";
  const canResume =
    (campaign.status === "queued" || campaign.status === "running") &&
    remaining > 0 &&
    !processing;
  const canQueueResearch =
    (campaign.status === "completed" ||
      campaign.status === "completed_with_errors") &&
    campaign.results.discovered > 0 &&
    !processing;
  const canCancel = campaign.status === "queued" || campaign.status === "running";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Campaigns</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">
              {campaign.name}
            </h1>
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                STATUS_BADGE[campaign.status] ?? STATUS_BADGE.draft
              }`}
            >
              {campaign.status.replaceAll("_", " ")}
            </span>
            {processing ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Processing batch...
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Industry:{" "}
            <span className="font-medium capitalize text-slate-900">
              {campaign.industry}
            </span>{" "}
            · Country: {campaign.country} · Mock providers:{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              mock_apollo
            </code>{" "}
            +{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              mock_exa
            </code>{" "}
            +{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              mock_llm
            </code>{" "}
            +{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              mock_hunter
            </code>
            {campaign.stopReason ? ` · Stop reason: ${campaign.stopReason}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canStart ? (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Start Campaign</span>
            </button>
          ) : null}
          {canResume ? (
            <button
              type="button"
              onClick={() => void runProcessingLoop()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Resume Processing</span>
            </button>
          ) : null}
          {canQueueResearch ? (
            <>
              <button
                type="button"
                onClick={handleQueueResearch}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Run Research &amp; Qualify</span>
              </button>
              <button
                type="button"
                onClick={handleQueueContacts}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Find Contacts</span>
              </button>
            </>
          ) : null}
          {canCancel ? (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Discovered</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {campaign.results.discovered}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {campaign.results.newAccounts} new · {campaign.results.linkedAccounts}{" "}
            linked · {campaign.results.possibleDuplicates} possible dup.
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Jobs</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {campaign.jobs.succeeded} succeeded
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {remaining} remaining · {campaign.jobs.failed} failed ·{" "}
            {campaign.jobs.cancelled} cancelled
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Provider calls
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {campaign.providerCallsUsed} / {campaign.maxProviderCalls}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Max companies: {campaign.maxCompanies}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Scope reminder
          </div>
          <div className="mt-1 text-sm font-medium text-slate-900">
            HQ location only
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Plant locations, evidence, and suitability scoring arrive in
            Milestone 3.
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Discovered companies ({accounts.length})
        </h2>
        {accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-600">
            No companies saved yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Match</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">HQ (Enrichment)</th>
                  <th className="px-4 py-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.accountId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {acc.displayName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {acc.normalizedName}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                          MATCH_BADGE[acc.matchState] ?? MATCH_BADGE.new
                        }`}
                      >
                        {acc.matchState.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {acc.domain ?? "— (no domain)"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {[acc.hqCity, acc.hqState, acc.hqCountry]
                        .filter(Boolean)
                        .join(", ") || "Unknown"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {acc.provider}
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
