import { z } from "zod";

// Note: unitPricePaise is intentionally NOT accepted in this schema!
export const quoteLineInputSchema = z.object({
  sku: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(1000),
  discountPct: z.number().min(0).max(100).default(0),
});

export const createQuoteSchema = z.object({
  accountId: z.uuid("Select an account"),
  opportunityId: z.uuid().optional().nullable(),
  validDays: z.number().int().min(1).max(90).default(14),
  notes: z.string().trim().max(1000).optional().nullable(),
  lines: z.array(quoteLineInputSchema).min(1, "Add at least one product"),
});

export const reviseQuoteSchema = z.object({
  validDays: z.number().int().min(1).max(90).default(14),
  notes: z.string().trim().max(1000).optional().nullable(),
  lines: z.array(quoteLineInputSchema).min(1, "Add at least one product"),
});

export const discountReviewSchema = z.object({
  decision: z.enum(["approve", "reject"]),
});

export const buyerDecisionSchema = z.object({
  decision: z.enum(["accepted", "rejected", "changes_requested"]),
  note: z.string().trim().max(1000).optional().nullable(),
});

export const createBuyerPoSchema = z.object({
  quoteId: z.uuid(),
  quoteVersionId: z.uuid(),
  poNumber: z.string().trim().min(2, "PO number is required").max(80),
  amountRupees: z.number().finite().min(0).max(500_000_000).optional(),
  amountPaise: z.number().int().min(0).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createSalesOrderSchema = z.object({
  quoteId: z.uuid(),
  quoteVersionId: z.uuid(),
  buyerPoId: z.uuid().optional().nullable(),
});

export const recordPaymentSchema = z.object({
  amountRupees: z.number().finite().positive().max(500_000_000).optional(),
  amountPaise: z.number().int().positive().optional(),
  method: z.enum(["mock_neft", "mock_upi", "mock_card"]).default("mock_neft"),
  reference: z.string().trim().min(2, "Enter a mock reference").max(100),
  idempotencyKey: z.string().trim().min(2).max(160).optional(),
});
