import {
  buildClearedSessionCookieOptions,
  CSRF_HEADER_NAME,
  getAuthService,
  getSessionCookieToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth-session";
import { jsonData, jsonError } from "@/lib/http";
import { verifyCsrfToken } from "@/server/modules/auth/service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawToken = await getSessionCookieToken();
    const authService = getAuthService();
    const session = await authService.getSessionFromToken(rawToken);

    if (!rawToken || !session) {
      return jsonError("UNAUTHENTICATED", "Not signed in", 401);
    }

    const csrfHeader = request.headers.get(CSRF_HEADER_NAME);
    if (!verifyCsrfToken(session.csrfToken, csrfHeader)) {
      return jsonError("FORBIDDEN", "Missing or invalid CSRF token", 403);
    }

    await authService.logout({
      rawToken,
      userId: session.user.id,
      sessionId: session.sessionId,
    });

    const response = jsonData({ ok: true });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      "",
      buildClearedSessionCookieOptions(),
    );
    return response;
  } catch (error) {
    console.error("Logout error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Unable to sign out right now", 500);
  }
}
