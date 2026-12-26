import { Info } from "lucide-react";

export function FictionalBanner() {
  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900"
    >
      <Info className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
      <span>
        Demo environment: all company, plant, and contact data shown in this
        portal is fictional fixture data. No outreach is performed.
      </span>
    </div>
  );
}
