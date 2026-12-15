"use client";

import { createContext, useContext, type ReactNode } from "react";
import { resolveClientConfig, type ClientConfig, type FeatureFlagName } from "./client-config";

const ClientConfigContext = createContext<ClientConfig>(resolveClientConfig(null));

/** Injected once by the root layout with the values it fetched on the server. */
export function ClientConfigProvider({ value, children }: { value: ClientConfig; children: ReactNode }) {
  return <ClientConfigContext.Provider value={value}>{children}</ClientConfigContext.Provider>;
}

export function useClientConfig(): ClientConfig {
  return useContext(ClientConfigContext);
}

/** Whether `frontend.<name>` is on (active and enabled) in this environment. */
export function useFeatureFlag(name: FeatureFlagName): boolean {
  return useContext(ClientConfigContext).featureFlags[name];
}

/** The `frontend.<name>` config value for this environment. */
export function useConfigValue(name: string, fallback?: string): string | undefined {
  return useContext(ClientConfigContext).configs[name] ?? fallback;
}
