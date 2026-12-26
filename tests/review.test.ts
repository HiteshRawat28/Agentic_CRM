import { describe, expect, it } from "vitest";
import {
  clearLeadOverrideSchema,
  rejectDuplicateSchema,
  reviewEvidenceSchema,
  setLeadOverrideSchema,
} from "@/lib/schemas/review";

describe("review reason validation", () => {
  it("rejects empty or whitespace reasons for every review action", () => {
    expect(
      reviewEvidenceSchema.safeParse({ reviewStatus: "accepted", reason: "" })
        .success,
    ).toBe(false);
    expect(
      reviewEvidenceSchema.safeParse({
        reviewStatus: "rejected",
        reason: "   ",
      }).success,
    ).toBe(false);
    expect(rejectDuplicateSchema.safeParse({ reason: "no" }).success).toBe(
      false,
    );
    expect(
      setLeadOverrideSchema.safeParse({ status: "qualified", reason: "" })
        .success,
    ).toBe(false);
    expect(clearLeadOverrideSchema.safeParse({ reason: "  " }).success).toBe(
      false,
    );
  });

  it("accepts trimmed reasons across all review actions", () => {
    const ev = reviewEvidenceSchema.parse({
      reviewStatus: "rejected",
      reason: "  Third-party directory outdated  ",
    });
    expect(ev.reason).toBe("Third-party directory outdated");

    const dup = rejectDuplicateSchema.parse({
      reason: "Separate legal entity in Pune",
    });
    expect(dup.reason).toBe("Separate legal entity in Pune");

    const ov = setLeadOverrideSchema.parse({
      status: "qualified",
      reason: "Confirmed manufacturing plant during call",
    });
    expect(ov.status).toBe("qualified");
  });
});
