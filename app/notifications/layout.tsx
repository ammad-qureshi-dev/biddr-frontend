import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getFeatureFlag } from "@/lib/client-config.server";

/** Off when the `frontend.notifications` flag is off: the route sends you home. */
export default async function NotificationsLayout({ children }: { children: ReactNode }) {
  if (!(await getFeatureFlag("notifications"))) redirect("/");
  return children;
}
