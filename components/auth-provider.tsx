"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { PlanType, UserRole, UserStatus } from "@/lib/auth/constants";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  plan: PlanType;
  status: UserStatus;
  avatarUrl: string | null;
  organizationId: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthOrganization {
  id: string;
  name: string;
  slug: string;
  plan: PlanType;
  status: UserStatus;
  maxUsers?: number;
  maxChannels?: number;
  maxScheduledPosts?: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  organization: AuthOrganization | null;
  isLoading: boolean;
  isSignedIn: boolean;
  canUseAI: boolean;
  refreshUser: () => Promise<void>;
  setSessionUser: (user: AuthUser | null, organization?: AuthOrganization | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [organization, setOrganization] = useState<AuthOrganization | null>(null);
  const [canUseAI, setCanUseAI] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setOrganization(null);
        setCanUseAI(false);
        return;
      }
      const data = await res.json();
      setUser(data.user ?? null);
      setOrganization(data.organization ?? null);
      setCanUseAI(Boolean(data.canUseAI));
    } catch {
      setUser(null);
      setOrganization(null);
      setCanUseAI(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!active) return;
        if (!res.ok) {
          setUser(null);
          setOrganization(null);
          setCanUseAI(false);
          return;
        }
        const data = await res.json();
        if (!active) return;
        setUser(data.user ?? null);
        setOrganization(data.organization ?? null);
        setCanUseAI(Boolean(data.canUseAI));
      } catch {
        if (!active) return;
        setUser(null);
        setOrganization(null);
        setCanUseAI(false);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setSessionUser = useCallback(
    (nextUser: AuthUser | null, nextOrg?: AuthOrganization | null) => {
      setUser(nextUser);
      if (nextOrg !== undefined) {
        setOrganization(nextOrg);
      }
      setCanUseAI(
        Boolean(
          nextUser &&
            (nextUser.role === "super_admin" ||
              nextUser.plan === "pro" ||
              nextUser.plan === "premium")
        )
      );
      setIsLoading(false);
    },
    []
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOrganization(null);
    setCanUseAI(false);
    router.push("/sign-in");
    router.refresh();
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      organization,
      isLoading,
      isSignedIn: Boolean(user),
      canUseAI,
      refreshUser,
      setSessionUser,
      logout,
    }),
    [user, organization, isLoading, canUseAI, refreshUser, setSessionUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
