import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/maintenance-plans")({
  component: Outlet,
});
