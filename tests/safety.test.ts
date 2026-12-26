import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

async function collectFiles(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(full)));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe("pre-show safety checks (BUILD_NOW.md)", () => {
  it("ensures app code in src/ never references ground_truth.json", async () => {
    const srcFiles = await collectFiles(path.join(process.cwd(), "src"));
    expect(srcFiles.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const file of srcFiles) {
      const content = await fs.readFile(file, "utf8");
      if (content.includes("ground_truth")) {
        offenders.push(path.relative(process.cwd(), file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("ensures no unapproved outreach endpoints (send, whatsapp, sms, outreach) exist in src/app/api", async () => {
    const apiFiles = await collectFiles(
      path.join(process.cwd(), "src", "app", "api"),
    );
    const forbidden = apiFiles.filter(
      (file) =>
        !file.includes(`${path.sep}api${path.sep}v1${path.sep}calls${path.sep}`) &&
        /(send|call|whatsapp|sms|outreach)/i.test(file),
    );
    expect(forbidden).toEqual([]);
  });
});
