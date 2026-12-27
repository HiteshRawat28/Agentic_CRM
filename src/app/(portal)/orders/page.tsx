import { redirect } from "next/navigation";
import { OrdersClient } from "@/components/orders-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { listOrdersAndPos } from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const data = await listOrdersAndPos(getDb());

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">
          Orders &amp; Mock Payments
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Separate Buyer POs and Sales Orders, partial payment tracking, delivery handoff, and automatic renewal/expansion tasks.
        </p>
      </header>
      <OrdersClient
        buyerPos={data.buyerPos}
        salesOrders={data.salesOrders}
        csrfToken={session.csrfToken}
      />
    </div>
  );
}
