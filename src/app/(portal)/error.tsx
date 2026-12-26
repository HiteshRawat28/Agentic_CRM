"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";

export default function PortalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto my-12 flex max-w-lg flex-col items-center rounded-xl border border-rose-200 bg-white p-8 text-center shadow-xs"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900">
        Something went wrong
      </h2>
      <p className="mt-1.5 text-sm text-slate-600">
        This page could not be loaded right now. You can retry or check database
        readiness at <code>/ready</code>.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        <span>Try again</span>
      </button>
    </div>
  );
}
