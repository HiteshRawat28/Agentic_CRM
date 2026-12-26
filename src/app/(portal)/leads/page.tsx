import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function LeadsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Leads</h1>
        <p className="mt-1 text-sm text-slate-600">
          Qualified, needs-review, incomplete, and not-fit companies with
          separate intent, confidence, and decision-maker views.
        </p>
      </header>
      <EmptyState
        icon={Building2}
        title="No leads saved yet"
        description="Company fit status, reason codes, evidence excerpts, and decision-maker contacts will appear here once discovery and qualification run."
        milestone="Milestone 3 & Milestone 4"
      />
    </div>
  );
}
