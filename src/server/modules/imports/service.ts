import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  campaignAccounts,
  discoveryCampaigns,
  imports,
  possibleDuplicates,
  sourceRecords,
} from "@/db/schema";
import type { AuditService } from "../audit/service";
import {
  buildAdvisoryLockKeys,
  decideAccountMatch,
  normalizeCin,
  normalizeCompanyName,
  normalizeDomain,
  normalizeIndustry,
  normalizePlace,
  POSSIBLE_DUPLICATE_NAME_THRESHOLD,
  type MatchCandidate,
} from "../dedup/normalize";
import {
  hashNormalizedCsvRow,
  mapAndValidateCsvRows,
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  parseCsv,
  serializeCsv,
  suggestColumnMapping,
} from "./csv";

export class ImportError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "VALIDATION_FAILED" | "INVALID_STATE",
    message: string,
  ) {
    super(message);
    this.name = "ImportError";
  }
}

export interface ImportRowOutcome {
  rowNumber: number;
  companyName: string;
  outcome: "new" | "linked" | "possible_duplicate" | "rejected";
  reason?: string;
  accountId?: string;
  formulaEscaped?: boolean;
}

export function createImportsService(deps: {
  db: Database;
  audit: AuditService;
}) {
  const { db, audit } = deps;

  return {
    async listImports() {
      return db
        .select({
          id: imports.id,
          campaignId: imports.campaignId,
          filename: imports.filename,
          status: imports.status,
          totalRows: imports.totalRows,
          acceptedRows: imports.acceptedRows,
          rejectedRows: imports.rejectedRows,
          errorReport: imports.errorReport,
          createdAt: imports.createdAt,
        })
        .from(imports)
        .orderBy(desc(imports.createdAt))
        .limit(50);
    },

    async createImportPreview(input: {
      campaignId: string;
      filename: string;
      csvText: string;
      columnMapping?: Record<string, string>;
      userId: string;
    }) {
      const [campaign] = await db
        .select({ id: discoveryCampaigns.id })
        .from(discoveryCampaigns)
        .where(eq(discoveryCampaigns.id, input.campaignId))
        .limit(1);
      if (!campaign) {
        throw new ImportError("NOT_FOUND", "Campaign not found");
      }

      const byteLen = Buffer.byteLength(input.csvText, "utf8");
      if (byteLen === 0) {
        throw new ImportError("VALIDATION_FAILED", "CSV file is empty");
      }
      if (byteLen > MAX_CSV_BYTES) {
        throw new ImportError(
          "VALIDATION_FAILED",
          "CSV file exceeds the 5 MB limit",
        );
      }

      const { headers, rows } = parseCsv(input.csvText);
      if (headers.length === 0) {
        throw new ImportError("VALIDATION_FAILED", "CSV has no header row");
      }
      if (rows.length > MAX_CSV_ROWS) {
        throw new ImportError(
          "VALIDATION_FAILED",
          `CSV exceeds the ${MAX_CSV_ROWS.toLocaleString()} row limit`,
        );
      }

      const mapping =
        input.columnMapping && Object.keys(input.columnMapping).length > 0
          ? input.columnMapping
          : suggestColumnMapping(headers);

      if (!mapping.company_name) {
        throw new ImportError(
          "VALIDATION_FAILED",
          "Required column company_name could not be mapped",
        );
      }

      const { valid, rejected } = mapAndValidateCsvRows(headers, rows, mapping);

      const [created] = await db
        .insert(imports)
        .values({
          campaignId: input.campaignId,
          filename: input.filename.slice(0, 200) || "upload.csv",
          columnMapping: mapping,
          status: "preview",
          totalRows: rows.length,
          acceptedRows: valid.length,
          rejectedRows: rejected.length,
          errorReport: { rejected, outcomes: [] },
          rawCsv: input.csvText,
        })
        .returning({
          id: imports.id,
          campaignId: imports.campaignId,
          filename: imports.filename,
          status: imports.status,
          totalRows: imports.totalRows,
          acceptedRows: imports.acceptedRows,
          rejectedRows: imports.rejectedRows,
          columnMapping: imports.columnMapping,
          errorReport: imports.errorReport,
          createdAt: imports.createdAt,
        });

      await audit.record({
        actorType: "user",
        actorId: input.userId,
        action: "import.preview_created",
        entityType: "import",
        entityId: created!.id,
        changes: {
          filename: created!.filename,
          totalRows: rows.length,
          validRows: valid.length,
          rejectedRows: rejected.length,
        },
      });

      return {
        ...created!,
        headers,
        previewRows: valid.slice(0, 25),
        rejectedRowsDetail: rejected,
      };
    },

    async confirmImport(input: {
      importId: string;
      userId: string;
      idempotencyKey: string;
      columnMapping?: Record<string, string>;
    }) {
      const [imp] = await db
        .select()
        .from(imports)
        .where(eq(imports.id, input.importId))
        .limit(1);
      if (!imp) {
        throw new ImportError("NOT_FOUND", "Import not found");
      }

      // Idempotent confirm: return existing report if already completed.
      if (imp.status === "completed") {
        return {
          id: imp.id,
          campaignId: imp.campaignId,
          filename: imp.filename,
          status: imp.status,
          totalRows: imp.totalRows,
          acceptedRows: imp.acceptedRows,
          rejectedRows: imp.rejectedRows,
          errorReport: imp.errorReport,
        };
      }

      if (!imp.rawCsv) {
        throw new ImportError(
          "INVALID_STATE",
          "Import CSV content is no longer available",
        );
      }

      const mapping = input.columnMapping ?? imp.columnMapping;
      const { headers, rows } = parseCsv(imp.rawCsv);
      const { valid, rejected } = mapAndValidateCsvRows(headers, rows, mapping);

      const outcomes: ImportRowOutcome[] = rejected.map((r) => ({
        rowNumber: r.rowNumber,
        companyName: r.companyName,
        outcome: "rejected",
        reason: r.reason,
      }));

      const now = new Date();
      let newCount = 0;
      let linkedCount = 0;
      let possibleDupCount = 0;

      for (const row of valid) {
        const normalizedName = normalizeCompanyName(row.companyName);
        const domain = normalizeDomain(row.website);
        const cin = normalizeCin(row.cin);
        const hqCity = normalizePlace(row.city);
        const hqState = normalizePlace(row.state);
        const industry = normalizeIndustry(row.industry);
        const rowHash = hashNormalizedCsvRow({
          normalizedName,
          domain,
          cin,
          city: hqCity,
          state: hqState,
          sourceNote: row.sourceNote,
        });
        const formulaLike = Boolean(
          row.sourceNote && /^[=+\-@\t\r]/.test(row.sourceNote),
        );

        const rowResult = await db.transaction(async (tx) => {
          const lockKeys = buildAdvisoryLockKeys({
            cin,
            domain,
            normalizedName,
          });
          if (lockKeys.length > 0) {
            const keyParams = sql.join(
              lockKeys.map((k) => sql`${k}`),
              sql`, `,
            );
            await tx.execute(sql`
              SELECT pg_advisory_xact_lock(hashtext(k))
              FROM (SELECT unnest(ARRAY[${keyParams}]::text[]) AS k) s
              ORDER BY k
            `);
          }

          // Re-uploading the exact same normalized CSV row links directly to the prior account.
          const [existingCsvSource] = await tx
            .select({ accountId: sourceRecords.accountId })
            .from(sourceRecords)
            .where(
              and(
                eq(sourceRecords.provider, "csv_import"),
                eq(sourceRecords.recordType, "company"),
                eq(sourceRecords.externalId, rowHash),
              ),
            )
            .limit(1);

          let accountId: string;
          let outcome: "new" | "linked" | "possible_duplicate";
          let reason: string | undefined;

          if (existingCsvSource?.accountId) {
            accountId = existingCsvSource.accountId;
            outcome = "linked";
            reason = "exact_repeat_csv_row";
          } else {
            // Query candidate accounts using exact domain/CIN/name or pg_trgm similarity.
            const candidateRows = await tx.execute(sql`
              SELECT
                id,
                normalized_name,
                domain,
                cin,
                hq_state,
                hq_city,
                similarity(normalized_name, ${normalizedName})::float AS sim
              FROM accounts
              WHERE merged_into_id IS NULL
                AND (
                  (${cin}::text IS NOT NULL AND cin = ${cin})
                  OR (${domain}::text IS NOT NULL AND domain = ${domain})
                  OR normalized_name = ${normalizedName}
                  OR similarity(normalized_name, ${normalizedName}) >= ${POSSIBLE_DUPLICATE_NAME_THRESHOLD}
                )
              LIMIT 25
            `);

            const candidates: MatchCandidate[] = (
              candidateRows.rows as Array<{
                id: string;
                normalized_name: string;
                domain: string | null;
                cin: string | null;
                hq_state: string | null;
                hq_city: string | null;
                sim: number;
              }>
            ).map((c) => ({
              id: c.id,
              normalizedName: c.normalized_name,
              domain: c.domain,
              cin: c.cin,
              hqState: c.hq_state,
              hqCity: c.hq_city,
              similarity: Number(c.sim),
            }));

            const decision = decideAccountMatch(
              { normalizedName, domain, cin, hqState, hqCity },
              candidates,
            );

            if (decision.kind === "auto_link") {
              accountId = decision.targetId;
              outcome = "linked";
              reason = decision.reason;
            } else {
              const [insertedAcc] = await tx
                .insert(accounts)
                .values({
                  displayName: row.companyName,
                  normalizedName,
                  domain,
                  cin,
                  industry,
                  subIndustry: row.subIndustry,
                  sourceIndustryCode: row.industry,
                  hqCountry: hqState ? "India" : null,
                  hqState,
                  hqCity,
                  operatingStatus: "unknown",
                })
                .returning({ id: accounts.id });
              accountId = insertedAcc!.id;

              if (decision.kind === "review") {
                outcome = "possible_duplicate";
                reason = decision.reason;
                await tx
                  .insert(possibleDuplicates)
                  .values({
                    entityType: "account",
                    recordAId: decision.targetId,
                    recordBId: accountId,
                    signals: {
                      reason: decision.reason,
                      provider: "csv_import",
                      domain,
                      normalizedName,
                    },
                    similarity: String(Number(decision.similarity.toFixed(4))),
                    status: "open",
                  })
                  .onConflictDoNothing();
              } else {
                outcome = "new";
              }
            }
          }

          // Store CSV row as plain text (never executed/evaluated); escaped on export.
          const insertedSr = await tx
            .insert(sourceRecords)
            .values({
              provider: "csv_import",
              recordType: "company",
              externalId: rowHash,
              payloadHash: rowHash,
              payload: {
                company_name: row.companyName,
                website: row.website,
                source_note: row.sourceNote,
              },
              normalized: {
                displayName: row.companyName,
                normalizedName,
                domain,
                industry,
                hqCity,
                hqState,
                sourceNote: row.sourceNote,
              },
              sourceUrl: row.sourceUrl,
              retrievedAt: now,
              campaignId: imp.campaignId,
              accountId,
            })
            .onConflictDoNothing()
            .returning({ id: sourceRecords.id });

          await tx
            .insert(campaignAccounts)
            .values({
              campaignId: imp.campaignId,
              accountId,
              sourceRecordId: insertedSr[0]?.id ?? null,
              matchState: outcome,
            })
            .onConflictDoNothing();

          return { accountId, outcome, reason };
        });

        if (rowResult.outcome === "new") newCount++;
        if (rowResult.outcome === "linked") linkedCount++;
        if (rowResult.outcome === "possible_duplicate") possibleDupCount++;

        outcomes.push({
          rowNumber: row.rowNumber,
          companyName: row.companyName,
          outcome: rowResult.outcome,
          reason: rowResult.reason,
          accountId: rowResult.accountId,
          ...(formulaLike ? { formulaEscaped: true } : {}),
        });
      }

      outcomes.sort((a, b) => a.rowNumber - b.rowNumber);

      const errorReport = {
        rejected,
        outcomes,
        summary: {
          new: newCount,
          linked: linkedCount,
          possibleDuplicate: possibleDupCount,
          rejected: rejected.length,
        },
      };

      await db
        .update(imports)
        .set({
          status: "completed",
          columnMapping: mapping,
          acceptedRows: valid.length,
          rejectedRows: rejected.length,
          errorReport,
          rawCsv: null, // Drop raw text once processed.
          updatedAt: new Date(),
        })
        .where(eq(imports.id, imp.id));

      await audit.record({
        actorType: "user",
        actorId: input.userId,
        action: "import.completed",
        entityType: "import",
        entityId: imp.id,
        changes: {
          idempotencyKey: input.idempotencyKey,
          summary: errorReport.summary,
        },
      });

      return {
        id: imp.id,
        campaignId: imp.campaignId,
        filename: imp.filename,
        status: "completed",
        totalRows: imp.totalRows,
        acceptedRows: valid.length,
        rejectedRows: rejected.length,
        errorReport,
      };
    },

    async getImportReport(importId: string) {
      const [imp] = await db
        .select({
          id: imports.id,
          campaignId: imports.campaignId,
          filename: imports.filename,
          status: imports.status,
          totalRows: imports.totalRows,
          acceptedRows: imports.acceptedRows,
          rejectedRows: imports.rejectedRows,
          errorReport: imports.errorReport,
          createdAt: imports.createdAt,
        })
        .from(imports)
        .where(eq(imports.id, importId))
        .limit(1);
      if (!imp) {
        throw new ImportError("NOT_FOUND", "Import not found");
      }
      return imp;
    },

    async exportErrorReportCsv(importId: string): Promise<string> {
      const report = await this.getImportReport(importId);
      const data = report.errorReport as {
        outcomes?: ImportRowOutcome[];
      } | null;
      const rows = (data?.outcomes ?? []).map((o) => [
        o.rowNumber,
        o.companyName,
        o.outcome,
        o.reason ?? "",
      ]);
      return serializeCsv(["row_number", "company_name", "outcome", "reason"], rows);
    },
  };
}
