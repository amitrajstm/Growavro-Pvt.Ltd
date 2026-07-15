import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/client/support")({
  component: () => <Outlet />,
});
