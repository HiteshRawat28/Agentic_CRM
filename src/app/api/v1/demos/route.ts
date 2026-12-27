import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { bookDemoSchema } from "@/lib/schemas/demos";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  bookDemoSlot,
  DemoError,
  getAvailableDemoSlots,
  listDemoBookings,
  SAMPLE_DEMO_HOSTS,
} from "@/server/modules/demos/calendar";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const db = getDb();
    const [bookings, slots] = await Promise.all([
      listDemoBookings(db),
      getAvailableDemoSlots(db),
    ]);
    return jsonData({ bookings, slots, hosts: SAMPLE_DEMO_HOSTS });
  } catch (error) {
    console.error("List demos error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load demos", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = bookDemoSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid booking payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const booking = await bookDemoSlot(db, audit, {
      accountId: parsed.data.accountId,
      opportunityId: parsed.data.opportunityId,
      hostKey: parsed.data.hostKey,
      slotStartUtc: new Date(parsed.data.slotStartUtc),
      meetingTitle: parsed.data.meetingTitle,
      notes: parsed.data.notes,
      actorId: auth.session.user.id,
    });
    return jsonData(booking, 201);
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
    console.error("Book demo error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to book demo", 500);
  }
}
