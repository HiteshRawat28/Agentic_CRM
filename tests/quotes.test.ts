import { describe, expect, it } from "vitest";
import {
  calculateQuoteTotals,
  computePaymentStatus,
  SAMPLE_CATALOGUE_PRODUCTS,
} from "@/server/modules/quotes/pricing";
import { buildQuotePdfBuffer } from "@/server/modules/quotes/pdf";
import { quoteLineInputSchema } from "@/lib/schemas/quotes";

describe("M4 quotes pricing, PDF generation & partial payments", () => {
  const cat = new Map(SAMPLE_CATALOGUE_PRODUCTS.map((p) => [p.sku, p]));

  it("ignores any attempted caller/model price override and computes integer paise deterministically", () => {
    const parsed = quoteLineInputSchema.parse({
      sku: "PDM-PLATFORM-YR",
      quantity: 2,
      discountPct: 5,
      unitPricePaise: 100, // stripped by Zod schema!
    });
    expect("unitPricePaise" in parsed).toBe(false);

    const calc = calculateQuoteTotals([parsed], cat);
    // 2 * ₹3,00,000 = ₹6,00,000 = 60,000,000 paise
    expect(calc.subtotalPaise).toBe(60_000_000);
    // 5% discount = 3,000,000 paise
    expect(calc.discountPaise).toBe(3_000_000);
    // 18% GST on 57,000,000 = 10,260,000 paise
    expect(calc.taxPaise).toBe(10_260_000);
    expect(calc.totalPaise).toBe(67_260_000);
    expect(calc.requiresDiscountApproval).toBe(false);
  });

  it("flags over-limit discounts for approval", () => {
    const calc = calculateQuoteTotals(
      [{ sku: "PDM-ONBOARD", quantity: 1, discountPct: 15 }], // max is 5%
      cat,
    );
    expect(calc.requiresDiscountApproval).toBe(true);
    expect(calc.maxDiscountPctApplied).toBe(15);
  });

  it("computes unpaid, partially_paid, and paid accurately", () => {
    expect(computePaymentStatus(0, 100_000)).toBe("unpaid");
    expect(computePaymentStatus(40_000, 100_000)).toBe("partially_paid");
    expect(computePaymentStatus(100_000, 100_000)).toBe("paid");
    expect(computePaymentStatus(120_000, 100_000)).toBe("paid");
  });

  it("generates a valid PDF 1.4 buffer on request with sample label", () => {
    const calc = calculateQuoteTotals(
      [{ sku: "PDM-SENSOR-KIT", quantity: 4, discountPct: 0 }],
      cat,
    );
    const pdf = buildQuotePdfBuffer({
      quoteNumber: "QT-2026-0001",
      versionNumber: 1,
      accountName: "Aravali Ispat",
      status: "draft",
      validUntilIst: "10 Jan 2027, 11:00 am",
      lineItems: calc.lineItems,
      subtotalPaise: calc.subtotalPaise,
      discountPaise: calc.discountPaise,
      taxPaise: calc.taxPaise,
      totalPaise: calc.totalPaise,
    });
    const text = pdf.toString("utf8");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("SAMPLE, NOT APPROVED BY OSWAR TECK");
    expect(text).toContain("QT-2026-0001");
    expect(text.trim().endsWith("%%EOF")).toBe(true);
  });
});
