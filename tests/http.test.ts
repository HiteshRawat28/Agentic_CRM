import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/health/route";
import { jsonError } from "@/lib/http";

describe("HTTP helpers and probes", () => {
  it("returns 200 ok from /health", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });

  it("formats error envelope according to API_SPEC", async () => {
    const res = jsonError("VALIDATION_FAILED", "Bad input", 400, {
      details: [{ field: "email", issue: "invalid" }],
      requestId: "req-123",
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: {
        code: "VALIDATION_FAILED",
        message: "Bad input",
        details: [{ field: "email", issue: "invalid" }],
        requestId: "req-123",
      },
    });
  });
});
