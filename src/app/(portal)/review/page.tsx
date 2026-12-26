import { redirect } from "next/navigation";
import { ReviewClient } from "@/components/review-client";
import { getCurrentSession } from "@/lib/auth-session";
import { getReviewService } from "@/lib/review-api";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const queue = await getReviewService().listReviewItems();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Review Queue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Resolve conflicting evidence, override qualification status, and keep
          distinct companies separate. Every decision requires a reason.
        </p>
      </header>
      <ReviewClient initialQueue={queue} csrfToken={session.csrfToken} />
    </div>
  );
}
