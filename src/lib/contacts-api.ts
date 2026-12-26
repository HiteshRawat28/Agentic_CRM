import { getDb } from "@/db";
import { jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  ContactError,
  createContactsService,
} from "@/server/modules/contacts/service";
import { MockApolloContactsProvider } from "@/server/modules/providers/mock-contacts";
import { MockHunterProvider } from "@/server/modules/providers/mock-hunter";

export function getContactsService() {
  const db = getDb();
  return createContactsService({
    db,
    audit: createAuditService(createAuditRepository(db)),
    contactProvider: new MockApolloContactsProvider(),
    emailVerifier: new MockHunterProvider(),
  });
}

export function handleContactRouteError(error: unknown) {
  if (error instanceof ContactError) {
    if (error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    return jsonError("VALIDATION_FAILED", error.message, 400);
  }
  console.error(
    "Contact route error:",
    error instanceof Error ? error.message : "unknown",
  );
  return jsonError("INTERNAL", "Unexpected contact error", 500);
}
