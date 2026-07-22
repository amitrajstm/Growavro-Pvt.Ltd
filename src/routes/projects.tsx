import { createFileRoute, Outlet } from "@tanstack/react-router";
import { publicPageHeaders } from "@/lib/http-cache";

/**
 * Layout route for /projects. See services.tsx for why this exists.
 */
export const Route = createFileRoute("/projects")({
  headers: publicPageHeaders,
  component: () => <Outlet />,
});
