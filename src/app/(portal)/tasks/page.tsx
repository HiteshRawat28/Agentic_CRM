import { isNull } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TasksClient } from "@/components/tasks-client";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth-session";
import { listTasks } from "@/server/modules/core/service";
import { getPolicySettings } from "@/server/modules/policy/service";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const db = getDb();
  const [tasks, accountRows, policy] = await Promise.all([
    listTasks(db, { limit: 100 }),
    db
      .select({ id: accounts.id, displayName: accounts.displayName })
      .from(accounts)
      .where(isNull(accounts.mergedIntoId))
      .orderBy(accounts.displayName)
      .limit(100),
    getPolicySettings(db),
  ]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Tasks Queue</h1>
          <p className="mt-1 text-sm text-slate-600">
            PostgreSQL-backed task queue (claimed via <code>FOR UPDATE SKIP LOCKED</code>). No Redis or BullMQ.
          </p>
        </div>
        <Link
          href="/settings"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Policy: <strong className="capitalize">{policy.mode}</strong> · {policy.businessHoursStart}–{policy.businessHoursEnd} IST
        </Link>
      </header>
      <TasksClient
        initialTasks={tasks}
        accounts={accountRows}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
