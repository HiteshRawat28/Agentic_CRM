"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Download, FileSpreadsheet, Play, Upload } from "lucide-react";
import type { CampaignSummary } from "@/server/modules/campaigns/service";
import type { ImportRowOutcome } from "@/server/modules/imports/service";

interface ImportReportSummary {
  id: string;
  campaignId: string;
  filename: string;
  status: string;
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  errorReport: {
    rejected?: Array<{ rowNumber: number; reason: string; companyName: string }>;
    outcomes?: ImportRowOutcome[];
    summary?: {
      new: number;
      linked: number;
      possibleDuplicate: number;
      rejected: number;
    };
  } | null;
  createdAt: string;
}

const OUTCOME_BADGE: Record<string, string> = {
  new: "bg-emerald-50 text-emerald-700 border-emerald-200",
  linked: "bg-blue-50 text-blue-700 border-blue-200",
  possible_duplicate: "bg-amber-50 text-amber-800 border-amber-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
};

export function ImportsClient({
  campaigns,
  initialImports,
  csrfToken,
}: {
  campaigns: CampaignSummary[];
  initialImports: ImportReportSummary[];
  csrfToken: string;
}) {
  const [selectedCampaignId, setSelectedCampaignId] = useState(
    campaigns[0]?.id ?? "",
  );
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{
    id: string;
    filename: string;
    totalRows: number;
    acceptedRows: number;
    rejectedRows: number;
    rejectedRowsDetail: Array<{
      rowNumber: number;
      reason: string;
      companyName: string;
    }>;
  } | null>(null);
  const [activeReport, setActiveReport] = useState<ImportReportSummary | null>(
    initialImports.find((i) => i.status === "completed") ?? null,
  );
  const [history, setHistory] = useState<ImportReportSummary[]>(initialImports);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setError(null);
  }

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCampaignId) {
      setError("Create or select a campaign first.");
      return;
    }
    if (!file) {
      setError("Choose a CSV file to upload.");
      return;
    }

    setBusy(true);
    setError(null);
    setPreview(null);

    try {
      const form = new FormData();
      form.append("file", file);

      const res = await fetch(
        `/api/v1/campaigns/${selectedCampaignId}/imports`,
        {
          method: "POST",
          headers: { "X-CSRF-Token": csrfToken },
          body: form,
        },
      );
      const body = (await res.json().catch(() => null)) as {
        data?: {
          id: string;
          filename: string;
          totalRows: number;
          acceptedRows: number;
          rejectedRows: number;
          rejectedRowsDetail: Array<{
            rowNumber: number;
            reason: string;
            companyName: string;
          }>;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setError(body?.error?.message ?? "Failed to preview CSV.");
        return;
      }

      setPreview(body.data);
    } catch {
      setError("Network error while uploading CSV.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!preview) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/imports/${preview.id}/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
          "Idempotency-Key": `confirm-${preview.id}`,
        },
        body: JSON.stringify({}),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: ImportReportSummary;
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setError(body?.error?.message ?? "Failed to confirm import.");
        return;
      }

      setActiveReport(body.data);
      setHistory((prev) => [
        body.data!,
        ...prev.filter((item) => item.id !== body.data!.id),
      ]);
      setPreview(null);
      setFile(null);
    } catch {
      setError("Network error while processing import.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Upload CSV prospect list
            </h2>
            <p className="text-xs text-slate-600">
              Limits: 5 MB, 5,000 rows. Required column:{" "}
              <code>company_name</code>. Formula prefixes (= + - @) are stored
              as plain text and escaped on export.
            </p>
          </div>
        </div>

        <form
          onSubmit={handlePreview}
          className="grid gap-4 md:grid-cols-3 md:items-end"
        >
          <div>
            <label
              htmlFor="import-campaign"
              className="block text-xs font-medium text-slate-700"
            >
              Target campaign
            </label>
            <select
              id="import-campaign"
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {campaigns.length === 0 ? (
                <option value="">No campaigns yet</option>
              ) : (
                campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.industry})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="csv-file"
              className="block text-xs font-medium text-slate-700"
            >
              CSV file
            </label>
            <input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700"
            />
          </div>

          <button
            type="submit"
            disabled={busy || campaigns.length === 0 || !file}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Checking..." : "Upload & Preview"}</span>
          </button>
        </form>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        ) : null}

        {preview ? (
          <div className="mt-6 space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-medium text-slate-900">
                Preview: {preview.filename} ({preview.totalRows} rows —{" "}
                <span className="text-emerald-700">
                  {preview.acceptedRows} valid
                </span>
                ,{" "}
                <span className="text-rose-700">
                  {preview.rejectedRows} rejected
                </span>
                )
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{busy ? "Processing..." : "Confirm & Process"}</span>
              </button>
            </div>

            {preview.rejectedRowsDetail.length > 0 ? (
              <div className="rounded-lg border border-rose-200 bg-white p-3 text-xs">
                <div className="font-semibold text-rose-800">
                  Rows that will be rejected:
                </div>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                  {preview.rejectedRowsDetail.map((r) => (
                    <li key={r.rowNumber}>
                      Row {r.rowNumber}: {r.reason}
                      {r.companyName ? ` (${r.companyName})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {activeReport ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Import Report: {activeReport.filename}
              </h2>
              {activeReport.errorReport?.summary ? (
                <p className="text-xs text-slate-600">
                  {activeReport.errorReport.summary.new} new ·{" "}
                  {activeReport.errorReport.summary.linked} linked ·{" "}
                  {activeReport.errorReport.summary.possibleDuplicate} possible
                  duplicate · {activeReport.errorReport.summary.rejected}{" "}
                  rejected
                </p>
              ) : null}
            </div>
            <a
              href={`/api/v1/imports/${activeReport.id}?download=errors`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Report CSV</span>
            </a>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Company</th>
                  <th className="px-3 py-2">Outcome</th>
                  <th className="px-3 py-2">Reason / Safety</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(activeReport.errorReport?.outcomes ?? []).map((o) => (
                  <tr key={o.rowNumber}>
                    <td className="px-3 py-2 tabular-nums text-slate-500">
                      {o.rowNumber}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {o.companyName || "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 font-medium ${
                          OUTCOME_BADGE[o.outcome] ?? OUTCOME_BADGE.rejected
                        }`}
                      >
                        {o.outcome.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {o.reason ?? "—"}
                      {o.formulaEscaped ? " · formula escaped on export" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {history.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Recent imports
          </h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">File</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Total / Valid / Rejected</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {item.filename}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{item.status}</td>
                    <td className="px-3 py-2 tabular-nums text-slate-600">
                      {item.totalRows} / {item.acceptedRows} /{" "}
                      {item.rejectedRows}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveReport(item)}
                        className="font-medium text-blue-700 hover:underline"
                      >
                        View report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
