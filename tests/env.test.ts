import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

const VALID_ENV = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/crm",
  SESSION_SECRET: "a".repeat(32),
  DEMO_LOGIN_EMAIL: "Demo@Example.com",
  DEMO_LOGIN_PASSWORD: "demo-password",
  PROVIDER_MODE: "mock",
  NODE_ENV: "test",
};

describe("parseEnv", () => {
  it("parses valid config and lowercases demo email", () => {
    const env = parseEnv(VALID_ENV);
    expect(env.DEMO_LOGIN_EMAIL).toBe("demo@example.com");
    expect(env.PROVIDER_MODE).toBe("mock");
  });

  it("defaults PROVIDER_MODE to mock", () => {
    const env = parseEnv({
      ...VALID_ENV,
      PROVIDER_MODE: undefined,
    });
    expect(env.PROVIDER_MODE).toBe("mock");
  });

  it("rejects short SESSION_SECRET", () => {
    expect(() =>
      parseEnv({
        ...VALID_ENV,
        SESSION_SECRET: "too-short",
      }),
    ).toThrow(/SESSION_SECRET/);
  });

  it("rejects missing DATABASE_URL", () => {
    expect(() =>
      parseEnv({
        ...VALID_ENV,
        DATABASE_URL: "",
      }),
    ).toThrow(/DATABASE_URL/);
  });
});
