"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

export interface AllowedStageOption {
  key: string;
  name: string;
  probability: number;
}

export function OpportunityDetailClient({
  opportunityId,
  allowedNextStages,
  csrfToken,
}: {
  opportunityId: string;
  allowedNextStages: AllowedStageOption[];
  csrfToken: string;
}) {
  const router = useRouter();
  const [toStageKey, setToStageKey] = useState(allowedNextStages[0]?.key ?? "");
  const [reason, setReason] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (allowedNextStages.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        This deal is in a terminal stage. No further transitions are allowed.
      </div>
    );
  }

  async function handleMove(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError("Enter a reason (at least 3 characters) for this stage change.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/opportunities/${opportunityId}/stage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          toStageKey,
          reason: reason.trim(),
          ...(nextAction.trim() ? { nextAction: nextAction.trim() } : {}),
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { toStageName: string };
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(body?.error?.message ?? "Stage transition rejected.");
        return;
      }
      setReason("");
      setNextAction("");
      setNotice(`Moved to ${body?.data?.toStageName ?? toStageKey}.`);
      router.refresh();
    } catch {
      setError("Network error while moving stage.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleMove} className="space-y-3">
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label htmlFor="move-stage" className="block text-xs font-medium text-slate-700">
            Allowed Next Stage
          </label>
          <select
            id="move-stage"
            value={toStageKey}
            onChange={(e) => setToStageKey(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {allowedNextStages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name} ({s.probability}%)
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="move-reason" className="block text-xs font-medium text-slate-700">
            Reason (required)
          </label>
          <input
            id="move-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Plant manager confirmed discovery call"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>
      <div>
        <label htmlFor="move-next-action" className="block text-xs font-medium text-slate-700">
          Updated Next Action (optional)
        </label>
        <input
          id="move-next-action"
          type="text"
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          placeholder="e.g. Share sample proposal"
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-xs font-medium text-emerald-700">{notice}</p>
      ) : null}
      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
      >
        <span>{saving ? "Moving..." : "Move Stage"}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
