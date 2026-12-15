/**
 * Reads the signed-in user's role from the `token` cookie (a JWT the backend sets, with a `role`
 * claim of USER or ADMIN). Server-only: in production the cookie is httpOnly, so browser code can't
 * read it and asks `/session` instead.
 *
 * The signature is NOT checked here. That's fine for deciding what UI to show; the backend checks
 * the signature and the ADMIN role on every admin endpoint, so a forged cookie gets nothing.
 */
export type UserRole = "USER" | "ADMIN";

export const TOKEN_COOKIE = "token";

export function roleFromToken(token: string | undefined): UserRole | null {
  if (!token) return null;
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    if (typeof claims.exp === "number" && claims.exp * 1000 < Date.now()) return null;
    // Users created before roles existed have no claim; the backend treats them as USER.
    return claims.role === "ADMIN" ? "ADMIN" : "USER";
  } catch {
    return null;
  }
}
