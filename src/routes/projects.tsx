import { createFileRoute, Outlet } from "@tanstack/react-router";

/**
 * Layout route for /projects. See services.tsx for why this exists.
 */
export const Route = createFileRoute("/projects")({
  component: () => <Outlet />,
});
