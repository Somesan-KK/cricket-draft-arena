import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter } from "@tanstack/react-router";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getAuthStateFn, signOutFn } from "@/lib/auth/server-fns";
import type { AuthState, AuthUserSummary, UserProfile } from "@/lib/auth/types";

interface AuthContextValue extends AuthState {
  isRefreshing: boolean;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
  setLocalProfile: (profile: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  initialAuth,
  children,
}: {
  initialAuth: AuthState;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [auth, setAuth] = useState<AuthState>(initialAuth);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sync if root loader refreshes initialAuth
  useEffect(() => {
    setAuth(initialAuth);
  }, [initialAuth]);

  const refreshAuth = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const next = await getAuthStateFn();
      setAuth(next);
      await router.invalidate();
    } finally {
      setIsRefreshing(false);
    }
  }, [router]);

  const signOut = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const browser = getSupabaseBrowserClient();
      if (browser) {
        await browser.auth.signOut();
      }
      await signOutFn();
      setAuth((prev) => ({ ...prev, user: null, profile: null }));
      await router.invalidate();
    } finally {
      setIsRefreshing(false);
    }
  }, [router]);

  const setLocalProfile = useCallback((profile: UserProfile) => {
    setAuth((prev) => ({ ...prev, profile }));
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void refreshAuth();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshAuth]);

  return (
    <AuthContext.Provider
      value={{
        configured: auth.configured,
        user: auth.user as AuthUserSummary | null,
        profile: auth.profile,
        isRefreshing,
        refreshAuth,
        signOut,
        setLocalProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
