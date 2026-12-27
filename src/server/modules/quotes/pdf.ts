import type { QuoteLineSnapshot } from "@/db/schema";

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function inrAscii(paise: number): string {
  const rs = paise / 100;
  return `INR ${rs.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/**
 * Generates a valid, lightweight PDF 1.4 buffer on request from an immutable quote version.
 * Zero object storage, zero native binaries.
 */
export function buildQuotePdfBuffer(input: {
  quoteNumber: string;
  versionNumber: number;
  accountName: string;
  status: string;
  validUntilIst: string;
  lineItems: QuoteLineSnapshot[];
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
  notes?: string | null;
}): Buffer {
  const lines: string[] = [
    "OSWAR Teck - Commercial Quote (SAMPLE, NOT APPROVED BY OSWAR TECK)",
    "--------------------------------------------------------------------",
    `Quote: ${input.quoteNumber}   Version: v${input.versionNumber}   Status: ${input.status}`,
    `Customer: ${input.accountName}`,
    `Valid Until: ${input.validUntilIst} IST`,
    "--------------------------------------------------------------------",
    "Line Items:",
  ];

  for (const item of input.lineItems) {
    lines.push(
      `  ${item.sku} | ${item.name.slice(0, 38)} | Qty ${item.quantity} | Disc ${item.discountPct}% | ${inrAscii(item.lineTotalPaise)}`,
    );
  }

  lines.push("--------------------------------------------------------------------");
  lines.push(`Subtotal: ${inrAscii(input.subtotalPaise)}`);
  lines.push(`Discount: -${inrAscii(input.discountPaise)}`);
  lines.push(`GST (Sample): ${inrAscii(input.taxPaise)}`);
  lines.push(`TOTAL: ${inrAscii(input.totalPaise)}`);
  if (input.notes) {
    lines.push("--------------------------------------------------------------------");
    lines.push(`Notes: ${input.notes.slice(0, 120)}`);
  }

  const streamOps = [
    "BT",
    "/F1 10 Tf",
    "40 780 Td",
    "15 TL",
    ...lines.map((line, i) =>
      i === 0 ? `(${escapePdfText(line)}) Tj` : `T* (${escapePdfText(line)}) Tj`,
    ),
    "ET",
  ].join("\n");

  const objects: string[] = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${Buffer.byteLength(streamOps, "utf8")} >> stream\n${streamOps}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, "utf8"));
    body += `${obj}\n`;
  }

  const xrefOffset = Buffer.byteLength(body, "utf8");
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(body, "utf8");
}
