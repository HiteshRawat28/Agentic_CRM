import { getDb } from "@/db";
import { jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  createImportsService,
  ImportError,
} from "@/server/modules/imports/service";

export function getImportsService() {
  const db = getDb();
  return createImportsService({
    db,
    audit: createAuditService(createAuditRepository(db)),
  });
}

export function handleImportRouteError(error: unknown) {
  if (error instanceof ImportError) {
    if (error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    if (error.code === "INVALID_STATE") {
      return jsonError("INVALID_STATE", error.message, 409);
    }
    return jsonError("VALIDATION_FAILED", error.message, 400);
  }
  console.error(
    "Import route error:",
    error instanceof Error ? error.message : "unknown",
  );
  return jsonError("INTERNAL", "Unexpected import error", 500);
}
