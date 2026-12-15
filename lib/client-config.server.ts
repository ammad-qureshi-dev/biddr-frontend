import { cache } from "react";
import type { ApiResponse } from "./types";
import {
  resolveClientConfig,
  type ClientConfig,
  type FeatureFlagName,
  type RawClientConfig,
} from "./client-config";

/** Matches the backend's own cache, so a change on the Admin page shows within about a minute. */
const REVALIDATE_SECONDS = 60;

/**
 * This environment's `frontend.*` flags and config values, for server components. Calls the backend
 * directly (not through the /api rewrite), cached for a minute and shared across one render. Falls
 * back to the defaults in lib/client-config.ts if the backend is down, so a page never fails over it.
 */
export const getClientConfig = cache(async (): Promise<ClientConfig> => {
  // Inlined at build time by next.config.ts, like the /api rewrite.
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return resolveClientConfig(null);
  try {
    const res = await fetch(`${apiUrl}/api/v1/client-config`, {
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`client-config returned ${res.status}`);
    const body = (await res.json()) as ApiResponse<RawClientConfig>;
    return resolveClientConfig(body.data);
  } catch (error) {
    console.warn("Using default feature flags and config:", error);
    return resolveClientConfig(null);
  }
});

export async function getFeatureFlag(name: FeatureFlagName): Promise<boolean> {
  return (await getClientConfig()).featureFlags[name];
}

export async function getConfigValue(name: string, fallback?: string): Promise<string | undefined> {
  return (await getClientConfig()).configs[name] ?? fallback;
}
