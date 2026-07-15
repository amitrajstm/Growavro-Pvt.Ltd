import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/team")({
  head: () => ({
    meta: [{ title: "Team - Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: Outlet,
});
