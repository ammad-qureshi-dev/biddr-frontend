import type { NextRequest } from "next/server";
import { roleFromToken, TOKEN_COOKIE } from "@/lib/session";

/** The signed-in user's role (`null` when signed out), read from the httpOnly auth cookie. */
export async function GET(request: NextRequest) {
  const role = roleFromToken(request.cookies.get(TOKEN_COOKIE)?.value);
  return Response.json({ role }, { headers: { "Cache-Control": "no-store" } });
}
