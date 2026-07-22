import { createFileRoute, Outlet } from "@tanstack/react-router";
import { publicPageHeaders } from "@/lib/http-cache";

/**
 * Layout route for /services. Renders <Outlet /> so nested routes
 * (`services.index.tsx` for /services and `services.$slug.tsx` for the
 * detail pages) can each own their canonical + JSON-LD without duplicates.
 */
export const Route = createFileRoute("/services")({
  headers: publicPageHeaders,
  component: () => <Outlet />,
});
