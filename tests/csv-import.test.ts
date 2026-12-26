import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  escapeCsvFormula,
  mapAndValidateCsvRows,
  parseCsv,
  serializeCsv,
  suggestColumnMapping,
} from "@/server/modules/imports/csv";

describe("CSV parser and formula escaping", () => {
  it("escapes spreadsheet formula prefixes on export", () => {
    expect(escapeCsvFormula('=HYPERLINK("http://x.example")')).toBe(
      '\'=HYPERLINK("http://x.example")',
    );
    expect(escapeCsvFormula("+123")).toBe("'+123");
    expect(escapeCsvFormula("-123")).toBe("'-123");
    expect(escapeCsvFormula("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(escapeCsvFormula("normal text")).toBe("normal text");

    const exported = serializeCsv(
      ["note"],
      [['=HYPERLINK("http://x.example")']],
    );
    expect(exported).toContain("\"'=HYPERLINK(\"\"http://x.example\"\")\"");
  });

  it("parses fixtures/csv/leads_import.csv accurately (19 data rows, rows 17 & 18 rejected, row 19 formula preserved)", async () => {
    const csvText = await fs.readFile(
      path.join(process.cwd(), "fixtures", "csv", "leads_import.csv"),
      "utf8",
    );
    const { headers, rows } = parseCsv(csvText);
    expect(rows).toHaveLength(19);

    const mapping = suggestColumnMapping(headers);
    expect(mapping.company_name).toBe("company_name");

    const { valid, rejected } = mapAndValidateCsvRows(headers, rows, mapping);
    expect(valid).toHaveLength(17);
    expect(rejected).toEqual([
      { rowNumber: 17, reason: "company name missing", companyName: "" },
      {
        rowNumber: 18,
        reason: "invalid email",
        companyName: "Sutlej Castings Pvt Ltd",
      },
    ]);

    const row19 = valid.find((r) => r.rowNumber === 19);
    expect(row19?.sourceNote).toBe('=HYPERLINK("http://x.example")');
  });
});
