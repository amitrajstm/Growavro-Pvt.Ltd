import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { authApi, ApiClientError } from "./api";
import type { AuthSession, AuthUser, UserRole } from "./types";

interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isEmployee: boolean;
  initializing: boolean;
  isLoggingOut: boolean;
  status: "loading" | "authenticated" | "unauthenticated";
  login: (
    email: string,
    password: string,
    opts?: { role?: UserRole; remember?: boolean },
  ) => Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const authRequestId = useRef(0);
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  const refreshSession = useCallback(async () => {
    const requestId = ++authRequestId.current;
    const { user } = await authApi.me();
    if (requestId === authRequestId.current) {
      setSession(user ? { user } : null);
      setInitializing(false);
    }
    return user;
  }, []);

  useEffect(() => {
    let alive = true;
    const requestId = ++authRequestId.current;
    authApi
      .me()
      .then(({ user }) => {
        if (alive && requestId === authRequestId.current) {
          setSession(user ? { user } : null);
        }
      })
      .catch(() => {
        if (alive && requestId === authRequestId.current) setSession(null);
      })
      .finally(() => {
        if (alive && requestId === authRequestId.current) setInitializing(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const login = useCallback<AuthContextValue["login"]>(
    async (email, password, opts) => {
      try {
        const { user } = await authApi.login({
          email,
          password,
          remember: opts?.remember,
          expectedRole: opts?.role,
        });
        await queryClient.cancelQueries();
        queryClient.removeQueries();
        authRequestId.current += 1;
        setSession({ user });
        setInitializing(false);
        try {
          const refreshedUser = await refreshSession();
          return { ok: true, user: refreshedUser ?? user };
        } catch {
          setSession({ user });
        }
        return { ok: true, user };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof ApiClientError ? error.message : "Unable to sign in.",
        };
      }
    },
    [queryClient, refreshSession],
  );

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      try {
        await authApi.logout();
      } catch {
        /* session may already be expired */
      }
      authRequestId.current += 1;
      await queryClient.cancelQueries();
      queryClient.removeQueries();
      setSession(null);
      setInitializing(false);
      await router.invalidate();
      await navigate({ to: "/", replace: true, ignoreBlocker: true });
    } finally {
      setIsLoggingOut(false);
    }
  }, [navigate, queryClient, router]);

  const status = initializing ? "loading" : session ? "authenticated" : "unauthenticated";

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: !!session,
      isAdmin: session?.user.role === "admin",
      isEmployee: session?.user.role === "employee",
      initializing,
      isLoggingOut,
      status,
      login,
      logout,
      refreshSession,
    }),
    [session, initializing, isLoggingOut, status, login, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
