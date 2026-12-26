import { Search } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function CampaignsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Campaigns</h1>
        <p className="mt-1 text-sm text-slate-600">
          Run mock discovery campaigns for steel, automobile, or textile
          manufacturing in India without creating duplicates.
        </p>
      </header>
      <EmptyState
        icon={Search}
        title="No campaigns created yet"
        description="Campaign creation and batch mock discovery processing are not active in this Milestone 1 shell."
        milestone="Milestone 2"
      />
    </div>
  );
}
