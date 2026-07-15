import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/invoices")({
  component: Outlet,
});
