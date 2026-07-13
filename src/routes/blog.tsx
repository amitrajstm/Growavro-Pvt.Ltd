import { createFileRoute, Outlet } from "@tanstack/react-router";

/**
 * Layout route for /blog. See services.tsx for why this exists.
 */
export const Route = createFileRoute("/blog")({
  component: () => <Outlet />,
});
