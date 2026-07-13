import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authApi, ApiClientError } from "./api";
import type { AuthSession, AuthUser, UserRole } from "./types";

interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  initializing: boolean;
  login: (
    email: string,
    password: string,
    opts?: { role?: UserRole; remember?: boolean },
  ) => Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [initializing, setInitializing] = useState(true);

  const refreshSession = useCallback(async () => {
    const { user } = await authApi.me();
    setSession(user ? { user } : null);
  }, []);

  useEffect(() => {
    let alive = true;
    authApi
      .me()
      .then(({ user }) => {
        if (alive) setSession(user ? { user } : null);
      })
      .catch(() => {
        if (alive) setSession(null);
      })
      .finally(() => {
        if (alive) setInitializing(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const login = useCallback<AuthContextValue["login"]>(async (email, password, opts) => {
    try {
      const { user } = await authApi.login({
        email,
        password,
        remember: opts?.remember,
        expectedRole: opts?.role,
      });
      setSession({ user });
      return { ok: true, user };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof ApiClientError ? error.message : "Unable to sign in.",
      };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* session may already be expired */
    }
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: !!session,
      isAdmin: session?.user.role === "admin",
      initializing,
      login,
      logout,
      refreshSession,
    }),
    [session, initializing, login, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
