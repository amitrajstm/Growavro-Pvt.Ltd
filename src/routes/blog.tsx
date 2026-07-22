import { createFileRoute, Outlet } from "@tanstack/react-router";
import { publicPageHeaders } from "@/lib/http-cache";

/**
 * Layout route for /blog. See services.tsx for why this exists.
 */
export const Route = createFileRoute("/blog")({
  headers: publicPageHeaders,
  component: () => <Outlet />,
});
