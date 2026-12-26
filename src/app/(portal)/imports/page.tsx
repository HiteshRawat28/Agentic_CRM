import { FileSpreadsheet } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function ImportsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">CSV Import</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload CSV prospect lists with column mapping, row validation, and
          duplicate handling.
        </p>
      </header>
      <EmptyState
        icon={FileSpreadsheet}
        title="CSV import not active yet"
        description="Upload, preview, duplicate detection, and error reporting will be added in Milestone 6."
        milestone="Milestone 6"
      />
    </div>
  );
}
