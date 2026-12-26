import { z } from "zod";
import { getDb } from "@/db";
import { CSRF_HEADER_NAME, getCurrentSession } from "@/lib/auth-session";
import { jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { verifyCsrfToken, type AuthSession } from "@/server/modules/auth/service";
import {
  CampaignError,
  createCampaignService,
} from "@/server/modules/campaigns/service";
import { MockApolloProvider } from "@/server/modules/providers/mock-apollo";
import { getContactsService } from "./contacts-api";
import { getResearchService } from "./research-api";

const uuidSchema = z.uuid();

export function getCampaignService() {
  const db = getDb();
  return createCampaignService({
    db,
    audit: createAuditService(createAuditRepository(db)),
    provider: new MockApolloProvider(),
    research: getResearchService(),
    contacts: getContactsService(),
  });
}

export async function requireSession(
  request: Request,
  options?: { requireCsrf?: boolean },
): Promise<{ session: AuthSession } | { response: Response }> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      response: jsonError("UNAUTHENTICATED", "Sign in required", 401),
    };
  }

  if (options?.requireCsrf) {
    const csrf = request.headers.get(CSRF_HEADER_NAME);
    if (!verifyCsrfToken(session.csrfToken, csrf)) {
      return {
        response: jsonError("FORBIDDEN", "Missing or invalid CSRF token", 403),
      };
    }
  }

  return { session };
}

export function parseCampaignId(rawId: string): string | null {
  return uuidSchema.safeParse(rawId).success ? rawId : null;
}

export function handleCampaignRouteError(error: unknown) {
  if (error instanceof CampaignError) {
    if (error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    if (error.code === "INVALID_STATE") {
      return jsonError("INVALID_STATE", error.message, 409);
    }
    return jsonError("VALIDATION_FAILED", error.message, 400);
  }
  console.error(
    "Campaign route error:",
    error instanceof Error ? error.message : "unknown",
  );
  return jsonError("INTERNAL", "Unexpected campaign error", 500);
}
