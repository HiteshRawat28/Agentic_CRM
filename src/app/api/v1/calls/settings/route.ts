import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { callSettingsUpdateSchema } from "@/lib/schemas/calls";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { DEFAULT_ASHA_SYSTEM_PROMPT } from "@/server/modules/calls/config";
import {
  getVoiceAgentSettings,
  updateVoiceAgentSettings,
} from "@/server/modules/calls/settings";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const settings = await getVoiceAgentSettings(getDb());
    return jsonData(settings);
  } catch (error) {
    console.error(
      "Get voice settings error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError("INTERNAL", "Failed to load voice agent settings", 500);
  }
}

export async function PUT(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = callSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid settings payload",
      400,
    );
  }

  const nextPrompt = parsed.data.reset
    ? DEFAULT_ASHA_SYSTEM_PROMPT
    : parsed.data.systemPrompt!;

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const saved = await updateVoiceAgentSettings(db, audit, {
      systemPrompt: nextPrompt,
      actorId: auth.session.user.id,
    });
    return jsonData(saved);
  } catch (error) {
    console.error(
      "Update voice settings error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError("INTERNAL", "Failed to save voice agent settings", 500);
  }
}
