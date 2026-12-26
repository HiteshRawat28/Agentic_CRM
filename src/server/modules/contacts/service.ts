import crypto from "node:crypto";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accountContacts,
  accounts,
  contacts,
  contactVerifications,
  facilities,
  leadAssessments,
  leads,
  sourceRecords,
} from "@/db/schema";
import type { AuditService } from "../audit/service";
import type {
  ContactDiscoveryProvider,
  EmailVerificationProvider,
} from "../providers/types";
import {
  arePersonNamesCompatible,
  classifyContactRelevance,
  isRoleMailbox,
  normalizeEmail,
  normalizePersonName,
} from "./relevance";

export class ContactError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "VALIDATION_FAILED",
    message: string,
  ) {
    super(message);
    this.name = "ContactError";
  }
}

export interface LeadContactItem {
  id: string;
  fullName: string;
  jobTitle: string | null;
  department: string | null;
  seniority: string | null;
  employmentStatus: string;
  email: string | null;
  emailStatus: string;
  relevance: string;
  facilityId: string | null;
  facilityName: string | null;
  verificationProvider: string | null;
  verifiedAt: string | null;
  linkedinUrl: string | null;
}

function stableHash(input: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(input), "utf8")
    .digest("hex");
}

export function createContactsService(deps: {
  db: Database;
  audit: AuditService;
  contactProvider: ContactDiscoveryProvider;
  emailVerifier: EmailVerificationProvider;
}) {
  const { db, audit, contactProvider, emailVerifier } = deps;

  return {
    async discoverAndVerifyForAccount(input: {
      accountId: string;
      campaignId: string | null;
      maxContactsPerAccount?: number;
    }): Promise<{
      ok: boolean;
      skipped?: boolean;
      skipReason?: string;
      contactsSaved: number;
      errorKind?:
        | "rate_limited"
        | "timeout"
        | "auth"
        | "quota"
        | "invalid_response"
        | "upstream";
      errorMessage?: string;
      retryAfterMs?: number;
    }> {
      const limit = Math.max(1, Math.min(input.maxContactsPerAccount ?? 5, 20));

      const [account] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.id, input.accountId))
        .limit(1);
      if (!account) {
        return {
          ok: false,
          contactsSaved: 0,
          errorKind: "invalid_response",
          errorMessage: "Account not found",
        };
      }

      // Gate: never search or enrich contacts for not_fit or incomplete companies (FLOWS.md §1).
      const [lead] = await db
        .select()
        .from(leads)
        .where(eq(leads.accountId, account.id))
        .limit(1);

      const effectiveFit = lead?.overrideStatus ?? lead?.qualificationStatus;
      if (
        !lead ||
        (effectiveFit !== "qualified" && effectiveFit !== "needs_review")
      ) {
        return {
          ok: true,
          skipped: true,
          skipReason: "ineligible_fit_status",
          contactsSaved: 0,
        };
      }

      if (!account.domain) {
        return {
          ok: true,
          skipped: true,
          skipReason: "no_domain",
          contactsSaved: 0,
        };
      }

      const searchOutcome = await contactProvider.searchContacts(
        account.domain,
        limit,
      );
      if (!searchOutcome.ok) {
        return {
          ok: false,
          contactsSaved: 0,
          errorKind: searchOutcome.kind,
          errorMessage: searchOutcome.message,
          retryAfterMs: searchOutcome.retryAfterMs,
        };
      }

      const now = new Date();
      let contactsSaved = 0;

      for (const hit of searchOutcome.data) {
        const matchOutcome = await contactProvider.enrichContact(hit.externalId);
        if (!matchOutcome.ok) {
          return {
            ok: false,
            contactsSaved,
            errorKind: matchOutcome.kind,
            errorMessage: matchOutcome.message,
            retryAfterMs: matchOutcome.retryAfterMs,
          };
        }

        const raw = matchOutcome.data;
        if (!raw) continue;

        const normName = normalizePersonName(raw.fullName);
        const normEmail = normalizeEmail(raw.email);
        const roleMailbox = isRoleMailbox(normEmail);
        const payloadHash = stableHash(raw.rawPayload);

        // Store raw contact source record idempotently.
        const insertedSr = await db
          .insert(sourceRecords)
          .values({
            provider: raw.provider,
            recordType: "contact",
            externalId: raw.externalId,
            payloadHash,
            payload: raw.rawPayload,
            normalized: {
              fullName: raw.fullName,
              title: raw.title,
              employmentStatus: raw.employmentStatus,
              hasEmail: Boolean(normEmail),
            },
            retrievedAt: now,
            campaignId: input.campaignId,
            accountId: account.id,
          })
          .onConflictDoNothing()
          .returning({ id: sourceRecords.id });

        let sourceRecordId = insertedSr[0]?.id ?? null;
        if (!sourceRecordId) {
          const [existingSr] = await db
            .select({ id: sourceRecords.id, contactId: sourceRecords.contactId })
            .from(sourceRecords)
            .where(
              and(
                eq(sourceRecords.provider, raw.provider),
                eq(sourceRecords.recordType, "contact"),
                eq(sourceRecords.externalId, raw.externalId),
                eq(sourceRecords.payloadHash, payloadHash),
              ),
            )
            .limit(1);
          sourceRecordId = existingSr?.id ?? null;
        }

        // Deduplicate contacts: check existing source_record link first, then same non-role email with compatible name.
        let contactId: string | null = null;
        const [priorLink] = await db
          .select({ contactId: sourceRecords.contactId })
          .from(sourceRecords)
          .where(
            and(
              eq(sourceRecords.provider, raw.provider),
              eq(sourceRecords.recordType, "contact"),
              eq(sourceRecords.externalId, raw.externalId),
            ),
          )
          .orderBy(desc(sourceRecords.createdAt))
          .limit(1);

        if (priorLink?.contactId) {
          contactId = priorLink.contactId;
        } else if (normEmail && !roleMailbox) {
          const sameEmailRows = await db
            .select({
              id: contacts.id,
              fullName: contacts.fullName,
            })
            .from(contacts)
            .where(
              and(eq(contacts.email, normEmail), isNull(contacts.mergedIntoId)),
            );
          const compatible = sameEmailRows.find((c) =>
            arePersonNamesCompatible(c.fullName, raw.fullName),
          );
          if (compatible) {
            contactId = compatible.id;
          }
        }

        if (!contactId) {
          // Initialize emailStatus to 'unverified'; NEVER trust Apollo's email_status (DATA_CONTRACT.md).
          const [insertedContact] = await db
            .insert(contacts)
            .values({
              fullName: raw.fullName,
              normalizedName: normName,
              email: roleMailbox ? null : normEmail,
              linkedinUrl: raw.linkedinUrl,
              emailStatus: "unverified",
              phoneStatus: "unverified",
            })
            .returning({ id: contacts.id });
          contactId = insertedContact!.id;
        }

        if (sourceRecordId) {
          await db
            .update(sourceRecords)
            .set({ contactId, updatedAt: now })
            .where(eq(sourceRecords.id, sourceRecordId));
        }

        await db
          .insert(accountContacts)
          .values({
            accountId: account.id,
            contactId,
            facilityId: lead.facilityId ?? null,
            jobTitle: raw.title,
            department: raw.department,
            seniority: raw.seniority,
            employmentStatus: raw.employmentStatus,
            observedAt: now,
            startDate: raw.startDate,
            endDate: raw.endDate,
            sourceRecordId,
          })
          .onConflictDoNothing();

        // Verify non-role email via EmailVerificationProvider (Hunter mock) and append history.
        if (normEmail && !roleMailbox) {
          const existingVer = await db
            .select({ id: contactVerifications.id })
            .from(contactVerifications)
            .where(
              and(
                eq(contactVerifications.contactId, contactId),
                eq(contactVerifications.channel, "email"),
                eq(contactVerifications.valueChecked, normEmail),
                eq(contactVerifications.provider, emailVerifier.name),
              ),
            )
            .limit(1);

          if (existingVer.length === 0) {
            const verOutcome = await emailVerifier.verifyEmail(normEmail);
            if (verOutcome.ok) {
              await db.insert(contactVerifications).values({
                contactId,
                channel: "email",
                valueChecked: normEmail,
                provider: verOutcome.data.provider,
                result: verOutcome.data.status,
                rawStatus: verOutcome.data.rawStatus,
                checkedAt: now,
              });
              await db
                .update(contacts)
                .set({
                  emailStatus: verOutcome.data.status,
                  updatedAt: now,
                })
                .where(eq(contacts.id, contactId));
            }
          }
        }

        // Record contact_relevance assessment (idempotently avoid duplicate row for same contact/title).
        const relevance = classifyContactRelevance(
          raw.title,
          raw.employmentStatus,
        );
        const existingRel = await db
          .select({ id: leadAssessments.id })
          .from(leadAssessments)
          .where(
            and(
              eq(leadAssessments.leadId, lead.id),
              eq(leadAssessments.contactId, contactId),
              eq(leadAssessments.dimension, "contact_relevance"),
            ),
          )
          .limit(1);

        if (existingRel.length === 0) {
          await db.insert(leadAssessments).values({
            leadId: lead.id,
            contactId,
            facilityId: lead.facilityId ?? null,
            dimension: "contact_relevance",
            status: relevance,
            score: null,
            coverage: null,
            reasonCodes: raw.title ? ["ROLE_CLASSIFIED"] : ["ROLE_UNKNOWN"],
            evidenceIds: [],
            missing: raw.title ? [] : ["job_title"],
            ruleSetVersion: "v0",
            assessedAt: now,
          });
        }

        contactsSaved++;
      }

      return { ok: true, contactsSaved };
    },

    async verifySingleContact(contactId: string, userId: string) {
      const [contact] = await db
        .select()
        .from(contacts)
        .where(eq(contacts.id, contactId))
        .limit(1);
      if (!contact) {
        throw new ContactError("NOT_FOUND", "Contact not found");
      }
      if (!contact.email || isRoleMailbox(contact.email)) {
        throw new ContactError(
          "VALIDATION_FAILED",
          "Contact has no verifiable personal email",
        );
      }

      const now = new Date();
      const outcome = await emailVerifier.verifyEmail(contact.email);
      if (!outcome.ok) {
        throw new Error(outcome.message ?? "Email verification failed");
      }

      await db.insert(contactVerifications).values({
        contactId: contact.id,
        channel: "email",
        valueChecked: contact.email,
        provider: outcome.data.provider,
        result: outcome.data.status,
        rawStatus: outcome.data.rawStatus,
        checkedAt: now,
      });

      await db
        .update(contacts)
        .set({
          emailStatus: outcome.data.status,
          updatedAt: now,
        })
        .where(eq(contacts.id, contact.id));

      await audit.record({
        actorType: "user",
        actorId: userId,
        action: "contact.verified",
        entityType: "contact",
        entityId: contact.id,
        changes: {
          channel: "email",
          provider: outcome.data.provider,
          result: outcome.data.status,
        },
      });

      return {
        id: contact.id,
        emailStatus: outcome.data.status,
        provider: outcome.data.provider,
        checkedAt: now.toISOString(),
      };
    },

    async listContactsForLead(leadId: string): Promise<LeadContactItem[]> {
      const [lead] = await db
        .select({ id: leads.id, accountId: leads.accountId })
        .from(leads)
        .where(eq(leads.id, leadId))
        .limit(1);
      if (!lead) return [];

      const rows = await db
        .select({
          id: contacts.id,
          fullName: contacts.fullName,
          email: contacts.email,
          emailStatus: contacts.emailStatus,
          linkedinUrl: contacts.linkedinUrl,
          jobTitle: accountContacts.jobTitle,
          department: accountContacts.department,
          seniority: accountContacts.seniority,
          employmentStatus: accountContacts.employmentStatus,
          facilityId: accountContacts.facilityId,
          facilityName: facilities.name,
        })
        .from(accountContacts)
        .innerJoin(contacts, eq(accountContacts.contactId, contacts.id))
        .leftJoin(facilities, eq(accountContacts.facilityId, facilities.id))
        .where(
          and(
            eq(accountContacts.accountId, lead.accountId),
            isNull(contacts.mergedIntoId),
          ),
        )
        .orderBy(accountContacts.jobTitle, contacts.fullName);

      if (rows.length === 0) return [];

      const contactIds = rows.map((r) => r.id);
      const verRows = await db
        .select({
          contactId: contactVerifications.contactId,
          provider: contactVerifications.provider,
          checkedAt: contactVerifications.checkedAt,
        })
        .from(contactVerifications)
        .where(
          and(
            inArray(contactVerifications.contactId, contactIds),
            eq(contactVerifications.channel, "email"),
          ),
        )
        .orderBy(desc(contactVerifications.checkedAt));

      const latestVerByContact = new Map<
        string,
        { provider: string; checkedAt: Date }
      >();
      for (const v of verRows) {
        if (!latestVerByContact.has(v.contactId)) {
          latestVerByContact.set(v.contactId, {
            provider: v.provider,
            checkedAt: v.checkedAt,
          });
        }
      }

      const rank = { high: 0, medium: 1, contextual: 2, unknown: 3 } as const;

      return rows
        .map((row) => {
          const emp = (
            row.employmentStatus === "current" ||
            row.employmentStatus === "former"
              ? row.employmentStatus
              : "unknown"
          ) as "current" | "former" | "unknown";
          const ver = latestVerByContact.get(row.id);
          return {
            id: row.id,
            fullName: row.fullName,
            jobTitle: row.jobTitle,
            department: row.department,
            seniority: row.seniority,
            employmentStatus: emp,
            email: row.email,
            emailStatus: row.emailStatus,
            relevance: classifyContactRelevance(row.jobTitle, emp),
            facilityId: row.facilityId,
            facilityName: row.facilityName,
            verificationProvider: ver?.provider ?? null,
            verifiedAt: ver?.checkedAt.toISOString() ?? null,
            linkedinUrl: row.linkedinUrl,
          };
        })
        .sort(
          (a, b) =>
            (rank[a.relevance as keyof typeof rank] ?? 3) -
            (rank[b.relevance as keyof typeof rank] ?? 3),
        );
    },
  };
}

export type ContactsService = ReturnType<typeof createContactsService>;
