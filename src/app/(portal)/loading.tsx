import { Loader2 } from "lucide-react";

export default function PortalLoading() {
  return (
    <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-600">
      <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
      <span>Loading...</span>
    </div>
  );
}
