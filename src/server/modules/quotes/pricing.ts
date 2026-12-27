import type { QuoteLineSnapshot } from "@/db/schema";

export interface SampleCatalogueSeed {
  sku: string;
  name: string;
  description: string;
  unitLabel: string;
  unitPricePaise: number;
  maxDiscountPct: number;
  taxRatePct: number;
  isSample: true;
}

/**
 * Sample catalogue — visibly labelled "sample, not approved by OSWAR Teck".
 * All money is integer paise.
 */
export const SAMPLE_CATALOGUE_PRODUCTS: SampleCatalogueSeed[] = [
  {
    sku: "PDM-PLATFORM-YR",
    name: "OSWAR PdM Platform (Annual Plant License)",
    description: "Sample annual SaaS license per plant for predictive maintenance monitoring.",
    unitLabel: "plant/year",
    unitPricePaise: 30_000_000, // ₹3,00,000
    maxDiscountPct: 10,
    taxRatePct: 18,
    isSample: true,
  },
  {
    sku: "PDM-SENSOR-KIT",
    name: "Industrial Monitoring Node Kit (Sample)",
    description: "Sample hardware kit placeholder — actual specs confirmed by engineering.",
    unitLabel: "kit",
    unitPricePaise: 2_500_000, // ₹25,000
    maxDiscountPct: 15,
    taxRatePct: 18,
    isSample: true,
  },
  {
    sku: "PDM-ONBOARD",
    name: "Site Onboarding & Commissioning (Sample)",
    description: "Sample one-time onboarding service placeholder.",
    unitLabel: "site",
    unitPricePaise: 7_500_000, // ₹75,000
    maxDiscountPct: 5,
    taxRatePct: 18,
    isSample: true,
  },
];

export interface CatalogueLookupItem {
  sku: string;
  name: string;
  unitPricePaise: number;
  maxDiscountPct: number;
  taxRatePct: number;
}

export interface RequestedQuoteLine {
  sku: string;
  quantity: number;
  discountPct: number;
  // Note: any unitPricePaise supplied by a caller or LLM is intentionally IGNORED.
}

export interface CalculatedQuote {
  lineItems: QuoteLineSnapshot[];
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
  maxDiscountPctApplied: number;
  requiresDiscountApproval: boolean;
}

/**
 * Deterministic quote calculator. Unit prices & tax rates come strictly from
 * the catalogue map — callers and LLMs can never set prices.
 */
export function calculateQuoteTotals(
  requested: RequestedQuoteLine[],
  catalogue: Map<string, CatalogueLookupItem>,
): CalculatedQuote {
  if (requested.length === 0) {
    throw new Error("At least one line item is required.");
  }

  let subtotalPaise = 0;
  let discountPaise = 0;
  let taxPaise = 0;
  let maxDiscountPctApplied = 0;
  let requiresDiscountApproval = false;

  const lineItems: QuoteLineSnapshot[] = requested.map((req) => {
    const product = catalogue.get(req.sku);
    if (!product) {
      throw new Error(`Unknown catalogue SKU: ${req.sku}`);
    }
    const qty = Math.max(1, Math.floor(req.quantity));
    const discPct = Math.min(100, Math.max(0, Math.round(req.discountPct)));

    if (discPct > product.maxDiscountPct) {
      requiresDiscountApproval = true;
    }
    if (discPct > maxDiscountPctApplied) {
      maxDiscountPctApplied = discPct;
    }

    const lineSubtotal = product.unitPricePaise * qty;
    const lineDiscount = Math.round((lineSubtotal * discPct) / 100);
    const taxable = lineSubtotal - lineDiscount;
    const lineTax = Math.round((taxable * product.taxRatePct) / 100);
    const lineTotal = taxable + lineTax;

    subtotalPaise += lineSubtotal;
    discountPaise += lineDiscount;
    taxPaise += lineTax;

    return {
      sku: product.sku,
      name: product.name,
      quantity: qty,
      unitPricePaise: product.unitPricePaise,
      discountPct: discPct,
      maxDiscountPct: product.maxDiscountPct,
      taxRatePct: product.taxRatePct,
      lineSubtotalPaise: lineSubtotal,
      lineDiscountPaise: lineDiscount,
      lineTaxPaise: lineTax,
      lineTotalPaise: lineTotal,
    };
  });

  return {
    lineItems,
    subtotalPaise,
    discountPaise,
    taxPaise,
    totalPaise: subtotalPaise - discountPaise + taxPaise,
    maxDiscountPctApplied,
    requiresDiscountApproval,
  };
}

export function computePaymentStatus(
  paidPaise: number,
  totalPaise: number,
): "unpaid" | "partially_paid" | "paid" {
  if (paidPaise <= 0) return "unpaid";
  if (paidPaise < totalPaise) return "partially_paid";
  return "paid";
}
