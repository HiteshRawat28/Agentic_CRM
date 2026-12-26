import { z } from "zod";

export const reviewReasonSchema = z
  .string()
  .trim()
  .min(3, "A reason of at least 3 characters is required")
  .max(500, "Reason must be at most 500 characters");

export const reviewEvidenceSchema = z.object({
  reviewStatus: z.enum(["accepted", "rejected"]),
  reason: reviewReasonSchema,
});

export const rejectDuplicateSchema = z.object({
  reason: reviewReasonSchema,
});

export const overrideStatusSchema = z.enum([
  "qualified",
  "needs_review",
  "not_fit",
  "incomplete",
]);

export const setLeadOverrideSchema = z.object({
  status: overrideStatusSchema,
  reason: reviewReasonSchema,
});

export const clearLeadOverrideSchema = z.object({
  reason: reviewReasonSchema,
});
