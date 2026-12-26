import { getDb } from "@/db";
import { jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { createReviewService, ReviewError } from "@/server/modules/review/service";
import { getResearchService } from "./research-api";

export function getReviewService() {
  const db = getDb();
  return createReviewService({
    db,
    audit: createAuditService(createAuditRepository(db)),
    research: getResearchService(),
  });
}

export function handleReviewRouteError(error: unknown) {
  if (error instanceof ReviewError) {
    if (error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    if (error.code === "INVALID_STATE") {
      return jsonError("INVALID_STATE", error.message, 409);
    }
    return jsonError("VALIDATION_FAILED", error.message, 400);
  }
  console.error(
    "Review route error:",
    error instanceof Error ? error.message : "unknown",
  );
  return jsonError("INTERNAL", "Unexpected review error", 500);
}
