import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { createTaskSchema } from "@/lib/schemas/core";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { createTaskRecord, listTasks } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? undefined;

  try {
    const tasks = await listTasks(getDb(), { status });
    return jsonData({ tasks });
  } catch (error) {
    console.error("List tasks error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load tasks", 500);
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

  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid task payload",
      400,
    );
  }

  const dueDate = new Date(parsed.data.dueAt);
  if (Number.isNaN(dueDate.getTime())) {
    return jsonError("VALIDATION_FAILED", "Invalid dueAt date/time", 400);
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const created = await createTaskRecord(db, audit, {
      accountId: parsed.data.accountId,
      opportunityId: parsed.data.opportunityId,
      taskType: parsed.data.taskType,
      title: parsed.data.title,
      description: parsed.data.description,
      dueAt: dueDate,
      actorId: auth.session.user.id,
    });
    return jsonData(created, 201);
  } catch (error) {
    console.error("Create task error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to create task", 500);
  }
}
