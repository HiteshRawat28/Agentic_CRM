import crypto from "node:crypto";

export const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CSV_ROWS = 5_000;

export const STANDARD_CSV_COLUMNS = [
  "company_name",
  "website",
  "cin",
  "industry",
  "sub_industry",
  "city",
  "state",
  "facility_name",
  "facility_address",
  "contact_name",
  "job_title",
  "email",
  "phone",
  "source_note",
  "source_url",
] as const;

export type StandardCsvColumn = (typeof STANDARD_CSV_COLUMNS)[number];

/**
 * Parses RFC-4180 CSV text handling CRLF/LF, UTF-8 BOM, quoted fields, and
 * escaped double quotes ("" -> ").
 */
export function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const input = text.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      row.push(field);
      field = "";
      if (input[i + 1] === "\n") i++;
      if (row.some((cell) => cell.length > 0)) {
        records.push(row);
      }
      row = [];
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      if (row.some((cell) => cell.length > 0)) {
        records.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  row.push(field);
  if (row.some((cell) => cell.length > 0)) {
    records.push(row);
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0]!.map((h) => h.trim());
  const rows = records.slice(1);
  return { headers, rows };
}

/**
 * Escapes spreadsheet formula injection prefixes (=, +, -, @, tab, CR)
 * on CSV export (TECHNICAL_ARCHITECTURE.md §8, DATA_CONTRACT.md row 19).
 */
export function escapeCsvFormula(value: string): string {
  if (!value) return "";
  const first = value[0];
  if (
    first === "=" ||
    first === "+" ||
    first === "-" ||
    first === "@" ||
    first === "\t" ||
    first === "\r"
  ) {
    return `'${value}`;
  }
  return value;
}

export function serializeCsvCell(raw: unknown): string {
  const safe = escapeCsvFormula(raw === null || raw === undefined ? "" : String(raw));
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function serializeCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(serializeCsvCell).join(","),
    ...rows.map((r) => r.map(serializeCsvCell).join(",")),
  ];
  return lines.join("\n") + "\n";
}

export function suggestColumnMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const h of headers) {
    const norm = h.trim().toLowerCase().replace(/\s+/g, "_");
    if ((STANDARD_CSV_COLUMNS as readonly string[]).includes(norm)) {
      mapping[norm] = h;
    }
  }
  return mapping;
}

export interface ParsedImportRow {
  rowNumber: number; // 1-indexed without header, per DATA_CONTRACT.md
  companyName: string;
  website: string | null;
  cin: string | null;
  industry: string | null;
  subIndustry: string | null;
  city: string | null;
  state: string | null;
  contactName: string | null;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  sourceNote: string | null;
  sourceUrl: string | null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function mapAndValidateCsvRows(
  headers: string[],
  rawRows: string[][],
  mapping: Record<string, string>,
): {
  valid: ParsedImportRow[];
  rejected: Array<{ rowNumber: number; reason: string; companyName: string }>;
} {
  const headerIndex = new Map<string, number>();
  headers.forEach((h, i) => headerIndex.set(h, i));

  const getCell = (row: string[], targetField: string): string => {
    const col = mapping[targetField];
    if (!col) return "";
    const idx = headerIndex.get(col);
    if (idx === undefined) return "";
    return (row[idx] ?? "").trim();
  };

  const valid: ParsedImportRow[] = [];
  const rejected: Array<{ rowNumber: number; reason: string; companyName: string }> =
    [];

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 1;
    const companyName = getCell(row, "company_name");
    const emailRaw = getCell(row, "email");

    if (!companyName) {
      rejected.push({
        rowNumber,
        reason: "company name missing",
        companyName: "",
      });
      return;
    }

    if (emailRaw && !EMAIL_REGEX.test(emailRaw)) {
      rejected.push({
        rowNumber,
        reason: "invalid email",
        companyName,
      });
      return;
    }

    valid.push({
      rowNumber,
      companyName,
      website: getCell(row, "website") || null,
      cin: getCell(row, "cin") || null,
      industry: getCell(row, "industry") || null,
      subIndustry: getCell(row, "sub_industry") || null,
      city: getCell(row, "city") || null,
      state: getCell(row, "state") || null,
      contactName: getCell(row, "contact_name") || null,
      jobTitle: getCell(row, "job_title") || null,
      email: emailRaw ? emailRaw.toLowerCase() : null,
      phone: getCell(row, "phone") || null,
      sourceNote: getCell(row, "source_note") || null,
      sourceUrl: getCell(row, "source_url") || null,
    });
  });

  return { valid, rejected };
}

export function hashNormalizedCsvRow(row: {
  normalizedName: string;
  domain: string | null;
  cin: string | null;
  city: string | null;
  state: string | null;
  sourceNote: string | null;
}): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(row), "utf8")
    .digest("hex");
}
