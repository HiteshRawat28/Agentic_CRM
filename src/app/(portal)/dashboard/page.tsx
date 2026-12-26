import { LayoutDashboard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lead discovery, plant suitability, and review queue overview for India
          (steel, automobile, and textile manufacturing).
        </p>
      </header>
      <EmptyState
        icon={LayoutDashboard}
        title="No discovery data yet"
        description="The portal shell, database connection, and demo login are ready. Counts and campaign summaries will appear here once discovery campaigns run."
        milestone="Milestone 7 (counts) · Discovery starts in Milestone 2"
      />
    </div>
  );
}
