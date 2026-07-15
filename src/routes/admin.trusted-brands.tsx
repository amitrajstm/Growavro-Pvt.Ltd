import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/trusted-brands")({
  component: Outlet,
});
