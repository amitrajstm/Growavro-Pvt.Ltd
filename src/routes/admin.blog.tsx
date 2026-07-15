import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/blog")({
  head: () => ({
    meta: [{ title: "Blog CMS - Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: Outlet,
});
