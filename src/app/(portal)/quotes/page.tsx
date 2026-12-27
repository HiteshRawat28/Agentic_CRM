import { isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { QuotesClient } from "@/components/quotes-client";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth-session";
import {
  listCatalogueProducts,
  listQuotes,
} from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export default async function QuotesPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const db = getDb();
  const [quotes, products, accountRows] = await Promise.all([
    listQuotes(db),
    listCatalogueProducts(db),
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
        <h1 className="text-2xl font-semibold text-slate-900">Quotes</h1>
        <p className="mt-1 text-sm text-slate-600">
          Immutable versioned quotes priced strictly from the sample catalogue with discount approval gates and on-request PDF generation.
        </p>
      </header>
      <QuotesClient
        initialQuotes={quotes}
        products={products}
        accounts={accountRows}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
