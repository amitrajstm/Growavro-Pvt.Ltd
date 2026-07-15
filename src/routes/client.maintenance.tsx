import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/client/maintenance")({
  component: () => <Outlet />,
});
