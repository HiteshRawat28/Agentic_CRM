import { isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { InboxClient } from "@/components/inbox-client";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth-session";
import { listConversations } from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const db = getDb();
  const [rows, accountRows] = await Promise.all([
    listConversations(db, { limit: 100 }),
    db
      .select({ id: accounts.id, displayName: accounts.displayName })
      .from(accounts)
      .where(isNull(accounts.mergedIntoId))
      .orderBy(accounts.displayName)
      .limit(100),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Inbox</h1>
        <p className="mt-1 text-sm text-slate-600">
          Mock email, mock WhatsApp (24-hour window enforced), and token-gated web chat with AI drafts, escalation, and opt-out detection.
        </p>
      </header>
      <InboxClient
        initialRows={rows}
        accounts={accountRows}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
