import { isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { DemosClient } from "@/components/demos-client";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth-session";
import {
  getAvailableDemoSlots,
  listDemoBookings,
} from "@/server/modules/demos/calendar";

export const dynamic = "force-dynamic";

export default async function DemosPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const db = getDb();
  const [bookings, slots, accountRows] = await Promise.all([
    listDemoBookings(db),
    getAvailableDemoSlots(db),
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
        <h1 className="text-2xl font-semibold text-slate-900">
          Demos (Mock Calendar)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Book, reschedule, cancel, or mark demos missed. Double-booking is prevented by a PostgreSQL partial unique index.
        </p>
      </header>
      <DemosClient
        initialBookings={bookings}
        initialSlots={slots}
        accounts={accountRows}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
