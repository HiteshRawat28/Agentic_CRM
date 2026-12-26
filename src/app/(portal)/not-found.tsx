import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PortalNotFound() {
  return (
    <div className="mx-auto my-12 flex max-w-lg flex-col items-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <h2 className="text-lg font-semibold text-slate-900">Record not found</h2>
      <p className="mt-1.5 text-sm text-slate-600">
        The campaign, lead, or page you requested does not exist.
      </p>
      <Link
        href="/dashboard"
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </Link>
    </div>
  );
}
