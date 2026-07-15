import { createFileRoute } from "@tanstack/react-router";
import { SubscribersPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/newsletter/subscribers/")({
  head: () => ({
    meta: [
      { title: "Newsletter Subscribers - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: SubscribersPage,
});
