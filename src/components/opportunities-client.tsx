"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Plus } from "lucide-react";

export interface OpportunityRow {
  id: string;
  title: string;
  accountId: string;
  accountName: string;
  accountIndustry: string;
  leadId: string | null;
  stageKey: string;
  stageName: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
  amountPaise: number;
  currency: string;
  region: string | null;
  nextAction: string | null;
  nextActionDueAt: string | null;
  lastActivityAt: string;
}

export interface LeadOption {
  id: string;
  accountId: string;
  accountName: string;
  qualificationStatus: string;
}

function formatInr(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export function OpportunitiesClient({
  initialOpportunities,
  leadOptions,
  csrfToken,
}: {
  initialOpportunities: OpportunityRow[];
  leadOptions: LeadOption[];
  csrfToken: string;
}) {
  const router = useRouter();
  const [opportunities, setOpportunities] = useState(initialOpportunities);
  const [selectedLeadId, setSelectedLeadId] = useState(leadOptions[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [amountRupees, setAmountRupees] = useState("250000");
  const [nextAction, setNextAction] = useState("Schedule discovery call with plant head");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLeadId) {
      setError("Pick a lead first.");
      return;
    }
    const lead = leadOptions.find((l) => l.id === selectedLeadId);
    const dealTitle =
      title.trim() || `${lead?.accountName ?? "Account"} — PdM Pilot`;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/opportunities", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          leadId: selectedLeadId,
          title: dealTitle,
          amountRupees: Number(amountRupees) || 0,
          nextAction: nextAction.trim() || null,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { id: string };
        error?: { message?: string };
      } | null;
      if (!res.ok || !body?.data?.id) {
        setError(body?.error?.message ?? "Could not create deal.");
        return;
      }

      const listRes = await fetch("/api/v1/opportunities", { cache: "no-store" });
      const listBody = (await listRes.json().catch(() => null)) as {
        data?: { opportunities: OpportunityRow[] };
      } | null;
      if (listBody?.data) setOpportunities(listBody.data.opportunities);
      setTitle("");
      router.push(`/opportunities/${body.data.id}`);
    } catch {
      setError("Network error while creating deal.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">
              Create Deal from Lead
            </h2>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
            Stages &amp; probabilities: sample, not approved by OSWAR Teck
          </span>
        </div>

        <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-4 md:items-end">
          <div>
            <label htmlFor="opp-lead" className="block text-xs font-medium text-slate-700">
              Lead
            </label>
            <select
              id="opp-lead"
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {leadOptions.length === 0 ? (
                <option value="">No leads yet — research a campaign first</option>
              ) : (
                leadOptions.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.accountName} ({l.qualificationStatus})
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label htmlFor="opp-title" className="block text-xs font-medium text-slate-700">
              Deal Title
            </label>
            <input
              id="opp-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Furnace PdM Pilot"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="opp-amount" className="block text-xs font-medium text-slate-700">
              Value (INR, stored as paise)
            </label>
            <input
              id="opp-amount"
              type="number"
              min="0"
              step="1000"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={creating || leadOptions.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Briefcase className="h-4 w-4" aria-hidden="true" />
            <span>{creating ? "Creating..." : "Create Deal"}</span>
          </button>
          <div className="md:col-span-4">
            <label htmlFor="opp-next" className="block text-xs font-medium text-slate-700">
              Next Action
            </label>
            <input
              id="opp-next"
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
            />
          </div>
        </form>

        {error ? (
          <p role="alert" className="mt-3 text-xs font-medium text-rose-700">
            {error}
          </p>
        ) : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Deals ({opportunities.length})
        </h2>
        {opportunities.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
            No deals yet. Create one from a lead above to test stage transitions and the account timeline.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Deal / Account</th>
                  <th className="px-3 py-2 font-medium">Stage (Prob.)</th>
                  <th className="px-3 py-2 font-medium">Value</th>
                  <th className="px-3 py-2 font-medium">Next Action</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {opportunities.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">{o.title}</div>
                      <Link
                        href={`/accounts/${o.accountId}`}
                        className="text-[11px] text-blue-700 hover:underline"
                      >
                        {o.accountName} (Timeline)
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-800">
                        {o.stageName} · {o.probability}%
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {formatInr(o.amountPaise)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {o.nextAction ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={`/opportunities/${o.id}`}
                        className="font-medium text-blue-700 hover:underline"
                      >
                        Open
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
