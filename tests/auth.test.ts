import { describe, expect, it } from "vitest";
import {
  createAuditService,
  type AuditEventInput,
  type AuditRepository,
} from "@/server/modules/audit/service";
import type { AuthRepository, SessionWithUser, UserRecord } from "@/server/modules/auth/repository";
import {
  constantTimeEqual,
  createAuthService,
  LoginRateLimiter,
  verifyCsrfToken,
} from "@/server/modules/auth/service";

function createInMemoryDeps() {
  const demoUser: UserRecord = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "demo@example.com",
    name: "Demo Admin",
    role: "admin",
    isActive: true,
  };
  const sessions = new Map<string, SessionWithUser>();
  const audits: AuditEventInput[] = [];

  const repo: AuthRepository = {
    async findActiveUserByEmail(email) {
      return email === demoUser.email && demoUser.isActive ? demoUser : null;
    },
    async createSession({ userId, tokenHash, expiresAt }) {
      const id = "22222222-2222-4222-8222-222222222222";
      sessions.set(tokenHash, {
        sessionId: id,
        tokenHash,
        expiresAt,
        user: { ...demoUser, id: userId },
      });
      return { id, expiresAt };
    },
    async findValidSessionByTokenHash(tokenHash, now) {
      const session = sessions.get(tokenHash);
      if (!session || session.expiresAt <= now) return null;
      return session;
    },
    async deleteSessionByTokenHash(tokenHash) {
      sessions.delete(tokenHash);
    },
  };

  const auditRepo: AuditRepository = {
    async insert(input) {
      audits.push(input);
    },
  };

  const service = createAuthService({
    repo,
    audit: createAuditService(auditRepo),
    config: {
      demoEmail: "demo@example.com",
      demoPassword: "correct-horse-battery-staple",
      sessionSecret: "s".repeat(32),
    },
    rateLimiter: new LoginRateLimiter(),
  });

  return { service, sessions, audits, demoUser };
}

describe("auth service", () => {
  it("compares strings in constant time regardless of length", () => {
    expect(constantTimeEqual("secret", "secret")).toBe(true);
    expect(constantTimeEqual("secret", "secret2")).toBe(false);
    expect(constantTimeEqual("short", "a-much-longer-string")).toBe(false);
  });

  it("logs in with matching env credentials, hashes token, and records audit", async () => {
    const { service, sessions, audits } = createInMemoryDeps();

    const result = await service.login({
      email: "DEMO@example.com",
      password: "correct-horse-battery-staple",
      clientKey: "127.0.0.1",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // Raw token must never be stored in the DB map.
    expect(sessions.has(result.sessionToken)).toBe(false);
    expect(sessions.size).toBe(1);
    expect(audits).toHaveLength(1);
    expect(audits[0]?.action).toBe("auth.login");

    const loaded = await service.getSessionFromToken(result.sessionToken);
    expect(loaded?.user.email).toBe("demo@example.com");
    expect(verifyCsrfToken(loaded!.csrfToken, result.session.csrfToken)).toBe(true);
    expect(verifyCsrfToken(loaded!.csrfToken, "wrong-csrf")).toBe(false);
    expect(verifyCsrfToken(loaded!.csrfToken, null)).toBe(false);
  });

  it("rejects wrong credentials and rate-limits repeated failures", async () => {
    const { service } = createInMemoryDeps();

    for (let i = 0; i < 10; i++) {
      const res = await service.login({
        email: "demo@example.com",
        password: "wrong",
        clientKey: "10.0.0.5",
      });
      expect(res).toEqual({ ok: false, reason: "invalid_credentials" });
    }

    const blocked = await service.login({
      email: "demo@example.com",
      password: "correct-horse-battery-staple",
      clientKey: "10.0.0.5",
    });
    expect(blocked).toEqual({ ok: false, reason: "rate_limited" });
  });

  it("deletes session and audits logout", async () => {
    const { service, sessions, audits } = createInMemoryDeps();
    const login = await service.login({
      email: "demo@example.com",
      password: "correct-horse-battery-staple",
      clientKey: "127.0.0.1",
    });
    expect(login.ok).toBe(true);
    if (!login.ok) return;

    await service.logout({
      rawToken: login.sessionToken,
      userId: login.session.user.id,
      sessionId: login.session.sessionId,
    });

    expect(sessions.size).toBe(0);
    expect(audits.map((a) => a.action)).toEqual(["auth.login", "auth.logout"]);
  });
});
