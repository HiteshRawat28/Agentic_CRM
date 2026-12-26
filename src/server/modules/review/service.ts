import { and, desc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  evidence,
  facilities,
  leads,
  possibleDuplicates,
} from "@/db/schema";
import type { AuditService } from "../audit/service";
import type { ResearchService } from "../research/service";

export class ReviewError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "VALIDATION_FAILED" | "INVALID_STATE",
    message: string,
  ) {
    super(message);
    this.name = "ReviewError";
  }
}

export interface ReviewEvidenceItem {
  id: string;
  leadId: string | null;
  accountId: string;
  accountName: string;
  field: string;
  value: unknown;
  sourceType: string;
  sourceUrl: string | null;
  excerpt: string | null;
  directness: string;
  reviewStatus: string;
  retrievedAt: string;
}

export interface ReviewDuplicateItem {
  id: string;
  entityType: string;
  recordAId: string;
  recordAName: string;
  recordADomain: string | null;
  recordBId: string;
  recordBName: string;
  recordBDomain: string | null;
  similarity: number | null;
  signals: Record<string, unknown>;
  createdAt: string;
}

export interface ReviewLeadItem {
  id: string;
  accountId: string;
  accountName: string;
  industry: string;
  qualificationStatus: string;
  overrideStatus: string | null;
  overrideReason: string | null;
  priority: string;
}

export interface ReviewQueueData {
  conflictingEvidence: ReviewEvidenceItem[];
  leadsNeedsReview: ReviewLeadItem[];
  openDuplicates: ReviewDuplicateItem[];
}

export function createReviewService(deps: {
  db: Database;
  audit: AuditService;
  research: ResearchService;
}) {
  const { db, audit, research } = deps;

  return {
    async listReviewItems(): Promise<ReviewQueueData> {
      // 1. Conflicting evidence items.
      const evRows = await db
        .select({
          id: evidence.id,
          accountId: evidence.accountId,
          facilityId: evidence.facilityId,
          field: evidence.field,
          value: evidence.value,
          sourceType: evidence.sourceType,
          sourceUrl: evidence.sourceUrl,
          excerpt: evidence.excerpt,
          directness: evidence.directness,
          reviewStatus: evidence.reviewStatus,
          retrievedAt: evidence.retrievedAt,
        })
        .from(evidence)
        .where(eq(evidence.reviewStatus, "conflicting"))
        .orderBy(desc(evidence.updatedAt))
        .limit(100);

      const facilityIds = Array.from(
        new Set(evRows.map((e) => e.facilityId).filter(Boolean) as string[]),
      );
      const facilityAccountMap = new Map<string, string>();
      if (facilityIds.length > 0) {
        const facRows = await db
          .select({ id: facilities.id, accountId: facilities.accountId })
          .from(facilities)
          .where(inArray(facilities.id, facilityIds));
        for (const f of facRows) {
          facilityAccountMap.set(f.id, f.accountId);
        }
      }

      const evAccountIds = Array.from(
        new Set(
          evRows
            .map(
              (e) =>
                e.accountId ??
                (e.facilityId ? facilityAccountMap.get(e.facilityId) : null),
            )
            .filter(Boolean) as string[],
        ),
      );

      // 2. Open possible duplicates (accounts).
      const dupRows = await db
        .select()
        .from(possibleDuplicates)
        .where(
          and(
            eq(possibleDuplicates.status, "open"),
            eq(possibleDuplicates.entityType, "account"),
          ),
        )
        .orderBy(desc(possibleDuplicates.createdAt))
        .limit(100);

      const dupAccountIds = Array.from(
        new Set(dupRows.flatMap((d) => [d.recordAId, d.recordBId])),
      );

      const allAccIds = Array.from(new Set([...evAccountIds, ...dupAccountIds]));
      const accountMap = new Map<
        string,
        { id: string; displayName: string; domain: string | null }
      >();
      if (allAccIds.length > 0) {
        const accRows = await db
          .select({
            id: accounts.id,
            displayName: accounts.displayName,
            domain: accounts.domain,
          })
          .from(accounts)
          .where(inArray(accounts.id, allAccIds));
        for (const a of accRows) {
          accountMap.set(a.id, a);
        }
      }

      const leadByAccount = new Map<string, string>();
      if (evAccountIds.length > 0) {
        const lRows = await db
          .select({ id: leads.id, accountId: leads.accountId })
          .from(leads)
          .where(inArray(leads.accountId, evAccountIds));
        for (const l of lRows) {
          leadByAccount.set(l.accountId, l.id);
        }
      }

      const conflictingEvidence: ReviewEvidenceItem[] = evRows.map((e) => {
        const accId =
          e.accountId ??
          (e.facilityId ? facilityAccountMap.get(e.facilityId) : null) ??
          "";
        const acc = accountMap.get(accId);
        return {
          id: e.id,
          leadId: leadByAccount.get(accId) ?? null,
          accountId: accId,
          accountName: acc?.displayName ?? "Unknown company",
          field: e.field,
          value: e.value,
          sourceType: e.sourceType,
          sourceUrl: e.sourceUrl,
          excerpt: e.excerpt,
          directness: e.directness,
          reviewStatus: e.reviewStatus,
          retrievedAt: e.retrievedAt.toISOString(),
        };
      });

      const openDuplicates: ReviewDuplicateItem[] = dupRows.map((d) => {
        const a = accountMap.get(d.recordAId);
        const b = accountMap.get(d.recordBId);
        return {
          id: d.id,
          entityType: d.entityType,
          recordAId: d.recordAId,
          recordAName: a?.displayName ?? d.recordAId,
          recordADomain: a?.domain ?? null,
          recordBId: d.recordBId,
          recordBName: b?.displayName ?? d.recordBId,
          recordBDomain: b?.domain ?? null,
          similarity: d.similarity === null ? null : Number(d.similarity),
          signals: d.signals,
          createdAt: d.createdAt.toISOString(),
        };
      });

      // 3. Leads needing review (or with an active override).
      const leadRows = await db
        .select({
          id: leads.id,
          accountId: accounts.id,
          accountName: accounts.displayName,
          industry: accounts.industry,
          qualificationStatus: leads.qualificationStatus,
          overrideStatus: leads.overrideStatus,
          overrideReason: leads.overrideReason,
          priority: leads.priority,
        })
        .from(leads)
        .innerJoin(accounts, eq(leads.accountId, accounts.id))
        .where(eq(leads.qualificationStatus, "needs_review"))
        .orderBy(accounts.displayName)
        .limit(100);

      return {
        conflictingEvidence,
        leadsNeedsReview: leadRows,
        openDuplicates,
      };
    },

    async reviewEvidence(input: {
      evidenceId: string;
      reviewStatus: "accepted" | "rejected";
      reason: string;
      userId: string;
    }) {
      const reason = input.reason.trim();
      if (reason.length < 3) {
        throw new ReviewError(
          "VALIDATION_FAILED",
          "A reason of at least 3 characters is required",
        );
      }

      const [existing] = await db
        .select()
        .from(evidence)
        .where(eq(evidence.id, input.evidenceId))
        .limit(1);
      if (!existing) {
        throw new ReviewError("NOT_FOUND", "Evidence item not found");
      }

      const now = new Date();
      await db
        .update(evidence)
        .set({
          reviewStatus: input.reviewStatus,
          reviewReason: reason,
          reviewedBy: input.userId,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(evidence.id, existing.id));

      await audit.record({
        actorType: "user",
        actorId: input.userId,
        action: `evidence.${input.reviewStatus}`,
        entityType: "evidence",
        entityId: existing.id,
        changes: {
          previousStatus: existing.reviewStatus,
          reviewStatus: input.reviewStatus,
          reason,
        },
      });

      // Reassess the parent account's lead if one exists (FLOWS.md §7).
      let accountId = existing.accountId;
      if (!accountId && existing.facilityId) {
        const [fac] = await db
          .select({ accountId: facilities.accountId })
          .from(facilities)
          .where(eq(facilities.id, existing.facilityId))
          .limit(1);
        accountId = fac?.accountId ?? null;
      }

      let reassessedLeadId: string | null = null;
      if (accountId) {
        const [lead] = await db
          .select({ id: leads.id })
          .from(leads)
          .where(eq(leads.accountId, accountId))
          .limit(1);
        if (lead) {
          reassessedLeadId = lead.id;
          await research.reassessLead(lead.id, input.userId);
        }
      }

      return {
        id: existing.id,
        reviewStatus: input.reviewStatus,
        reviewReason: reason,
        reviewedAt: now.toISOString(),
        reassessedLeadId,
      };
    },

    async rejectDuplicate(input: {
      duplicateId: string;
      reason: string;
      userId: string;
    }) {
      const reason = input.reason.trim();
      if (reason.length < 3) {
        throw new ReviewError(
          "VALIDATION_FAILED",
          "A reason of at least 3 characters is required",
        );
      }

      const [existing] = await db
        .select()
        .from(possibleDuplicates)
        .where(eq(possibleDuplicates.id, input.duplicateId))
        .limit(1);
      if (!existing) {
        throw new ReviewError("NOT_FOUND", "Duplicate review item not found");
      }
      if (existing.status !== "open") {
        throw new ReviewError(
          "INVALID_STATE",
          `Duplicate item is already ${existing.status}`,
        );
      }

      const now = new Date();
      await db
        .update(possibleDuplicates)
        .set({
          status: "rejected",
          reviewReason: reason,
          reviewedBy: input.userId,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(possibleDuplicates.id, existing.id));

      await audit.record({
        actorType: "user",
        actorId: input.userId,
        action: "duplicate.rejected",
        entityType: "possible_duplicate",
        entityId: existing.id,
        changes: {
          previousStatus: existing.status,
          status: "rejected",
          reason,
        },
      });

      return {
        id: existing.id,
        status: "rejected",
        reviewReason: reason,
        reviewedAt: now.toISOString(),
      };
    },

    async setLeadOverride(input: {
      leadId: string;
      status: "qualified" | "needs_review" | "not_fit" | "incomplete";
      reason: string;
      userId: string;
    }) {
      const reason = input.reason.trim();
      if (reason.length < 3) {
        throw new ReviewError(
          "VALIDATION_FAILED",
          "A reason of at least 3 characters is required",
        );
      }

      const [existing] = await db
        .select()
        .from(leads)
        .where(eq(leads.id, input.leadId))
        .limit(1);
      if (!existing) {
        throw new ReviewError("NOT_FOUND", "Lead not found");
      }

      await db
        .update(leads)
        .set({
          overrideStatus: input.status,
          overrideReason: reason,
          overrideBy: input.userId,
          updatedAt: new Date(),
        })
        .where(eq(leads.id, existing.id));

      await audit.record({
        actorType: "user",
        actorId: input.userId,
        action: "lead.override_set",
        entityType: "lead",
        entityId: existing.id,
        changes: {
          previousOverride: existing.overrideStatus,
          overrideStatus: input.status,
          qualificationStatus: existing.qualificationStatus,
          reason,
        },
      });

      return research.getLeadDetail(existing.id);
    },

    async clearLeadOverride(input: {
      leadId: string;
      reason: string;
      userId: string;
    }) {
      const reason = input.reason.trim();
      if (reason.length < 3) {
        throw new ReviewError(
          "VALIDATION_FAILED",
          "A reason of at least 3 characters is required",
        );
      }

      const [existing] = await db
        .select()
        .from(leads)
        .where(eq(leads.id, input.leadId))
        .limit(1);
      if (!existing) {
        throw new ReviewError("NOT_FOUND", "Lead not found");
      }

      await db
        .update(leads)
        .set({
          overrideStatus: null,
          overrideReason: null,
          overrideBy: null,
          updatedAt: new Date(),
        })
        .where(eq(leads.id, existing.id));

      await audit.record({
        actorType: "user",
        actorId: input.userId,
        action: "lead.override_cleared",
        entityType: "lead",
        entityId: existing.id,
        changes: {
          previousOverride: existing.overrideStatus,
          previousReason: existing.overrideReason,
          reason,
        },
      });

      return research.getLeadDetail(existing.id);
    },
  };
}
