import { ClipboardCheck } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function ReviewPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Review Queue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Possible duplicates, conflicting evidence, and qualification overrides.
          Every review decision requires a recorded reason.
        </p>
      </header>
      <EmptyState
        icon={ClipboardCheck}
        title="Review queue is empty"
        description="Human review items requiring an audited reason will appear here once discovery and evidence extraction are enabled."
        milestone="Milestone 5"
      />
    </div>
  );
}
