import { createFileRoute, Navigate, Outlet, useLocation } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/services/$serviceId")({
  component: ServiceRedirect,
});

function ServiceRedirect() {
  const { serviceId } = Route.useParams();
  const location = useLocation();
  if (normalizePath(location.pathname) !== `/admin/services/${serviceId}`) return <Outlet />;
  return <Navigate to="/admin/services/$serviceId/edit" params={{ serviceId }} replace />;
}

function normalizePath(pathname: string) {
  return pathname !== "/" ? pathname.replace(/\/$/, "") : pathname;
}
