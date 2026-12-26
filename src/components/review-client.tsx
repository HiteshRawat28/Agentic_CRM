"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ExternalLink, X } from "lucide-react";
import type { ReviewQueueData } from "@/server/modules/review/service";

const FIT_OPTIONS = [
  { value: "qualified", label: "Qualified" },
  { value: "needs_review", label: "Needs review" },
  { value: "incomplete", label: "Incomplete" },
  { value: "not_fit", label: "Not fit" },
] as const;

export function ReviewClient({
  initialQueue,
  csrfToken,
}: {
  initialQueue: ReviewQueueData;
  csrfToken: string;
}) {
  const [queue, setQueue] = useState<ReviewQueueData>(initialQueue);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [overrideSelections, setOverrideSelections] = useState<
    Record<string, "qualified" | "needs_review" | "not_fit" | "incomplete">
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function getReason(key: string): string {
    return (reasons[key] ?? "").trim();
  }

  function setReason(key: string, value: string) {
    setReasons((prev) => ({ ...prev, [key]: value }));
  }

  async function refreshQueue() {
    const res = await fetch("/api/v1/review-items", { cache: "no-store" });
    if (res.ok) {
      const body = (await res.json()) as { data?: ReviewQueueData };
      if (body.data) setQueue(body.data);
    }
  }

  async function handleEvidenceDecision(
    evidenceId: string,
    reviewStatus: "accepted" | "rejected",
  ) {
    const reason = getReason(`ev:${evidenceId}`);
    if (reason.length < 3) {
      setError("Please enter a reason (at least 3 characters) before deciding.");
      return;
    }

    setBusyId(evidenceId);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/v1/evidence/${evidenceId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ reviewStatus, reason }),
      });
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(body?.error?.message ?? "Failed to update evidence.");
        return;
      }
      setReason(`ev:${evidenceId}`, "");
      setNotice(`Evidence marked ${reviewStatus} and lead reassessed.`);
      await refreshQueue();
    } catch {
      setError("Network error while saving evidence decision.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectDuplicate(duplicateId: string) {
    const reason = getReason(`dup:${duplicateId}`);
    if (reason.length < 3) {
      setError("Please enter a reason (at least 3 characters) to keep separate.");
      return;
    }

    setBusyId(duplicateId);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/v1/duplicates/${duplicateId}/reject`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ reason }),
      });
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(body?.error?.message ?? "Failed to reject duplicate.");
        return;
      }
      setReason(`dup:${duplicateId}`, "");
      setNotice("Duplicate flagged as keep separate and audited.");
      await refreshQueue();
    } catch {
      setError("Network error while saving duplicate decision.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSetOverride(leadId: string) {
    const reason = getReason(`lead:${leadId}`);
    if (reason.length < 3) {
      setError("Please enter a reason (at least 3 characters) to override.");
      return;
    }
    const status = overrideSelections[leadId] ?? "qualified";

    setBusyId(leadId);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/v1/leads/${leadId}/override`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ status, reason }),
      });
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(body?.error?.message ?? "Failed to set override.");
        return;
      }
      setReason(`lead:${leadId}`, "");
      setNotice(`Override set to "${status.replaceAll("_", " ")}" and audited.`);
      await refreshQueue();
    } catch {
      setError("Network error while saving override.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleClearOverride(leadId: string) {
    const reason = getReason(`lead:${leadId}`);
    if (reason.length < 3) {
      setError("Please enter a reason (at least 3 characters) to remove override.");
      return;
    }

    setBusyId(leadId);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/v1/leads/${leadId}/override`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ reason }),
      });
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(body?.error?.message ?? "Failed to remove override.");
        return;
      }
      setReason(`lead:${leadId}`, "");
      setNotice("Override removed and audited.");
      await refreshQueue();
    } catch {
      setError("Network error while removing override.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900">
        Every review decision (accept/reject evidence, keep duplicate separate,
        set/remove qualification override) requires a reason and is written to{" "}
        <code>audit_events</code>. Overrides persist across automatic
        reassessment until removed.
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          {notice}
        </div>
      ) : null}

      {/* Conflicting evidence */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Conflicting Evidence ({queue.conflictingEvidence.length})
        </h2>
        {queue.conflictingEvidence.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-600">
            No conflicting evidence waiting for review.
          </div>
        ) : (
          <div className="space-y-3">
            {queue.conflictingEvidence.map((item) => {
              const reasonKey = `ev:${item.id}`;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {item.accountName}
                        </span>
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                          {item.field}: {String(item.value)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Source: {item.sourceType.replaceAll("_", " ")} (
                        {item.directness})
                        {item.sourceUrl ? (
                          <>
                            {" "}
                            ·{" "}
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-blue-700 hover:underline"
                            >
                              <span>open source</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </>
                        ) : null}
                      </p>
                      {item.excerpt ? (
                        <blockquote className="mt-2 border-l-2 border-slate-200 pl-3 text-xs text-slate-700">
                          {item.excerpt}
                        </blockquote>
                      ) : null}
                    </div>
                    {item.leadId ? (
                      <Link
                        href={`/leads/${item.leadId}`}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        View lead
                      </Link>
                    ) : null}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Reason for evidence ${item.id}`}
                      placeholder="Required reason (e.g. Verified on official plant page)..."
                      value={reasons[reasonKey] ?? ""}
                      onChange={(e) => setReason(reasonKey, e.target.value)}
                      className="min-w-64 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleEvidenceDecision(item.id, "accepted")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleEvidenceDecision(item.id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Qualification overrides */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Qualification Reviews &amp; Overrides ({queue.leadsNeedsReview.length})
        </h2>
        {queue.leadsNeedsReview.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-600">
            No leads currently flagged as needs_review.
          </div>
        ) : (
          <div className="space-y-3">
            {queue.leadsNeedsReview.map((lead) => {
              const reasonKey = `lead:${lead.id}`;
              return (
                <div
                  key={lead.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/leads/${lead.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-700 hover:underline"
                      >
                        {lead.accountName}
                      </Link>
                      <div className="text-xs text-slate-600">
                        <span className="capitalize">{lead.industry}</span> ·
                        Rule status:{" "}
                        <span className="font-medium">
                          {lead.qualificationStatus.replaceAll("_", " ")}
                        </span>
                        {lead.overrideStatus ? (
                          <>
                            {" "}
                            · Active override:{" "}
                            <span className="font-semibold text-blue-800">
                              {lead.overrideStatus.replaceAll("_", " ")}
                            </span>{" "}
                            ({lead.overrideReason})
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Override status for ${lead.accountName}`}
                      value={overrideSelections[lead.id] ?? "qualified"}
                      onChange={(e) =>
                        setOverrideSelections((prev) => ({
                          ...prev,
                          [lead.id]: e.target.value as
                            | "qualified"
                            | "needs_review"
                            | "not_fit"
                            | "incomplete",
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      {FIT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label={`Override reason for ${lead.accountName}`}
                      placeholder="Required reason for override..."
                      value={reasons[reasonKey] ?? ""}
                      onChange={(e) => setReason(reasonKey, e.target.value)}
                      className="min-w-64 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      disabled={busyId === lead.id}
                      onClick={() => handleSetOverride(lead.id)}
                      className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      Save Override
                    </button>
                    {lead.overrideStatus ? (
                      <button
                        type="button"
                        disabled={busyId === lead.id}
                        onClick={() => handleClearOverride(lead.id)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Remove Override
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Possible duplicates */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Possible Duplicates ({queue.openDuplicates.length})
        </h2>
        {queue.openDuplicates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-600">
            No open duplicate review items.
          </div>
        ) : (
          <div className="space-y-3">
            {queue.openDuplicates.map((dup) => {
              const reasonKey = `dup:${dup.id}`;
              return (
                <div
                  key={dup.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-semibold text-slate-900">
                        {dup.recordAName}
                      </span>{" "}
                      <span className="text-slate-500">vs.</span>{" "}
                      <span className="font-semibold text-slate-900">
                        {dup.recordBName}
                      </span>
                    </div>
                    {dup.similarity !== null ? (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
                        Similarity {(dup.similarity * 100).toFixed(0)}%
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {dup.recordADomain ?? "no domain"} /{" "}
                    {dup.recordBDomain ?? "no domain"} · Signal:{" "}
                    {String(dup.signals.reason ?? "review")}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Reason for duplicate ${dup.id}`}
                      placeholder="Required reason to keep separate..."
                      value={reasons[reasonKey] ?? ""}
                      onChange={(e) => setReason(reasonKey, e.target.value)}
                      className="min-w-64 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      disabled={busyId === dup.id}
                      onClick={() => handleRejectDuplicate(dup.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Keep Separate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
