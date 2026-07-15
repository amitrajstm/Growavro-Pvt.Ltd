import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/testimonials")({
  head: () => ({
    meta: [
      { title: "Testimonials - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: Outlet,
});
