export type ProviderErrorKind =
  | "rate_limited"
  | "timeout"
  | "auth"
  | "quota"
  | "invalid_response"
  | "upstream";

export interface ProviderUsageMeta {
  units?: number;
  requestId?: string;
}

export type Outcome<T> =
  | { ok: true; data: T; usage: ProviderUsageMeta }
  | { ok: false; kind: ProviderErrorKind; message?: string; retryAfterMs?: number };

export interface Page<T> {
  items: T[];
  page: number;
  totalPages: number;
  nextCursor: string | null;
}

export interface CompanyFilters {
  industry: "steel" | "automobile" | "textile";
  country?: string;
}

export interface CompanyRef {
  domain?: string | null;
  externalId?: string | null;
}

export interface RawCompany {
  provider: string;
  externalId: string;
  name: string;
  domain: string | null;
  websiteUrl: string | null;
  industry: string | null;
  keywords: string[];
  estimatedEmployees: number | null;
  hqCity: string | null;
  hqState: string | null;
  hqCountry: string | null;
  rawAddress: string | null;
  shortDescription: string | null;
  foundedYear: number | null;
  rawPayload: Record<string, unknown>;
  sourceUrl: string | null;
}

export interface CompanyDiscoveryProvider {
  readonly name: string;
  searchCompanies(
    filters: CompanyFilters,
    cursor?: string,
  ): Promise<Outcome<Page<RawCompany>>>;
  enrichCompany(ref: CompanyRef): Promise<Outcome<RawCompany | null>>;
}

export interface WebPage {
  id: string;
  url: string;
  title: string;
  publishedDate: string | null;
  text: string;
  highlights: string[];
}

export interface WebResearchContext {
  domain?: string | null;
  providerId?: string | null;
}

export interface WebResearchProvider {
  readonly name: string;
  search(
    query: string,
    limit: number,
    ctx?: WebResearchContext,
  ): Promise<Outcome<WebPage[]>>;
}

export type ClaimField =
  | "facility_location"
  | "manufacturing_activity"
  | "sub_industry"
  | "asset_class"
  | "continuous_operation"
  | "scale_employees"
  | "monitoring_system"
  | "maintenance_signal";

export type EvidenceSourceType =
  | "official_website"
  | "government"
  | "association"
  | "b2b_provider"
  | "news"
  | "first_party"
  | "manual"
  | "other";

export interface ExtractedClaim {
  field: ClaimField;
  value: string | number | boolean;
  excerpt: string;
  sourceUrl: string;
  directness: "direct" | "inferred";
  sourceType: EvidenceSourceType;
}

export interface LlmExtractionResult {
  claims: ExtractedClaim[];
  model: string;
  promptVersion: string;
  schemaVersion: string;
}

export interface LlmProvider {
  readonly name: string;
  extractClaims(
    pages: WebPage[],
    ctx?: WebResearchContext,
  ): Promise<Outcome<LlmExtractionResult>>;
}

export interface ContactSearchHit {
  externalId: string;
  firstName: string;
  lastNameObfuscated: string | null;
  title: string | null;
}

export interface RawContact {
  provider: string;
  externalId: string;
  fullName: string;
  title: string | null;
  department: string | null;
  seniority: string | null;
  email: string | null;
  linkedinUrl: string | null;
  employmentStatus: "current" | "former" | "unknown";
  startDate: string | null;
  endDate: string | null;
  rawPayload: Record<string, unknown>;
}

export interface ContactDiscoveryProvider {
  readonly name: string;
  searchContacts(
    domain: string,
    limit: number,
  ): Promise<Outcome<ContactSearchHit[]>>;
  enrichContact(personId: string): Promise<Outcome<RawContact | null>>;
}

export type EmailVerificationStatus =
  | "valid"
  | "invalid"
  | "accept_all"
  | "webmail"
  | "disposable"
  | "unknown";

export interface EmailVerificationResult {
  email: string;
  status: EmailVerificationStatus;
  rawStatus: string;
  score: number | null;
  provider: string;
}

export interface EmailVerificationProvider {
  readonly name: string;
  verifyEmail(email: string): Promise<Outcome<EmailVerificationResult>>;
}
