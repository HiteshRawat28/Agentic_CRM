import { getDb } from "@/db";
import { jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { MockExaProvider } from "@/server/modules/providers/mock-exa";
import { MockLlmProvider } from "@/server/modules/providers/mock-llm";
import {
  createResearchService,
  LeadError,
} from "@/server/modules/research/service";

export function getResearchService() {
  const db = getDb();
  return createResearchService({
    db,
    audit: createAuditService(createAuditRepository(db)),
    webResearch: new MockExaProvider(),
    llm: new MockLlmProvider(),
  });
}

export function handleLeadRouteError(error: unknown) {
  if (error instanceof LeadError) {
    if (error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    return jsonError("VALIDATION_FAILED", error.message, 400);
  }
  console.error(
    "Research/Lead route error:",
    error instanceof Error ? error.message : "unknown",
  );
  return jsonError("INTERNAL", "Unexpected lead intelligence error", 500);
}
