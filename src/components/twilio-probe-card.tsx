"use client";

import { useState } from "react";
import { CheckCircle2, PhoneOutgoing, XCircle } from "lucide-react";

interface ProbeResponse {
  accepted: boolean;
  twilioHttpStatus: number;
  callSid: string | null;
  callStatus: string | null;
  twilioErrorCode: number | null;
  twilioErrorMessage: string | null;
  webhookUrl: string;
}

export function TwilioProbeCard({
  csrfToken,
  twilioConfigured,
  allowlistNumbers,
}: {
  csrfToken: string;
  twilioConfigured: boolean;
  allowlistNumbers: string[];
}) {
  const [selectedTo, setSelectedTo] = useState(allowlistNumbers[0] ?? "");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProbeResponse | null>(null);

  async function runProbe() {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/v1/calls/twilio-probe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ to: selectedTo }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: ProbeResponse;
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setError(body?.error?.message ?? "Twilio probe failed.");
        return;
      }
      setResult(body.data);
    } catch {
      setError("Network error while calling probe endpoint.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Part B Check — Twilio Trial Outbound Webhook Probe
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Places <strong>one</strong> test call to a number in{" "}
            <code>DEMO_CALL_ALLOWLIST</code> pointing to our custom TwiML probe
            route (<code>/api/v1/calls/twilio-probe/twiml</code>). No secrets
            are shown.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
            twilioConfigured && allowlistNumbers.length > 0
              ? "bg-emerald-100 text-emerald-800"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {twilioConfigured && allowlistNumbers.length > 0
            ? "Env vars ready"
            : "Waiting for Twilio env vars"}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1">
          <label
            htmlFor="twilio-probe-to"
            className="block text-xs font-medium text-slate-700"
          >
            Allowlisted Verified Number (<code>DEMO_CALL_ALLOWLIST</code>)
          </label>
          <select
            id="twilio-probe-to"
            disabled={!twilioConfigured || allowlistNumbers.length === 0 || running}
            value={selectedTo}
            onChange={(e) => setSelectedTo(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
          >
            {allowlistNumbers.length === 0 ? (
              <option value="">No E.164 numbers in DEMO_CALL_ALLOWLIST</option>
            ) : (
              allowlistNumbers.map((num) => (
                <option key={num} value={num}>
                  {num}
                </option>
              ))
            )}
          </select>
        </div>

        <button
          type="button"
          disabled={!twilioConfigured || allowlistNumbers.length === 0 || running}
          onClick={() => void runProbe()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <PhoneOutgoing className="h-4 w-4" aria-hidden="true" />
          <span>{running ? "Testing..." : "Run Webhook Probe"}</span>
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      ) : null}

      {result ? (
        <div
          className={`mt-3 rounded-lg border p-3 text-xs ${
            result.accepted
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-amber-300 bg-amber-50 text-amber-950"
          }`}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            {result.accepted ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            )}
            <span>
              Twilio HTTP {result.twilioHttpStatus} —{" "}
              {result.accepted
                ? "Custom webhook URL ACCEPTED"
                : "Custom webhook URL REJECTED"}
            </span>
          </div>
          <dl className="mt-2 grid gap-1 sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Webhook URL</dt>
              <dd className="break-all font-mono text-[11px]">{result.webhookUrl}</dd>
            </div>
            {result.callStatus ? (
              <div>
                <dt className="text-slate-500">Call Status</dt>
                <dd className="font-mono text-[11px]">{result.callStatus}</dd>
              </div>
            ) : null}
            {result.twilioErrorCode !== null ? (
              <div>
                <dt className="text-slate-500">Twilio Error Code</dt>
                <dd className="font-mono text-[11px]">{result.twilioErrorCode}</dd>
              </div>
            ) : null}
            {result.twilioErrorMessage ? (
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Twilio Message</dt>
                <dd className="mt-0.5 font-mono text-[11px]">{result.twilioErrorMessage}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </section>
  );
}
