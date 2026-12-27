import crypto from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  buyerPos,
  catalogueProducts,
  payments,
  quotes,
  quoteVersions,
  salesOrders,
} from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import {
  generateChatToken,
  hashChatToken,
} from "@/server/modules/conversations/guards";
import { createActivity, createTaskRecord } from "@/server/modules/core/service";
import {
  calculateQuoteTotals,
  computePaymentStatus,
  type RequestedQuoteLine,
} from "./pricing";

export class QuoteError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "VALIDATION_FAILED"
      | "DISCOUNT_APPROVAL_REQUIRED"
      | "OUTDATED_VERSION"
      | "EXPIRED_VERSION"
      | "INVALID_STATE"
      | "CONFLICT",
    message: string,
  ) {
    super(message);
    this.name = "QuoteError";
  }
}

export async function listCatalogueProducts(db: Database) {
  return db
    .select()
    .from(catalogueProducts)
    .where(eq(catalogueProducts.isActive, true))
    .orderBy(catalogueProducts.sku);
}

async function loadCatalogueMap(db: Database) {
  const rows = await listCatalogueProducts(db);
  return new Map(rows.map((p) => [p.sku, p]));
}

export async function createQuoteWithVersion(
  db: Database,
  audit: AuditService,
  input: {
    accountId: string;
    opportunityId?: string | null;
    validDays: number;
    notes?: string | null;
    lines: RequestedQuoteLine[];
    validUntilOverride?: Date;
    actorId: string;
  },
) {
  const catalogue = await loadCatalogueMap(db);
  const calc = calculateQuoteTotals(input.lines, catalogue);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(quotes);
  const seq = (countRow?.count ?? 0) + 1;
  const quoteNumber = `QT-${new Date().getUTCFullYear()}-${String(seq).padStart(4, "0")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

  const validUntil =
    input.validUntilOverride ??
    new Date(Date.now() + input.validDays * 24 * 60 * 60 * 1000);
  const status = calc.requiresDiscountApproval
    ? "pending_discount_approval"
    : "draft";

  const created = await db.transaction(async (tx) => {
    const [q] = await tx
      .insert(quotes)
      .values({
        accountId: input.accountId,
        opportunityId: input.opportunityId ?? null,
        quoteNumber,
        currentVersion: 1,
        status,
        createdBy: input.actorId,
      })
      .returning();

    const [v] = await tx
      .insert(quoteVersions)
      .values({
        quoteId: q!.id,
        versionNumber: 1,
        lineItems: calc.lineItems,
        subtotalPaise: calc.subtotalPaise,
        discountPaise: calc.discountPaise,
        taxPaise: calc.taxPaise,
        totalPaise: calc.totalPaise,
        maxDiscountPctApplied: calc.maxDiscountPctApplied,
        requiresDiscountApproval: calc.requiresDiscountApproval,
        discountApprovalStatus: calc.requiresDiscountApproval
          ? "pending_approval"
          : "not_required",
        validUntil,
        notes: input.notes?.trim() || null,
        isSample: true,
      })
      .returning();

    return { quote: q!, version: v! };
  });

  if (calc.requiresDiscountApproval) {
    await createTaskRecord(db, audit, {
      accountId: input.accountId,
      opportunityId: input.opportunityId ?? null,
      taskType: "approval",
      title: `Discount approval needed: ${quoteNumber} v1 (${calc.maxDiscountPctApplied}%)`,
      description: "Over-limit discount requires human approval before buyer review.",
      dueAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
      idempotencyKey: `disc_approval_${created.version.id}`,
      actorId: input.actorId,
    });
  }

  await createActivity(db, {
    accountId: input.accountId,
    opportunityId: input.opportunityId ?? null,
    type: "quote",
    direction: "internal",
    summary: `Quote created (sample pricing): ${quoteNumber} v1`,
    body: calc.requiresDiscountApproval
      ? `Waiting for discount approval (${calc.maxDiscountPctApplied}% applied).`
      : `Total paise: ${calc.totalPaise}.`,
    metadata: { quoteId: created.quote.id, versionNumber: 1 },
    actorType: "user",
    actorId: input.actorId,
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "quote.created",
    entityType: "quote",
    entityId: created.quote.id,
    changes: {
      quoteNumber,
      totalPaise: calc.totalPaise,
      requiresDiscountApproval: calc.requiresDiscountApproval,
    },
  });

  return created;
}

export async function createRevisedQuoteVersion(
  db: Database,
  audit: AuditService,
  input: {
    quoteId: string;
    validDays: number;
    notes?: string | null;
    lines: RequestedQuoteLine[];
    actorId: string;
  },
) {
  const catalogue = await loadCatalogueMap(db);
  const calc = calculateQuoteTotals(input.lines, catalogue);
  const validUntil = new Date(
    Date.now() + input.validDays * 24 * 60 * 60 * 1000,
  );
  const nextStatus = calc.requiresDiscountApproval
    ? "pending_discount_approval"
    : "draft";

  const revised = await db.transaction(async (tx) => {
    const [q] = await tx
      .select()
      .from(quotes)
      .where(eq(quotes.id, input.quoteId))
      .limit(1);
    if (!q) throw new QuoteError("NOT_FOUND", "Quote not found.");

    const nextVer = q.currentVersion + 1;
    const [v] = await tx
      .insert(quoteVersions)
      .values({
        quoteId: q.id,
        versionNumber: nextVer,
        lineItems: calc.lineItems,
        subtotalPaise: calc.subtotalPaise,
        discountPaise: calc.discountPaise,
        taxPaise: calc.taxPaise,
        totalPaise: calc.totalPaise,
        maxDiscountPctApplied: calc.maxDiscountPctApplied,
        requiresDiscountApproval: calc.requiresDiscountApproval,
        discountApprovalStatus: calc.requiresDiscountApproval
          ? "pending_approval"
          : "not_required",
        validUntil,
        notes: input.notes?.trim() || null,
        isSample: true,
      })
      .returning();

    await tx
      .update(quotes)
      .set({
        currentVersion: nextVer,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(quotes.id, q.id));

    return { quote: q, version: v!, nextVer };
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "quote.revised",
    entityType: "quote",
    entityId: revised.quote.id,
    changes: { versionNumber: revised.nextVer, totalPaise: calc.totalPaise },
  });

  return revised.version;
}

export async function reviewQuoteDiscount(
  db: Database,
  audit: AuditService,
  input: {
    quoteId: string;
    decision: "approve" | "reject";
    actorId: string;
  },
) {
  const [q] = await db
    .select()
    .from(quotes)
    .where(eq(quotes.id, input.quoteId))
    .limit(1);
  if (!q) throw new QuoteError("NOT_FOUND", "Quote not found.");

  const [v] = await db
    .select()
    .from(quoteVersions)
    .where(
      and(
        eq(quoteVersions.quoteId, q.id),
        eq(quoteVersions.versionNumber, q.currentVersion),
      ),
    )
    .limit(1);
  if (!v || v.discountApprovalStatus !== "pending_approval") {
    throw new QuoteError(
      "INVALID_STATE",
      "Current quote version is not awaiting discount approval.",
    );
  }

  const now = new Date();
  const approved = input.decision === "approve";
  await db
    .update(quoteVersions)
    .set({
      discountApprovalStatus: approved ? "approved" : "rejected",
      discountApprovedBy: input.actorId,
      discountApprovedAt: now,
      updatedAt: now,
    })
    .where(eq(quoteVersions.id, v.id));

  await db
    .update(quotes)
    .set({ status: approved ? "draft" : "rejected", updatedAt: now })
    .where(eq(quotes.id, q.id));

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: approved ? "quote.discount_approved" : "quote.discount_rejected",
    entityType: "quote",
    entityId: q.id,
    changes: { versionNumber: v.versionNumber },
  });

  return { ok: true, discountApprovalStatus: approved ? "approved" : "rejected" };
}

export async function issueBuyerReviewLink(
  db: Database,
  audit: AuditService,
  input: { quoteId: string; actorId: string },
) {
  const [q] = await db
    .select()
    .from(quotes)
    .where(eq(quotes.id, input.quoteId))
    .limit(1);
  if (!q) throw new QuoteError("NOT_FOUND", "Quote not found.");

  const [v] = await db
    .select()
    .from(quoteVersions)
    .where(
      and(
        eq(quoteVersions.quoteId, q.id),
        eq(quoteVersions.versionNumber, q.currentVersion),
      ),
    )
    .limit(1);
  if (!v) throw new QuoteError("NOT_FOUND", "Quote version not found.");

  if (v.discountApprovalStatus === "pending_approval") {
    throw new QuoteError(
      "DISCOUNT_APPROVAL_REQUIRED",
      "Approve the over-limit discount before sharing this quote with the buyer.",
    );
  }
  if (v.discountApprovalStatus === "rejected") {
    throw new QuoteError(
      "INVALID_STATE",
      "This version's discount was rejected. Create a revised version first.",
    );
  }

  const rawToken = generateChatToken();
  const tokenHash = hashChatToken(rawToken);
  await db
    .update(quoteVersions)
    .set({ buyerTokenHash: tokenHash, updatedAt: new Date() })
    .where(eq(quoteVersions.id, v.id));

  await db
    .update(quotes)
    .set({ status: "sent_mock", updatedAt: new Date() })
    .where(eq(quotes.id, q.id));

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "quote.buyer_link_issued",
    entityType: "quote",
    entityId: q.id,
    changes: { versionNumber: v.versionNumber },
  });

  return {
    token: rawToken,
    path: `/q/${rawToken}`,
    versionNumber: v.versionNumber,
    validUntil: v.validUntil.toISOString(),
  };
}

/**
 * Public buyer quote view — exposes ONLY this single quote version (zero other CRM data).
 */
export async function getPublicQuoteByToken(db: Database, rawToken: string) {
  if (!rawToken || rawToken.length < 16) return null;
  const hash = hashChatToken(rawToken);
  const [row] = await db
    .select({
      quoteNumber: quotes.quoteNumber,
      currentVersion: quotes.currentVersion,
      accountName: accounts.displayName,
      versionNumber: quoteVersions.versionNumber,
      lineItems: quoteVersions.lineItems,
      subtotalPaise: quoteVersions.subtotalPaise,
      discountPaise: quoteVersions.discountPaise,
      taxPaise: quoteVersions.taxPaise,
      totalPaise: quoteVersions.totalPaise,
      validUntil: quoteVersions.validUntil,
      discountApprovalStatus: quoteVersions.discountApprovalStatus,
      buyerDecision: quoteVersions.buyerDecision,
      buyerDecisionNote: quoteVersions.buyerDecisionNote,
      notes: quoteVersions.notes,
      isSample: quoteVersions.isSample,
    })
    .from(quoteVersions)
    .innerJoin(quotes, eq(quoteVersions.quoteId, quotes.id))
    .innerJoin(accounts, eq(quotes.accountId, accounts.id))
    .where(eq(quoteVersions.buyerTokenHash, hash))
    .limit(1);

  if (!row) return null;
  const isCurrentVersion = row.versionNumber === row.currentVersion;
  const isExpired = row.validUntil.getTime() < Date.now();
  const canAct =
    isCurrentVersion &&
    !isExpired &&
    row.discountApprovalStatus !== "pending_approval" &&
    row.discountApprovalStatus !== "rejected" &&
    row.buyerDecision === null;

  return {
    ...row,
    validUntil: row.validUntil.toISOString(),
    isCurrentVersion,
    isExpired,
    canAct,
  };
}

export async function submitBuyerQuoteDecision(
  db: Database,
  audit: AuditService,
  input: {
    rawToken: string;
    decision: "accepted" | "rejected" | "changes_requested";
    note?: string | null;
  },
) {
  const hash = hashChatToken(input.rawToken);
  const [v] = await db
    .select()
    .from(quoteVersions)
    .where(eq(quoteVersions.buyerTokenHash, hash))
    .limit(1);
  if (!v) throw new QuoteError("NOT_FOUND", "Quote link not found.");

  const [q] = await db
    .select()
    .from(quotes)
    .where(eq(quotes.id, v.quoteId))
    .limit(1);
  if (!q) throw new QuoteError("NOT_FOUND", "Quote not found.");

  if (v.versionNumber !== q.currentVersion) {
    throw new QuoteError(
      "OUTDATED_VERSION",
      `Version v${v.versionNumber} is outdated (latest is v${q.currentVersion}). Request the latest link.`,
    );
  }
  if (v.validUntil.getTime() < Date.now()) {
    throw new QuoteError(
      "EXPIRED_VERSION",
      "This quote version has expired and cannot be accepted.",
    );
  }
  if (v.discountApprovalStatus === "pending_approval") {
    throw new QuoteError(
      "DISCOUNT_APPROVAL_REQUIRED",
      "This quote is still awaiting internal discount approval.",
    );
  }
  if (v.buyerDecision !== null) {
    throw new QuoteError("INVALID_STATE", "A decision has already been recorded for this version.");
  }

  const now = new Date();
  await db
    .update(quoteVersions)
    .set({
      buyerDecision: input.decision,
      buyerDecisionNote: input.note?.trim() || null,
      buyerDecidedAt: now,
      updatedAt: now,
    })
    .where(eq(quoteVersions.id, v.id));

  await db
    .update(quotes)
    .set({ status: input.decision, updatedAt: now })
    .where(eq(quotes.id, q.id));

  await createActivity(db, {
    accountId: q.accountId,
    opportunityId: q.opportunityId,
    type: "quote",
    direction: "inbound",
    summary: `Buyer ${input.decision.replaceAll("_", " ")} quote ${q.quoteNumber} v${v.versionNumber}`,
    body: input.note?.trim() || null,
    metadata: { quoteId: q.id, versionNumber: v.versionNumber },
    actorType: "system",
  });

  await audit.record({
    actorType: "system",
    action: `quote.buyer_${input.decision}`,
    entityType: "quote",
    entityId: q.id,
    changes: { versionNumber: v.versionNumber, note: input.note?.trim() ?? null },
  });

  return { ok: true, decision: input.decision };
}

export async function listQuotes(db: Database) {
  const rows = await db
    .select({
      id: quotes.id,
      quoteNumber: quotes.quoteNumber,
      accountId: quotes.accountId,
      accountName: accounts.displayName,
      currentVersion: quotes.currentVersion,
      status: quotes.status,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .innerJoin(accounts, eq(quotes.accountId, accounts.id))
    .orderBy(desc(quotes.createdAt))
    .limit(100);

  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function getQuoteDetail(db: Database, quoteId: string) {
  const [q] = await db
    .select({
      id: quotes.id,
      quoteNumber: quotes.quoteNumber,
      accountId: quotes.accountId,
      accountName: accounts.displayName,
      opportunityId: quotes.opportunityId,
      currentVersion: quotes.currentVersion,
      status: quotes.status,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .innerJoin(accounts, eq(quotes.accountId, accounts.id))
    .where(eq(quotes.id, quoteId))
    .limit(1);
  if (!q) return null;

  const versions = await db
    .select()
    .from(quoteVersions)
    .where(eq(quoteVersions.quoteId, q.id))
    .orderBy(desc(quoteVersions.versionNumber));

  return {
    quote: { ...q, createdAt: q.createdAt.toISOString() },
    versions: versions.map((v) => ({
      ...v,
      validUntil: v.validUntil.toISOString(),
      discountApprovedAt: v.discountApprovedAt?.toISOString() ?? null,
      buyerDecidedAt: v.buyerDecidedAt?.toISOString() ?? null,
      createdAt: v.createdAt.toISOString(),
      updatedAt: v.updatedAt.toISOString(),
      hasBuyerLink: Boolean(v.buyerTokenHash),
    })),
  };
}

export async function recordBuyerPo(
  db: Database,
  audit: AuditService,
  input: {
    quoteId: string;
    quoteVersionId: string;
    poNumber: string;
    amountPaise: number;
    notes?: string | null;
    actorId: string;
  },
) {
  const [q] = await db.select().from(quotes).where(eq(quotes.id, input.quoteId)).limit(1);
  if (!q) throw new QuoteError("NOT_FOUND", "Quote not found.");

  const [po] = await db
    .insert(buyerPos)
    .values({
      accountId: q.accountId,
      quoteId: q.id,
      quoteVersionId: input.quoteVersionId,
      poNumber: input.poNumber.trim(),
      amountPaise: input.amountPaise,
      status: "received",
      notes: input.notes?.trim() || null,
    })
    .returning();

  await createActivity(db, {
    accountId: q.accountId,
    opportunityId: q.opportunityId,
    type: "order",
    direction: "inbound",
    summary: `Buyer PO recorded: ${input.poNumber.trim()}`,
    metadata: { buyerPoId: po!.id, quoteId: q.id },
    actorType: "user",
    actorId: input.actorId,
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "buyer_po.recorded",
    entityType: "buyer_po",
    entityId: po!.id,
    changes: { poNumber: input.poNumber.trim(), amountPaise: input.amountPaise },
  });

  return po!;
}

export async function createSalesOrderFromQuote(
  db: Database,
  audit: AuditService,
  input: {
    quoteId: string;
    quoteVersionId: string;
    buyerPoId?: string | null;
    actorId: string;
  },
) {
  const [q] = await db.select().from(quotes).where(eq(quotes.id, input.quoteId)).limit(1);
  if (!q) throw new QuoteError("NOT_FOUND", "Quote not found.");

  const [v] = await db
    .select()
    .from(quoteVersions)
    .where(and(eq(quoteVersions.id, input.quoteVersionId), eq(quoteVersions.quoteId, q.id)))
    .limit(1);
  if (!v) throw new QuoteError("NOT_FOUND", "Quote version not found.");
  if (v.discountApprovalStatus === "pending_approval") {
    throw new QuoteError(
      "DISCOUNT_APPROVAL_REQUIRED",
      "Cannot create sales order while discount approval is pending.",
    );
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(salesOrders);
  const orderNumber = `SO-${new Date().getUTCFullYear()}-${String((countRow?.count ?? 0) + 1).padStart(4, "0")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

  const [order] = await db
    .insert(salesOrders)
    .values({
      accountId: q.accountId,
      opportunityId: q.opportunityId,
      quoteId: q.id,
      quoteVersionId: v.id,
      buyerPoId: input.buyerPoId ?? null,
      orderNumber,
      totalPaise: v.totalPaise,
      paidPaise: 0,
      paymentStatus: "unpaid",
      deliveryStatus: "pending_handoff",
    })
    .returning();

  await createActivity(db, {
    accountId: q.accountId,
    opportunityId: q.opportunityId,
    type: "order",
    direction: "internal",
    summary: `Sales order created: ${orderNumber}`,
    metadata: { salesOrderId: order!.id, buyerPoId: input.buyerPoId ?? null },
    actorType: "user",
    actorId: input.actorId,
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "sales_order.created",
    entityType: "sales_order",
    entityId: order!.id,
    changes: { orderNumber, totalPaise: v.totalPaise },
  });

  return order!;
}

export async function recordMockPayment(
  db: Database,
  audit: AuditService,
  input: {
    salesOrderId: string;
    amountPaise: number;
    method: "mock_neft" | "mock_upi" | "mock_card";
    reference: string;
    idempotencyKey?: string;
    actorId: string;
  },
) {
  const idem = input.idempotencyKey?.trim() || `pay_${input.salesOrderId}_${crypto.randomUUID()}`;

  const result = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(salesOrders)
      .where(eq(salesOrders.id, input.salesOrderId))
      .limit(1);
    if (!order) throw new QuoteError("NOT_FOUND", "Sales order not found.");

    const [existing] = await tx
      .select()
      .from(payments)
      .where(eq(payments.idempotencyKey, idem))
      .limit(1);
    if (existing) {
      return { duplicate: true, order, payment: existing };
    }

    const [pay] = await tx
      .insert(payments)
      .values({
        salesOrderId: order.id,
        amountPaise: input.amountPaise,
        method: input.method,
        status: "mock_succeeded",
        reference: input.reference.trim(),
        idempotencyKey: idem,
        isMock: true,
      })
      .returning();

    const nextPaid = order.paidPaise + input.amountPaise;
    const nextStatus = computePaymentStatus(nextPaid, order.totalPaise);

    const [updatedOrder] = await tx
      .update(salesOrders)
      .set({
        paidPaise: nextPaid,
        paymentStatus: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(salesOrders.id, order.id))
      .returning();

    return { duplicate: false, order: updatedOrder!, payment: pay! };
  });

  if (!result.duplicate) {
    await createActivity(db, {
      accountId: result.order.accountId,
      opportunityId: result.order.opportunityId,
      type: "payment",
      direction: "inbound",
      summary: `Mock payment recorded (${result.order.paymentStatus}): ${result.order.orderNumber}`,
      body: `Paid paise: ${input.amountPaise}. Ref: ${input.reference.trim()}.`,
      metadata: { salesOrderId: result.order.id, paymentId: result.payment.id, isMock: true },
      actorType: "user",
      actorId: input.actorId,
    });

    await audit.record({
      actorType: "user",
      actorId: input.actorId,
      action: "payment.mock_recorded",
      entityType: "sales_order",
      entityId: result.order.id,
      changes: {
        amountPaise: input.amountPaise,
        paidPaise: result.order.paidPaise,
        paymentStatus: result.order.paymentStatus,
      },
    });
  }

  return result;
}

export async function handoffOrderToDelivery(
  db: Database,
  audit: AuditService,
  input: { salesOrderId: string; actorId: string },
) {
  const [order] = await db
    .select()
    .from(salesOrders)
    .where(eq(salesOrders.id, input.salesOrderId))
    .limit(1);
  if (!order) throw new QuoteError("NOT_FOUND", "Sales order not found.");

  const now = new Date();
  const renewalDue = new Date(now.getTime() + 330 * 24 * 60 * 60 * 1000);
  const expansionDue = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  await db
    .update(salesOrders)
    .set({
      deliveryStatus: "handed_off",
      handedOffAt: now,
      renewalDueAt: renewalDue,
      updatedAt: now,
    })
    .where(eq(salesOrders.id, order.id));

  await createTaskRecord(db, audit, {
    accountId: order.accountId,
    opportunityId: order.opportunityId,
    taskType: "expansion",
    title: `Expansion check-in: ${order.orderNumber}`,
    description: "90-day post-handoff expansion review for additional plants/lines.",
    dueAt: expansionDue,
    idempotencyKey: `expansion_${order.id}`,
    actorId: input.actorId,
  });

  await createTaskRecord(db, audit, {
    accountId: order.accountId,
    opportunityId: order.opportunityId,
    taskType: "renewal",
    title: `Renewal review: ${order.orderNumber}`,
    description: "Annual contract renewal check 30 days ahead of expiry.",
    dueAt: renewalDue,
    idempotencyKey: `renewal_${order.id}`,
    actorId: input.actorId,
  });

  await createActivity(db, {
    accountId: order.accountId,
    opportunityId: order.opportunityId,
    type: "order",
    direction: "internal",
    summary: `Order handed off to delivery: ${order.orderNumber}`,
    body: "Created expansion (+90d) and renewal (+330d) tasks.",
    actorType: "user",
    actorId: input.actorId,
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "sales_order.handed_off",
    entityType: "sales_order",
    entityId: order.id,
    changes: { renewalDueAt: renewalDue.toISOString() },
  });

  return { ok: true, deliveryStatus: "handed_off", renewalDueAt: renewalDue.toISOString() };
}

export async function listOrdersAndPos(db: Database) {
  const [pos, orders, payRows] = await Promise.all([
    db
      .select({
        id: buyerPos.id,
        accountId: buyerPos.accountId,
        accountName: accounts.displayName,
        quoteId: buyerPos.quoteId,
        poNumber: buyerPos.poNumber,
        amountPaise: buyerPos.amountPaise,
        status: buyerPos.status,
        receivedAt: buyerPos.receivedAt,
      })
      .from(buyerPos)
      .innerJoin(accounts, eq(buyerPos.accountId, accounts.id))
      .orderBy(desc(buyerPos.receivedAt))
      .limit(100),
    db
      .select({
        id: salesOrders.id,
        accountId: salesOrders.accountId,
        accountName: accounts.displayName,
        quoteId: salesOrders.quoteId,
        buyerPoId: salesOrders.buyerPoId,
        orderNumber: salesOrders.orderNumber,
        totalPaise: salesOrders.totalPaise,
        paidPaise: salesOrders.paidPaise,
        paymentStatus: salesOrders.paymentStatus,
        deliveryStatus: salesOrders.deliveryStatus,
        renewalDueAt: salesOrders.renewalDueAt,
        createdAt: salesOrders.createdAt,
      })
      .from(salesOrders)
      .innerJoin(accounts, eq(salesOrders.accountId, accounts.id))
      .orderBy(desc(salesOrders.createdAt))
      .limit(100),
    db
      .select()
      .from(payments)
      .orderBy(desc(payments.paidAt))
      .limit(200),
  ]);

  return {
    buyerPos: pos.map((p) => ({ ...p, receivedAt: p.receivedAt.toISOString() })),
    salesOrders: orders.map((o) => ({
      ...o,
      remainingPaise: Math.max(0, o.totalPaise - o.paidPaise),
      renewalDueAt: o.renewalDueAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
    })),
    payments: payRows.map((p) => ({ ...p, paidAt: p.paidAt.toISOString() })),
  };
}
