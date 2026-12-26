import {
  buildSessionCookieOptions,
  getAuthService,
  SESSION_COOKIE_NAME,
} from "@/lib/auth-session";
import { extractRequestIp, jsonData, jsonError } from "@/lib/http";
import { loginRequestSchema } from "@/lib/schemas/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = loginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("VALIDATION_FAILED", "Invalid login credentials format", 400, {
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        issue: issue.message,
      })),
    });
  }

  try {
    const clientKey = extractRequestIp(request);
    const result = await getAuthService().login({
      email: parsed.data.email,
      password: parsed.data.password,
      clientKey,
    });

    if (!result.ok) {
      if (result.reason === "rate_limited") {
        return jsonError(
          "RATE_LIMITED",
          "Too many failed login attempts. Try again later.",
          429,
        );
      }
      if (result.reason === "user_not_seeded") {
        return jsonError(
          "INTERNAL",
          "Demo user is not seeded in the database.",
          500,
        );
      }
      return jsonError("UNAUTHENTICATED", "Invalid email or password", 401);
    }

    const response = jsonData({
      user: result.session.user,
      csrfToken: result.session.csrfToken,
      expiresAt: result.session.expiresAt.toISOString(),
    });

    response.cookies.set(
      SESSION_COOKIE_NAME,
      result.sessionToken,
      buildSessionCookieOptions(result.session.expiresAt),
    );

    return response;
  } catch (error) {
    console.error("Login error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Unable to sign in right now", 500);
  }
}
