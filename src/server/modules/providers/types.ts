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
