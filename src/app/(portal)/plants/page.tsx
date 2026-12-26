import { Factory } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function PlantsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Ranked Plants</h1>
        <p className="mt-1 text-sm text-slate-600">
          Facilities ranked by predictive-maintenance suitability score and
          evidence coverage. Real compatibility requires a site survey.
        </p>
      </header>
      <EmptyState
        icon={Factory}
        title="No plants assessed yet"
        description="Facility records, asset evidence, and predictive-maintenance suitability rankings will appear here after research runs."
        milestone="Milestone 3"
      />
    </div>
  );
}
