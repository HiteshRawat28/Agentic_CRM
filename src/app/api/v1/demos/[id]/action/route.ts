import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { demoActionSchema } from "@/lib/schemas/demos";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  DemoError,
  rescheduleDemoSlot,
  updateDemoStatus,
} from "@/server/modules/demos/calendar";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const bookingId = parseCampaignId(id);
  if (!bookingId) return jsonError("VALIDATION_FAILED", "Invalid booking id", 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = demoActionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid demo action",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    if (parsed.data.action === "reschedule") {
      const moved = await rescheduleDemoSlot(db, audit, {
        bookingId,
        newHostKey: parsed.data.newHostKey,
        newSlotStartUtc: new Date(parsed.data.newSlotStartUtc),
        actorId: auth.session.user.id,
      });
      return jsonData(moved);
    }

    const updated = await updateDemoStatus(db, audit, {
      bookingId,
      action: parsed.data.action,
      actorId: auth.session.user.id,
    });
    return jsonData(updated);
  } catch (error) {
    if (error instanceof DemoError) {
      const status =
        error.code === "SLOT_TAKEN" || error.code === "INVALID_STATE"
          ? 409
          : error.code === "NOT_FOUND"
            ? 404
            : 400;
      return jsonError(
        error.code === "SLOT_TAKEN" ? "CONFLICT" : error.code === "INVALID_STATE" ? "INVALID_STATE" : error.code,
        error.message,
        status,
      );
    }
    console.error("Demo action error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to update demo", 500);
  }
}
