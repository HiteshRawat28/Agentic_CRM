import crypto from "node:crypto";
import type { AuthRepository, UserRecord } from "./repository";
import type { AuditService } from "../audit/service";

export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 10;

export interface AuthConfig {
  demoEmail: string;
  demoPassword: string;
  sessionSecret: string;
}

export interface AuthSession {
  sessionId: string;
  user: Omit<UserRecord, "isActive">;
  csrfToken: string;
  expiresAt: Date;
}

export type LoginResult =
  | {
      ok: true;
      sessionToken: string;
      session: AuthSession;
    }
  | {
      ok: false;
      reason: "invalid_credentials" | "rate_limited" | "user_not_seeded";
    };

/**
 * Compares two strings in constant time by hashing both to fixed-length
 * SHA-256 digests before calling crypto.timingSafeEqual.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashSessionToken(rawToken: string, sessionSecret: string): string {
  return crypto
    .createHmac("sha256", sessionSecret)
    .update(rawToken, "utf8")
    .digest("hex");
}

export function deriveCsrfToken(tokenHash: string, sessionSecret: string): string {
  return crypto
    .createHmac("sha256", sessionSecret)
    .update(`csrf:${tokenHash}`, "utf8")
    .digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function verifyCsrfToken(
  expectedCsrfToken: string,
  providedCsrfToken: string | null | undefined,
): boolean {
  if (!providedCsrfToken) return false;
  return constantTimeEqual(expectedCsrfToken, providedCsrfToken);
}

/**
 * Lightweight in-memory sliding-window rate limiter per client key.
 * Note: serverless instances do not share memory; this guards single-instance bursts.
 */
export class LoginRateLimiter {
  private readonly attempts = new Map<string, number[]>();

  isLimited(key: string, nowMs = Date.now()): boolean {
    this.prune(key, nowMs);
    const list = this.attempts.get(key) ?? [];
    return list.length >= MAX_LOGIN_ATTEMPTS;
  }

  recordFailure(key: string, nowMs = Date.now()): void {
    this.prune(key, nowMs);
    const list = this.attempts.get(key) ?? [];
    list.push(nowMs);
    this.attempts.set(key, list);
  }

  clear(key: string): void {
    this.attempts.delete(key);
  }

  private prune(key: string, nowMs: number): void {
    const list = this.attempts.get(key);
    if (!list) return;
    const cutoff = nowMs - LOGIN_WINDOW_MS;
    const kept = list.filter((ts) => ts > cutoff);
    if (kept.length === 0) {
      this.attempts.delete(key);
    } else {
      this.attempts.set(key, kept);
    }
  }
}

export const defaultLoginRateLimiter = new LoginRateLimiter();

export function createAuthService(deps: {
  repo: AuthRepository;
  audit: AuditService;
  config: AuthConfig;
  rateLimiter?: LoginRateLimiter;
}) {
  const rateLimiter = deps.rateLimiter ?? defaultLoginRateLimiter;

  return {
    async login(input: {
      email: string;
      password: string;
      clientKey: string;
      now?: Date;
    }): Promise<LoginResult> {
      const now = input.now ?? new Date();
      const nowMs = now.getTime();

      if (rateLimiter.isLimited(input.clientKey, nowMs)) {
        return { ok: false, reason: "rate_limited" };
      }

      const normalizedEmail = input.email.trim().toLowerCase();
      const expectedEmail = deps.config.demoEmail.trim().toLowerCase();

      // Always evaluate both checks so timing does not leak which field failed.
      const emailOk = constantTimeEqual(normalizedEmail, expectedEmail);
      const passwordOk = constantTimeEqual(
        input.password,
        deps.config.demoPassword,
      );

      if (!emailOk || !passwordOk) {
        rateLimiter.recordFailure(input.clientKey, nowMs);
        return { ok: false, reason: "invalid_credentials" };
      }

      const user = await deps.repo.findActiveUserByEmail(expectedEmail);
      if (!user) {
        return { ok: false, reason: "user_not_seeded" };
      }

      rateLimiter.clear(input.clientKey);

      const sessionToken = generateSessionToken();
      const tokenHash = hashSessionToken(
        sessionToken,
        deps.config.sessionSecret,
      );
      const expiresAt = new Date(nowMs + SESSION_DURATION_MS);

      const created = await deps.repo.createSession({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      await deps.audit.record({
        actorType: "user",
        actorId: user.id,
        action: "auth.login",
        entityType: "user",
        entityId: user.id,
        changes: { sessionId: created.id },
      });

      return {
        ok: true,
        sessionToken,
        session: {
          sessionId: created.id,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          },
          csrfToken: deriveCsrfToken(tokenHash, deps.config.sessionSecret),
          expiresAt: created.expiresAt,
        },
      };
    },

    async getSessionFromToken(
      rawToken: string | null | undefined,
      now = new Date(),
    ): Promise<AuthSession | null> {
      if (!rawToken) return null;
      const tokenHash = hashSessionToken(rawToken, deps.config.sessionSecret);
      const found = await deps.repo.findValidSessionByTokenHash(tokenHash, now);
      if (!found) return null;

      return {
        sessionId: found.sessionId,
        user: {
          id: found.user.id,
          email: found.user.email,
          name: found.user.name,
          role: found.user.role,
        },
        csrfToken: deriveCsrfToken(found.tokenHash, deps.config.sessionSecret),
        expiresAt: found.expiresAt,
      };
    },

    async logout(input: {
      rawToken: string;
      userId: string;
      sessionId: string;
    }): Promise<void> {
      const tokenHash = hashSessionToken(
        input.rawToken,
        deps.config.sessionSecret,
      );
      await deps.repo.deleteSessionByTokenHash(tokenHash);
      await deps.audit.record({
        actorType: "user",
        actorId: input.userId,
        action: "auth.logout",
        entityType: "user",
        entityId: input.userId,
        changes: { sessionId: input.sessionId },
      });
    },
  };
}
