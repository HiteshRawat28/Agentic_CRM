import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("users_email_idx").on(table.email),
    check(
      "users_email_lowercase_check",
      sql`${table.email} = lower(${table.email})`,
    ),
    check(
      "users_role_check",
      sql`${table.role} IN ('admin', 'manager', 'sales_rep')`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorType: text("actor_type").notNull(),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    changes: jsonb("changes").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_events_entity_idx").on(table.entityType, table.entityId),
    index("audit_events_created_at_idx").on(table.createdAt),
    check(
      "audit_events_actor_type_check",
      sql`${table.actorType} IN ('user', 'system', 'agent')`,
    ),
  ],
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    legalName: text("legal_name"),
    displayName: text("display_name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    domain: text("domain"),
    cin: text("cin"),
    industry: text("industry").notNull().default("unknown"),
    subIndustry: text("sub_industry"),
    sourceIndustryCode: text("source_industry_code"),
    hqCountry: text("hq_country"),
    hqState: text("hq_state"),
    hqCity: text("hq_city"),
    operatingStatus: text("operating_status").notNull().default("unknown"),
    ownerId: uuid("owner_id").references(() => users.id, {
      onDelete: "set null",
    }),
    mergedIntoId: uuid("merged_into_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("accounts_cin_unique_idx")
      .on(table.cin)
      .where(sql`${table.cin} IS NOT NULL AND ${table.mergedIntoId} IS NULL`),
    index("accounts_domain_idx").on(table.domain),
    index("accounts_normalized_name_trgm_idx").using(
      "gin",
      table.normalizedName.op("gin_trgm_ops"),
    ),
    check(
      "accounts_industry_check",
      sql`${table.industry} IN ('steel', 'automobile', 'textile', 'other', 'unknown')`,
    ),
    check(
      "accounts_operating_status_check",
      sql`${table.operatingStatus} IN ('active', 'inactive', 'unknown')`,
    ),
  ],
);

export const discoveryCampaigns = pgTable(
  "discovery_campaigns",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    country: text("country").notNull().default("IN"),
    industry: text("industry").notNull(),
    subIndustries: text("sub_industries")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    states: text("states")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    cities: text("cities")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    keywords: text("keywords")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    employeeMin: integer("employee_min"),
    employeeMax: integer("employee_max"),
    contactTitles: text("contact_titles")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    enrichContacts: boolean("enrich_contacts").notNull().default(false),
    sources: text("sources")
      .array()
      .notNull()
      .default(sql`ARRAY['mock']::text[]`),
    maxCompanies: integer("max_companies").notNull().default(50),
    maxContactsPerAccount: integer("max_contacts_per_account")
      .notNull()
      .default(5),
    maxProviderCalls: integer("max_provider_calls").notNull().default(200),
    providerCallsUsed: integer("provider_calls_used").notNull().default(0),
    status: text("status").notNull().default("draft"),
    stopReason: text("stop_reason"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("discovery_campaigns_status_idx").on(table.status),
    check(
      "discovery_campaigns_industry_check",
      sql`${table.industry} IN ('steel', 'automobile', 'textile')`,
    ),
    check(
      "discovery_campaigns_status_check",
      sql`${table.status} IN ('draft', 'queued', 'running', 'completed', 'completed_with_errors', 'failed', 'cancelled')`,
    ),
    check("discovery_campaigns_max_companies_check", sql`${table.maxCompanies} > 0`),
    check(
      "discovery_campaigns_max_calls_check",
      sql`${table.maxProviderCalls} > 0`,
    ),
  ],
);

export const sourceRecords = pgTable(
  "source_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(),
    recordType: text("record_type").notNull(),
    externalId: text("external_id").notNull(),
    payloadHash: text("payload_hash").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    normalized: jsonb("normalized").$type<Record<string, unknown>>().notNull(),
    sourceUrl: text("source_url"),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }).notNull(),
    campaignId: uuid("campaign_id").references(() => discoveryCampaigns.id, {
      onDelete: "set null",
    }),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
    contactId: uuid("contact_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("source_records_dedup_idx").on(
      table.provider,
      table.recordType,
      table.externalId,
      table.payloadHash,
    ),
    index("source_records_provider_ext_idx").on(
      table.provider,
      table.recordType,
      table.externalId,
    ),
    index("source_records_account_idx").on(table.accountId),
    check(
      "source_records_record_type_check",
      sql`${table.recordType} IN ('company', 'contact', 'page')`,
    ),
  ],
);

export const campaignAccounts = pgTable(
  "campaign_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => discoveryCampaigns.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    sourceRecordId: uuid("source_record_id").references(() => sourceRecords.id, {
      onDelete: "set null",
    }),
    matchState: text("match_state").notNull(),
    outcome: text("outcome"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("campaign_accounts_unique_idx").on(
      table.campaignId,
      table.accountId,
    ),
    check(
      "campaign_accounts_match_state_check",
      sql`${table.matchState} IN ('new', 'linked', 'possible_duplicate')`,
    ),
  ],
);

export const discoveryJobs = pgTable(
  "discovery_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => discoveryCampaigns.id, { onDelete: "cascade" }),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
    jobType: text("job_type").notNull(),
    provider: text("provider"),
    idempotencyKey: text("idempotency_key").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedBy: text("locked_by"),
    errorKind: text("error_kind"),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("discovery_jobs_idempotency_idx").on(table.idempotencyKey),
    index("discovery_jobs_claim_idx").on(
      table.campaignId,
      table.status,
      table.nextRunAt,
    ),
    check(
      "discovery_jobs_status_check",
      sql`${table.status} IN ('pending', 'queued', 'running', 'retrying', 'succeeded', 'failed', 'cancelled')`,
    ),
  ],
);

export const providerUsage = pgTable(
  "provider_usage",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(),
    operation: text("operation").notNull(),
    campaignId: uuid("campaign_id").references(() => discoveryCampaigns.id, {
      onDelete: "set null",
    }),
    jobId: uuid("job_id").references(() => discoveryJobs.id, {
      onDelete: "set null",
    }),
    units: integer("units"),
    requestId: text("request_id"),
    outcome: text("outcome").notNull(),
    durationMs: integer("duration_ms").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("provider_usage_campaign_idx").on(table.campaignId)],
);

export const possibleDuplicates = pgTable(
  "possible_duplicates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entityType: text("entity_type").notNull(),
    recordAId: uuid("record_a_id").notNull(),
    recordBId: uuid("record_b_id").notNull(),
    signals: jsonb("signals").$type<Record<string, unknown>>().notNull(),
    similarity: numeric("similarity"),
    status: text("status").notNull().default("open"),
    reviewReason: text("review_reason"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("possible_duplicates_pair_idx").on(
      table.entityType,
      sql`LEAST(${table.recordAId}, ${table.recordBId})`,
      sql`GREATEST(${table.recordAId}, ${table.recordBId})`,
    ),
    check(
      "possible_duplicates_entity_type_check",
      sql`${table.entityType} IN ('account', 'contact')`,
    ),
    check(
      "possible_duplicates_status_check",
      sql`${table.status} IN ('open', 'merged', 'rejected')`,
    ),
  ],
);

export const facilities = pgTable(
  "facilities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    name: text("name"),
    address: text("address"),
    city: text("city"),
    state: text("state"),
    country: text("country").notNull().default("IN"),
    activity: text("activity"),
    status: text("status").notNull().default("unknown"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("facilities_account_idx").on(table.accountId),
    index("facilities_state_city_idx").on(table.state, table.city),
    check(
      "facilities_status_check",
      sql`${table.status} IN ('operating', 'planned', 'closed', 'unknown')`,
    ),
  ],
);

export const evidence = pgTable(
  "evidence",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "cascade",
    }),
    facilityId: uuid("facility_id").references(() => facilities.id, {
      onDelete: "cascade",
    }),
    contactId: uuid("contact_id"),
    field: text("field").notNull(),
    value: jsonb("value").$type<unknown>().notNull(),
    sourceType: text("source_type").notNull(),
    sourceUrl: text("source_url"),
    pageTitle: text("page_title"),
    excerpt: text("excerpt"),
    directness: text("directness").notNull(),
    confidence: text("confidence").notNull(),
    reviewStatus: text("review_status").notNull().default("unreviewed"),
    reviewReason: text("review_reason"),
    observedAt: timestamp("observed_at", { withTimezone: true }),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }).notNull(),
    sourceRecordId: uuid("source_record_id").references(() => sourceRecords.id, {
      onDelete: "set null",
    }),
    extractionMeta: jsonb("extraction_meta").$type<Record<string, unknown>>(),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("evidence_account_idx").on(table.accountId),
    index("evidence_facility_idx").on(table.facilityId),
    index("evidence_field_idx").on(table.field),
    check(
      "evidence_exactly_one_target_check",
      sql`num_nonnulls(${table.accountId}, ${table.facilityId}, ${table.contactId}) = 1`,
    ),
    check(
      "evidence_source_type_check",
      sql`${table.sourceType} IN ('official_website', 'government', 'association', 'b2b_provider', 'news', 'first_party', 'manual', 'other')`,
    ),
    check(
      "evidence_directness_check",
      sql`${table.directness} IN ('direct', 'inferred')`,
    ),
    check(
      "evidence_confidence_check",
      sql`${table.confidence} IN ('high', 'medium', 'low')`,
    ),
    check(
      "evidence_review_status_check",
      sql`${table.reviewStatus} IN ('unreviewed', 'accepted', 'rejected', 'conflicting', 'stale')`,
    ),
  ],
);

export const facilityAssets = pgTable(
  "facility_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    facilityId: uuid("facility_id")
      .notNull()
      .references(() => facilities.id, { onDelete: "cascade" }),
    assetClass: text("asset_class").notNull(),
    quantity: integer("quantity"),
    evidenceId: uuid("evidence_id").references(() => evidence.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("facility_assets_unique_idx").on(
      table.facilityId,
      table.assetClass,
    ),
  ],
);

export const ruleSets = pgTable(
  "rule_sets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    version: text("version").notNull(),
    config: jsonb("config").$type<Record<string, unknown>>().notNull(),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("rule_sets_version_idx").on(table.version),
    uniqueIndex("rule_sets_active_idx")
      .on(table.isActive)
      .where(sql`${table.isActive} = true`),
  ],
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    primaryContactId: uuid("primary_contact_id"),
    facilityId: uuid("facility_id").references(() => facilities.id, {
      onDelete: "set null",
    }),
    campaignId: uuid("campaign_id").references(() => discoveryCampaigns.id, {
      onDelete: "set null",
    }),
    ownerId: uuid("owner_id").references(() => users.id, {
      onDelete: "set null",
    }),
    qualificationStatus: text("qualification_status").notNull(),
    priority: text("priority").notNull(),
    overrideStatus: text("override_status"),
    overrideReason: text("override_reason"),
    overrideBy: uuid("override_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("leads_account_idx").on(table.accountId),
    index("leads_status_priority_idx").on(
      table.qualificationStatus,
      table.priority,
    ),
    check(
      "leads_qualification_status_check",
      sql`${table.qualificationStatus} IN ('qualified', 'needs_review', 'not_fit', 'incomplete')`,
    ),
    check("leads_priority_check", sql`${table.priority} IN ('A', 'B', 'C', 'D')`),
    check(
      "leads_override_status_check",
      sql`${table.overrideStatus} IS NULL OR ${table.overrideStatus} IN ('qualified', 'needs_review', 'not_fit', 'incomplete')`,
    ),
  ],
);

export const leadAssessments = pgTable(
  "lead_assessments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id"),
    facilityId: uuid("facility_id").references(() => facilities.id, {
      onDelete: "cascade",
    }),
    dimension: text("dimension").notNull(),
    status: text("status").notNull(),
    score: numeric("score"),
    coverage: numeric("coverage"),
    factorBreakdown: jsonb("factor_breakdown").$type<Array<Record<string, unknown>>>(),
    reasonCodes: text("reason_codes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    evidenceIds: uuid("evidence_ids")
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    missing: text("missing")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    ruleSetVersion: text("rule_set_version").notNull(),
    assessedAt: timestamp("assessed_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("lead_assessments_dim_score_idx").on(
      table.dimension,
      table.score,
      table.assessedAt,
    ),
    index("lead_assessments_lead_dim_idx").on(
      table.leadId,
      table.dimension,
      table.assessedAt,
    ),
    index("lead_assessments_facility_idx").on(table.facilityId),
    check(
      "lead_assessments_dimension_check",
      sql`${table.dimension} IN ('company_fit', 'buying_intent', 'contact_relevance', 'data_confidence', 'pdm_suitability')`,
    ),
  ],
);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: text("full_name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    email: text("email"),
    phoneE164: text("phone_e164"),
    phoneRaw: text("phone_raw"),
    linkedinUrl: text("linkedin_url"),
    emailStatus: text("email_status").notNull().default("unverified"),
    phoneStatus: text("phone_status").notNull().default("unverified"),
    mergedIntoId: uuid("merged_into_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("contacts_email_idx").on(table.email),
    index("contacts_phone_e164_idx").on(table.phoneE164),
    check(
      "contacts_email_status_check",
      sql`${table.emailStatus} IN ('unverified', 'valid', 'invalid', 'accept_all', 'webmail', 'disposable', 'unknown')`,
    ),
    check(
      "contacts_phone_status_check",
      sql`${table.phoneStatus} IN ('unverified', 'valid', 'invalid', 'unknown')`,
    ),
  ],
);

export const accountContacts = pgTable(
  "account_contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    facilityId: uuid("facility_id").references(() => facilities.id, {
      onDelete: "set null",
    }),
    jobTitle: text("job_title"),
    department: text("department"),
    seniority: text("seniority"),
    employmentStatus: text("employment_status").notNull().default("unknown"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull(),
    startDate: text("start_date"),
    endDate: text("end_date"),
    sourceRecordId: uuid("source_record_id").references(() => sourceRecords.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("account_contacts_unique_idx").on(
      table.accountId,
      table.contactId,
      table.facilityId,
      table.jobTitle,
    ),
    index("account_contacts_account_idx").on(table.accountId),
    check(
      "account_contacts_employment_status_check",
      sql`${table.employmentStatus} IN ('current', 'former', 'unknown')`,
    ),
  ],
);

export const contactVerifications = pgTable(
  "contact_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    channel: text("channel").notNull(),
    valueChecked: text("value_checked").notNull(),
    provider: text("provider").notNull(),
    result: text("result").notNull(),
    rawStatus: text("raw_status"),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("contact_verifications_contact_idx").on(
      table.contactId,
      table.checkedAt,
    ),
    check(
      "contact_verifications_channel_check",
      sql`${table.channel} IN ('email', 'phone')`,
    ),
  ],
);

export const imports = pgTable(
  "imports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => discoveryCampaigns.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    columnMapping: jsonb("column_mapping").$type<Record<string, string>>().notNull(),
    status: text("status").notNull().default("preview"),
    totalRows: integer("total_rows").notNull().default(0),
    acceptedRows: integer("accepted_rows").notNull().default(0),
    rejectedRows: integer("rejected_rows").notNull().default(0),
    errorReport: jsonb("error_report").$type<Record<string, unknown>>(),
    rawCsv: text("raw_csv"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("imports_campaign_idx").on(table.campaignId),
    check(
      "imports_status_check",
      sql`${table.status} IN ('preview', 'processing', 'completed', 'failed')`,
    ),
  ],
);

export const voiceAgentSettings = pgTable(
  "voice_agent_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    systemPrompt: text("system_prompt").notNull(),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("voice_agent_settings_key_idx").on(table.key)],
);

export const voiceCalls = pgTable(
  "voice_calls",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    contactName: text("contact_name").notNull(),
    contactNameNormalized: text("contact_name_normalized").notNull(),
    phoneE164: text("phone_e164"),
    channel: text("channel").notNull(),
    status: text("status").notNull().default("active"),
    summary: text("summary"),
    endedReason: text("ended_reason"),
    provider: text("provider").notNull(),
    externalCallSid: text("external_call_sid"),
    turnCount: integer("turn_count").notNull().default(0),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("voice_calls_account_idx").on(table.accountId),
    index("voice_calls_started_at_idx").on(table.startedAt),
    uniqueIndex("voice_calls_external_sid_idx")
      .on(table.externalCallSid)
      .where(sql`${table.externalCallSid} IS NOT NULL`),
    check(
      "voice_calls_channel_check",
      sql`${table.channel} IN ('browser', 'phone')`,
    ),
    check(
      "voice_calls_status_check",
      sql`${table.status} IN ('active', 'completed', 'failed', 'opted_out', 'transfer_requested')`,
    ),
    check(
      "voice_calls_provider_check",
      sql`${table.provider} IN ('gemini_live', 'twilio_gather')`,
    ),
  ],
);

export const voiceCallTranscripts = pgTable(
  "voice_call_transcripts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    callId: uuid("call_id")
      .notNull()
      .references(() => voiceCalls.id, { onDelete: "cascade" }),
    speaker: text("speaker").notNull(),
    text: text("text").notNull(),
    sequence: integer("sequence").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("voice_call_transcripts_call_seq_idx").on(
      table.callId,
      table.sequence,
    ),
    check(
      "voice_call_transcripts_speaker_check",
      sql`${table.speaker} IN ('user', 'assistant', 'system')`,
    ),
  ],
);

export const voiceCallInsights = pgTable(
  "voice_call_insights",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    callId: uuid("call_id")
      .notNull()
      .references(() => voiceCalls.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    note: text("note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("voice_call_insights_call_idx").on(table.callId),
    index("voice_call_insights_account_idx").on(table.accountId),
    check(
      "voice_call_insights_category_check",
      sql`${table.category} IN ('machine', 'downtime', 'monitoring', 'maintenance_pain', 'next_step', 'other')`,
    ),
  ],
);

export const voiceOptOuts = pgTable(
  "voice_opt_outs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "cascade",
    }),
    contactNameNormalized: text("contact_name_normalized"),
    phoneE164: text("phone_e164"),
    channel: text("channel").notNull().default("all"),
    reason: text("reason").notNull(),
    sourceCallId: uuid("source_call_id").references(() => voiceCalls.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("voice_opt_outs_account_contact_idx").on(
      table.accountId,
      table.contactNameNormalized,
    ),
    index("voice_opt_outs_phone_idx").on(table.phoneE164),
    check(
      "voice_opt_outs_channel_check",
      sql`${table.channel} IN ('browser', 'phone', 'all')`,
    ),
    check(
      "voice_opt_outs_target_check",
      sql`${table.phoneE164} IS NOT NULL OR (${table.accountId} IS NOT NULL AND ${table.contactNameNormalized} IS NOT NULL)`,
    ),
  ],
);

// === Problems 3-6 Shared Core (M1) ===

export const policySettings = pgTable(
  "policy_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    mode: text("mode").notNull().default("autonomous"),
    businessHoursStart: text("business_hours_start").notNull().default("09:00"),
    businessHoursEnd: text("business_hours_end").notNull().default("18:00"),
    businessDays: integer("business_days")
      .array()
      .notNull()
      .default(sql`ARRAY[1,2,3,4,5,6]::integer[]`),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    requireApprovalForExternal: boolean("require_approval_for_external")
      .notNull()
      .default(false),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("policy_settings_key_idx").on(table.key),
    check(
      "policy_settings_mode_check",
      sql`${table.mode} IN ('autonomous', 'copilot')`,
    ),
  ],
);

export const pipelineStages = pgTable(
  "pipeline_stages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull().unique("pipeline_stages_key_unique"),
    name: text("name").notNull(),
    position: integer("position").notNull(),
    probability: integer("probability").notNull().default(0),
    isWon: boolean("is_won").notNull().default(false),
    isLost: boolean("is_lost").notNull().default(false),
    allowedNextKeys: text("allowed_next_keys")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    isSample: boolean("is_sample").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("pipeline_stages_position_idx").on(table.position),
    check(
      "pipeline_stages_probability_check",
      sql`${table.probability} >= 0 AND ${table.probability} <= 100`,
    ),
  ],
);

export const opportunities = pgTable(
  "opportunities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id").references(() => leads.id, {
      onDelete: "set null",
    }),
    facilityId: uuid("facility_id").references(() => facilities.id, {
      onDelete: "set null",
    }),
    primaryContactId: uuid("primary_contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    ownerId: uuid("owner_id").references(() => users.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    stageKey: text("stage_key")
      .notNull()
      .references(() => pipelineStages.key),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull().default(0),
    currency: text("currency").notNull().default("INR"),
    region: text("region"),
    expectedCloseDate: text("expected_close_date"),
    nextAction: text("next_action"),
    nextActionDueAt: timestamp("next_action_due_at", { withTimezone: true }),
    lostReason: text("lost_reason"),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    isSample: boolean("is_sample").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("opportunities_account_idx").on(table.accountId),
    index("opportunities_stage_idx").on(table.stageKey),
    index("opportunities_owner_idx").on(table.ownerId),
    index("opportunities_lead_idx").on(table.leadId),
    check("opportunities_amount_check", sql`${table.amountPaise} >= 0`),
  ],
);

export const opportunityStageHistory = pgTable(
  "opportunity_stage_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    opportunityId: uuid("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    fromStageKey: text("from_stage_key"),
    toStageKey: text("to_stage_key").notNull(),
    reason: text("reason").notNull(),
    changedBy: uuid("changed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    changedByType: text("changed_by_type").notNull().default("user"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("opportunity_stage_history_opp_idx").on(
      table.opportunityId,
      table.createdAt,
    ),
    check(
      "opportunity_stage_history_actor_check",
      sql`${table.changedByType} IN ('user', 'system', 'agent')`,
    ),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    opportunityId: uuid("opportunity_id").references(() => opportunities.id, {
      onDelete: "set null",
    }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    type: text("type").notNull(),
    direction: text("direction"),
    summary: text("summary").notNull(),
    body: text("body"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    actorType: text("actor_type").notNull().default("user"),
    actorId: uuid("actor_id"),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("activities_account_occurred_idx").on(
      table.accountId,
      table.occurredAt,
    ),
    index("activities_opportunity_idx").on(table.opportunityId),
    check(
      "activities_type_check",
      sql`${table.type} IN ('note', 'call', 'email', 'whatsapp', 'web_chat', 'task', 'stage_change', 'demo', 'quote', 'order', 'payment', 'system')`,
    ),
    check(
      "activities_direction_check",
      sql`${table.direction} IS NULL OR ${table.direction} IN ('inbound', 'outbound', 'internal')`,
    ),
    check(
      "activities_actor_type_check",
      sql`${table.actorType} IN ('user', 'system', 'agent')`,
    ),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "cascade",
    }),
    opportunityId: uuid("opportunity_id").references(() => opportunities.id, {
      onDelete: "set null",
    }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    taskType: text("task_type").notNull().default("follow_up"),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull().default("pending"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    assigneeId: uuid("assignee_id").references(() => users.id, {
      onDelete: "set null",
    }),
    idempotencyKey: text("idempotency_key"),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedBy: text("locked_by"),
    lastError: text("last_error"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tasks_idempotency_idx")
      .on(table.idempotencyKey)
      .where(sql`${table.idempotencyKey} IS NOT NULL`),
    index("tasks_claim_idx").on(table.status, table.dueAt),
    index("tasks_account_idx").on(table.accountId),
    index("tasks_opportunity_idx").on(table.opportunityId),
    check(
      "tasks_type_check",
      sql`${table.taskType} IN ('follow_up', 'callback', 'reminder', 'demo_prep', 'renewal', 'expansion', 'approval', 'other')`,
    ),
    check(
      "tasks_status_check",
      sql`${table.status} IN ('pending', 'queued', 'running', 'completed', 'cancelled', 'failed')`,
    ),
  ],
);

// === Problem 3: Conversations & Inbox (M2) ===

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "cascade",
    }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    opportunityId: uuid("opportunity_id").references(() => opportunities.id, {
      onDelete: "set null",
    }),
    channel: text("channel").notNull(),
    status: text("status").notNull().default("open"),
    subject: text("subject"),
    externalThreadId: text("external_thread_id"),
    participantName: text("participant_name"),
    participantAddress: text("participant_address"),
    lastCustomerMessageAt: timestamp("last_customer_message_at", {
      withTimezone: true,
    }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    aiSummary: text("ai_summary"),
    aiObjections: text("ai_objections")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    aiDraftReply: text("ai_draft_reply"),
    aiProviderUsed: text("ai_provider_used"),
    escalationReason: text("escalation_reason"),
    publicTokenHash: text("public_token_hash"),
    publicTokenExpiresAt: timestamp("public_token_expires_at", {
      withTimezone: true,
    }),
    isMock: boolean("is_mock").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("conversations_account_idx").on(table.accountId),
    index("conversations_status_idx").on(table.status),
    index("conversations_channel_idx").on(table.channel),
    index("conversations_last_msg_idx").on(table.lastMessageAt),
    uniqueIndex("conversations_public_token_idx")
      .on(table.publicTokenHash)
      .where(sql`${table.publicTokenHash} IS NOT NULL`),
    check(
      "conversations_channel_check",
      sql`${table.channel} IN ('email', 'whatsapp', 'web_chat')`,
    ),
    check(
      "conversations_status_check",
      sql`${table.status} IN ('open', 'pending_approval', 'escalated', 'closed', 'opted_out')`,
    ),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    direction: text("direction").notNull(),
    channel: text("channel").notNull(),
    messageKind: text("message_kind").notNull().default("free_form"),
    senderType: text("sender_type").notNull(),
    senderName: text("sender_name"),
    body: text("body").notNull(),
    approvalStatus: text("approval_status").notNull().default("not_required"),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    deliveryStatus: text("delivery_status").notNull().default("received"),
    provider: text("provider").notNull(),
    externalMessageId: text("external_message_id"),
    idempotencyKey: text("idempotency_key"),
    isMock: boolean("is_mock").notNull().default(true),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("messages_conversation_created_idx").on(
      table.conversationId,
      table.createdAt,
    ),
    uniqueIndex("messages_idempotency_idx")
      .on(table.idempotencyKey)
      .where(sql`${table.idempotencyKey} IS NOT NULL`),
    check(
      "messages_direction_check",
      sql`${table.direction} IN ('inbound', 'outbound', 'internal')`,
    ),
    check(
      "messages_channel_check",
      sql`${table.channel} IN ('email', 'whatsapp', 'web_chat', 'internal')`,
    ),
    check(
      "messages_kind_check",
      sql`${table.messageKind} IN ('free_form', 'template', 'note')`,
    ),
    check(
      "messages_sender_check",
      sql`${table.senderType} IN ('customer', 'agent', 'user', 'system')`,
    ),
    check(
      "messages_approval_check",
      sql`${table.approvalStatus} IN ('not_required', 'pending_approval', 'approved', 'rejected')`,
    ),
    check(
      "messages_delivery_check",
      sql`${table.deliveryStatus} IN ('draft', 'queued', 'mock_sent', 'received', 'blocked', 'delivered')`,
    ),
  ],
);

// === Problem 4: Follow-ups, Reminders & Mock Calendar Demos (M3) ===

export const demoBookings = pgTable(
  "demo_bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    opportunityId: uuid("opportunity_id").references(() => opportunities.id, {
      onDelete: "set null",
    }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    hostKey: text("host_key").notNull(),
    hostName: text("host_name").notNull(),
    slotStartUtc: timestamp("slot_start_utc", { withTimezone: true }).notNull(),
    slotEndUtc: timestamp("slot_end_utc", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("booked"),
    meetingTitle: text("meeting_title").notNull(),
    mockMeetingUrl: text("mock_meeting_url").notNull(),
    rescheduledFromId: uuid("rescheduled_from_id"),
    notes: text("notes"),
    followUpTaskId: uuid("follow_up_task_id").references(() => tasks.id, {
      onDelete: "set null",
    }),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("demo_bookings_active_slot_idx")
      .on(table.hostKey, table.slotStartUtc)
      .where(sql`${table.status} = 'booked'`),
    index("demo_bookings_account_idx").on(table.accountId),
    index("demo_bookings_slot_idx").on(table.slotStartUtc),
    check(
      "demo_bookings_status_check",
      sql`${table.status} IN ('booked', 'rescheduled', 'cancelled', 'completed', 'missed')`,
    ),
  ],
);

export const taskDeliveries = pgTable(
  "task_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key").notNull().unique("task_deliveries_idem_unique"),
    channel: text("channel").notNull(),
    status: text("status").notNull(),
    detail: text("detail"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("task_deliveries_task_idx").on(table.taskId),
    check(
      "task_deliveries_status_check",
      sql`${table.status} IN ('mock_sent', 'cancelled_opt_out', 'blocked_policy', 'completed')`,
    ),
  ],
);

// === Problem 5: Quotes, POs, Sales Orders, Mock Payments & Renewals (M4) ===

export const catalogueProducts = pgTable(
  "catalogue_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sku: text("sku").notNull().unique("catalogue_products_sku_unique"),
    name: text("name").notNull(),
    description: text("description"),
    unitLabel: text("unit_label").notNull().default("unit"),
    unitPricePaise: bigint("unit_price_paise", { mode: "number" }).notNull(),
    maxDiscountPct: integer("max_discount_pct").notNull().default(10),
    taxRatePct: integer("tax_rate_pct").notNull().default(18),
    isSample: boolean("is_sample").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("catalogue_price_check", sql`${table.unitPricePaise} >= 0`),
    check(
      "catalogue_discount_check",
      sql`${table.maxDiscountPct} >= 0 AND ${table.maxDiscountPct} <= 100`,
    ),
  ],
);

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    opportunityId: uuid("opportunity_id").references(() => opportunities.id, {
      onDelete: "set null",
    }),
    quoteNumber: text("quote_number").notNull().unique("quotes_number_unique"),
    currentVersion: integer("current_version").notNull().default(1),
    status: text("status").notNull().default("draft"),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("quotes_account_idx").on(table.accountId),
    check(
      "quotes_status_check",
      sql`${table.status} IN ('draft', 'pending_discount_approval', 'sent_mock', 'changes_requested', 'accepted', 'rejected', 'expired')`,
    ),
  ],
);

export interface QuoteLineSnapshot {
  sku: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
  discountPct: number;
  maxDiscountPct: number;
  taxRatePct: number;
  lineSubtotalPaise: number;
  lineDiscountPaise: number;
  lineTaxPaise: number;
  lineTotalPaise: number;
}

export const quoteVersions = pgTable(
  "quote_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quoteId: uuid("quote_id")
      .notNull()
      .references(() => quotes.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    lineItems: jsonb("line_items").$type<QuoteLineSnapshot[]>().notNull(),
    subtotalPaise: bigint("subtotal_paise", { mode: "number" }).notNull(),
    discountPaise: bigint("discount_paise", { mode: "number" }).notNull(),
    taxPaise: bigint("tax_paise", { mode: "number" }).notNull(),
    totalPaise: bigint("total_paise", { mode: "number" }).notNull(),
    maxDiscountPctApplied: integer("max_discount_pct_applied").notNull().default(0),
    requiresDiscountApproval: boolean("requires_discount_approval")
      .notNull()
      .default(false),
    discountApprovalStatus: text("discount_approval_status")
      .notNull()
      .default("not_required"),
    discountApprovedBy: uuid("discount_approved_by").references(() => users.id, {
      onDelete: "set null",
    }),
    discountApprovedAt: timestamp("discount_approved_at", { withTimezone: true }),
    validUntil: timestamp("valid_until", { withTimezone: true }).notNull(),
    buyerTokenHash: text("buyer_token_hash"),
    buyerDecision: text("buyer_decision"),
    buyerDecisionNote: text("buyer_decision_note"),
    buyerDecidedAt: timestamp("buyer_decided_at", { withTimezone: true }),
    notes: text("notes"),
    isSample: boolean("is_sample").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("quote_versions_quote_ver_idx").on(
      table.quoteId,
      table.versionNumber,
    ),
    uniqueIndex("quote_versions_token_idx")
      .on(table.buyerTokenHash)
      .where(sql`${table.buyerTokenHash} IS NOT NULL`),
    check(
      "quote_versions_discount_approval_check",
      sql`${table.discountApprovalStatus} IN ('not_required', 'pending_approval', 'approved', 'rejected')`,
    ),
    check(
      "quote_versions_buyer_decision_check",
      sql`${table.buyerDecision} IS NULL OR ${table.buyerDecision} IN ('accepted', 'rejected', 'changes_requested')`,
    ),
  ],
);

export const buyerPos = pgTable(
  "buyer_pos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    quoteId: uuid("quote_id")
      .notNull()
      .references(() => quotes.id, { onDelete: "cascade" }),
    quoteVersionId: uuid("quote_version_id")
      .notNull()
      .references(() => quoteVersions.id, { onDelete: "restrict" }),
    poNumber: text("po_number").notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    status: text("status").notNull().default("received"),
    notes: text("notes"),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("buyer_pos_account_idx").on(table.accountId),
    check("buyer_pos_amount_check", sql`${table.amountPaise} >= 0`),
    check(
      "buyer_pos_status_check",
      sql`${table.status} IN ('received', 'verified', 'rejected')`,
    ),
  ],
);

export const salesOrders = pgTable(
  "sales_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    opportunityId: uuid("opportunity_id").references(() => opportunities.id, {
      onDelete: "set null",
    }),
    quoteId: uuid("quote_id")
      .notNull()
      .references(() => quotes.id, { onDelete: "restrict" }),
    quoteVersionId: uuid("quote_version_id")
      .notNull()
      .references(() => quoteVersions.id, { onDelete: "restrict" }),
    buyerPoId: uuid("buyer_po_id").references(() => buyerPos.id, {
      onDelete: "set null",
    }),
    orderNumber: text("order_number").notNull().unique("sales_orders_number_unique"),
    totalPaise: bigint("total_paise", { mode: "number" }).notNull(),
    paidPaise: bigint("paid_paise", { mode: "number" }).notNull().default(0),
    paymentStatus: text("payment_status").notNull().default("unpaid"),
    deliveryStatus: text("delivery_status").notNull().default("pending_handoff"),
    handedOffAt: timestamp("handed_off_at", { withTimezone: true }),
    renewalDueAt: timestamp("renewal_due_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("sales_orders_account_idx").on(table.accountId),
    check(
      "sales_orders_payment_status_check",
      sql`${table.paymentStatus} IN ('unpaid', 'partially_paid', 'paid')`,
    ),
    check(
      "sales_orders_delivery_status_check",
      sql`${table.deliveryStatus} IN ('pending_handoff', 'handed_off', 'live')`,
    ),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    salesOrderId: uuid("sales_order_id")
      .notNull()
      .references(() => salesOrders.id, { onDelete: "cascade" }),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    method: text("method").notNull().default("mock_neft"),
    status: text("status").notNull().default("mock_succeeded"),
    reference: text("reference").notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique("payments_idem_unique"),
    isMock: boolean("is_mock").notNull().default(true),
    paidAt: timestamp("paid_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("payments_order_idx").on(table.salesOrderId),
    check("payments_amount_check", sql`${table.amountPaise} > 0`),
    check(
      "payments_method_check",
      sql`${table.method} IN ('mock_neft', 'mock_upi', 'mock_card')`,
    ),
    check(
      "payments_status_check",
      sql`${table.status} IN ('mock_succeeded', 'mock_failed')`,
    ),
  ],
);

// === Problem 6: Pipeline Owner History (M5) ===

export const opportunityOwnerHistory = pgTable(
  "opportunity_owner_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    opportunityId: uuid("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    fromOwnerId: uuid("from_owner_id").references(() => users.id, {
      onDelete: "set null",
    }),
    toOwnerId: uuid("to_owner_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reason: text("reason").notNull(),
    changedBy: uuid("changed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("opportunity_owner_history_opp_idx").on(
      table.opportunityId,
      table.createdAt,
    ),
  ],
);






