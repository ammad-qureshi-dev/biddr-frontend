"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { appUserApi, authApi } from "./api";
import type { AppUser } from "./types";
import type { UserRole } from "./session";

const STORAGE_KEY = "bidder.userId";

type AuthContextValue = {
  user: AppUser | null;
  /** From the auth cookie's `role` claim; `null` when signed out. */
  role: UserRole | null;
  isAdmin: boolean;
  loading: boolean;
  login: (input: {
    email?: string;
    phoneNumber?: string;
    password: string;
  }) => Promise<void>;
  register: (input: {
    fullName: string;
    email?: string;
    phoneNumber?: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** The cookie is httpOnly in production, so the role comes from this app's `/session` route. */
async function fetchRole(): Promise<UserRole | null> {
  try {
    const res = await fetch("/session", { credentials: "include", cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as { role: UserRole | null };
    return body.role;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async (userId: string) => {
    try {
      const [profile, nextRole] = await Promise.all([appUserApi.getById(userId), fetchRole()]);
      setUser(profile);
      setRole(nextRole);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      setUser(null);
      setRole(null);
    }
  }, []);

  useEffect(() => {
    async function init() {
      const storedId = window.localStorage.getItem(STORAGE_KEY);
      if (storedId) await loadUser(storedId);
      setLoading(false);
    }
    init();
  }, [loadUser]);

  const login = useCallback(
    async (input: { email?: string; phoneNumber?: string; password: string }) => {
      const userId = await authApi.login(input);
      window.localStorage.setItem(STORAGE_KEY, userId);
      await loadUser(userId);
    },
    [loadUser],
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email?: string;
      phoneNumber?: string;
      password: string;
    }) => {
      const userId = await authApi.register(input);
      window.localStorage.setItem(STORAGE_KEY, userId);
      await loadUser(userId);
    },
    [loadUser],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      window.localStorage.removeItem(STORAGE_KEY);
      setUser(null);
      setRole(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const storedId = window.localStorage.getItem(STORAGE_KEY);
    if (storedId) await loadUser(storedId);
  }, [loadUser]);

  return (
    <AuthContext.Provider
      value={{ user, role, isAdmin: role === "ADMIN", loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
