import type { Database } from "@/db";
import { auditEvents } from "@/db/schema";

export type AuditActorType = "user" | "system" | "agent";

export interface AuditEventInput {
  actorType: AuditActorType;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, unknown> | null;
}

export interface AuditRepository {
  insert(input: AuditEventInput): Promise<void>;
}

export function createAuditRepository(db: Database): AuditRepository {
  return {
    async insert(input) {
      await db.insert(auditEvents).values({
        actorType: input.actorType,
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        changes: input.changes ?? null,
      });
    },
  };
}

export function createAuditService(repo: AuditRepository) {
  return {
    async record(input: AuditEventInput): Promise<void> {
      await repo.insert(input);
    },
  };
}

export type AuditService = ReturnType<typeof createAuditService>;
