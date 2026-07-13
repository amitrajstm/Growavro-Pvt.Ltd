import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAuth } from "@/features/auth/auth-context";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Admin — Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: AdminGuard,
});

/**
 * Frontend-only route guard. This is UI simulation, NOT real security —
 * a determined user can bypass it via devtools. Real authorization must be
 * enforced server-side when a backend API is wired up in Phase 3.
 */
function AdminGuard() {
  const { isAuthenticated, isAdmin, initializing } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (initializing || location.pathname === "/admin/login") return;

    if (!isAuthenticated) {
      const redirect = encodeURIComponent(location.href);
      navigate({
        to: "/admin/login",
        search: { redirect },
        replace: true,
        ignoreBlocker: true,
      });
      return;
    }

    if (!isAdmin) {
      navigate({ to: "/unauthorized", replace: true, ignoreBlocker: true });
    }
  }, [initializing, isAuthenticated, isAdmin, location.href, location.pathname, navigate]);

  // The login screen is a child of /admin but must render without the
  // auth shell — otherwise unauthenticated users get bounced to /admin/login
  // by the guard below, which is itself /admin/login → redirect loop.
  if (location.pathname === "/admin/login") {
    return <Outlet />;
  }

  if (initializing) {
    return <AdminLoadingState />;
  }

  if (!isAuthenticated) {
    return <AdminLoadingState />;
  }
  if (!isAdmin) {
    return <AdminLoadingState />;
  }

  // Session valid — render admin shell.
  return <AdminLayout />;
}

function AdminLoadingState() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div role="status" aria-label="Loading" className="grid place-items-center">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    </main>
  );
}
