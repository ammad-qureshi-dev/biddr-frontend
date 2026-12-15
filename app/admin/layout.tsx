import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { roleFromToken, TOKEN_COOKIE } from "@/lib/session";

/** Admins only; anyone else is sent home. The backend enforces the same rule on every admin call. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  if (roleFromToken(cookieStore.get(TOKEN_COOKIE)?.value) !== "ADMIN") redirect("/");
  return children;
}
