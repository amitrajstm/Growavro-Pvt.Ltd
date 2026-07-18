import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { ClientModuleError } from "@/components/errors/ClientModuleError";
import { useAuth } from "@/features/auth/auth-context";
import { normalizeInternalRedirect } from "@/lib/redirects";

export const Route = createFileRoute("/client")({
  head: () => ({
    meta: [{ title: "Client Portal - Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  errorComponent: ClientModuleError,
  component: ClientGuard,
});

function ClientGuard() {
  const { isAuthenticated, user, initializing, isLoggingOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (initializing || isLoggingOut || location.pathname === "/client/login") return;
    if (!isAuthenticated) {
      const redirect = normalizeInternalRedirect(location.href) ?? "/client";
      navigate({
        to: "/client/login",
        search: { redirect },
        replace: true,
        ignoreBlocker: true,
      });
      return;
    }
    if (user?.role === "admin" || user?.role === "employee") {
      navigate({ to: "/admin", replace: true, ignoreBlocker: true });
      return;
    }
    if (user?.role !== "client") {
      navigate({ to: "/unauthorized", replace: true, ignoreBlocker: true });
    }
  }, [
    initializing,
    isLoggingOut,
    isAuthenticated,
    location.href,
    location.pathname,
    navigate,
    user?.role,
  ]);

  if (location.pathname === "/client/login") return <Outlet />;
  if (initializing || isLoggingOut || !isAuthenticated || user?.role !== "client")
    return <ClientLoadingState />;
  return <ClientLayout />;
}

function ClientLoadingState() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div role="status" aria-label="Loading" className="grid place-items-center">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    </main>
  );
}
