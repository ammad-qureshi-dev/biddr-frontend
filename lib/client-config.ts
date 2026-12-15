/**
 * Feature flags and config values for the frontend, managed on the Admin page.
 *
 * The backend serves every flag and config value whose name starts with `frontend.` from a public
 * endpoint (`GET /api/v1/client-config`), resolved for its environment. The root layout fetches
 * them on the server (lib/client-config.server.ts) and injects them into the page, so:
 *   - server components and layouts: `await getFeatureFlag("notifications")` / `getConfigValue(...)`
 *   - client components: `useFeatureFlag("notifications")` / `useConfigValue(...)`
 * Code uses the name without the prefix: the Admin page's `frontend.notifications` is `notifications` here.
 *
 * Anyone can read `frontend.*` values, signed in or not, so never give a secret that prefix.
 */

/** Names are given to the backend with this prefix, and used in code without it. */
export const CLIENT_CONFIG_PREFIX = "frontend.";

/**
 * Every flag the frontend reads, with the value it takes when the Admin page has no
 * `frontend.<name>` row or the backend can't be reached. To add one: list it here, use it, and
 * create `frontend.<name>` on the Admin page to control it.
 */
export const FEATURE_FLAG_DEFAULTS = {
  /** Notifications inbox, its nav item and top-bar bell. */
  notifications: true,
} satisfies Record<string, boolean>;

export type FeatureFlagName = keyof typeof FEATURE_FLAG_DEFAULTS;

/** Fallbacks for config values, used when the Admin page has no `frontend.<name>` row. */
export const CONFIG_DEFAULTS: Record<string, string> = {};

export type ClientConfig = {
  featureFlags: Record<FeatureFlagName, boolean> & Record<string, boolean>;
  configs: Record<string, string>;
};

/** The backend's payload: full names, prefix included. */
export type RawClientConfig = {
  featureFlags?: Record<string, boolean> | null;
  configs?: Record<string, string> | null;
};

function stripPrefix<T>(entries: Record<string, T> | null | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [name, value] of Object.entries(entries ?? {})) {
    if (name.startsWith(CLIENT_CONFIG_PREFIX)) out[name.slice(CLIENT_CONFIG_PREFIX.length)] = value;
  }
  return out;
}

/** Backend values over the defaults above; `null` (backend unreachable) gives the defaults alone. */
export function resolveClientConfig(raw: RawClientConfig | null): ClientConfig {
  return {
    featureFlags: { ...FEATURE_FLAG_DEFAULTS, ...stripPrefix(raw?.featureFlags) },
    configs: { ...CONFIG_DEFAULTS, ...stripPrefix(raw?.configs) },
  };
}
