import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminModuleError } from "@/components/errors/AdminModuleError";
import { useAuth } from "@/features/auth/auth-context";
import { normalizeInternalRedirect } from "@/lib/redirects";
import {
  permissionAllows,
  type EmployeePermission,
  type PermissionModule,
} from "@/lib/employee-permissions";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Admin - Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  errorComponent: AdminModuleError,
  component: AdminGuard,
});

/**
 * Client-side guard for admin navigation. Server API handlers still enforce
 * the real session and admin-role checks for protected data and mutations.
 */
function AdminGuard() {
  const { isAuthenticated, isAdmin, initializing, isLoggingOut, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const canAccess =
    isAdmin ||
    (user?.role === "employee" &&
      canAccessAdminPath(location.pathname, user.employeeAccess?.permissions ?? []));

  useEffect(() => {
    if (initializing || isLoggingOut || location.pathname === "/admin/login") return;

    if (!isAuthenticated) {
      const redirect = normalizeInternalRedirect(location.href) ?? "/admin";
      navigate({
        to: "/admin/login",
        search: { redirect },
        replace: true,
        ignoreBlocker: true,
      });
      return;
    }

    if (!canAccess) {
      navigate({ to: "/unauthorized", replace: true, ignoreBlocker: true });
    }
  }, [
    initializing,
    isLoggingOut,
    isAuthenticated,
    canAccess,
    location.href,
    location.pathname,
    navigate,
  ]);

  // The login screen is a child of /admin but must render without the auth shell.
  if (location.pathname === "/admin/login") {
    return <Outlet />;
  }

  if (initializing || isLoggingOut) {
    return <AdminLoadingState />;
  }

  if (!isAuthenticated) {
    return <AdminLoadingState />;
  }
  if (!canAccess) {
    return <AdminLoadingState />;
  }

  return <AdminLayout />;
}

function canAccessAdminPath(pathname: string, permissions: EmployeePermission[]) {
  const module = moduleForAdminPath(pathname);
  if (!module) return pathname === "/admin/profile";
  return permissionAllows(permissions, module, "view");
}

function moduleForAdminPath(pathname: string): PermissionModule | null {
  const matchers: Array<[string, PermissionModule]> = [
    ["/admin/analytics", "analytics"],
    ["/admin/blog", "blog"],
    ["/admin/clients", "clients"],
    ["/admin/contact-messages", "contact-messages"],
    ["/admin/deliveries", "deliveries"],
    ["/admin/invoices", "invoices"],
    ["/admin/leads", "leads"],
    ["/admin/maintenance-plans", "maintenance"],
    ["/admin/media", "media"],
    ["/admin/newsletter", "newsletter"],
    ["/admin/payments", "payments"],
    ["/admin/projects", "projects"],
    ["/admin/quote-requests", "quote-requests"],
    ["/admin/services", "content"],
    ["/admin/team", "team"],
    ["/admin/testimonials", "testimonials"],
    ["/admin/trusted-brands", "content"],
  ];
  if (pathname === "/admin") return "dashboard";
  return matchers.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? null;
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
